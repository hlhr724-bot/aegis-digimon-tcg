import type { CustomScriptSuggestion } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import type { PutCustomCardRequest, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CardEditorScreen } from "@/customCards/editor/CardEditorScreen";
import { renderLabScreen } from "@/customCards/lab/testkit/renderLabScreen";
import { stubLabFetch } from "@/customCards/lab/testkit/stubLabFetch";

type Params = {
  set: OwnCustomSet;
  cardNumber?: number;
  savedNumber?: number;
  suggest?: (request: Record<string, string>) => CustomScriptSuggestion | Response;
  answerSave?: () => Response | undefined;
  waitForSave?: () => Promise<void>;
  answerImage?: () => unknown;
};

const NEW_CARD_NUMBER = 3;

export function openCardEditor({
  set,
  cardNumber,
  savedNumber = cardNumber ?? NEW_CARD_NUMBER,
  suggest,
  answerSave,
  waitForSave,
  answerImage,
}: Params) {
  const { setId } = set;
  const setPath = `/account/custom-sets/${setId}`;
  const savedCards: PutCustomCardRequest[] = [];
  const requests = stubLabFetch({
    [`GET ${setPath}`]: () => set,
    [`POST ${setPath}/builds`]: () => ({ ok: true, build: { setId, build: 4, kind: "preview" } }),
    [`POST ${setPath}/images`]: () => answerImage?.() ?? { hash: "b".repeat(64) },
    [`POST ${setPath}/script-suggestions`]: ({ body }) =>
      suggest?.(body as Record<string, string>) ?? { script: null, clauses: [], isComplete: false },
    [`PUT ${setPath}/cards/${savedNumber}`]: async ({ body }) => {
      await waitForSave?.();
      const refusal = answerSave?.();
      if (refusal) {
        return refusal;
      }
      const card = body as PutCustomCardRequest;
      savedCards.push(card);
      return { ...card, cardNumber: savedNumber, scriptProblems: [], updatedAt: 1 };
    },
  });
  const { navigate } = renderLabScreen({
    signedIn: true,
    renderScreen: (props) => <CardEditorScreen {...props} setId={setId} cardNumber={cardNumber} />,
  });
  return { navigate, requests, savedCards };
}
