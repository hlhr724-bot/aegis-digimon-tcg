import { useCallback, useEffect, useRef, useState } from "react";
import { ArtStatus } from "@/customCards/editor/art/ArtStatus";
import type { CardArt } from "@/customCards/editor/art/CardArt";
import { artCropStorage } from "@/customCards/editor/art/artCropStorage";
import { isRefusedImage } from "@/customCards/editor/art/isRefusedImage";
import { loadCustomArt } from "@/customCards/editor/art/loadCustomArt";
import { uploadCustomImage } from "@/customCards/editor/art/uploadCustomImage";
import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";
import { defaultCustomCardArtCrop } from "@/customCards/face/defaultCustomCardArtCrop";
import { normalizeCustomArtImage } from "@/customCards/face/normalizeCustomArtImage";

type Params = { setId: string; savedHash: string | null; savedFaceHash: string | null };
type AcceptedArt = { blob: Blob; hash: string };

export type UsedCardArt = {
  art: CardArt;
  crop: CustomCardArtCrop;
  isPositionKnown: boolean;
  setCrop: (crop: CustomCardArtCrop) => void;
  chooseFile: (file: File) => Promise<void>;
  retry: () => void;
  requireAccepted: () => Promise<AcceptedArt | null>;
};

const EMPTY_ART: CardArt = { blob: null, hash: null, status: ArtStatus.EMPTY.value };

export function useCardArt({ setId, savedHash, savedFaceHash }: Params): UsedCardArt {
  const [art, setArt] = useState<CardArt>(() =>
    savedHash === null ? EMPTY_ART : { blob: null, hash: savedHash, status: ArtStatus.LOADING.value },
  );
  const [savedCrop] = useState(() => {
    if (!savedHash) {
      return undefined;
    }
    return (savedFaceHash && artCropStorage.read(savedFaceHash)) || artCropStorage.read(savedHash);
  });
  const [crop, setCrop] = useState(savedCrop ?? defaultCustomCardArtCrop);
  const [isPositionKnown, setIsPositionKnown] = useState(savedHash === null || savedCrop !== undefined);
  const latestRequest = useRef(0);
  const pendingArt = useRef<Promise<AcceptedArt>>(undefined);

  const load = useCallback((hash: string): Promise<AcceptedArt> => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    setArt({ blob: null, hash, status: ArtStatus.LOADING.value });
    const loading = loadCustomArt(hash).then(
      (blob) => {
        if (request === latestRequest.current) {
          setArt({ blob, hash, status: ArtStatus.ACCEPTED.value });
        }
        return { blob, hash };
      },
      (error: unknown) => {
        if (request === latestRequest.current) {
          setArt({ blob: null, hash, status: ArtStatus.UNAVAILABLE.value, error });
        }
        throw error;
      },
    );
    pendingArt.current = loading;
    return loading;
  }, []);

  useEffect(() => {
    if (savedHash !== null) {
      load(savedHash).catch(() => undefined);
    }
    return () => {
      latestRequest.current += 1;
    };
  }, [load, savedHash]);

  function upload({ blob, previous }: { blob: Blob; previous: CardArt }): Promise<AcceptedArt> {
    latestRequest.current += 1;
    const request = latestRequest.current;
    setArt({ blob, hash: null, status: ArtStatus.CHECKING.value });
    const uploading = uploadCustomImage({ setId, image: blob }).then(
      (hash) => {
        if (request === latestRequest.current) {
          setArt({ blob, hash, status: ArtStatus.ACCEPTED.value });
        }
        return { blob, hash };
      },
      (error: unknown) => {
        if (request === latestRequest.current) {
          setArt(
            isRefusedImage(error)
              ? { ...previous, error }
              : { blob, hash: null, status: ArtStatus.UPLOAD_FAILED.value, error },
          );
        }
        throw error;
      },
    );
    pendingArt.current = uploading;
    return uploading;
  }

  async function chooseFile(file: File): Promise<void> {
    latestRequest.current += 1;
    const request = latestRequest.current;
    const previous: CardArt = art.hash === null ? EMPTY_ART : { ...art, error: undefined };
    setArt({ ...art, error: undefined, status: ArtStatus.PREPARING.value });
    try {
      const blob = await normalizeCustomArtImage({ file });
      if (request !== latestRequest.current) {
        return;
      }
      setCrop(defaultCustomCardArtCrop);
      setIsPositionKnown(true);
      await upload({ blob, previous }).catch(() => undefined);
    } catch (error) {
      if (request === latestRequest.current) {
        setArt({ ...previous, error });
      }
    }
  }

  function retry(): void {
    if (art.hash !== null) {
      load(art.hash).catch(() => undefined);
    } else if (art.blob !== null) {
      upload({ blob: art.blob, previous: EMPTY_ART }).catch(() => undefined);
    }
  }

  async function requireAccepted(): Promise<AcceptedArt | null> {
    const { blob, hash, status } = art;
    if (blob !== null && hash !== null) {
      return { blob, hash };
    }
    if (status === ArtStatus.LOADING.value || status === ArtStatus.CHECKING.value) {
      return (await pendingArt.current) ?? null;
    }
    if (hash !== null) {
      return load(hash);
    }
    return blob === null ? null : upload({ blob, previous: EMPTY_ART });
  }

  return {
    art,
    crop,
    isPositionKnown,
    setCrop: (next) => {
      setCrop(next);
      setIsPositionKnown(true);
    },
    chooseFile,
    retry,
    requireAccepted,
  };
}
