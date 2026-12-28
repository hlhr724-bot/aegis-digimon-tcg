import type { Permanent } from "@aegis/shared";
import type { FieldCardAlignment } from "@/design/arenaAppearance/FieldCardAlignment";
import { getFieldCardAlignment } from "@/design/arenaAppearance/getFieldCardAlignment";
import { BattleLanes } from "@/design/battleLanes";
import { CARD_DIMENSIONS } from "@/design/webglCard/cardDimensions";
import { ARENA_ROW_LAYOUT, type ArenaLaneLayout } from "@/game/arena3d/field/arenaWorldLayout";
import type { ArenaRowSlot } from "@/game/arena3d/field/ArenaRowSlot";
import { ARENA_VISIBLE_SOURCE_LIMIT } from "@/game/arena3d/field/arenaCardStackLayout";
import { getArenaColumnX } from "@/game/arena3d/field/getArenaColumnX";
import type { FieldArrangement } from "@/game/screen/model/fieldArrangement";
import { Side } from "@/game/side";

type Params = {
  alignment?: FieldCardAlignment;
  wrapsCrowdedRows?: boolean;
  side: Side;
  lanes: ArenaLaneLayout;
  arrangement: FieldArrangement;
  isSuspended: (permanent: Permanent) => boolean;
};

type LaneCard = {
  fieldKey: string;
  permanent: Permanent;
  members: readonly Permanent[];
  suspended: boolean;
  sourceCount: number;
  linkCount: number;
};

type Footprint = {
  body: number;
  before: number;
  after: number;
};

type LaneParams = {
  alignmentShare: number;
  cards: readonly LaneCard[];
  side: Side;
  lanes: ArenaLaneLayout;
  depth: number;
  halfWidth: number;
};

type PackedParams = LaneParams & {
  maximumWidth: number;
};

type WrapPlan = {
  rows: readonly (readonly LaneCard[])[];
  width: number;
};

type SidePlacement = Pick<LaneParams, "side" | "lanes" | "alignmentShare">;

const MINIMUM_CLEARANCE = 0.06;

function measureFootprint(card: LaneCard, width: number): Footprint {
  const body = card.suspended ? width * CARD_DIMENSIONS.height : width;
  const visibleSources = Math.min(card.sourceCount, ARENA_VISIBLE_SOURCE_LIMIT);
  const before = visibleSources > 0 ? width * (0.05 + visibleSources * ARENA_ROW_LAYOUT.sourceStep) : 0;
  const after = card.linkCount > 0 ? width * (0.35 + card.linkCount * ARENA_ROW_LAYOUT.linkStep) : 0;
  return { body, before, after };
}

function fitsColumns(cards: readonly LaneCard[], lanes: ArenaLaneLayout): boolean {
  const width = ARENA_ROW_LAYOUT.cardWidth;
  return cards.every((card, index) => {
    const next = cards[index + 1];
    if (!next) {
      return true;
    }
    const left = measureFootprint(card, width);
    const right = measureFootprint(next, width);
    const reach = left.body / 2 + left.after + right.before + right.body / 2;
    return reach + MINIMUM_CLEARANCE <= lanes.columnPitch;
  });
}

function placeOnColumns({ cards, side, lanes, depth, alignmentShare }: LaneParams): ArenaRowSlot[] {
  const offset = (ARENA_ROW_LAYOUT.columns - cards.length) * alignmentShare;
  const start = side === Side.Viewer ? Math.floor(offset) : Math.ceil(offset);
  const z = side === Side.Viewer ? depth : -depth;
  return cards.map((card, index) => ({
    ...card,
    side,
    x: getArenaColumnX(start + index, lanes),
    z,
    width: ARENA_ROW_LAYOUT.cardWidth,
    column: start + index,
  }));
}

function measureNaturalWidth(cards: readonly LaneCard[]): number {
  const cardsWidth = cards.reduce((sum, card) => {
    const footprint = measureFootprint(card, ARENA_ROW_LAYOUT.cardWidth);
    return sum + footprint.body + footprint.before + footprint.after;
  }, 0);
  return cardsWidth + ARENA_ROW_LAYOUT.gap * (cards.length - 1);
}

function measureFittedWidth(cards: readonly LaneCard[], halfWidth: number): number {
  if (cards.length === 0) {
    return ARENA_ROW_LAYOUT.cardWidth;
  }
  return ARENA_ROW_LAYOUT.cardWidth * Math.min(1, (halfWidth * 2) / measureNaturalWidth(cards));
}

function placePacked({
  cards,
  side,
  lanes,
  depth,
  halfWidth,
  alignmentShare,
  maximumWidth,
}: PackedParams): ArenaRowSlot[] {
  const width = Math.min(maximumWidth, measureFittedWidth(cards, halfWidth));
  const scale = width / ARENA_ROW_LAYOUT.cardWidth;
  const gap = ARENA_ROW_LAYOUT.gap * scale;
  const gridEdge = getArenaColumnX(ARENA_ROW_LAYOUT.columns - 1, lanes) + ARENA_ROW_LAYOUT.cardWidth / 2;
  const packedWidth = measureNaturalWidth(cards) * scale;
  const freeSpace = Math.max(0, Math.min(gridEdge, halfWidth) * 2 - packedWidth);
  let cursor = -packedWidth / 2 + freeSpace * (alignmentShare - 0.5);
  const z = side === Side.Viewer ? depth : -depth;
  return cards.map((card) => {
    const footprint = measureFootprint(card, width);
    const x = cursor + footprint.before + footprint.body / 2;
    cursor += footprint.before + footprint.body + footprint.after + gap;
    return { ...card, side, x, z, width, column: undefined };
  });
}

