import { useEffect, useRef, useState } from "react";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { formatCustomCardDisplayId } from "@aegis/shared/customCards/formatCustomCardDisplayId";
import { createCanvasTextMeasure } from "@/customCards/face/createCanvasTextMeasure";
import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";
import type { CustomCardFaceInput } from "@/customCards/face/CustomCardFaceInput";
import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { decodeCustomArt } from "@/customCards/face/decodeCustomArt";
import { defaultCustomCardArtCrop } from "@/customCards/face/defaultCustomCardArtCrop";
import { layoutCustomCardFace } from "@/customCards/face/layoutCustomCardFace";
import { loadCustomCardFaceFonts } from "@/customCards/face/loadCustomCardFaceFonts";
import { paintCustomCardFace } from "@/customCards/face/paintCustomCardFace";
import "@/customCards/face/customCardFacePreview.css";

type Props = CustomCardFaceInput & {
  art?: Blob | string | null;
  artCrop?: CustomCardArtCrop;
  onOverflowsChange?: (overflows: CustomCardTextBlock[]) => void;
};

function useDecodedArt(art: Blob | string | null): ImageBitmap | null {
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

export function CustomCardFacePreview({
  facts,
  setName,
  setCode,
  cardNumber,
  artMode,
  art = null,
  artCrop = defaultCustomCardArtCrop,
  onOverflowsChange,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reportedOverflowsRef = useRef("");
  const [displayWidth, setDisplayWidth] = useState(0);
  const image = useDecodedArt(artMode === CustomCardArtMode.NONE.value ? null : art);
  const { zoom, offsetX, offsetY } = artCrop;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const observer = new ResizeObserver(() => setDisplayWidth(canvas.clientWidth));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let isCurrent = true;
    let frame = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      if (!canvas || !context || displayWidth === 0) {
        return;
      }
      const { faceWidth, faceHeight } = customCardLimits;
      const scale = (displayWidth * window.devicePixelRatio) / faceWidth;
      const width = Math.round(faceWidth * scale);
      const height = Math.round(faceHeight * scale);
      const { commands, overflows } = layoutCustomCardFace({
        facts,
        setName,
        setCode,
        cardNumber,
        artMode,
        measureText: createCanvasTextMeasure(context),
      });
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      paintCustomCardFace({ context, commands, scale, art: image, crop: { zoom, offsetX, offsetY } });
      const overflowKey = overflows.join();
      if (reportedOverflowsRef.current !== overflowKey) {
        reportedOverflowsRef.current = overflowKey;
        onOverflowsChange?.(overflows);
      }
    };

    void loadCustomCardFaceFonts({ facts }).then(() => {
      if (isCurrent) {
        frame = requestAnimationFrame(draw);
      }
    });
    return () => {
      isCurrent = false;
      cancelAnimationFrame(frame);
    };
  }, [facts, setName, setCode, cardNumber, artMode, image, zoom, offsetX, offsetY, displayWidth, onOverflowsChange]);

  return (
    <canvas
      ref={canvasRef}
      className="cc-face-preview"
      role="img"
      aria-label={`${facts.name} ${formatCustomCardDisplayId({ setCode, cardNumber })}`.trim()}
    />
  );
}
