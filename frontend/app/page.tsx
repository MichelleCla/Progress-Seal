"use client";

import "@/app/polyfills";
import { useMemo, useState } from "react";
import { ethers, BrowserProvider } from "ethers";
import { useMetaMaskProvider } from "@/hooks/metamask/useMetaMaskProvider";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { useProgressSeal } from "@/hooks/useProgressSeal";

export default function Page() {
  const provider = useMetaMaskProvider();
  const [shouldConnect, setShouldConnect] = useState(false);
  const signer = useMetaMaskEthersSigner(provider, shouldConnect);

  const { instance, chainId, provider: eip1193Provider, sameChain, sameSigner, message: relayerMsg } = useFhevm({ provider });

  const storage = useMemo(
    () =>
      new GenericStringStorage({
        getItem: async (k) => Promise.resolve(localStorage.getItem(k)),
        setItem: async (k, v) => Promise.resolve(localStorage.setItem(k, v)),
      }),
    []
  );

  const readonlyProvider = useMemo(() => {
    if (!provider) return undefined;
    return new BrowserProvider(provider);
  }, [provider]);

  const ps = useProgressSeal({
    instance,
    fhevmDecryptionSignatureStorage: storage,
    chainId,
    ethersSigner: signer,
    ethersReadonlyProvider: readonlyProvider,
    sameChain,
    sameSigner,
  });

  const [score, setScore] = useState(0);

  return (
    <main className="container">
      <header className="header">
        <h1>🔐 ProgressSeal</h1>
        <p style={{ fontSize: '1.1rem', marginTop: '0.5rem', opacity: 0.9 }}>
          Secure Progress Tracking with Fully Homomorphic Encryption
        </p>
        {/* Status information display */}
        <div className="info-grid">
          <div className="info-item">
            <div className="info-label">Relayer Status</div>
            <div className="info-value">{relayerMsg || "Initializing..."}</div>
          </div>
          <div className="info-item">
            <div className="info-label">Network Chain ID</div>
            <div className="info-value">{chainId ?? "Not Connected"}</div>
          </div>
          <div className="info-item">
            <div className="info-label">Smart Contract</div>
            <div className="info-value" style={{ fontSize: '0.85rem' }}>
              {ps.contractAddress ?? "Not Deployed"}
            </div>
          </div>
        </div>
      </header>

      <section className="card">
        <h2>💼 Wallet Connection</h2>
        <p className="section-description">
          Connect your MetaMask wallet to interact with the ProgressSeal smart contract and manage your encrypted progress data.
        </p>
        <button
          onClick={() => setShouldConnect(true)}
          disabled={!provider || !!signer}
          className={signer ? "connected" : ""}
        >
          {signer ? "✓ Wallet Connected" : "Connect MetaMask Wallet"}
        </button>
        {signer && (
          <div className="wallet-status">
            <span className="status-indicator"></span>
            <span>Connected Address: {signer.address}</span>
          </div>
        )}
        {!signer && !provider && (
          <p style={{ marginTop: '1rem', color: '#e74c3c', fontWeight: 600 }}>
            ⚠️ Please install MetaMask to continue
          </p>
        )}
      </section>

      <section className="card">
        <h2>📊 Submit Encrypted Score</h2>
        <p className="section-description">
          Enter your progress score below. Your data will be encrypted using FHE (Fully Homomorphic Encryption) before being submitted to the blockchain, ensuring complete privacy.
        </p>
        <div className="input-wrapper">
          <input
            type="number"
            value={score}
            onChange={(e) => setScore(parseInt(e.target.value || "0", 10))}
            placeholder="Enter your score"
            min="0"
          />
          <button onClick={() => ps.submitScore(score)} disabled={!ps.canSubmit}>
            {ps.isSubmitting ? "⏳ Submitting..." : "🚀 Submit Score"}
          </button>
        </div>
        <div className={`status-message ${
          !ps.message ? 'empty' : 
          ps.message.includes('✅') ? 'success' : 
          ps.message.includes('❌') ? 'error' : 
          ps.message.includes('⏳') || ps.message.includes('🚀') || ps.message.includes('🔓') ? 'loading' : 
          ''
        }`}>
          {ps.message || "Ready to submit your encrypted score"}
        </div>
      </section>

      <section className="card">
        <h2>🔍 My Encrypted Data</h2>
        <p className="section-description">
          View and decrypt your encrypted progress data stored on the blockchain. All data remains encrypted until you choose to decrypt it with your private key.
        </p>
        <div className="button-group">
          <button onClick={ps.refreshHandles} disabled={!ps.canRefresh}>
            {ps.isRefreshing ? "⏳ Refreshing..." : "🔄 Refresh Data"}
          </button>
          <button onClick={ps.decryptAll} disabled={!ps.canDecrypt}>
            {ps.isDecrypting ? "⏳ Decrypting..." : "🔓 Decrypt All"}
          </button>
        </div>

        <div style={{ marginTop: '2rem' }}>
          <h3 style={{ fontSize: '1.3rem', marginBottom: '1rem', color: '#1a5d4a' }}>
            Encrypted Handles (On-Chain)
          </h3>
          <div className="data-grid">
            <div className={`data-item fade-in ${ps.handles.lastScore ? 'has-data' : ''}`}>
              <div className="data-label">Last Score Handle</div>
              <div className="data-value">
                {ps.handles.lastScore || "No data available"}
              </div>
            </div>
            <div className={`data-item fade-in ${ps.handles.progressCount ? 'has-data' : ''}`}>
              <div className="data-label">Progress Count Handle</div>
              <div className="data-value">
                {ps.handles.progressCount || "No data available"}
              </div>
            </div>
            <div className={`data-item fade-in ${ps.handles.improvement ? 'has-data' : ''}`}>
              <div className="data-label">Improvement Handle</div>
              <div className="data-value">
                {ps.handles.improvement || "No data available"}
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginTop: '2rem' }}>
          <h3 style={{ fontSize: '1.3rem', marginBottom: '1rem', color: '#1a5d4a' }}>
            Decrypted Values (Private)
          </h3>
          <div className="data-grid">
            <div className={`data-item fade-in ${ps.clear.lastScore !== undefined ? 'has-data' : ''}`}>
              <div className="data-label">Last Score</div>
              <div className={`data-value ${ps.clear.lastScore === undefined ? 'encrypted' : ''}`}>
                {ps.clear.lastScore !== undefined 
                  ? ps.clear.lastScore?.toString?.() ?? String(ps.clear.lastScore)
                  : "🔒 Encrypted"}
              </div>
            </div>
            <div className={`data-item fade-in ${ps.clear.progressCount !== undefined ? 'has-data' : ''}`}>
              <div className="data-label">Total Progress Count</div>
              <div className={`data-value ${ps.clear.progressCount === undefined ? 'encrypted' : ''}`}>
                {ps.clear.progressCount !== undefined
                  ? ps.clear.progressCount?.toString?.() ?? String(ps.clear.progressCount)
                  : "🔒 Encrypted"}
              </div>
            </div>
            <div className={`data-item fade-in ${ps.clear.improvement !== undefined ? 'has-data' : ''}`}>
              <div className="data-label">Improvement Status</div>
              <div className={`data-value ${ps.clear.improvement === undefined ? 'encrypted' : ''}`}>
                {ps.clear.improvement !== undefined
                  ? (ps.clear.improvement ? "✅ Improved" : "❌ Need to work harder")
                  : "🔒 Encrypted"}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}


