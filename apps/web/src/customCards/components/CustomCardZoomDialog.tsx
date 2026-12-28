import { getCardDefinition } from "@aegis/shared/cards/registry";
import type { CardDefinition } from "@aegis/shared/cards/types";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { FanMadeNotice } from "@/customCards/components/FanMadeNotice";
import { HalfScriptedList } from "@/customCards/components/HalfScriptedList";
import { ScriptModeBadge } from "@/customCards/components/ScriptModeBadge";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { getCardDisplayId } from "@/customCards/getCardDisplayId";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { EffectText } from "@/game/EffectText";
import { CardTextField } from "@/i18n/CardTextField";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/customCardZoomDialog.css";

type Props = {
  cardId: string;
  onClose: () => void;
  onReport?: () => void;
  onOpenSet?: () => void;
};

const PRINTED_TEXTS = [
  { field: CardTextField.EFFECT.value, labelKey: "overlay.printedEffect" },
  { field: CardTextField.OPTION.value, labelKey: "library.optionEffect" },
  { field: CardTextField.INHERITED.value, labelKey: "library.inheritedEffect" },
  { field: CardTextField.SECURITY.value, labelKey: "library.securityEffect" },
  { field: CardTextField.LINK.value, labelKey: "library.linkEffect" },
] as const satisfies readonly { field: CardTextField; labelKey: TranslationKey }[];

function getSetName(definition: CardDefinition): string | undefined {
  return definition.custom && customBuildStore.getSetIdentity(definition.custom)?.name;
}

export function CustomCardZoomDialog({ cardId, onClose, onReport, onOpenSet }: Props) {
  useCustomBuildVersion();
  const { t, locale } = useTranslation();
  const getCardName = useTranslatedCardName();
  const definition = getCardDefinition(cardId);
  if (!definition) {
    return null;
  }
  const { custom } = definition;
  return (
    <SheetDialog
      size="large"
      eyebrow={getSetName(definition) ?? t("customCards.name.official")}
      title={getCardName(cardId) || t("customCards.name.unnamedCard")}
      onClose={onClose}
      footer={
        onReport || onOpenSet ? (
          <>
            {onReport ? (
              <Button variant="ghost" icon={Icons.Flag} onClick={onReport}>
                {t("customCards.report.reportCard")}
              </Button>
            ) : null}
            {onOpenSet ? (
              <Button variant="secondary" onClick={onOpenSet}>
                {t("customCards.action.openSet")}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
    >
      <div className="cc-zoom">
        <div className="cc-zoom__card">
          <CustomCardFace cardId={cardId} />
        </div>
        <div className="cc-zoom__details">
          <div className="cc-zoom__marks">
            <code>{getCardDisplayId(cardId)}</code>
            {custom ? <ScriptModeBadge isScripted={custom.isScripted} sentences={custom} /> : null}
          </div>
          {custom ? (
            <p className="cc-zoom__meaning">
              {t(custom.isScripted ? "customCards.mode.scriptedMeaning" : "customCards.mode.manualMeaning")}
            </p>
          ) : null}
          <HalfScriptedList sentences={custom} />
          {PRINTED_TEXTS.map(({ field, labelKey }) => {
            const text = definition[field];
            return text ? (
              <section key={field}>
                <h3>
                  {t(labelKey)}
                  {field === CardTextField.OPTION.value && definition.dualEffect ? `: ${definition.dualEffect}` : null}
                </h3>
                <p className="cc-zoom__text">
                  <EffectText text={text} cardId={cardId} field={field} surface="card-detail" />
                </p>
              </section>
            ) : null;
          })}
          {definition.linkDp && definition.linkRequirement ? (
            <section>
              <h3>{t("overlay.linkDp", { dp: definition.linkDp.toLocaleString(locale) })}</h3>
              <p className="cc-zoom__text">
                <EffectText text={definition.linkRequirement} />
              </p>
            </section>
          ) : null}
          {custom ? <FanMadeNotice /> : null}
        </div>
      </div>
    </SheetDialog>
  );
}
