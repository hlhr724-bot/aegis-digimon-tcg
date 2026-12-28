import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/face/customCardFrameCredits.css";

type FrameCredit = { key: TranslationKey; author: string; url?: string };

const FRAME_CREDITS: readonly FrameCredit[] = [
  {
    key: "customCards.editor.frameCredits.dual",
    author: "@rlvvmc",
    url: "https://github.com/rlv-ab",
  },
  {
    key: "customCards.editor.frameCredits.modern",
    author: "Weyrus, FuutsuFIX",
    url: "https://www.reddit.com/r/DigimonCardGame2020/comments/14fgi6o/magic_set_editor_custom_card_new_template_bt14/",
  },
  {
    key: "customCards.editor.frameCredits.more",
    author: "Digi-Lov",
    url: "https://digi-lov.tumblr.com/post/748763635923435520/digimon-card-template",
  },
  {
    key: "customCards.editor.frameCredits.classic",
    author: "Quietype",
  },
  {
    key: "customCards.editor.frameCredits.layout",
    author: "Digi-Viz",
    url: "https://digi-viz.com/card-creator",
  },
];

export function CustomCardFrameCredits() {
  const { t } = useTranslation();
  return (
    <p className="cc-frame-credits">
      {FRAME_CREDITS.map(({ key, author, url }) => (
        <span key={key}>
          {t(key)}{" "}
          {url ? (
            <a href={url} target="_blank" rel="noreferrer">
              {author}
            </a>
          ) : (
            author
          )}
          {". "}
        </span>
      ))}
    </p>
  );
}
