"use client";
import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { CONTRACT_ADDRESSES, RWA_TOKEN_ABI, BSC_TESTNET } from "./config";

export default function Home() {
  const [account, setAccount] = useState("");
  const [contract, setContract] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [tokenInfo, setTokenInfo] = useState(null);
  const [userInfo, setUserInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [log, setLog] = useState([]);

  const [mintTo, setMintTo] = useState("");
  const [mintAmount, setMintAmount] = useState("");
  const [whitelistAddr, setWhitelistAddr] = useState("");
  const [freezeAddr, setFreezeAddr] = useState("");
  const [reserveAmount, setReserveAmount] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [redeemAmount, setRedeemAmount] = useState("");
  const [ftFrom, setFtFrom] = useState("");
  const [ftTo, setFtTo] = useState("");
  const [ftAmount, setFtAmount] = useState("");

  const addLog = (msg, type = "info") => {
    setLog((prev) => [
      { msg, type, time: new Date().toLocaleTimeString() },
      ...prev.slice(0, 19),
    ]);
  };

  const connectWallet = async () => {
    try {
      if (!window.ethereum) return alert("Install MetaMask!");
      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: "0x61" }],
        });
      } catch (switchError) {
        if (switchError.code === 4902) {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [BSC_TESTNET],
          });
        }
      }
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const ct = new ethers.Contract(CONTRACT_ADDRESSES.RWAToken, RWA_TOKEN_ABI, signer);
      setAccount(accounts[0]);
      setContract(ct);
      addLog("Wallet connected: " + accounts[0].slice(0, 10) + "...", "success");
    } catch (e) {
      addLog("Connect failed: " + e.message, "error");
    }
  };

  const fetchData = useCallback(async () => {
    if (!contract || !account) return;
    try {
      const info = await contract.getTokenInfo();
      setTokenInfo({
        assetType: info[0],
        assetURI: info[1],
        totalSupply: ethers.formatEther(info[2]),
        totalReserve: ethers.formatEther(info[3]),
        totalRedemptions: ethers.formatEther(info[4]),
        totalWhitelisted: info[5].toString(),
        assetPrice: (Number(info[6]) / 1e8).toFixed(2),
        paused: info[7],
      });
      const user = await contract.getUserInfo(account);
      setUserInfo({
        isWhitelisted: user[0],
        isFrozen: user[1],
        balance: ethers.formatEther(user[2]),
      });
      const owner = await contract.owner();
      setIsOwner(owner.toLowerCase() === account.toLowerCase());
    } catch (e) {
      addLog("Fetch error: " + e.message, "error");
    }
  }, [contract, account]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [fetchData]);

  useEffect(() => {
    if (!window.ethereum) return;
    window.ethereum.on("accountsChanged", () => window.location.reload());
    window.ethereum.on("chainChanged", () => window.location.reload());
  }, []);

  const txAction = async (label, fn) => {
    setLoading(true);
    try {
      const tx = await fn();
      addLog(`${label}: submitted...`, "info");
      await tx.wait();
      addLog(`${label}: confirmed ✅`, "success");
      await fetchData();
    } catch (e) {
      addLog(`${label} failed: ` + (e.reason || e.message), "error");
    }
    setLoading(false);
  };

  return (
    <main className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-6xl mx-auto">

        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-yellow-400">🏅 RWA Gold Token</h1>
            <p className="text-gray-400 text-sm mt-1">Real World Asset Tokenization · BSC Testnet</p>
          </div>
          {!account ? (
            <button onClick={connectWallet} className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold px-6 py-2 rounded-lg transition">
              Connect Wallet
            </button>
          ) : (
            <div className="text-right">
              <p className="text-green-400 text-sm">● Connected</p>
              <p className="text-gray-300 text-xs font-mono">{account.slice(0, 6)}...{account.slice(-4)}</p>
              {isOwner && <span className="text-xs bg-yellow-500 text-black px-2 py-0.5 rounded font-bold">ADMIN</span>}
            </div>
          )}
        </div>

        {tokenInfo && (
          <div className={`mb-6 px-4 py-2 rounded-lg text-sm font-medium ${tokenInfo.paused ? "bg-red-900 border border-red-600 text-red-300" : "bg-green-900 border border-green-600 text-green-300"}`}>
            {tokenInfo.paused ? "⏸ Contract is PAUSED — all transfers blocked" : "✅ Contract is ACTIVE — all systems operational"}
          </div>
        )}

        {tokenInfo && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {[
              { label: "Gold Price", value: "$" + tokenInfo.assetPrice, sub: "XAU/USD (mock oracle)" },
              { label: "Total Supply", value: Number(tokenInfo.totalSupply).toLocaleString(), sub: "RWAG tokens minted" },
              { label: "Reserve Limit", value: Number(tokenInfo.totalReserve).toLocaleString(), sub: "max mintable tokens" },
              { label: "KYC Verified", value: tokenInfo.totalWhitelisted, sub: "whitelisted wallets" },
            ].map((s) => (
              <div key={s.label} className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <p className="text-gray-400 text-xs uppercase tracking-wide">{s.label}</p>
                <p className="text-2xl font-bold text-yellow-400 mt-1">{s.value}</p>
                <p className="text-gray-500 text-xs mt-1">{s.sub}</p>
              </div>
            ))}
          </div>
        )}

        {!account && (
          <div className="text-center py-20 text-gray-500">
            <p className="text-4xl mb-4">🔗</p>
            <p className="text-lg">Connect your wallet to get started</p>
            <p className="text-sm mt-2">Make sure MetaMask is on BSC Testnet</p>
          </div>
        )}

        {account && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">

            {userInfo && (
              <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <h2 className="text-lg font-bold mb-4 text-white">💼 My Portfolio</h2>
                <div className="bg-gray-900 rounded-lg p-4 mb-4">
                  <p className="text-gray-400 text-xs mb-1">RWAG Balance</p>
                  <p className="text-3xl font-bold text-yellow-400">{Number(userInfo.balance).toLocaleString()}</p>
                  <p className="text-gray-500 text-xs mt-1">RWA Gold Tokens</p>
                </div>
                <div className="space-y-2 mb-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">KYC Status</span>
                    <span className={userInfo.isWhitelisted ? "text-green-400" : "text-red-400"}>
                      {userInfo.isWhitelisted ? "✅ Verified" : "❌ Not Verified"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Account Status</span>
                    <span className={userInfo.isFrozen ? "text-red-400" : "text-green-400"}>
                      {userInfo.isFrozen ? "🔒 Frozen" : "✅ Active"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Role</span>
                    <span className="text-yellow-400">{isOwner ? "🛡 Admin" : "👤 Investor"}</span>
                  </div>
                </div>

                <div className="border-t border-gray-700 pt-4 mb-4">
                  <p className="text-xs text-gray-400 mb-2 font-medium">Transfer RWAG</p>
                  <input value={transferTo} onChange={(e) => setTransferTo(e.target.value)}
                    placeholder="Recipient address (must be KYC verified)"
                    className="w-full bg-gray-700 rounded px-3 py-2 text-sm mb-2 outline-none focus:ring-1 focus:ring-yellow-500" />
                  <div className="flex gap-2">
                    <input value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)}
                      placeholder="Amount"
                      className="flex-1 bg-gray-700 rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-yellow-500" />
                    <button disabled={loading}
                      onClick={() => txAction("Transfer", () => contract.transfer(transferTo, ethers.parseEther(transferAmount || "0")))}
                      className="bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded text-sm font-bold disabled:opacity-50 transition">
                      Send
                    </button>
                  </div>
                </div>

                <div className="border-t border-gray-700 pt-4">
                  <p className="text-xs text-gray-400 mb-2 font-medium">Redeem Tokens → Real Gold</p>
                  <div className="flex gap-2">
                    <input value={redeemAmount} onChange={(e) => setRedeemAmount(e.target.value)}
                      placeholder="Amount to redeem"
                      className="flex-1 bg-gray-700 rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-red-500" />
                    <button disabled={loading}
                      onClick={() => txAction("Redeem", () => contract.redeem(ethers.parseEther(redeemAmount || "0")))}
                      className="bg-red-700 hover:bg-red-600 px-4 py-2 rounded text-sm font-bold disabled:opacity-50 transition">
                      Redeem
                    </button>
                  </div>
                  <p className="text-gray-600 text-xs mt-1">Tokens burned · Admin releases physical gold off-chain</p>
                </div>
              </div>
            )}

            {isOwner && (
              <div className="bg-gray-800 rounded-xl p-6 border border-yellow-800">
                <h2 className="text-lg font-bold mb-4 text-yellow-400">⚙️ Admin Panel</h2>

                <div className="mb-4">
                  <p className="text-xs text-gray-400 mb-1 font-medium uppercase tracking-wide">Mint Tokens</p>
                  <input value={mintTo} onChange={(e) => setMintTo(e.target.value)}
                    placeholder="Recipient address"
                    className="w-full bg-gray-700 rounded px-3 py-2 text-sm mb-2 outline-none focus:ring-1 focus:ring-green-500" />
                  <div className="flex gap-2">
                    <input value={mintAmount} onChange={(e) => setMintAmount(e.target.value)}
                      placeholder="Amount (RWAG)"
                      className="flex-1 bg-gray-700 rounded px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-green-500" />
                    <button disabled={loading}
                      onClick={() => txAction("Mint", () => contract.mint(mintTo, ethers.parseEther(mintAmount || "0")))}
                      className="bg-green-600 hover:bg-green-500 px-4 py-2 rounded text-sm font-bold disabled:opacity-50 transition">
                      Mint
                    </button>
                  </div>
                </div>

                <div className="mb-4">
                  <p className="text-xs text-gray-400 mb-1 font-medium uppercase tracking-wide">KYC Whitelist</p>
                  <div className="flex gap-2">
                    <input value={whitelistAddr} onChange={(e) => setWhitelistAddr(e.target.value)}
                      placeholder="Wallet address"
                      className="flex-1 bg-gray-700 rounded px-3 py-2 text-sm outline-none" />
                    <button disabled={loading}
                      onClick={() => txAction("Whitelist Add", () => contract.addToWhitelist(whitelistAddr))}
                      className="bg-green-700 hover:bg-green-600 px-3 py-2 rounded text-sm font-bold disabled:opacity-50">
                      Add
                    </button>
                    <button disabled={loading}
                      onClick={() => txAction("Whitelist Remove", () => contract.removeFromWhitelist(whitelistAddr))}
                      className="bg-red-700 hover:bg-red-600 px-3 py-2 rounded text-sm font-bold disabled:opacity-50">
                      Remove
                    </button>
                  </div>
                </div>

                <div className="mb-4">
                  <p className="text-xs text-gray-400 mb-1 font-medium uppercase tracking-wide">Freeze / Unfreeze</p>
                  <div className="flex gap-2">
                    <input value={freezeAddr} onChange={(e) => setFreezeAddr(e.target.value)}
                      placeholder="Wallet address"
                      className="flex-1 bg-gray-700 rounded px-3 py-2 text-sm outline-none" />
                    <button disabled={loading}
                      onClick={() => txAction("Freeze", () => contract.freezeAccount(freezeAddr))}
                      className="bg-orange-600 hover:bg-orange-500 px-3 py-2 rounded text-sm font-bold disabled:opacity-50">
                      Freeze
                    </button>
                    <button disabled={loading}
                      onClick={() => txAction("Unfreeze", () => contract.unfreezeAccount(freezeAddr))}
                      className="bg-blue-700 hover:bg-blue-600 px-3 py-2 rounded text-sm font-bold disabled:opacity-50">
                      Unfreeze
                    </button>
                  </div>
                </div>

                <div className="mb-4">
                  <p className="text-xs text-gray-400 mb-1 font-medium uppercase tracking-wide">Forced Transfer</p>
                  <input value={ftFrom} onChange={(e) => setFtFrom(e.target.value)}
                    placeholder="From address"
                    className="w-full bg-gray-700 rounded px-3 py-2 text-sm mb-2 outline-none" />
                  <input value={ftTo} onChange={(e) => setFtTo(e.target.value)}
                    placeholder="To address"
                    className="w-full bg-gray-700 rounded px-3 py-2 text-sm mb-2 outline-none" />
                  <div className="flex gap-2">
                    <input value={ftAmount} onChange={(e) => setFtAmount(e.target.value)}
                      placeholder="Amount"
                      className="flex-1 bg-gray-700 rounded px-3 py-2 text-sm outline-none" />
                    <button disabled={loading}
                      onClick={() => txAction("Forced Transfer", () => contract.forcedTransfer(ftFrom, ftTo, ethers.parseEther(ftAmount || "0")))}
                      className="bg-red-800 hover:bg-red-700 px-3 py-2 rounded text-sm font-bold disabled:opacity-50">
                      Execute
                    </button>
                  </div>
                </div>

                <div className="mb-4">
                  <p className="text-xs text-gray-400 mb-1 font-medium uppercase tracking-wide">Update Reserve</p>
                  <div className="flex gap-2">
                    <input value={reserveAmount} onChange={(e) => setReserveAmount(e.target.value)}
                      placeholder="New reserve amount"
                      className="flex-1 bg-gray-700 rounded px-3 py-2 text-sm outline-none" />
                    <button disabled={loading}
                      onClick={() => txAction("Update Reserve", () => contract.updateReserve(ethers.parseEther(reserveAmount || "0")))}
                      className="bg-purple-600 hover:bg-purple-500 px-4 py-2 rounded text-sm font-bold disabled:opacity-50">
                      Update
                    </button>
                  </div>
                </div>

                <div className="flex gap-2 pt-2 border-t border-gray-700">
                  <button disabled={loading}
                    onClick={() => txAction("Pause", () => contract.pause())}
                    className="flex-1 bg-red-900 hover:bg-red-800 py-2 rounded text-sm font-bold disabled:opacity-50">
                    ⏸ Pause Contract
                  </button>
                  <button disabled={loading}
                    onClick={() => txAction("Unpause", () => contract.unpause())}
                    className="flex-1 bg-green-900 hover:bg-green-800 py-2 rounded text-sm font-bold disabled:opacity-50">
                    ▶ Unpause
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
          <h2 className="text-lg font-bold mb-4">📋 Activity Log</h2>
          {log.length === 0 ? (
            <p className="text-gray-500 text-sm">No activity yet. Connect wallet to start.</p>
          ) : (
            <div className="space-y-2">
              {log.map((l, i) => (
                <div key={i} className="flex gap-3 text-sm font-mono">
                  <span className="text-gray-600 text-xs w-20 shrink-0">{l.time}</span>
                  <span className={l.type === "success" ? "text-green-400" : l.type === "error" ? "text-red-400" : "text-gray-300"}>
                    {l.msg}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 text-center text-gray-600 text-xs space-y-1">
          <p>RWA Gold Token (RWAG) · BSC Testnet · 1 RWAG = 1 gram of gold</p>
          <p className="font-mono">RWAToken: {CONTRACT_ADDRESSES.RWAToken}</p>
          <p className="font-mono">MockPriceFeed: {CONTRACT_ADDRESSES.MockPriceFeed}</p>
          <a href={`https://testnet.bscscan.com/address/${CONTRACT_ADDRESSES.RWAToken}`} target="_blank" rel="noreferrer" className="text-yellow-700 hover:text-yellow-500 underline">View on BSCScan ↗</a>
        </div>

      </div>
    </main>
  );
}