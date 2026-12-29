import { useEffect, useId, useState } from "react";
import { pastedFieldKeys } from "@/customCards/editor/details/pastedFieldKeys";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/pasteCardDialog.css";

type ExampleLine = { text: string; fields: readonly (keyof typeof pastedFieldKeys)[] };

const EXAMPLE_LINES: readonly ExampleLine[] = [
  { text: "(3)🟡 Lexamon 2000", fields: ["playCost", "colors", "name", "dp"] },
  { text: "0🟡", fields: ["evoCosts"] },
  { text: "Lv. 3 Rookie | Data | Fairy", fields: ["level", "form", "attributes", "types"] },
  { text: "[On Play] <Draw 1> (Draw 1 card from your deck.)", fields: ["effectText"] },
  { text: "", fields: [] },
  { text: "Inherited Effect:", fields: [] },
  { text: "[Your Turn] This Digimon gets +1000 DP.", fields: ["inheritedEffectText"] },
];
const EXAMPLE_TEXT = EXAMPLE_LINES.map(({ text }) => text).join("\n");
const COPIED_RESET_MS = 2_000;

export function PasteCardExample() {
  const { t } = useTranslation();
  const titleId = useId();
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) {
      return undefined;
    }
    const timer = window.setTimeout(() => setIsCopied(false), COPIED_RESET_MS);
    return () => window.clearTimeout(timer);
  }, [isCopied]);

  function copyExample() {
    void navigator.clipboard.writeText(EXAMPLE_TEXT).then(
      () => setIsCopied(true),
      () => undefined,
    );
  }

  return (
    <figure className="cc-paste-example" aria-labelledby={titleId}>
      <figcaption>
        <span id={titleId}>{t("customCards.editor.paste.example")}</span>
        {typeof navigator !== "undefined" && navigator.clipboard ? (
          <Button variant="secondary" size="sm" icon={isCopied ? Icons.Check : Icons.Copy} onClick={copyExample}>
            <span aria-live="polite">{t(isCopied ? "common.copied" : "common.copy")}</span>
          </Button>
        ) : null}
      </figcaption>
      <ol>
        {EXAMPLE_LINES.map(({ text, fields }, index) => (
          <li key={index} aria-hidden={text === "" ? true : undefined}>
            <code>{text}</code>
            <small>{fields.map((field) => t(pastedFieldKeys[field])).join(" · ")}</small>
          </li>
        ))}
      </ol>
    </figure>
  );
}
