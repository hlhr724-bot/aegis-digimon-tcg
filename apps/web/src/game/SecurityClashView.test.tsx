// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { SecurityClash } from "@/game/SecurityClashView";
import { buildSecurityRevealScene, type SecurityClashScene } from "@/game/securityClash";
import { readStylesheet } from "@/game/style/stylesheetSource";

const attackerFace = { x: 300, y: 500, width: 60, height: 80, angle: 90 };

vi.mock("@/game/fieldShatter", () => ({
  measureFieldShatterFace: () => attackerFace,
}));

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const pendingCheck = buildSecurityRevealScene({
  key: 7,
  revealedCardId: "BT1-010",
  defenderSeat: 1,
  viewerSeat: 0,
  attacker: { seat: 0, cardId: "BT1-019", permanentId: "attacker" },
});

const battleCheck: SecurityClashScene = { ...pendingCheck, resolution: "battle" };

const FIELD_RECTS: Record<string, [left: number, top: number, width: number, height: number]> = {
  "game-board": [0, 0, 1000, 800],
  "game-battle-row--opp": [100, 150, 800, 200],
  "battle-clash": [0, 0, 1000, 800],
};

function renderOnField(scene: SecurityClashScene, { attackerOnField = true } = {}) {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const name = Object.keys(FIELD_RECTS).find((key) => this.classList.contains(key));
    const [left, top, width, height] = name ? FIELD_RECTS[name]! : [0, 0, 0, 0];
    return new DOMRect(left, top, width, height);
  });
  const board = document.createElement("div");
  board.className = "game-board";
  board.innerHTML = `<div class="game-battle-row--opp"></div>${
    attackerOnField ? `<div class="game-permanent" data-permanent-id="attacker"></div>` : ""
  }`;
  document.body.append(board);
  const view = render(
    <I18nProvider>
      <SecurityClash scene={scene} board={board} />
    </I18nProvider>,
  );
  return { ...view, board };
}

function clashElement() {
  return screen.getByTestId("security-clash");
}

describe("a security battle fought on the field", () => {
  it("stands the revealed card on its owner's row, straight across from the attacker", () => {
    renderOnField(pendingCheck);

    expect(clashElement().style.getPropertyValue("--duel-x")).toBe("300px");
    expect(clashElement().style.getPropertyValue("--duel-y")).toBe("250px");
  });

  it("leaves the attacker on the field instead of drawing it a second time", () => {
    renderOnField(pendingCheck);

    expect(clashElement().querySelector('[data-role="revealed"]')).toBeTruthy();
    expect(clashElement().querySelector('[data-role="attacker"]')).toBeNull();
  });

  it("darkens only the field of the player who owns the revealed card", () => {
    renderOnField(pendingCheck);
    const shade = clashElement().querySelector<HTMLElement>(".battle-clash__shade")!;

    expect(shade.style.cssText).toBe("left: 100px; top: 150px; width: 800px; height: 200px;");
  });

  it("leaves a winning attacker still and unmarked", () => {
    renderOnField({ ...battleCheck, loser: { attacker: false, revealed: true } });

    expect(clashElement().querySelector(".battle-attacker-claw")).toBeNull();
    expect(clashElement().querySelector('[data-role="revealed"] .game-claw')).toBeTruthy();
  });

  it("claws the attacker where it stands when it loses", () => {
    renderOnField({ ...battleCheck, loser: { attacker: true, revealed: false } });

    expect(clashElement().querySelector<HTMLElement>(".battle-attacker-claw")!.style.cssText).toBe(
      "left: 270px; top: 460px; width: 60px; height: 80px; rotate: 90deg;",
    );
    expect(clashElement().querySelector('[data-role="revealed"] .game-claw')).toBeNull();
  });

  it("draws both cards when the attacker has already left the field", () => {
    renderOnField(battleCheck, { attackerOnField: false });

    expect(clashElement().dataset.duel).toBeUndefined();
    expect(clashElement().querySelector('[data-role="attacker"]')).toBeTruthy();
  });

  it.each([
    [{ attacker: false, revealed: true }, "DarkTyrannomon wins the battle"],
    [{ attacker: true, revealed: false }, "Agumon wins the battle"],
    [{ attacker: true, revealed: true }, "Both Digimon lose the battle"],
    [{ attacker: false, revealed: false }, "Battles the attacker"],
  ])("tells screen readers the outcome of %o", (loser, label) => {
    renderOnField({ ...battleCheck, loser });

    expect(clashElement().querySelector(".aegis-sr-only")!.textContent).toBe(label);
  });

  it("never takes the board's pointer input", () => {
    const css = readStylesheet("game.css");

    expect(css).toMatch(/\.battle-clash \{[^}]*pointer-events: none;/);
  });
});
