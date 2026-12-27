import { isInsideLiveArena3d } from "./arena3d/isInsideLiveArena3d";
import { findFieldPermanent } from "./findFieldPermanent";
import { measureFieldShatterFace, type FieldShatterFace } from "./fieldShatter";
import type { SecurityClashScene } from "./securityClash";

export type SecurityDuelFace = Pick<FieldShatterFace, "x" | "y" | "width" | "height" | "angle">;

export interface SecurityDuelPlacement {
  x: number;
  y: number;
  field?: { left: number; top: number; width: number; height: number };
  attackerFace?: SecurityDuelFace;
}

const EDGE_CLEARANCE = 8;

function clampCentre(centre: number, start: number, end: number, halfSize: number): number {
  const least = start + halfSize + EDGE_CLEARANCE;
  const most = end - halfSize - EDGE_CLEARANCE;
  return least > most ? (start + end) / 2 : Math.min(Math.max(centre, least), most);
}

export function measureSecurityDuel({
  board,
  layer,
  scene,
  card,
}: {
  board: HTMLElement;
  layer: HTMLElement;
  scene: SecurityClashScene;
  card: { width: number; height: number };
}): SecurityDuelPlacement | null {
  if (scene.cause === "destruction") return null;
  const row = board.querySelector(`.game-battle-row--${scene.revealed.side}`)?.getBoundingClientRect();
  if (!row?.width) return null;
  const attacker = scene.attacker?.permanentId ? findFieldPermanent(board, scene.attacker.permanentId) : undefined;
  const attackerFace = attacker && measureFieldShatterFace(attacker, board);
  if (scene.attacker && !attackerFace) return null;
  const boardBounds = board.getBoundingClientRect();
  const layerBounds = layer.getBoundingClientRect();
  const left = row.left - layerBounds.left;
  const top = row.top - layerBounds.top;
  const placedFace = attackerFace && {
    ...attackerFace,
    x: attackerFace.x + boardBounds.left - layerBounds.left,
    y: attackerFace.y + boardBounds.top - layerBounds.top,
  };
  return {
    x: clampCentre(placedFace?.x ?? left + row.width / 2, left, left + row.width, card.width / 2),
    y: clampCentre(top + row.height / 2, 0, layerBounds.height, card.height / 2),
    ...(isInsideLiveArena3d(board)
      ? {}
      : { field: { left, top, width: row.width, height: row.height }, attackerFace: placedFace }),
  };
}
