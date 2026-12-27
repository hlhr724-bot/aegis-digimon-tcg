import type { GameState } from "@aegis/shared";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import type { ReplayActionDecision, ReplayDecision, ReplayPromptDecision } from "@aegis/shared/replays/ReplayDecision";
import type { Translate, TranslationKey } from "@/i18n/translationTypes";
import type { LogList } from "@/game/log/LogEntry";
import { cardEffectClauseForTiming, playerFacingEffectClause } from "@/game/overlay/effectText";
import { knownReplayCards, type KnownReplayCard } from "@/replays/decisions/knownReplayCards";

type Params = {
  decision: ReplayDecision;
  states: readonly GameState[];
  getCardName: (cardId: string) => string;
  t: Translate;
};

export interface ReplayDecisionDescription {
  question: string;
  answer: string;
  cardIds: string[];
  choices: LogList;
  list?: LogList;
  fullEffect?: string;
  notChosen?: LogList["items"];
}

type Helpers = {
  named: (ids: readonly (string | undefined)[]) => KnownReplayCard[];
  listed: (found: readonly KnownReplayCard[]) => string;
  listOf: (found: readonly KnownReplayCard[], ordered: boolean) => LogList;
  yesNo: (accept: boolean) => string;
  getCardName: (cardId: string) => string;
  t: Translate;
};

const ACTION_QUESTION: Record<ReplayActionDecision["answer"]["type"], TranslationKey> = {
  mulligan: "overlay.openingHand",
  declareBlock: "overlay.blockWindow",
  declineBlock: "overlay.blockWindow",
  respondCounter: "overlay.counterTiming",
  respondAlliance: "overlay.allianceWindow",
  respondEvade: "overlay.evadeRules",
  respondBarrier: "overlay.barrierRules",
};

export function describeReplayDecision({ decision, states, getCardName, t }: Params): ReplayDecisionDescription {
  const cards = knownReplayCards("request" in decision ? decision.request : undefined, states);
  const helpers: Helpers = {
    named: (ids) =>
      ids.flatMap((id) => {
        const card = id === undefined ? undefined : cards.get(id);
        return card ? [card] : [];
      }),
    listed: (found) => found.map((card) => getCardName(card.cardId)).join(", "),
    listOf: (found, ordered) => ({
      ordered,
      items: found.map((card) => ({ cardId: card.cardId, text: getCardName(card.cardId) })),
    }),
    yesNo: (accept) => t(accept ? "replay.decision.yes" : "replay.decision.no"),
    getCardName,
    t,
  };
  return "request" in decision
    ? {
        ...describePrompt(decision, helpers),
        fullEffect: describeEffect(decision, helpers),
        notChosen: describeNotChosen(decision, helpers),
      }
    : describeAction(decision, states[0]?.players[decision.seat]?.hand.map((card) => card.instanceId) ?? [], helpers);
}

function describeEffect({ request }: ReplayPromptDecision, { getCardName }: Helpers): string | undefined {
  const text = request.options?.effectText?.replace(/\s+/gu, " ");
  return text && request.sourceCardId ? `${getCardName(request.sourceCardId)} — ${text}` : text;
}

function describeNotChosen({ request, response }: ReplayPromptDecision, { named, listOf }: Helpers): LogList["items"] {
  const { candidateInstanceIds = [], choices = [] } = request.options ?? {};
  switch (response.kind) {
    case "chooseOption":
      return choices.filter((_, index) => index !== response.optionIndex).map((text) => ({ text }));
    case "chooseTargets":
    case "selectCards": {
      const passedOver = named(candidateInstanceIds.filter((id) => !response.instanceIds.includes(id)));
      return listOf([...new Map(passedOver.map((card) => [card.cardId, card])).values()], false).items;
    }
    default:
      return [];
  }
}

function described(
  question: string,
  answer: string,
  found: readonly KnownReplayCard[] = [],
  list?: LogList,
): ReplayDecisionDescription {
  return {
    question: question.trim().replace(/[.。．]$/u, ""),
    answer,
    cardIds: found.map((card) => card.cardId),
    choices: list ?? { ordered: false, items: [{ text: answer }] },
    ...(list && list.items.length > 1 ? { list } : {}),
  };
}

function describedCards(question: string, found: readonly KnownReplayCard[], empty: string, helpers: Helpers) {
  return found.length
    ? described(question, found.length > 1 ? "" : helpers.listed(found), found, helpers.listOf(found, false))
    : described(question, empty);
}

function describeTrigger(
  options: ReplayPromptDecision["request"]["options"],
  index: number,
  cardId: string,
): string | undefined {
  const timing = options?.triggerTimings?.[index] || options?.timing;
  const isInherited = options?.triggerIsInherited?.[index];
  const description = options?.triggerDescriptions?.[index];
  const clause =
    playerFacingEffectClause({ cardId, timing, description, isInherited }) ??
    cardEffectClauseForTiming(cardId, timing, isInherited);
  return clause?.replace(/\s+/gu, " ").trim();
}

