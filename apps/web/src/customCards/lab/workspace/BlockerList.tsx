import type { CustomPublishBlocker } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomPublishBlockerCode } from "@aegis/shared/customCards/CustomPublishBlockerCode";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { formatCustomCardDisplayId } from "@aegis/shared/customCards/formatCustomCardDisplayId";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import type { Translate, TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import type { AppRoute } from "@/routes";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  set: OwnCustomSet;
  blockers: readonly CustomPublishBlocker[];
};

const PROBLEM_KEYS: Record<CustomPublishBlockerCode, TranslationKey> = {
  [CustomPublishBlockerCode.NO_CARDS.value]: "cardLab.blocker.noCards",
  [CustomPublishBlockerCode.FACE_MISSING.value]: "cardLab.blocker.faceMissing",
  [CustomPublishBlockerCode.ART_MISSING.value]: "cardLab.blocker.artMissing",
  [CustomPublishBlockerCode.SCRIPT_INVALID.value]: "cardLab.blocker.scriptInvalid",
  [CustomPublishBlockerCode.SHOWCASE_DECK_INVALID.value]: "cardLab.blocker.deckInvalid",
  [CustomPublishBlockerCode.SET_BLOCKED.value]: "cardLab.blocker.setBlocked",
};

type BlockerParams = { set: OwnCustomSet; blocker: CustomPublishBlocker };

function getSubject({ set, blocker: { cardNumber, deckId }, t }: BlockerParams & { t: Translate }): string | undefined {
  if (cardNumber !== undefined) {
    const name = set.cards.find((card) => card.cardNumber === cardNumber)?.facts.name;
    return `${name || t("customCards.name.unnamedCard")} · ${formatCustomCardDisplayId({ setCode: set.setCode, cardNumber })}`;
  }
  return set.showcaseDecks.find((deck) => deck.deckId === deckId)?.name;
}

function getFixRoute({ set: { setId }, blocker: { code, cardNumber, deckId } }: BlockerParams): AppRoute | undefined {
  if (cardNumber !== undefined) {
    return customCardsRoutes.editCard({ setId, cardNumber });
  }
  if (deckId !== undefined) {
    return customCardsRoutes.showcaseDeck({ setId, deckId });
  }
  return code === CustomPublishBlockerCode.NO_CARDS.value ? customCardsRoutes.newCard({ setId }) : undefined;
}

export function BlockerList({ set, blockers, navigate }: Props) {
  const { t } = useTranslation();
  return (
    <ul className="cc-check-list">
      {blockers.map((blocker) => {
        const problem = t(PROBLEM_KEYS[blocker.code]);
        const subject = getSubject({ set, blocker, t });
        const route = getFixRoute({ set, blocker });
        return (
          <li key={`${blocker.code}-${blocker.cardNumber ?? blocker.deckId ?? ""}`} data-state="blocked">
            <Icons.CircleAlert size={18} />
            <div>
              <b>{subject ?? problem}</b>
              {subject ? <span>{problem}</span> : null}
            </div>
            {route ? (
              <LabLink
                className="cc-text-link"
                route={route}
                navigate={navigate}
                label={t("cardLab.workspace.fixNamed", { name: subject ?? problem })}
              >
                {t("cardLab.workspace.fix")}
              </LabLink>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
