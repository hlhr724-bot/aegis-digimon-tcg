import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { ArtModeChoices } from "@/customCards/editor/art/ArtModeChoices";
import { ArtPosition } from "@/customCards/editor/art/ArtPosition";
import { ArtStatusLine } from "@/customCards/editor/art/ArtStatusLine";
import type { UsedCardArt } from "@/customCards/editor/art/useCardArt";
import { CustomCardFrameCredits } from "@/customCards/face/CustomCardFrameCredits";
import { LimitMeter } from "@/customCards/lab/shared/LimitMeter";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/art/art.css";

type Props = {
  artMode: CustomCardArtMode;
  cardArt: UsedCardArt;
  onOpenInheritedArt?: () => void;
  onArtModeChange: (artMode: CustomCardArtMode) => void;
};

const BYTES_PER_KB = 1024;
const RULE_KEYS = [
  "customCards.editor.art.ruleRights",
  "customCards.editor.art.ruleContent",
  "customCards.editor.art.ruleCheck",
  "customCards.editor.art.ruleFormat",
] as const;

export function ArtStep({ artMode, cardArt, onArtModeChange, onOpenInheritedArt }: Props) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDraggedOver, setIsDraggedOver] = useState(false);
  const { art, crop, isPositionKnown, setCrop, chooseFile, retry } = cardArt;
  const { blob } = art;
  const artUrl = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);

  useEffect(
    () => () => {
      if (artUrl) {
        URL.revokeObjectURL(artUrl);
      }
    },
    [artUrl],
  );

  function chooseDropped(event: DragEvent) {
    event.preventDefault();
    setIsDraggedOver(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      void chooseFile(file);
    }
  }

  return (
    <div className="cc-art">
      <h2 className="cc-step-title">{t("customCards.editor.art.title")}</h2>
      <ArtModeChoices value={artMode} onChange={onArtModeChange} />
      {artMode === CustomCardArtMode.NONE.value ? null : (
        <>
          <div
            className="cc-art-drop"
            data-over={isDraggedOver || undefined}
            data-empty={!artUrl || undefined}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDraggedOver(true);
            }}
            onDragLeave={() => setIsDraggedOver(false)}
            onDrop={chooseDropped}
          >
            {artUrl ? <img src={artUrl} alt={t("customCards.editor.art.current")} /> : null}
            <div>
              {artUrl ? null : <Icons.Upload size={24} />}
              <h3>{t(artUrl ? "customCards.editor.art.current" : "customCards.editor.art.add")}</h3>
              {artUrl ? null : <p>{t("customCards.editor.art.addBody")}</p>}
              <ArtStatusLine art={art} onRetry={retry} />
              {blob ? (
                <LimitMeter
                  label={t("customCards.editor.art.size")}
                  value={Math.ceil(blob.size / BYTES_PER_KB)}
                  limit={customCardLimits.imageMaxBytes / BYTES_PER_KB}
                />
              ) : null}
              <input
                ref={inputRef}
                className="aegis-sr-only"
                type="file"
                accept="image/png,image/jpeg"
                tabIndex={-1}
                aria-label={t("customCards.editor.art.file")}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) {
                    void chooseFile(file);
                  }
                }}
              />
              <Button variant={artUrl ? "secondary" : "primary"} onClick={() => inputRef.current?.click()}>
                {t(artUrl ? "customCards.editor.art.replace" : "customCards.editor.art.choose")}
              </Button>
            </div>
          </div>
          {isPositionKnown ? null : <Alert tone="info">{t("customCards.editor.art.positionUnknown")}</Alert>}
          {blob ? (
            <ArtPosition crop={crop} onChange={(position) => setCrop({ ...position, inherited: crop.inherited })} />
          ) : null}
          {onOpenInheritedArt ? (
            <Button variant="secondary" icon={Icons.Pencil} onClick={onOpenInheritedArt}>
              {t("customCards.editor.art.inherited")}
            </Button>
          ) : null}
          <ul className="cc-art-rules" aria-label={t("customCards.editor.art.rules")}>
            {RULE_KEYS.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </>
      )}
      {artMode === CustomCardArtMode.FULL.value ? null : <CustomCardFrameCredits />}
    </div>
  );
}