function describePrompt({ request, response }: ReplayPromptDecision, helpers: Helpers): ReplayDecisionDescription {
  const { named, listOf, yesNo, getCardName, t } = helpers;
  const source = request.sourceCardId ? [{ cardId: request.sourceCardId }] : [];
  const options = request.options;
  const sourceName = request.sourceCardId ? getCardName(request.sourceCardId) : "";
  const passage = options?.effectTextEmphasis || options?.effectTextPart;
  const englishName = request.sourceCardId ? getCardDefinition(request.sourceCardId)?.nameEn : undefined;
  const asksOnlyByName = !request.promptText || request.promptText === englishName || request.promptText === sourceName;
  const effect = (passage || options?.effectText)?.replace(/\s+/gu, " ");
  const prompt = asksOnlyByName ? effect : request.promptText;
  const question = prompt && sourceName ? `${sourceName} — ${prompt}` : prompt || sourceName;
  switch (response.kind) {
    case "optional":
      return described(effect ? `${sourceName} — ${effect}` : question, yesNo(response.accept), source);
    case "chooseOption": {
      const label = options?.choiceClauses?.[response.optionIndex] || options?.choices?.[response.optionIndex];
      return described(question, label ?? `#${response.optionIndex + 1}`, source);
    }
    case "chooseTargets":
    case "selectCards": {
      const found = named(response.instanceIds);
      const assemblyCardId = options?.assemblyCardId;
      if (assemblyCardId) {
        const assemblyQuestion = t("overlay.assemblyTitle", { name: getCardName(assemblyCardId) });
        return describedCards(assemblyQuestion, found, t("overlay.assemblyPlayWithout"), helpers);
      }
      return describedCards(question, found, t("replay.decision.nothing"), helpers);
    }
    case "orderCards": {
      const found = named(response.order);
      return described(question, found.length > 1 ? "" : helpers.listed(found), found, listOf(found, true));
    }
    case "orderTriggers": {
      const keys = options?.triggerKeys ?? [];
      const order = (response.orderIndexes ?? response.order.map((key) => keys.indexOf(key))).filter(
        (index) => index >= 0,
      );
      const items = order.map((index) => {
        const cardId = options?.triggerCardIds?.[index];
        const preset = response.optionalAnswersByIndex?.[index] ?? response.optionalAnswers?.[keys[index] ?? ""];
        const name = cardId ? getCardName(cardId) : options?.triggerDescriptions?.[index] || `#${index + 1}`;
        const clause = cardId ? describeTrigger(options, index, cardId) : undefined;
        const text = `${name}${typeof preset === "boolean" ? ` (${yesNo(preset)})` : ""}`;
        return { cardId, text, ...(clause ? { effect: clause } : {}) };
      });
      const found = items.flatMap(({ cardId }) => (cardId ? [{ cardId }] : []));
      const [first] = items;
      const answer = [first?.text, first?.effect].filter(Boolean).join(" — ");
      return described(question, items.length > 1 ? "" : answer, found, { ordered: true, items });
    }
  }
}

function describeAction(
  { answer, prompt }: ReplayActionDecision,
  hand: readonly string[],
  { named, listed, listOf, yesNo, t }: Helpers,
): ReplayDecisionDescription {
  const question = t(ACTION_QUESTION[answer.type]);
  const subject = named([
    answer.type === "respondEvade" || answer.type === "respondBarrier"
      ? answer.permanentId
      : prompt?.kind === "blockWindowOpened" || prompt?.kind === "counterWindowOpened"
        ? prompt.attackerPermanentId
        : prompt?.kind === "alliancePrompt"
          ? prompt.permanentId
          : undefined,
  ]);
  switch (answer.type) {
    case "mulligan":
      return described(question, t(answer.keep ? "overlay.keep" : "overlay.mulligan"), named(hand));
    case "declareBlock": {
      const blocker = named([answer.blockerPermanentId]);
      return described(
        question,
        blocker.length ? listed(blocker) : t("overlay.confirmBlock"),
        [...subject, ...blocker],
        blocker.length ? listOf(blocker, false) : undefined,
      );
    }
    case "declineBlock":
      return described(question, t("overlay.takeAttack"), subject);
    case "respondAlliance": {
      const ally = named([answer.allyPermanentId]);
      return described(
        question,
        ally.length ? listed(ally) : t("overlay.passAlliance"),
        [...subject, ...ally],
        ally.length ? listOf(ally, false) : undefined,
      );
    }
    case "respondCounter": {
      const counter = named([answer.sourceInstanceId]);
      return described(
        question,
        counter.length ? listed(counter) : t("overlay.passCounter"),
        [...subject, ...counter],
        counter.length ? listOf(counter, false) : undefined,
      );
    }
    case "respondEvade":
    case "respondBarrier":
      return described(question, yesNo(answer.accept), subject);
  }
}
