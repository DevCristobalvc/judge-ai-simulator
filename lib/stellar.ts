import { Contract, SorobanRpc, TransactionBuilder, nativeToScVal, Keypair, scValToNative } from "@stellar/stellar-sdk"

export const CONFIG = {
  contractId: "CC4XEZG3JIVNTWGNPL4YKIWYECSOTS66SFLIDI3WU6RIJFNDNWPIMVHM",
  network: "testnet",
  networkPassphrase: "Test SDF Network ; September 2015",
  rpcUrl: "https://soroban-testnet.stellar.org",
  vaultContractId: "CA3N53CPBLSVM5342DZ25LK47WFQDS6R3BT62327SGZCNJ54CDDXO7KZ",
  vaultManager: "GAUSHAKPQJEHLKT4FBUVMWXOX3HUVV5OXNFUY54OBWS2R7ZUQY6QUBR6",
  xlmTokenId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
}

export async function getAdmin() {
  const server = new SorobanRpc.Server(CONFIG.rpcUrl)
  const contract = new Contract(CONFIG.contractId)

  const dummyKeypair = Keypair.random()
  const dummyAccount = {
    accountId: () => dummyKeypair.publicKey(),
    sequenceNumber: () => "0",
    incrementSequenceNumber: () => {},
  }

  const transaction = new TransactionBuilder(dummyAccount as any, {
    fee: "100",
    networkPassphrase: CONFIG.networkPassphrase,
  })
    .addOperation(contract.call("get_admin"))
    .setTimeout(30)
    .build()

  const result = await server.simulateTransaction(transaction)

  if (SorobanRpc.Api.isSimulationSuccess(result)) {
    const adminAddress = scValToNative(result.result!.retval)
    return adminAddress
  }

  throw new Error("Failed to get admin")
}

export async function getContractBalance(tokenId: string, contractId: string) {
  const server = new SorobanRpc.Server(CONFIG.rpcUrl)
  const tokenContract = new Contract(tokenId)

  const dummyKeypair = Keypair.random()
  const dummyAccount = {
    accountId: () => dummyKeypair.publicKey(),
    sequenceNumber: () => "0",
    incrementSequenceNumber: () => {},
  }

  const transaction = new TransactionBuilder(dummyAccount as any, {
    fee: "100",
    networkPassphrase: CONFIG.networkPassphrase,
  })
    .addOperation(tokenContract.call("balance", nativeToScVal(contractId, { type: "address" })))
    .setTimeout(30)
    .build()

  const result = await server.simulateTransaction(transaction)

  if (SorobanRpc.Api.isSimulationSuccess(result)) {
    return scValToNative(result.result!.retval)
  }

  throw new Error("Failed to get balance")
}

export async function distribute(
  walletAddress: string,
  recipients: string[],
  totalAmount: number,
  signTransaction: (xdr: string) => Promise<string>,
) {
  const server = new SorobanRpc.Server(CONFIG.rpcUrl)
  const contract = new Contract(CONFIG.contractId)

  const account = await server.getAccount(walletAddress)

  // Convert to stroops (1 XLM = 10,000,000 stroops)
  const amountInStroops = Math.floor(totalAmount * 10000000)

  const transaction = new TransactionBuilder(account, {
    fee: "1000000",
    networkPassphrase: CONFIG.networkPassphrase,
  })
    .addOperation(
      contract.call(
        "distribute",
        nativeToScVal(CONFIG.xlmTokenId, { type: "address" }),
        nativeToScVal(recipients, { type: "Vec<address>" }),
        nativeToScVal(amountInStroops, { type: "i128" }),
      ),
    )
    .setTimeout(30)
    .build()

  // Simulate
  const simulated = await server.simulateTransaction(transaction)

  if (SorobanRpc.Api.isSimulationError(simulated)) {
    throw new Error(`Simulation failed: ${simulated.error}`)
  }

  // Prepare transaction with footprint
  const prepared = SorobanRpc.assembleTransaction(transaction, simulated)

  // Sign with wallet
  const signedXdr = await signTransaction(prepared.toXDR())

  // Send
  const signedTx = TransactionBuilder.fromXDR(signedXdr, CONFIG.networkPassphrase)
  const sendResult = await server.sendTransaction(signedTx)

  // Wait for confirmation
  let getResult = await server.getTransaction(sendResult.hash)
  let attempts = 0

  while (getResult.status === "NOT_FOUND" && attempts < 10) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    getResult = await server.getTransaction(sendResult.hash)
    attempts++
  }

  if (getResult.status === "SUCCESS") {
    return {
      success: true,
      hash: sendResult.hash,
    }
  }

  throw new Error(`Transaction failed: ${getResult.status}`)
}

export function validateDistribution(recipients: string[], totalAmount: number) {
  const errors: string[] = []

  if (!recipients || recipients.length === 0) {
    errors.push("Debe haber al menos un beneficiario")
  }

  recipients.forEach((addr, index) => {
    if (!addr || !addr.match(/^G[A-Z0-9]{55}$/)) {
      errors.push(`Dirección ${index + 1} inválida`)
    }
  })

  if (totalAmount <= 0) {
    errors.push("El monto debe ser mayor a 0")
  }

  const amountInStroops = Math.floor(totalAmount * 10000000)
  if (amountInStroops % recipients.length !== 0) {
    errors.push("El monto debe ser divisible equitativamente entre todos los destinatarios")
  }

  return errors
}
