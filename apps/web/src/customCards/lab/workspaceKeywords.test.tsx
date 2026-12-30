import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { CustomKeywordContents } from "@aegis/shared/customCards/CustomKeywordContracts";
import type {
  CustomScriptSuggestion,
  SuggestCustomScriptRequest,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SetWorkspaceScreen } from "@/customCards/lab/SetWorkspaceScreen";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";
import { renderLabScreen } from "@/customCards/lab/testkit/renderLabScreen";
import { stubLabFetch } from "@/customCards/lab/testkit/stubLabFetch";

const setId = "K7M4Q2XP";
const SET = `/account/custom-sets/${setId}`;
const keywordId = "2f0f7a52-6f0f-4c52-9a57-0f6f3c0b7d11";
const berserk = { keywordId, name: "Berserk", reminder: "This Digimon hits harder.", script: null };

const draw = (amount: number) => ({
  effects: [{ trigger: "WhenAttacking", actions: [{ kind: "Draw", controller: "mine", amount }] }],
});

function readExplanation({ effectText }: SuggestCustomScriptRequest): CustomScriptSuggestion {
  const amount = Number(/draw (\d+) card/.exec(effectText ?? "")?.[1] ?? 0);
  const clause = { section: CustomTextSection.EFFECT.value, text: effectText ?? "", cardIds: [], similar: [] };
  return amount > 0
    ? {
        script: JSON.stringify(draw(amount), null, 2),
        clauses: [{ ...clause, match: CustomClauseMatch.EXACT.value, effectCount: 1 }],
        isComplete: true,
      }
    : {
        script: null,
        clauses: [{ ...clause, match: CustomClauseMatch.NONE.value, effectCount: 0 }],
        isComplete: false,
      };
}

async function openKeywords(set: OwnCustomSet) {
  const server = { set };
  const saved: CustomKeywordContents[] = [];
  vi.stubGlobal("crypto", Object.assign(Object.create(crypto), { randomUUID: () => keywordId }));
  stubLabFetch({
    [`GET ${SET}`]: () => server.set,
    [`PUT ${SET}/keywords/${keywordId}`]: ({ body }) => {
      const request = body as CustomKeywordContents;
      saved.push(request);
      server.set = { ...server.set, keywords: [{ keywordId, ...request }] };
      return server.set;
    },
    [`POST ${SET}/script-suggestions`]: ({ body }) => {
      expect(body).toMatchObject({ isKeywordBody: true });
      return readExplanation(body as SuggestCustomScriptRequest);
    },
    [`DELETE ${SET}/keywords/${keywordId}`]: () => {
      server.set = { ...server.set, keywords: [] };
      return server.set;
    },
  });
  renderLabScreen({ signedIn: true, renderScreen: (props) => <SetWorkspaceScreen setId={setId} {...props} /> });
  fireEvent.click(await screen.findByRole("button", { name: /^Keywords/ }));
  return saved;
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the keywords of a set", () => {
  it("creates a keyword and refuses an official name", async () => {
    const saved = await openKeywords(createOwnSet());
    fireEvent.click(screen.getByRole("button", { name: /Add a keyword/ }));
    type("Name", "Blocker");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText(/The name of an official keyword/)).toBeTruthy();
    expect(saved).toEqual([]);
    type("Name", " Berserk ");
    type("Explanation", berserk.reminder);
    expect(await screen.findByText("Aegis does not understand this text yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("button", { name: "Edit Berserk" })).toBeTruthy();
    expect(saved).toEqual([{ name: "Berserk", reminder: berserk.reminder, script: null }]);
  });

  it("turns the explanation into effects and reads it again when it changes", async () => {
    const saved = await openKeywords(createOwnSet());
    fireEvent.click(screen.getByRole("button", { name: /Add a keyword/ }));
    type("Name", "Berserk");
    type("Explanation", "When this Digimon attacks, draw 1 card.");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
    expect(await screen.findByText(/Effects ready/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(await screen.findByRole("button", { name: "Edit Berserk" }));
    expect(await screen.findByText(/Effects ready/)).toBeTruthy();
    type("Explanation", "When this Digimon attacks, draw 2 cards.");
    const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
    await waitFor(() => expect(save.disabled).toBe(false), { timeout: 3_000 });
    fireEvent.click(save);
    await waitFor(() => expect(saved).toHaveLength(2));
    expect(saved.map(({ script }) => JSON.parse(script!))).toMatchObject([draw(1), draw(2)]);
  });

  it("replaces effects made by hand only when the author asks", async () => {
    const saved = await openKeywords(createOwnSet({ keywords: [{ ...berserk, script: JSON.stringify(draw(3)) }] }));
    fireEvent.click(screen.getByRole("button", { name: "Edit Berserk" }));
    type("Explanation", "When this Digimon attacks, draw 1 card.");
    fireEvent.click(await screen.findByRole("button", { name: "Use the text" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(JSON.parse(saved[0]!.script!)).toMatchObject(draw(1));
  });

  it("keeps the effects when only the explanation changes", async () => {
    const script = JSON.stringify({
      effects: [{ trigger: "WhenAttacking", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }],
    });
    const saved = await openKeywords(createOwnSet({ keywords: [{ ...berserk, script }] }));
    fireEvent.click(screen.getByRole("button", { name: "Edit Berserk" }));
    type("Explanation", "Draw when it attacks.");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]!.reminder).toBe("Draw when it attacks.");
    expect(JSON.parse(saved[0]!.script!)).toMatchObject(JSON.parse(script));
  });

  it("deletes a keyword only after confirmation", async () => {
    await openKeywords(createOwnSet({ keywords: [berserk] }));
    fireEvent.click(screen.getByRole("button", { name: "Delete Berserk" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText(/stop working until you change them/)).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Delete keyword" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Edit Berserk" })).toBeNull());
  });
});
