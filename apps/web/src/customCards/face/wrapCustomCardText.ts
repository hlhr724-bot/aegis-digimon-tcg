import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import { customCardFramedLineMetrics } from "@/customCards/face/customCardFramedLineMetrics";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { getTextRunFont } from "@/customCards/face/getTextRunFont";
import { getTextRunPadding } from "@/customCards/face/getTextRunPadding";
import type { CustomCardTextRun } from "@/customCards/face/splitCustomCardText";

export type CustomCardLineRun = CustomCardTextRun & { x: number; width: number };
export type CustomCardTextLine = { runs: CustomCardLineRun[]; width: number };

type Piece = CustomCardTextRun & { hasSpaceBefore: boolean };
type SizeParams = { font: FaceFont; measure: FaceTextMeasurer };
type Params = SizeParams & { runs: readonly CustomCardTextRun[]; width: number };
type PieceParams = SizeParams & { piece: CustomCardTextRun };

function isWord(tone: CustomCardTextTone): boolean {
  return tone === CustomCardTextTone.PLAIN.value || tone === CustomCardTextTone.REMINDER.value;
}

function splitPieces(runs: readonly CustomCardTextRun[]): Piece[] {
  const pieces: Piece[] = [];
  let hasSpaceBefore = false;
  for (const { text, tone } of runs) {
    if (!isWord(tone)) {
      pieces.push({ text, tone, hasSpaceBefore });
      hasSpaceBefore = false;
      continue;
    }
    for (const part of text.split(/(\s+)/)) {
      if (part.trim() === "") {
        hasSpaceBefore ||= part !== "";
        continue;
      }
      pieces.push({ text: part, tone, hasSpaceBefore });
      hasSpaceBefore = false;
    }
  }
  return pieces;
}

function groupUnbreakable(pieces: readonly Piece[]): Piece[][] {
  const groups: Piece[][] = [];
  for (const piece of pieces) {
    const group = groups.at(-1);
    const previous = group?.at(-1);
    const areBothTags = previous !== undefined && !isWord(previous.tone) && !isWord(piece.tone);
    if (group && !piece.hasSpaceBefore && !areBothTags) {
      group.push(piece);
    } else {
      groups.push([{ ...piece, hasSpaceBefore: piece.hasSpaceBefore || areBothTags }]);
    }
  }
  return groups;
}

function measurePiece({ piece, font, measure }: PieceParams): number {
  if (piece.tone === CustomCardTextTone.COLOR.value) {
    return font.size * customCardFramedLineMetrics.colorDotShare;
  }
  const width = measure({ text: piece.text, font: getTextRunFont({ tone: piece.tone, font }) });
  return width + 2 * getTextRunPadding({ tone: piece.tone, size: font.size });
}

function splitCharacters(group: readonly Piece[]): Piece[][] {
  return group.flatMap((piece) =>
    Array.from(piece.text, (text, index) => [{ ...piece, text, hasSpaceBefore: index === 0 && piece.hasSpaceBefore }]),
  );
}

export function wrapCustomCardText({ runs, width, font, measure }: Params): CustomCardTextLine[] {
  const spaceWidth = measure({ text: " ", font });
  let line: CustomCardTextLine = { runs: [], width: 0 };
  const lines = [line];

  const measureGroup = (group: readonly Piece[]) =>
    group.reduce((total, piece) => total + measurePiece({ piece, font, measure }), 0);

  const appendGroup = (group: readonly Piece[], groupWidth: number) => {
    const hasSpace = Boolean(group[0]?.hasSpaceBefore);
    let gap = hasSpace && line.runs.length > 0 ? spaceWidth : 0;
    if (line.runs.length > 0 && line.width + gap + groupWidth > width) {
      line = { runs: [], width: 0 };
      lines.push(line);
      gap = 0;
    }
    for (const piece of group) {
      const pieceWidth = measurePiece({ piece, font, measure });
      const previous = line.runs.at(-1);
      if (previous && previous.tone === piece.tone && isWord(piece.tone)) {
        previous.text += `${gap > 0 ? " " : ""}${piece.text}`;
        previous.width += gap + pieceWidth;
      } else {
        line.runs.push({ text: piece.text, tone: piece.tone, x: line.width + gap, width: pieceWidth });
      }
      line.width += gap + pieceWidth;
      gap = 0;
    }
  };

  for (const group of groupUnbreakable(splitPieces(runs))) {
    const groupWidth = measureGroup(group);
    if (groupWidth <= width) {
      appendGroup(group, groupWidth);
      continue;
    }
    for (const character of splitCharacters(group)) {
      appendGroup(character, measureGroup(character));
    }
  }
  return lines.filter(({ runs: lineRuns }) => lineRuns.length > 0);
}
