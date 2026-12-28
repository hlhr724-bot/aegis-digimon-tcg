import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { Icons, type IconComponent } from "@/design/icons";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/art/art.css";

type Props = { value: CustomCardArtMode; onChange: (artMode: CustomCardArtMode) => void };

const CHOICES: readonly {
  artMode: CustomCardArtMode;
  icon: IconComponent;
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
}[] = [
  {
    artMode: CustomCardArtMode.FRAMED.value,
    icon: Icons.Palette,
    titleKey: "customCards.editor.art.framed",
    bodyKey: "customCards.editor.art.framedBody",
  },
  {
    artMode: CustomCardArtMode.FULL.value,
    icon: Icons.Cards,
    titleKey: "customCards.editor.art.full",
    bodyKey: "customCards.editor.art.fullBody",
  },
  {
    artMode: CustomCardArtMode.NONE.value,
    icon: Icons.Sparkles,
    titleKey: "customCards.editor.art.none",
    bodyKey: "customCards.editor.art.noneBody",
  },
];

export function ArtModeChoices({ value, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="cc-art-modes" role="group" aria-label={t("customCards.editor.art.title")}>
      {CHOICES.map(({ artMode, icon: Icon, titleKey, bodyKey }) => (
        <button key={artMode} type="button" aria-pressed={artMode === value} onClick={() => onChange(artMode)}>
          <i aria-hidden="true">
            <Icon size={20} />
          </i>
          <span>
            <b>{t(titleKey)}</b>
            <small>{t(bodyKey)}</small>
          </span>
          {artMode === value ? <Icons.CircleCheck size={20} /> : null}
        </button>
      ))}
    </div>
  );
}
