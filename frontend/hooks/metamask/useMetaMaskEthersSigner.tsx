"use client";

import { useEffect, useMemo, useState } from "react";
import { BrowserProvider, ethers } from "ethers";

export const useMetaMaskEthersSigner = (
  provider: any | undefined,
  shouldConnect?: boolean
) => {
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | undefined>(
    undefined
  );

  useEffect(() => {
    let mounted = true;
    async function run() {
      if (!provider || !shouldConnect) {
        setSigner(undefined);
        return;
      }
      const bp = new BrowserProvider(provider);
      await bp.send("eth_requestAccounts", []);
      const s = await bp.getSigner();
      if (mounted) setSigner(s);
    }
    run();
    return () => {
      mounted = false;
    };
  }, [provider, shouldConnect]);

  return signer;
};


