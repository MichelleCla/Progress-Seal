import { isAddress, Eip1193Provider, JsonRpcProvider } from "ethers";
import type {
  FhevmInitSDKOptions,
  FhevmInitSDKType,
  FhevmLoadSDKType,
  FhevmWindowType,
} from "./fhevmTypes";
import { isFhevmWindowType, RelayerSDKLoader } from "./RelayerSDKLoader";
import { publicKeyStorageGet, publicKeyStorageSet } from "./PublicKeyStorage";
import { FhevmInstance, FhevmInstanceConfig } from "../fhevmTypes";

export class FhevmReactError extends Error {
  code: string;
  constructor(code: string, message?: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
    this.name = "FhevmReactError";
  }
}

function throwFhevmError(
  code: string,
  message?: string,
  cause?: unknown
): never {
  throw new FhevmReactError(code, message, cause ? { cause } : undefined);
}

const isFhevmInitialized = (): boolean => {
  if (!isFhevmWindowType(window, console.log)) {
    return false;
  }
  return (window as unknown as FhevmWindowType).relayerSDK.__initialized__ === true;
};

const fhevmLoadSDK: FhevmLoadSDKType = () => {
  const loader = new RelayerSDKLoader({ trace: console.log });
  return loader.load();
};

const fhevmInitSDK: FhevmInitSDKType = async (
  options?: FhevmInitSDKOptions
) => {
  if (!isFhevmWindowType(window, console.log)) {
    throw new Error("window.relayerSDK is not available");
  }
  const result = await (window as unknown as FhevmWindowType).relayerSDK.initSDK(options);
  (window as unknown as FhevmWindowType).relayerSDK.__initialized__ = result;
  if (!result) {
    throw new Error("window.relayerSDK.initSDK failed.");
  }
  return true;
};

function checkIsAddress(a: unknown): a is `0x${string}` {
  if (typeof a !== "string") {
    return false;
  }
  if (!isAddress(a)) {
    return false;
  }
  return true;
}

export class FhevmAbortError extends Error {
  constructor(message = "FHEVM operation was cancelled") {
    super(message);
    this.name = "FhevmAbortError";
  }
}

type FhevmRelayerStatusType =
  | "sdk-loading"
  | "sdk-loaded"
  | "sdk-initializing"
  | "sdk-initialized"
  | "creating"
  | "ready";

async function getChainId(
  providerOrUrl: Eip1193Provider | string
): Promise<number> {
  if (typeof providerOrUrl === "string") {
    const provider = new JsonRpcProvider(providerOrUrl);
    return Number((await provider.getNetwork()).chainId);
  }
  const chainId = await providerOrUrl.request({ method: "eth_chainId" });
  return Number.parseInt(chainId as string, 16);
}

async function getWeb3Client(rpcUrl: string) {
  const rpc = new JsonRpcProvider(rpcUrl);
  try {
    const version = await rpc.send("web3_clientVersion", []);
    return version;
  } catch (e) {
    throwFhevmError(
      "WEB3_CLIENTVERSION_ERROR",
      `The URL ${rpcUrl} is not a Web3 node or is not reachable. Please check the endpoint.`,
      e
    );
  } finally {
    rpc.destroy();
  }
}

async function tryFetchFHEVMHardhatNodeRelayerMetadata(rpcUrl: string): Promise<
  | {
      ACLAddress: `0x${string}`;
      InputVerifierAddress: `0x${string}`;
      KMSVerifierAddress: `0x${string}`;
    }
  | undefined
> {
  const version = await getWeb3Client(rpcUrl);
  if (
    typeof version !== "string" ||
    !version.toLowerCase().includes("hardhat")
  ) {
    return undefined;
  }
  try {
    const metadata = await getFHEVMRelayerMetadata(rpcUrl);
    if (!metadata || typeof metadata !== "object") {
      return undefined;
    }
    if (!("ACLAddress" in metadata && typeof (metadata as any).ACLAddress === "string" && (metadata as any).ACLAddress.startsWith("0x"))) {
      return undefined;
    }
    if (!("InputVerifierAddress" in metadata && typeof (metadata as any).InputVerifierAddress === "string" && (metadata as any).InputVerifierAddress.startsWith("0x"))) {
      return undefined;
    }
    if (!("KMSVerifierAddress" in metadata && typeof (metadata as any).KMSVerifierAddress === "string" && (metadata as any).KMSVerifierAddress.startsWith("0x"))) {
      return undefined;
    }
    return metadata as any;
  } catch {
    return undefined;
  }
}

async function getFHEVMRelayerMetadata(rpcUrl: string) {
  const rpc = new JsonRpcProvider(rpcUrl);
  try {
    const version = await rpc.send("fhevm_relayer_metadata", []);
    return version;
  } catch (e) {
    throwFhevmError(
      "FHEVM_RELAYER_METADATA_ERROR",
      `The URL ${rpcUrl} is not a FHEVM Hardhat node or is not reachable. Please check the endpoint.`,
      e
    );
  } finally {
    rpc.destroy();
  }
}

type MockResolveResult = { isMock: true; chainId: number; rpcUrl: string };
type GenericResolveResult = { isMock: false; chainId: number; rpcUrl?: string };
type ResolveResult = MockResolveResult | GenericResolveResult;

async function resolve(
  providerOrUrl: Eip1193Provider | string,
  mockChains?: Record<number, string>
): Promise<ResolveResult> {
  const chainId = await getChainId(providerOrUrl);
  let rpcUrl = typeof providerOrUrl === "string" ? providerOrUrl : undefined;

  const _mockChains: Record<number, string> = {
    31337: "http://localhost:8545",
    ...(mockChains ?? {}),
  };

  if (Object.hasOwn(_mockChains, chainId)) {
    if (!rpcUrl) {
      rpcUrl = _mockChains[chainId];
    }

    return { isMock: true, chainId, rpcUrl };
  }

  return { isMock: false, chainId, rpcUrl };
}

