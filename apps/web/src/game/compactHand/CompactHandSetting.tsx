import { Switch } from "@/design/primitives";
import { compactHandPreference } from "@/game/compactHand/compactHandPreference";
import { useCompactHand } from "@/game/compactHand/useCompactHand";
import { useTranslation } from "@/i18n/useTranslation";
import "@/game/compactHand/compactHandSetting.css";

const PREVIEW_SLOTS = 5;
const PREVIEW_CARDS = 5;

export function CompactHandSetting() {
  const { t } = useTranslation();
  const compactHand = useCompactHand();
  return (
    <div className="compact-hand-setting">
      <Switch
        checked={compactHand}
        label={t("settings.compactHand")}
        description={t("settings.compactHandDesc")}
        onChange={compactHandPreference.setEnabled}
      />
      <div className="compact-hand-preview" data-compact={compactHand || undefined} aria-hidden="true">
        <div className="compact-hand-preview__field">
          {Array.from({ length: PREVIEW_SLOTS }, (_, index) => (
            <span key={index} />
          ))}
        </div>
        <div className="compact-hand-preview__hand">
          <span className="compact-hand-preview__player" />
          {Array.from({ length: PREVIEW_CARDS }, (_, index) => (
            <span key={index} className="compact-hand-preview__card" />
          ))}
        </div>
      </div>
    </div>
  );
}
