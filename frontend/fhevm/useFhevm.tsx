"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrowserProvider, Eip1193Provider, ethers } from "ethers";
import { createFhevmInstance } from "./internal/fhevm";
import type { FhevmInstance } from "./fhevmTypes";

// FHEVM hook for managing encrypted computation instances

export const useFhevm = (parameters?: {
  provider?: Eip1193Provider | string;
  mockChains?: Record<number, string>;
}) => {
  const [instance, setInstance] = useState<FhevmInstance | undefined>(undefined);
  const [chainId, setChainId] = useState<number | undefined>(undefined);
  const [message, setMessage] = useState<string>("");
  const [provider, setProvider] = useState<Eip1193Provider | undefined>(
    undefined
  );

  const abortControllerRef = useRef<AbortController | undefined>(undefined);

  const { provider: providerOrUrl, mockChains } = parameters || {};

  const init = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      let p: Eip1193Provider | string | undefined = providerOrUrl;
      if (!p && typeof window !== "undefined" && (window as any).ethereum) {
        p = (window as any).ethereum as Eip1193Provider;
      }
      if (!p) {
        setMessage("No provider available");
        return;
      }

      // Set chainId early as soon as a provider is available (even before FHEVM instance)
      if (typeof p !== "string") {
        try {
          const cid = await p.request({ method: "eth_chainId" });
          setChainId(Number.parseInt(cid as string, 16));
          setProvider(p);
        } catch {
          // ignore here; FHEVM flow may still set it later
        }
      }

      const instance = await createFhevmInstance({
        provider: p,
        mockChains,
        signal: controller.signal,
        onStatusChange: setMessage,
      });

      setInstance(instance);
      // Reconfirm chainId from provider (no-op if already set)
      if (typeof p !== "string") {
        try {
          const cid = await p.request({ method: "eth_chainId" });
          setChainId(Number.parseInt(cid as string, 16));
          setProvider(p);
        } catch {}
      }
    } catch (e) {
      if ((e as Error).name === "FhevmAbortError") return;
      setMessage((e as Error).message);
    }
  }, [providerOrUrl, mockChains]);

  useEffect(() => {
    init();
    return () => abortControllerRef.current?.abort();
  }, [init]);

  const sameChain = useRef<(cid: number | undefined) => boolean>(() => true);
  sameChain.current = (cid: number | undefined) => cid === chainId;

  const sameSigner = useRef<
    (signer: ethers.JsonRpcSigner | undefined) => boolean
  >(() => true);
  sameSigner.current = (signer: ethers.JsonRpcSigner | undefined) => !!signer;

  return { instance, chainId, message, provider, sameChain, sameSigner } as const;
};


