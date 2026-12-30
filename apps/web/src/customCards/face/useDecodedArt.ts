import { useEffect, useState } from "react";
import { decodeCustomArt } from "@/customCards/face/decodeCustomArt";

export function useDecodedArt(art: Blob | string | null): ImageBitmap | null {
  const [image, setImage] = useState<ImageBitmap | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const decoding = art ? decodeCustomArt(art).catch(() => null) : Promise.resolve(null);
    void decoding.then((decoded) => {
      if (isCurrent) {
        setImage(decoded);
      } else {
        decoded?.close();
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [art]);

  useEffect(() => () => image?.close(), [image]);

  return image;
}