function getRowHalfWidth(index: number, lanes: ArenaLaneLayout): number {
  return index === 0 && lanes.count === BattleLanes.Two ? lanes.halfWidth : lanes.backHalfWidth;
}

function getWidthForRowCount(count: number, lanes: ArenaLaneLayout): number {
  const depthPerWidth = count * CARD_DIMENSIONS.height + (count - 1) * ARENA_ROW_LAYOUT.rowGapRatio;
  return Math.min(ARENA_ROW_LAYOUT.cardWidth, (lanes.wrapHalfDepth * 2) / depthPerWidth);
}

function measureSmallestWidth(rows: readonly (readonly LaneCard[])[], lanes: ArenaLaneLayout): number {
  const widths = rows.map((cards, index) =>
    measureFittedWidth(
      cards.map((card) => ({ ...card, suspended: true })),
      getRowHalfWidth(index, lanes),
    ),
  );
  return Math.min(...widths);
}

function splitRow(cards: readonly LaneCard[]): (readonly LaneCard[])[] {
  const middle = Math.ceil(cards.length / 2);
  return [cards.slice(0, middle), cards.slice(middle)];
}

function planWrap(laneCards: readonly (readonly LaneCard[])[], lanes: ArenaLaneLayout): WrapPlan | undefined {
  let best: WrapPlan | undefined;
  let bestWidth = measureSmallestWidth(laneCards, lanes);
  if (bestWidth >= ARENA_ROW_LAYOUT.readableCardWidth) {
    return undefined;
  }
  const [digimon = [], support = []] = laneCards;
  const candidates = [
    [...splitRow(digimon), support],
    [digimon, ...splitRow(support)],
    [...splitRow(digimon), ...splitRow(support)],
  ];
  for (const candidate of candidates) {
    const rows = candidate.filter((cards) => cards.length > 0);
    const width = getWidthForRowCount(rows.length, lanes);
    const smallest = Math.min(width, measureSmallestWidth(rows, lanes));
    if (smallest > bestWidth + ARENA_ROW_LAYOUT.minimumWrapGain) {
      best = { rows, width };
      bestWidth = smallest;
    }
  }
  return best;
}

function placeWrapped({ rows, width: maximumWidth }: WrapPlan, placement: SidePlacement): ArenaRowSlot[] {
  const { lanes } = placement;
  const width = Math.min(
    maximumWidth,
    ...rows.map((cards, index) => measureFittedWidth(cards, getRowHalfWidth(index, lanes))),
  );
  const length = width * CARD_DIMENSIONS.height;
  const roomiestPitch = (lanes.wrapHalfDepth * 2 - length) / Math.max(1, rows.length - 1);
  const pitch = Math.min(roomiestPitch, length + ARENA_ROW_LAYOUT.maxRowGap);
  const center = (lanes.digimonDepth + lanes.supportDepth) / 2;
  return rows.flatMap((cards, index) =>
    placePacked({
      ...placement,
      cards,
      depth: center + (index - (rows.length - 1) / 2) * pitch,
      halfWidth: getRowHalfWidth(index, lanes),
      maximumWidth: width,
    }),
  );
}

function placeLane(params: LaneParams): ArenaRowSlot[] {
  if (params.cards.length === 0) {
    return [];
  }
  if (params.cards.length <= ARENA_ROW_LAYOUT.columns && fitsColumns(params.cards, params.lanes)) {
    return placeOnColumns(params);
  }
  return placePacked({ ...params, maximumWidth: ARENA_ROW_LAYOUT.cardWidth });
}

function buildLaneCard(
  permanent: Permanent,
  members: readonly Permanent[],
  fieldKey: string,
  isSuspended: Params["isSuspended"],
): LaneCard {
  return {
    fieldKey,
    permanent,
    members,
    suspended: isSuspended(permanent),
    sourceCount: permanent.stack?.length ?? 0,
    linkCount: permanent.linked?.length ?? 0,
  };
}

export function computeArenaRowSlots({
  side,
  lanes,
  arrangement,
  isSuspended,
  alignment,
  wrapsCrowdedRows = true,
}: Params): ArenaRowSlot[] {
  const placement: SidePlacement = { side, lanes, alignmentShare: getFieldCardAlignment(alignment).share };
  const digimon = arrangement.digimon.map((permanent) =>
    buildLaneCard(permanent, [permanent], permanent.permanentId, isSuspended),
  );
  const support = arrangement.support.map((group) =>
    buildLaneCard(group.members[0]!, group.members, group.key, isSuspended),
  );
  const laneCards = lanes.count === BattleLanes.One ? [[...digimon, ...support]] : [digimon, support];
  const wrapPlan = wrapsCrowdedRows ? planWrap(laneCards, lanes) : undefined;
  if (wrapPlan) {
    return placeWrapped(wrapPlan, placement);
  }
  const depths = [lanes.digimonDepth, lanes.supportDepth];
  return laneCards.flatMap((cards, index) =>
    placeLane({ ...placement, cards, depth: depths[index]!, halfWidth: getRowHalfWidth(index, lanes) }),
  );
}
