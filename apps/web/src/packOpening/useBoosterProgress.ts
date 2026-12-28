import { useEffect, useRef, useState } from "react";
import { appendOpenedPacks } from "@/packOpening/appendOpenedPacks";
import type { BoosterBox, BoosterProgress } from "@/packOpening/BoosterProgress";
import type { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import type { BoxHit } from "@aegis/shared/packOpening/BoxHit";
import { getBoosterBoxModel } from "@aegis/shared/packOpening/getBoosterBoxModel";
import type { PackCard } from "@aegis/shared/packOpening/PackCard";
import { startBoosterBox } from "@/packOpening/startBoosterBox";
import { readBoosterProgress } from "@/packOpening/readBoosterProgress";
import { saveBoosterProgress } from "@/packOpening/saveBoosterProgress";

type PlanParams = {
  setId: string;
  createHits: (box: BoosterBox) => BoxHit[];
};

type StartParams = {
  setId: string;
  region?: BoosterRegion;
};

type RecordParams = {
  setId: string;
  packs: readonly (readonly PackCard[])[];
};

export function useBoosterProgress() {
  const [progress, setProgress] = useState(readBoosterProgress);
  const current = useRef(progress);
  const [saveFailed, setSaveFailed] = useState(false);

  function updateProgress(next: BoosterProgress) {
    current.current = next;
    setProgress(next);
    setSaveFailed(!saveBoosterProgress(next));
  }

  function recordPacks({ setId, packs }: RecordParams): boolean {
    const next = appendOpenedPacks({ progress: current.current, setId, packs, openedAt: Date.now() });
    if (next === current.current) {
      return false;
    }
    updateProgress(next);
    return true;
  }

  function ensurePlannedBox({ setId, createHits }: PlanParams): BoosterBox {
    const active = current.current.activeBox;
    const box = active?.setId === setId ? active : { setId, packs: [] };
    if (box.hits) {
      return box;
    }
    const planned = { ...box, hits: createHits(box) };
    updateProgress({ version: 2, activeBox: planned });
    return planned;
  }

  useEffect(() => {
    setSaveFailed(!saveBoosterProgress(current.current));
  }, []);

  function startBox({ setId, region = current.current.activeBox?.region }: StartParams) {
    updateProgress(startBoosterBox({ setId, region }));
  }

  function startNextBox(setId: string) {
    const entry = current.current.activeBox;
    if (!entry || entry.setId !== setId || entry.packs.length !== getBoosterBoxModel(entry)?.packsPerBox) {
      return;
    }
    startBox({ setId });
  }

  return { progress, saveFailed, recordPacks, ensurePlannedBox, startBox, startNextBox };
}
