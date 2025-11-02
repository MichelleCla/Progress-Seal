export type { FhevmInstance, FhevmInstanceConfig, HandleContractPair } from "./internal/fhevmTypes";
import type * as RelayerSDKBundle from "@zama-fhe/relayer-sdk/bundle";

export type FhevmDecryptionSignatureType = {
  publicKey: string;
  privateKey: string;
  signature: string;
  startTimestamp: number; // Unix timestamp in seconds
  durationDays: number;
  userAddress: `0x${string}`;
  contractAddresses: `0x${string}`[];
  eip712: EIP712Type;
};

export type EIP712Type = {
  domain: {
    chainId: number;
    name: string;
    verifyingContract: `0x${string}`;
    version: string;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  message: any;
  primaryType: string;
  types: {
    [key: string]: {
      name: string;
      type: string;
    }[];
  };
};

// v0.3.0 type rename compatibility
export type UserDecryptResults = RelayerSDKBundle.UserDecryptResults;
export type DecryptedResults = UserDecryptResults;


