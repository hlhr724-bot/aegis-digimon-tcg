import { useEffect, useId, useRef, useState } from "react";
import { dragToOffset } from "@/account/normalizeAvatarImage";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { ArtPosition } from "@/customCards/editor/art/ArtPosition";
import type { CardArtPosition } from "@/customCards/face/CustomCardArtCrop";
import { defaultCustomCardArtCrop } from "@/customCards/face/defaultCustomCardArtCrop";
import { getArtSourceBox } from "@/customCards/face/getArtSourceBox";
import { useDecodedArt } from "@/customCards/face/useDecodedArt";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/art/art.css";

type Props = {
  art: Blob;
  position?: CardArtPosition;
  onApply: (position: CardArtPosition) => void;
  onClose: () => void;
};

type Drag = { pointerId: number; x: number; y: number; start: CardArtPosition };

export function InheritedArtDialog({ art, position, onApply, onClose }: Props) {
  const { t } = useTranslation();
  const hint = useId();
  const image = useDecodedArt(art);
  const stage = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  const [crop, setCrop] = useState(position ?? defaultCustomCardArtCrop);
  const title = t("customCards.editor.art.inherited");

  useEffect(() => {
    const canvas = stage.current;
    const context = canvas?.getContext("2d");
    if (!image || !canvas || !context) {
      return;
    }
    const source = getArtSourceBox({ image, slot: canvas, crop });
    context.imageSmoothingQuality = "high";
    context.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, canvas.width, canvas.height);
  }, [crop, image]);

  return (
    <SheetDialog
      title={title}
      size="small"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("customCards.action.cancel")}
          </Button>
          <Button disabled={!image} onClick={() => onApply(crop)}>
            {t("customCards.editor.design.done")}
          </Button>
        </>
      }
    >
      <div className="cc-inherited-crop">
        <canvas
          className="cc-inherited-stage"
          ref={stage}
          width={480}
          height={480}
          role="img"
          aria-label={title}
          aria-describedby={hint}
          onPointerDown={(event) => {
            if (!image || !event.isPrimary || event.button !== 0) {
              return;
            }
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, start: crop };
          }}
          onPointerMove={(event) => {
            const active = drag.current;
            if (!image || !active || active.pointerId !== event.pointerId) {
              return;
            }
            const offset = dragToOffset(
              active.start,
              event.clientX - active.x,
              event.clientY - active.y,
              image.width,
              image.height,
              event.currentTarget.getBoundingClientRect().width,
            );
            setCrop({ ...active.start, ...offset });
          }}
          onLostPointerCapture={() => {
            drag.current = undefined;
          }}
        />
        <p id={hint}>{t("customCards.editor.art.inheritedHint")}</p>
        <ArtPosition crop={crop} onChange={setCrop} />
      </div>
    </SheetDialog>
  );
}
