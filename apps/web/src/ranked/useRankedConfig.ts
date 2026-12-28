import type { RankedConfig } from "@aegis/shared/ranked/RankedContracts";
import { useEffect, useState } from "react";
import { request } from "@/account/client";

const UNAVAILABLE: RankedConfig = { enabled: false, formats: [], bestOf: [1] };

export function useRankedConfig(): RankedConfig | undefined {
  const [config, setConfig] = useState<RankedConfig>();
  useEffect(() => {
    let active = true;
    function load() {
      void request<RankedConfig>("/ranked/config")
        .then((loaded) => {
          if (active) setConfig(loaded);
        })
        .catch(() => {
          if (active) setConfig((current) => current ?? UNAVAILABLE);
        });
    }
    const loadWhenVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    load();
    document.addEventListener("visibilitychange", loadWhenVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", loadWhenVisible);
    };
  }, []);
  return config;
}