function getEnvRpcUrlForChain(chainId: number | undefined): string | undefined {
  if (!chainId) return undefined;
  try {
    if (chainId === 11155111) {
      // NEXT_PUBLIC_* will be inlined by Next.js at build time
      const fromEnv = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL;
      if (fromEnv && typeof fromEnv === "string" && fromEnv.length > 0) {
        return fromEnv;
      }
      // Optional runtime override via globalThis for debugging
      const fromGlobal = (globalThis as any).NEXT_PUBLIC_SEPOLIA_RPC_URL;
      if (fromGlobal && typeof fromGlobal === "string" && fromGlobal.length > 0) {
        return fromGlobal;
      }
    }
  } catch {}
  return undefined;
}

function isUint8Array(value: unknown): value is Uint8Array {
  return typeof value === "object" && value instanceof Uint8Array;
}

function tryDecodeBase64ToUint8Array(value: string): Uint8Array | undefined {
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return undefined;
  }
}

function coerceToUint8Array(value: unknown): Uint8Array | undefined {
  if (!value) return undefined;
  if (isUint8Array(value)) return value;
  if (typeof value === "string") {
    if (value.length === 0) return undefined;
    // assume base64-encoded string in storage
    const decoded = tryDecodeBase64ToUint8Array(value);
    return decoded;
  }
  if (Array.isArray(value)) {
    try {
      return new Uint8Array(value as number[]);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function encodeUint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

// Create FHEVM instance with relayer SDK integration
export const createFhevmInstance = async (parameters: {
  provider: Eip1193Provider | string;
  mockChains?: Record<number, string>;
  signal: AbortSignal;
  onStatusChange?: (status: FhevmRelayerStatusType) => void;
}): Promise<FhevmInstance> => {
  const throwIfAborted = () => {
    if (signal.aborted) throw new FhevmAbortError();
  };

  const notify = (status: FhevmRelayerStatusType) => {
    if (onStatusChange) onStatusChange(status);
  };

  const {
    signal,
    onStatusChange,
    provider: providerOrUrl,
    mockChains,
  } = parameters;

  const { isMock, rpcUrl: resolvedRpcUrl, chainId } = await resolve(providerOrUrl, mockChains);
  let effectiveRpcUrl = resolvedRpcUrl;
  if (!isMock && !effectiveRpcUrl) {
    effectiveRpcUrl = getEnvRpcUrlForChain(chainId);
  }

  // If we have an explicit RPC URL, verify it's a valid Web3 endpoint to avoid hanging later
  if (effectiveRpcUrl) {
    await getWeb3Client(effectiveRpcUrl);
  }

  if (isMock) {
    const fhevmRelayerMetadata =
      await tryFetchFHEVMHardhatNodeRelayerMetadata(resolvedRpcUrl!);

    if (fhevmRelayerMetadata) {
      notify("creating");
      const fhevmMock = await import("./mock/fhevmMock");
      const mockInstance = await (fhevmMock as any).fhevmMockCreateInstance({
        rpcUrl: resolvedRpcUrl,
        chainId,
        metadata: fhevmRelayerMetadata,
      });

      throwIfAborted();

      return mockInstance;
    }
  }

  throwIfAborted();

  if (!isFhevmWindowType(window, console.log)) {
    notify("sdk-loading");
    await fhevmLoadSDK();
    throwIfAborted();
    notify("sdk-loaded");
  }

  if (!isFhevmInitialized()) {
    notify("sdk-initializing");
    await fhevmInitSDK();
    throwIfAborted();
    notify("sdk-initialized");
  }

  const relayerSDK = (window as unknown as FhevmWindowType).relayerSDK;

  const aclAddress = (relayerSDK as any).ZamaEthereumConfig.aclContractAddress as `0x${string}`;
  if (!checkIsAddress(aclAddress)) {
    throw new Error(`Invalid address: ${aclAddress}`);
  }

  const pub = await publicKeyStorageGet(aclAddress);
  throwIfAborted();

  const maybePublicKey = coerceToUint8Array((pub as any).publicKey);
  const maybePublicParams = coerceToUint8Array((pub as any).publicParams);

  const config: FhevmInstanceConfig = {
    ...(relayerSDK as any).ZamaEthereumConfig,
    // Prefer explicit RPC URL if available; otherwise fall back to provider
    network: effectiveRpcUrl ?? providerOrUrl,
    ...(maybePublicKey ? { publicKey: maybePublicKey } : {}),
    ...(maybePublicParams ? { publicParams: maybePublicParams } : {}),
  } as any;

  notify("creating");

  // Add a timeout guard to avoid indefinite waiting in UI
  const createWithTimeout = <T>(p: Promise<T>, ms: number) =>
    new Promise<T>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("RELAYER_CREATE_TIMEOUT")), ms);
      p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
    });

  const instance = await createWithTimeout<FhevmInstance>((relayerSDK as any).createInstance(config), 20000);

  const rawPk = (instance as any).getPublicKey?.();
  const pkValue = rawPk && typeof rawPk === "object" && "publicKey" in rawPk ? (rawPk as any).publicKey : rawPk;
  const freshPublicKey = coerceToUint8Array(pkValue);
  const freshPublicParams = coerceToUint8Array((instance as any).getPublicParams?.(2048));
  if (freshPublicKey && freshPublicParams) {
    await publicKeyStorageSet(
      aclAddress,
      encodeUint8ArrayToBase64(freshPublicKey),
      encodeUint8ArrayToBase64(freshPublicParams)
    );
  }

  throwIfAborted();

  notify("ready");
  return instance;
};


