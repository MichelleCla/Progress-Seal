const CACHE: Record<string, { publicKey: string; publicParams: string }> = {};

export async function publicKeyStorageGet(aclAddress: `0x${string}`) {
  if (CACHE[aclAddress]) return CACHE[aclAddress];
  return { publicKey: "", publicParams: "" };
}

export async function publicKeyStorageSet(
  aclAddress: `0x${string}`,
  publicKey: string,
  publicParams: string
) {
  CACHE[aclAddress] = { publicKey, publicParams };
}


