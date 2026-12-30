import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomDeckStatus, ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { getCustomDeckStatus } from "@aegis/shared/customCards/getCustomDeckStatus";
import { MAIN_DECK_TARGET } from "@aegis/shared/decks/legality";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";
import { Icons } from "@/design/icons";
import type { Translate } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/deckReadiness.css";

type Props = {
  deck: ResolvedCustomDeck;
  customBuild: CustomBuildReference;
  detail?: boolean;
  compact?: boolean;
  onExplain?: () => void;
};

const BIT_STATES = ["official", "scripted", "manual"] as const;

type SentenceParams = { deck: ResolvedCustomDeck; status: CustomDeckStatus; t: Translate };

function getReadinessSentence({ deck, status, t }: SentenceParams): string {
  const { counts, missingCardNumbers, legality } = status;
  if (missingCardNumbers.length > 0) {
    const count = missingCardNumbers.length;
    return t(count === 1 ? "customCards.readiness.missingOne" : "customCards.readiness.missingOther", { count });
  }
  if (deck.mainDeck.length < MAIN_DECK_TARGET) {
    return t("customCards.readiness.incomplete", { main: deck.mainDeck.length });
  }
  if (!legality.legal) {
    return t("customCards.readiness.notLegal");
  }
  if (counts.manual > 0) {
    const count = counts.manual;
    return t(count === 1 ? "customCards.readiness.manualOne" : "customCards.readiness.manualOther", { count });
  }
  return t("customCards.readiness.ready");
}

export function DeckReadiness({ deck, customBuild, detail = false, compact = false, onExplain }: Props) {
  useCustomBuildVersion();
  const { t } = useTranslation();
  const status = getCustomDeckStatus({ deck, customBuild });
  const isReady = status.playModes.length > 0 && status.counts.manual === 0;
  const Icon = isReady ? Icons.CircleCheck : Icons.CircleAlert;
  const labels = {
    official: t("customCards.name.official"),
    scripted: t("customCards.mode.scripted"),
    manual: t("customCards.mode.manual"),
  };
  return (
    <div className="cc-readiness" data-ready={isReady || undefined} data-compact={compact || undefined}>
      <div className="cc-readiness__strip" role="img" aria-label={t("customCards.readiness.label", status.counts)}>
        {BIT_STATES.flatMap((state) =>
          Array.from({ length: status.counts[state] }, (_, index) => (
            <i key={`${state}-${index}`} data-state={state} />
          )),
        )}
      </div>
      {compact ? null : (
        <p className="cc-readiness__sentence">
          <Icon size={18} />
          <span>{getReadinessSentence({ deck, status, t })}</span>
          {onExplain ? (
            <button type="button" onClick={onExplain}>
              {t("customCards.readiness.why")}
            </button>
          ) : null}
        </p>
      )}
      {detail ? (
        <dl className="cc-readiness__legend">
          {BIT_STATES.map((state) => (
            <div key={state}>
              <dt>
                <i data-state={state} />
                {labels[state]}
              </dt>
              <dd>{status.counts[state]}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
