import type { FhevmInstance as FhevmInstanceBundle, HandleContractPair } from "@zama-fhe/relayer-sdk/bundle";
import type { FhevmInstanceConfig } from "@zama-fhe/relayer-sdk/web";

export type FhevmInstance = FhevmInstanceBundle;
export type { FhevmInstanceConfig, HandleContractPair };

export type FhevmInitSDKOptions = unknown;
export type FhevmLoadSDKType = () => Promise<boolean>;
export type FhevmInitSDKType = (options?: FhevmInitSDKOptions) => Promise<boolean>;
export type FhevmWindowType = Window & {
  relayerSDK: {
    __initialized__?: boolean;
    initSDK: FhevmInitSDKType;
    createInstance: (config: FhevmInstanceConfig) => Promise<FhevmInstance>;
    ZamaEthereumConfig: Record<string, unknown> & { aclContractAddress: `0x${string}` };
  };
};


