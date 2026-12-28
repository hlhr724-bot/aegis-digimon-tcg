// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { Permanent } from "@aegis/shared/schema/Permanent";
import { afterEach, beforeEach, expect, it } from "vitest";
import { FieldMoveButtons } from "@/game/fieldOrder/FieldMoveButtons";
import { FieldOrderHint } from "@/game/fieldOrder/FieldOrderHint";
import { fieldOrderStore } from "@/game/fieldOrder/fieldOrderStore";
import { getFieldMove } from "@/game/fieldOrder/getFieldMove";
import { orderFieldDigimon } from "@/game/fieldOrder/orderFieldDigimon";
import { useFieldOrder } from "@/game/fieldOrder/useFieldOrder";
import { arrangeField } from "@/game/screen/model/fieldArrangement";
import { I18nProvider } from "@/i18n/I18nProvider";

beforeEach(() => {
  localStorage.clear();
  fieldOrderStore.setIds({ matchId: "", ids: [] });
});
afterEach(cleanup);

function buildPermanent({ permanentId, cardId }: { permanentId: string; cardId: string }): Permanent {
  const topCard = Object.assign(new CardInstance(), { cardId, instanceId: `${permanentId}-card`, faceUp: true });
  return Object.assign(new Permanent(), { permanentId, topCard });
}

const agumon = buildPermanent({ permanentId: "agumon", cardId: "ST1-03" });
const firstTai = buildPermanent({ permanentId: "first-tai", cardId: "ST1-12" });
const gabumon = buildPermanent({ permanentId: "gabumon", cardId: "BT1-009" });
const secondTai = buildPermanent({ permanentId: "second-tai", cardId: "ST1-12" });
const biyomon = buildPermanent({ permanentId: "biyomon", cardId: "ST1-02" });
const field = [agumon, firstTai, gabumon, secondTai, biyomon];

function idsOf(permanents: readonly Permanent[]) {
  return permanents.map((permanent) => permanent.permanentId);
}

function MoveMenu({ matchId, permanentId }: { matchId: string; permanentId: string }) {
  const chosenIds = useFieldOrder(matchId);
  const move = getFieldMove({ matchId, permanents: field, chosenIds, permanentId });
  return (
    <I18nProvider>
      <output>{idsOf(orderFieldDigimon({ permanents: field, chosenIds })).join(" ")}</output>
      {move ? <FieldMoveButtons move={move} /> : null}
    </I18nProvider>
  );
}

function getMoveButton(name: string) {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

it("moves a Digimon one place at a time and stops at the ends of the row", () => {
  render(<MoveMenu matchId="match" permanentId="agumon" />);
  expect(getMoveButton("Move left").disabled).toBe(true);

  fireEvent.click(getMoveButton("Move right"));
  expect(screen.getByRole("status").textContent).toBe("gabumon first-tai agumon second-tai biyomon");
  expect(getMoveButton("Move left").disabled).toBe(false);

  fireEvent.click(getMoveButton("Move right"));
  expect(screen.getByRole("status").textContent).toBe("gabumon first-tai biyomon second-tai agumon");
  expect(getMoveButton("Move right").disabled).toBe(true);
});

it("offers no move for a Tamer or for a Digimon alone on the field", () => {
  const params = { matchId: "match", chosenIds: [] };
  expect(getFieldMove({ ...params, permanents: field, permanentId: "first-tai" })).toBeUndefined();
  expect(getFieldMove({ ...params, permanents: [agumon, firstTai], permanentId: "agumon" })).toBeUndefined();
});

it("puts a new Digimon at the end and keeps identical Tamers grouped", () => {
  const ordered = orderFieldDigimon({ permanents: field, chosenIds: ["gabumon", "gone", "agumon"] });
  const arrangement = arrangeField(ordered, { isSuspended: () => false, isSingledOut: () => false });
  expect(idsOf(arrangement.digimon)).toEqual(["gabumon", "agumon", "biyomon"]);
  expect(arrangement.support.map((group) => ({ key: group.key, members: idsOf(group.members) }))).toEqual([
    { key: "first-tai", members: ["first-tai", "second-tai"] },
  ]);
});

it("keeps the play order in another match", () => {
  render(<MoveMenu matchId="first-match" permanentId="agumon" />);
  fireEvent.click(getMoveButton("Move right"));
  cleanup();

  render(<MoveMenu matchId="second-match" permanentId="agumon" />);
  expect(screen.getByRole("status").textContent).toBe("agumon first-tai gabumon second-tai biyomon");
});

it("keeps the other seat's row when the board turns between moves", () => {
  const moveRight = (permanents: Permanent[], permanentId: string) =>
    getFieldMove({
      matchId: "match",
      permanents,
      chosenIds: fieldOrderStore.getIds("match"),
      permanentId,
    })?.onMoveRight?.();
  moveRight([agumon, gabumon], "agumon");
  const otherField = ["c", "d"].map((permanentId) => buildPermanent({ permanentId, cardId: "ST1-02" }));
  moveRight(otherField, "c");

  const chosenIds = fieldOrderStore.getIds("match");
  expect(idsOf(orderFieldDigimon({ permanents: otherField, chosenIds }))).toEqual(["d", "c"]);
  expect(idsOf(orderFieldDigimon({ permanents: [agumon, gabumon], chosenIds }))).toEqual(["gabumon", "agumon"]);
});

it("teaches the drag beside the move buttons", () => {
  render(<MoveMenu matchId="match" permanentId="agumon" />);
  expect(screen.getByText("Drag a Digimon along the row to reorder it")).toBeTruthy();
});

it.each([
  { way: "taps it", learn: () => fireEvent.click(screen.getByRole("button", { name: /^Drag a Digimon/ })) },
  {
    way: "reorders the row",
    learn: () => act(() => fieldOrderStore.setIds({ matchId: "match", ids: ["gabumon", "agumon"] })),
  },
])("shows the first-time hint until the player $way, then never again", ({ learn }) => {
  const hint = (matchId: string) => (
    <I18nProvider>
      <FieldOrderHint matchId={matchId} />
    </I18nProvider>
  );
  render(hint("match"));
  learn();
  expect(screen.queryByRole("button")).toBeNull();
  cleanup();

  render(hint("next-match"));
  expect(screen.queryByRole("button")).toBeNull();
});
