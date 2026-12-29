import { useEffect, useId, useRef, useState } from "react";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { SegmentedControl } from "@/customCards/components/SegmentedControl";
import { pasteCardExamples } from "@/customCards/editor/details/pasteCardExamples";
import { pastedFieldKeys } from "@/customCards/editor/details/pastedFieldKeys";
import { CustomCardFacePreview } from "@/customCards/face/CustomCardFacePreview";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/pasteCardExample.css";

type Props = { onUse?: (text: string) => void };
type CopyStatus = "idle" | "copied" | "failed";

const EXAMPLE_KINDS = ["Digimon", "Option", "Tamer"] as const;
const COPIED_RESET_MS = 2_000;

export function PasteCardExample({ onUse }: Props) {
  const { t } = useTranslation();
  const titleId = useId();
  const shownTextRef = useRef<HTMLElement>(null);
  const failureRef = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<(typeof EXAMPLE_KINDS)[number]>("Digimon");
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");
  const { text, facts } = pasteCardExamples[kind];
  const isCopied = copyStatus === "copied";

  useEffect(() => {
    if (!isCopied) {
      return undefined;
    }
    const timer = window.setTimeout(() => setCopyStatus("idle"), COPIED_RESET_MS);
    return () => window.clearTimeout(timer);
  }, [isCopied]);

  useEffect(() => {
    if (copyStatus === "failed") {
      failureRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [copyStatus]);

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus("copied");
    } catch {
      if (shownTextRef.current) {
        window.getSelection()?.selectAllChildren(shownTextRef.current);
      }
      setCopyStatus("failed");
    }
  }

  return (
    <figure className="cc-paste-example" aria-labelledby={titleId}>
      <figcaption>
        <span id={titleId}>{t("customCards.editor.paste.example")}</span>
        <SegmentedControl
          label={t("customCards.editor.details.kind")}
          options={EXAMPLE_KINDS.map((value) => ({ value, label: t(`library.kind.${value}`) }))}
          value={kind}
          onChange={(nextKind) => {
            setKind(nextKind);
            setCopyStatus("idle");
          }}
        />
      </figcaption>
      <div className="cc-paste-example__actions">
        {navigator.clipboard ? (
          <Button
            variant="secondary"
            className="cc-paste-example__copy"
            icon={isCopied ? Icons.Check : Icons.Copy}
            onClick={() => void copyExample()}
          >
            {t(isCopied ? "common.copied" : "common.copy")}
          </Button>
        ) : null}
        {onUse ? (
          <Button variant="secondary" onClick={() => onUse(text)}>
            {t("customCards.editor.paste.useExample")}
          </Button>
        ) : null}
        <span role="status" className="aegis-sr-only">
          {isCopied ? t("common.copied") : null}
        </span>
        {copyStatus === "failed" ? (
          <div ref={failureRef} className="cc-paste-example__failure">
            <Alert tone="warning">{t("customCards.editor.paste.copyFailed")}</Alert>
          </div>
        ) : null}
      </div>
      {EXAMPLE_KINDS.map((exampleKind) => (
        <code
          key={exampleKind}
          ref={exampleKind === kind ? shownTextRef : undefined}
          className="cc-paste-example__text"
          aria-hidden={exampleKind !== kind}
        >
          {pasteCardExamples[exampleKind].lines.map((tokens, lineIndex) => (
            <span key={lineIndex}>
              {tokens.length === 0 ? <br /> : null}
              {tokens.map((token, index) => (
                <span key={index} data-field={token.field && t(pastedFieldKeys[token.field])}>
                  {token.text}
                </span>
              ))}
            </span>
          ))}
        </code>
      ))}
      <div className="cc-paste-example__card">
        <Icons.ArrowRight size={20} aria-hidden />
        <CustomCardFacePreview
          facts={facts}
          setName="Aegis"
          setCode="AEG"
          cardNumber={1}
          artMode={CustomCardArtMode.NONE.value}
        />
      </div>
    </figure>
  );
}
