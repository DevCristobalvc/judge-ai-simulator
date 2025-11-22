"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { connectFreighter, isFreighterInstalled, signWithFreighter } from "@/lib/freighter"
import { getAdmin, getContractBalance, distribute, validateDistribution, CONFIG } from "@/lib/stellar"

export default function Home() {
  const [walletConnected, setWalletConnected] = useState(false)
  const [walletAddress, setWalletAddress] = useState("")
  const [totalValue, setTotalValue] = useState("0.00")
  const [recipients, setRecipients] = useState<string[]>([""])
  const [amount, setAmount] = useState("")
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [freighterInstalled, setFreighterInstalled] = useState(false)
  const [txHistory, setTxHistory] = useState<
    Array<{
      date: string
      title: string
      description: string
      hash: string
    }>
  >([])

  const { toast } = useToast()

  useEffect(() => {
    isFreighterInstalled().then(setFreighterInstalled)
  }, [])

  useEffect(() => {
    if (walletConnected && walletAddress) {
      checkAdmin()
      loadBalance()
    }
  }, [walletConnected, walletAddress])

  const connectWallet = async () => {
    setLoading(true)
    setError("")

    try {
      const publicKey = await connectFreighter()
      setWalletAddress(publicKey)
      setWalletConnected(true)

      toast({
        title: "Wallet Connected",
        description: `Connected to ${publicKey.substring(0, 8)}...${publicKey.substring(publicKey.length - 4)}`,
      })
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Error al conectar wallet"
      setError(errorMessage)

      toast({
        title: "Connection Failed",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const checkAdmin = async () => {
    try {
      const adminAddress = await getAdmin()
      const isUserAdmin = adminAddress === walletAddress
      setIsAdmin(isUserAdmin)

      if (isUserAdmin) {
        toast({
          title: "Admin Access Granted",
          description: "You have permission to distribute funds",
        })
      }
    } catch (err) {
      console.error("Error checking admin:", err)
    }
  }

  const loadBalance = async () => {
    try {
      const balance = await getContractBalance(CONFIG.xlmTokenId, CONFIG.contractId)
      const balanceInXLM = (balance / 10000000).toFixed(2)
      setTotalValue(balanceInXLM)
    } catch (err) {
      console.error("Error loading balance:", err)
    }
  }

  const addRecipient = () => {
    setRecipients([...recipients, ""])
  }

  const removeRecipient = (index: number) => {
    if (recipients.length > 1) {
      setRecipients(recipients.filter((_, i) => i !== index))
    }
  }

  const updateRecipient = (index: number, value: string) => {
    const newRecipients = [...recipients]
    newRecipients[index] = value
    setRecipients(newRecipients)
  }

  const handleDistribute = async () => {
    setLoading(true)
    setError("")

    try {
      const validRecipients = recipients.filter((r) => r.trim() !== "")
      const totalAmount = Number.parseFloat(amount)

      const validationErrors = validateDistribution(validRecipients, totalAmount)

      if (validationErrors.length > 0) {
        setError(validationErrors.join(". "))

        toast({
          title: "Validation Error",
          description: validationErrors[0],
          variant: "destructive",
        })

        setLoading(false)
        return
      }

      toast({
        title: "Transaction in Progress",
        description: "Please confirm the transaction in Freighter wallet",
      })

      const result = await distribute(walletAddress, validRecipients, totalAmount, (xdr) =>
        signWithFreighter(xdr, CONFIG.networkPassphrase, walletAddress),
      )

      toast({
        title: "Distribution Successful",
        description: `${totalAmount} XLM distributed to ${validRecipients.length} recipients`,
      })

      const newTx = {
        date: new Date().toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
        title: "Distribution Executed",
        description: `${totalAmount} XLM distributed to ${validRecipients.length} recipients. Transaction hash: ${result.hash.substring(0, 8)}...`,
        hash: result.hash,
      }

      setTxHistory([newTx, ...txHistory])
      setAmount("")
      setRecipients([""])
      await loadBalance()
      setError("")
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Error en la distribución"
      setError(errorMessage)

      toast({
        title: "Distribution Failed",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header - Rekt.news style */}
      <header className="border-b-2 border-black">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <h1 className="text-4xl font-bold tracking-tight">AI ReFIUP</h1>
            <nav className="flex gap-6 text-sm uppercase">
              <a href="#" className="hover:underline">
                Dashboard
              </a>
              <a href="#" className="hover:underline">
                Vault
              </a>
              <a
                href="https://stellar.expert/explorer/testnet/contract/CC4XEZG3JIVNTWGNPL4YKIWYECSOTS66SFLIDI3WU6RIJFNDNWPIMVHM"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                Explorer
              </a>
            </nav>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left side - Large feature area */}
          <div className="lg:col-span-2">
            <Card className="border-2 border-black p-0">
              <div className="border-b-2 border-black p-6">
                <h2 className="text-3xl font-bold uppercase mb-2">Vault Distribution System</h2>
                <p className="text-sm text-muted-foreground">Stellar Soroban Smart Contract | Testnet</p>
              </div>

              <div className="p-6 space-y-6">
                {/* Contract Info */}
                <div className="border-2 border-black p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-bold">Contract ID:</span>
                    <span className="text-xs break-all">
                      {CONFIG.contractId.substring(0, 8)}...{CONFIG.contractId.substring(CONFIG.contractId.length - 4)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="font-bold">Network:</span>
                    <span>Testnet</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="font-bold">Status:</span>
                    <span className="uppercase">{walletConnected ? "Connected" : "Disconnected"}</span>
                  </div>
                </div>

                {error && (
                  <div className="border-2 border-black bg-red-50 p-4">
                    <p className="text-sm text-red-800 font-bold uppercase mb-1">Error</p>
                    <p className="text-sm text-red-700">{error}</p>
                  </div>
                )}

                {isAdmin && walletConnected && (
                  <div className="space-y-4">
                    <div className="border-t-2 border-black pt-4">
                      <h3 className="text-xl font-bold uppercase mb-4">Distribute Funds</h3>

                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-bold mb-2 uppercase">Total Amount (XLM)</label>
                          <Input
                            type="number"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="0.00"
                            className="border-2 border-black font-mono"
                            disabled={loading}
                            step="0.01"
                            min="0"
                          />
                          <p className="text-xs text-muted-foreground mt-1">Available: {totalValue} XLM</p>
                        </div>

                        <div>
                          <label className="block text-sm font-bold mb-2 uppercase">Recipients</label>
                          <div className="space-y-2">
                            {recipients.map((recipient, index) => (
                              <div key={index} className="flex gap-2">
                                <Input
                                  value={recipient}
                                  onChange={(e) => updateRecipient(index, e.target.value)}
                                  placeholder={`GABC...${index + 1}`}
                                  className="border-2 border-black font-mono text-xs"
                                  disabled={loading}
                                />
                                {recipients.length > 1 && (
                                  <Button
                                    onClick={() => removeRecipient(index)}
                                    variant="outline"
                                    className="border-2 border-black bg-transparent shrink-0"
                                    disabled={loading}
                                  >
                                    -
                                  </Button>
                                )}
                              </div>
                            ))}
                          </div>
                          <Button
                            onClick={addRecipient}
                            variant="outline"
                            className="mt-2 border-2 border-black bg-transparent"
                            disabled={loading}
                          >
                            + Add Recipient
                          </Button>
                        </div>

                        <Button
                          onClick={handleDistribute}
                          className="w-full border-2 border-black bg-black text-white hover:bg-white hover:text-black uppercase font-bold"
                          disabled={loading || !amount || recipients.every((r) => !r.trim())}
                        >
                          {loading ? "Processing..." : "Execute Distribution"}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {walletConnected && !isAdmin && (
                  <div className="border-2 border-black p-8 text-center">
                    <p className="text-lg mb-2 uppercase">No Admin Access</p>
                    <p className="text-sm text-muted-foreground">
                      Esta wallet no tiene permisos de administrador para distribuir fondos.
                    </p>
                  </div>
                )}

                {!walletConnected && (
                  <div className="border-2 border-black p-8 text-center space-y-4">
                    <p className="text-lg mb-4 uppercase">Connect wallet to continue</p>
                    {!freighterInstalled && (
                      <p className="text-sm text-muted-foreground mb-4">
                        Freighter wallet no detectado.{" "}
                        <a
                          href="https://www.freighter.app/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline font-bold"
                        >
                          Instalar Freighter
                        </a>
                      </p>
                    )}
                    <Button
                      onClick={connectWallet}
                      className="border-2 border-black bg-black text-white hover:bg-white hover:text-black uppercase font-bold"
                      disabled={loading || !freighterInstalled}
                    >
                      {loading ? "Connecting..." : "Connect Freighter"}
                    </Button>
                  </div>
                )}
              </div>
            </Card>

            {/* Recent Activity - Rekt.news article style */}
            <div className="mt-8">
              <h3 className="text-2xl font-bold uppercase mb-4 border-b-2 border-black pb-2">Recent Activity</h3>
              <div className="space-y-4">
                {txHistory.length > 0 ? (
                  txHistory.map((tx, index) => (
                    <Card key={index} className="border-2 border-black">
                      <div className="p-4">
                        <div className="text-xs text-muted-foreground mb-2 uppercase">{tx.date}</div>
                        <h4 className="font-bold uppercase mb-2">{tx.title}</h4>
                        <p className="text-sm">{tx.description}</p>
                        <a
                          href={`https://stellar.expert/explorer/testnet/tx/${tx.hash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs uppercase underline mt-2 inline-block"
                        >
                          View on Explorer
                        </a>
                      </div>
                    </Card>
                  ))
                ) : (
                  <Card className="border-2 border-black">
                    <div className="p-8 text-center text-sm text-muted-foreground">No hay transacciones recientes</div>
                  </Card>
                )}
              </div>
            </div>
          </div>

          {/* Right sidebar - Rekt.news style */}
          <div className="space-y-6">
            {/* Wallet Status */}
            <Card className="border-2 border-black">
              <div className="border-b-2 border-black p-4">
                <h3 className="font-bold uppercase">Wallet</h3>
              </div>
              <div className="p-4 space-y-3">
                {walletConnected ? (
                  <>
                    <div className="text-xs break-all">
                      <span className="font-bold">Address:</span>
                      <br />
                      <span className="font-mono">{walletAddress}</span>
                    </div>
                    <div className="border-t-2 border-black pt-3">
                      <span className="text-xs font-bold">Status:</span>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="w-2 h-2 bg-black"></div>
                        <span className="text-xs uppercase">Connected</span>
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="border-t-2 border-black pt-3">
                        <span className="text-xs font-bold">Role:</span>
                        <div className="text-xs uppercase mt-1">Admin</div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-sm text-muted-foreground">Not connected</div>
                )}
              </div>
            </Card>

            {/* Value Display */}
            <Card className="border-2 border-black">
              <div className="border-b-2 border-black p-4">
                <h3 className="font-bold uppercase">Vault Balance</h3>
              </div>
              <div className="p-4">
                <div className="text-3xl font-bold">{totalValue}</div>
                <div className="text-xs text-muted-foreground uppercase mt-1">XLM Available</div>
                {walletConnected && (
                  <Button
                    onClick={loadBalance}
                    variant="outline"
                    className="mt-3 w-full border-2 border-black uppercase text-xs bg-transparent"
                    disabled={loading}
                  >
                    Refresh Balance
                  </Button>
                )}
              </div>
            </Card>

            {/* Contract Actions */}
            <Card className="border-2 border-black">
              <div className="border-b-2 border-black p-4">
                <h3 className="font-bold uppercase">Quick Links</h3>
              </div>
              <div className="p-4 space-y-2">
                <Button
                  variant="outline"
                  className="w-full border-2 border-black uppercase text-xs bg-transparent"
                  onClick={() =>
                    window.open(`https://stellar.expert/explorer/testnet/contract/${CONFIG.contractId}`, "_blank")
                  }
                >
                  View Contract
                </Button>
                <Button
                  variant="outline"
                  className="w-full border-2 border-black uppercase text-xs bg-transparent"
                  onClick={() =>
                    window.open(`https://stellar.expert/explorer/testnet/contract/${CONFIG.vaultContractId}`, "_blank")
                  }
                >
                  View Vault
                </Button>
                <Button
                  variant="outline"
                  className="w-full border-2 border-black uppercase text-xs bg-transparent"
                  onClick={() => window.open("https://www.freighter.app/", "_blank")}
                >
                  Get Freighter
                </Button>
              </div>
            </Card>

            {/* Network Info */}
            <Card className="border-2 border-black">
              <div className="border-b-2 border-black p-4">
                <h3 className="font-bold uppercase">Network</h3>
              </div>
              <div className="p-4 space-y-2 text-xs">
                <div>
                  <span className="font-bold">Environment:</span>
                  <br />
                  Stellar Testnet
                </div>
                <div className="border-t-2 border-black pt-2">
                  <span className="font-bold">RPC:</span>
                  <br />
                  <span className="break-all">soroban-testnet.stellar.org</span>
                </div>
                <div className="border-t-2 border-black pt-2">
                  <span className="font-bold">Explorer:</span>
                  <br />
                  <a
                    href="https://stellar.expert/explorer/testnet"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    stellar.expert
                  </a>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </main>

      {/* Footer - Rekt.news style */}
      <footer className="border-t-2 border-black mt-16">
        <div className="container mx-auto px-4 py-8">
          <div className="flex justify-between items-center text-xs">
            <div>All content copyright AI ReFIUP © 2025 · All rights reserved</div>
            <div>
              <a
                href="https://stellar.expert/explorer/testnet"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Stellar Testnet
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
