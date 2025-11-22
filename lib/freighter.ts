import freighter from "@stellar/freighter-api"

export async function isFreighterInstalled(): Promise<boolean> {
  return await freighter.isConnected()
}

export async function connectFreighter(): Promise<string> {
  const isConnected = await freighter.isConnected()

  if (!isConnected) {
    throw new Error("Freighter wallet no está instalado. Instálalo desde https://www.freighter.app/")
  }

  const publicKey = await freighter.getPublicKey()

  if (!publicKey) {
    throw new Error("No se pudo obtener la clave pública de Freighter")
  }

  return publicKey
}

export async function signWithFreighter(
  xdr: string,
  networkPassphrase: string,
  accountToSign?: string,
): Promise<string> {
  const signedXdr = await freighter.signTransaction(xdr, {
    network: networkPassphrase,
    accountToSign,
  })

  return signedXdr
}
