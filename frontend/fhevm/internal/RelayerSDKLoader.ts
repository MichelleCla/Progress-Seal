export type FhevmWindowType = Window & {
  relayerSDK: {
    __initialized__?: boolean;
    initSDK: (options?: unknown) => Promise<boolean>;
    createInstance: (config: unknown) => Promise<any>;
    ZamaEthereumConfig: Record<string, unknown> & { aclContractAddress: `0x${string}` };
  };
};

export function isFhevmWindowType(
  w: unknown,
  trace?: (msg: string) => void
): w is FhevmWindowType {
  if (!w || typeof w !== "object") return false;
  if (!("relayerSDK" in (w as any))) return false;
  if (trace) trace("window.relayerSDK is available");
  return true;
}

export class RelayerSDKLoader {
  #trace?: (msg: string) => void;
  constructor(parameters?: { trace?: (msg: string) => void }) {
    this.#trace = parameters?.trace;
  }
  async load(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    if ((window as any).relayerSDK) return true;
    this.#trace?.("load relayer sdk (UMD)");

    // Ensure Node-style global exists before loading UMD bundle that may rely on it
    if (typeof (globalThis as any).global === "undefined") {
      (globalThis as any).global = globalThis;
    }

    const { SDK_CDN_URL, SDK_LOCAL_URL } = await import("./constants");

    const loadScript = (src: string) =>
      new Promise<void>((resolve, reject) => {
        const s = document.createElement("script");
        s.async = true;
        s.type = "text/javascript";
        s.src = src;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error(`Failed to load ${src}`));
        document.head.appendChild(s);
      });

    try {
      await loadScript(SDK_CDN_URL);
    } catch {
      this.#trace?.("cdn load failed, trying local fallback");
      await loadScript(SDK_LOCAL_URL);
    }

    const candidate =
      (window as any).relayerSDK ?? (globalThis as any).relayerSDK;
    if (candidate) {
      (window as any).relayerSDK = candidate;
      this.#trace?.("relayer sdk attached to window");
      return true;
    }

    this.#trace?.("relayer sdk not found after loading scripts");
    return false;
  }
}


