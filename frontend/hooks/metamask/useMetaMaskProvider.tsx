"use client";

import { useEffect, useState } from "react";
import type { EIP6963AnnounceProviderEvent } from "./Eip6963Types";

export const useMetaMaskProvider = () => {
  const [provider, setProvider] = useState<any | undefined>(undefined);

  useEffect(() => {
    function onProviderAnnouncement(event: Event) {
      const customEvent = event as CustomEvent<
        EIP6963AnnounceProviderEvent["detail"]
      >;
      setProvider(customEvent.detail.provider);
    }

    window.addEventListener("eip6963:announceProvider", onProviderAnnouncement);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    return () => {
      window.removeEventListener(
        "eip6963:announceProvider",
        onProviderAnnouncement
      );
    };
  }, []);

  return provider;
};


