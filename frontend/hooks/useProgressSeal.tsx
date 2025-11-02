"use client";

import { ethers } from "ethers";
import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { ProgressSealABI } from "@/abi/ProgressSealABI";
import { ProgressSealAddresses } from "@/abi/ProgressSealAddresses";

export type ClearValueType = { handle: string; clear: string | bigint | boolean };

type ProgressSealInfoType = {
  abi: typeof ProgressSealABI.abi;
  address?: `0x${string}`;
  chainId?: number;
  chainName?: string;
};

function getProgressSealByChainId(chainId: number | undefined): ProgressSealInfoType {
  if (!chainId) {
    return { abi: ProgressSealABI.abi };
  }
  const entry = ProgressSealAddresses[chainId.toString() as keyof typeof ProgressSealAddresses];
  const address = entry?.address as `0x${string}` | undefined;
  if (!address || address === ethers.ZeroAddress) {
    return { abi: ProgressSealABI.abi, chainId };
  }
  return {
    address,
    chainId: entry?.chainId ?? chainId,
    chainName: entry?.chainName,
    abi: ProgressSealABI.abi,
  };
}

export const useProgressSeal = (parameters: {
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: RefObject<(chainId: number | undefined) => boolean>;
  sameSigner: RefObject<(ethersSigner: ethers.JsonRpcSigner | undefined) => boolean>;
}) => {
  const {
    instance,
    fhevmDecryptionSignatureStorage,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  } = parameters;

  const [lastScoreHandle, setLastScoreHandle] = useState<string | undefined>(undefined);
  const [progressCountHandle, setProgressCountHandle] = useState<string | undefined>(undefined);
  const [improvementHandle, setImprovementHandle] = useState<string | undefined>(undefined);

  const [clearLastScore, setClearLastScore] = useState<ClearValueType | undefined>(undefined);
  const [clearProgressCount, setClearProgressCount] = useState<ClearValueType | undefined>(undefined);
  const [clearImprovement, setClearImprovement] = useState<ClearValueType | undefined>(undefined);

  const [message, setMessage] = useState<string>("");
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);

  const psRef = useRef<ProgressSealInfoType | undefined>(undefined);
  const isRefreshingRef = useRef<boolean>(isRefreshing);
  const isSubmittingRef = useRef<boolean>(isSubmitting);
  const isDecryptingRef = useRef<boolean>(isDecrypting);

  const ps = useMemo(() => {
    const c = getProgressSealByChainId(chainId);
    psRef.current = c;
    return c;
  }, [chainId]);

  const isDeployed = useMemo(() => {
    if (!ps) return undefined;
    return Boolean(ps.address) && ps.address !== ethers.ZeroAddress;
  }, [ps]);

  const canRefresh = useMemo(() => {
    return ps.address && (ethersReadonlyProvider || ethersSigner) && !isRefreshing;
  }, [ps.address, ethersReadonlyProvider, ethersSigner, isRefreshing]);

  const refreshHandles = useCallback(() => {
    if (isRefreshingRef.current) return;
    if (!psRef.current?.address || !(ethersReadonlyProvider || ethersSigner)) {
      setLastScoreHandle(undefined);
      setProgressCountHandle(undefined);
      setImprovementHandle(undefined);
      return;
    }

    isRefreshingRef.current = true;
    setIsRefreshing(true);

    const addr = psRef.current.address;
    const runner: ethers.ContractRunner = (ethersSigner as any) || (ethersReadonlyProvider as any);
    const contract = new ethers.Contract(addr!, psRef.current.abi, runner);
    const fromOverride = ethersSigner ? { from: (ethersSigner as any).address } : {};

    Promise.all([
      (contract as any).getMyLastScore(fromOverride),
      (contract as any).getMyProgressCount(fromOverride),
      (contract as any).getMyLastImprovement(fromOverride),
    ])
      .then(([s, c, i]) => {
        if (addr === psRef.current?.address) {
          setLastScoreHandle(s);
          setProgressCountHandle(c);
          setImprovementHandle(i);
        }
      })
      .finally(() => {
        isRefreshingRef.current = false;
        setIsRefreshing(false);
      });
  }, [ethersReadonlyProvider, ethersSigner]);

  useEffect(() => {
    refreshHandles();
  }, [refreshHandles]);

  const isDecrypted = useMemo(() => {
    return (
      lastScoreHandle && lastScoreHandle === clearLastScore?.handle &&
      progressCountHandle && progressCountHandle === clearProgressCount?.handle &&
      improvementHandle && improvementHandle === clearImprovement?.handle
    );
  }, [lastScoreHandle, progressCountHandle, improvementHandle, clearLastScore, clearProgressCount, clearImprovement]);

  const canDecrypt = useMemo(() => {
    return (
      ps.address && instance && ethersSigner && !isRefreshing && !isDecrypting &&
      lastScoreHandle && progressCountHandle && improvementHandle
    );
  }, [ps.address, instance, ethersSigner, isRefreshing, isDecrypting, lastScoreHandle, progressCountHandle, improvementHandle]);

  const decryptAll = useCallback(() => {
    if (isRefreshingRef.current || isDecryptingRef.current) return;
    if (!ps.address || !instance || !ethersSigner) return;
    if (!lastScoreHandle || !progressCountHandle || !improvementHandle) return;

    const thisAddr = ps.address;
    const thisSigner = ethersSigner;
    const handles = [lastScoreHandle, progressCountHandle, improvementHandle];

    isDecryptingRef.current = true;
    setIsDecrypting(true);
    setMessage("🔓 Starting decryption process...");

    const run = async () => {
      try {
        const sig = await FhevmDecryptionSignature.loadOrSign(
          instance,
          [thisAddr as `0x${string}`],
          thisSigner,
          fhevmDecryptionSignatureStorage
        );
        if (!sig) {
          setMessage("❌ Unable to create decryption signature. Please try again.");
          return;
        }
        const res = await instance.userDecrypt(
          handles.map((h) => ({ handle: h, contractAddress: thisAddr })),
          sig.privateKey,
          sig.publicKey,
          sig.signature,
          sig.contractAddresses,
          sig.userAddress,
          sig.startTimestamp,
          sig.durationDays
        );

        // Coerce SDK results to a string-keyed map to safely index by handle strings
        const resultMap: Record<string, string | bigint | boolean> =
          res as unknown as Record<string, string | bigint | boolean>;

        setClearLastScore({ handle: lastScoreHandle, clear: resultMap[lastScoreHandle] });
        setClearProgressCount({ handle: progressCountHandle, clear: resultMap[progressCountHandle] });
        setClearImprovement({ handle: improvementHandle, clear: resultMap[improvementHandle] });
        setMessage("✅ Decryption completed successfully! Your private data is now visible.");
      } finally {
        isDecryptingRef.current = false;
        setIsDecrypting(false);
      }
    };
    run();
  }, [ps.address, instance, ethersSigner, fhevmDecryptionSignatureStorage, lastScoreHandle, progressCountHandle, improvementHandle]);

  const canSubmit = useMemo(() => {
    return ps.address && instance && ethersSigner && !isSubmitting && !isRefreshing;
  }, [ps.address, instance, ethersSigner, isSubmitting, isRefreshing]);

  const submitScore = useCallback((value: number) => {
    if (isRefreshingRef.current || isSubmittingRef.current) return;
    if (!ps.address || !instance || !ethersSigner) return;

    const addr = ps.address;
    const signer = ethersSigner;
    const contract = new ethers.Contract(addr!, ps.abi, signer);
    const abs = Math.max(0, Math.floor(value));

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setMessage("🚀 Encrypting and submitting your score to the blockchain...");

    const run = async () => {
      try {
        await new Promise((r) => setTimeout(r, 80));
        const input = instance.createEncryptedInput(addr!, signer.address);
        input.add32(abs);
        const enc = await input.encrypt();
        const tx: ethers.TransactionResponse = await contract.submitScore(
          enc.handles[0],
          enc.inputProof
        );
        const receipt = await tx.wait();
        setMessage(`✅ Score submitted successfully! Transaction confirmed with status ${receipt?.status}`);
        refreshHandles();
      } catch (e) {
        setMessage("❌ Submission failed. Please check your wallet and try again.");
      } finally {
        isSubmittingRef.current = false;
        setIsSubmitting(false);
      }
    };
    run();
  }, [ps.address, ps.abi, instance, ethersSigner, refreshHandles]);

  return {
    contractAddress: ps.address,
    message,
    isDeployed,
    isRefreshing,
    isSubmitting,
    isDecrypting,
    canRefresh,
    canDecrypt,
    canSubmit,
    refreshHandles,
    decryptAll,
    submitScore,
    handles: {
      lastScore: lastScoreHandle,
      progressCount: progressCountHandle,
      improvement: improvementHandle,
    },
    clear: {
      lastScore: clearLastScore?.clear,
      progressCount: clearProgressCount?.clear,
      improvement: clearImprovement?.clear,
    },
  } as const;
};


