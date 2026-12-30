import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import { endLineWithEllipsis } from "@/customCards/face/endLineWithEllipsis";
import { CustomCardFramedLine } from "@/customCards/face/CustomCardFramedLine";
import { customCardFramedLineMetrics } from "@/customCards/face/customCardFramedLineMetrics";
import { getCustomCardFramedLine } from "@/customCards/face/getCustomCardFramedLine";
import { splitCustomCardText, type CustomCardTextRun } from "@/customCards/face/splitCustomCardText";
import { wrapCustomCardText, type CustomCardTextLine } from "@/customCards/face/wrapCustomCardText";

export type CustomCardSection = { block: CustomCardTextBlock; text: string; fixedHeight: number };
export type FittedFrame = { kind: CustomCardFramedLine; font: FaceFont; offsetX: number };
export type FittedParagraphLine = CustomCardTextLine & {
  isParagraphStart: boolean;
  gapBefore: number;
  frame?: FittedFrame;
};
export type FittedSection = {
  block: CustomCardTextBlock;
  lines: FittedParagraphLine[];
  height: number;
  isCut: boolean;
};

export type FittedSections = {
  sections: FittedSection[];
  font: FaceFont;
  lineHeight: number;
};

export type CustomCardTextType = Omit<FaceFont, "size"> & {
  sizeMax: number;
  comfortableSizeMin: number;
  sizeMin: number;
  lineHeightShare: number;
};

type Params = {
  sections: readonly CustomCardSection[];
  width: number;
  comfortableHeight: number;
  maxHeight: number;
  measure: FaceTextMeasurer;
  type?: CustomCardTextType;
};

type FitParams = Params & { type: CustomCardTextType };
type SizeParams = Pick<FitParams, "sections" | "width" | "measure" | "type"> & { fontSize: number };
type FramedLineParams = Pick<FitParams, "measure"> & {
  kind: CustomCardFramedLine;
  runs: readonly CustomCardTextRun[];
  width: number;
  font: FaceFont;
};
type LinesParams = { lines: readonly FittedParagraphLine[]; lineHeight: number };
type ParagraphLine = Omit<FittedParagraphLine, "gapBefore">;
type GapParams = { line: ParagraphLine; previous?: ParagraphLine; fontSize: number };

const DEFAULT_TYPE: CustomCardTextType = {
  family: customCardFaceFonts.body,
  weight: 520,
  sizeMax: 27,
  comfortableSizeMin: 21,
  sizeMin: 15,
  lineHeightShare: 1.38,
};
const PARAGRAPH_GAP_SHARE = 0.3;
const FRAME_GAP_SHARE = 0.6;

function fitFramedLine({ kind, runs, width, font, measure }: FramedLineParams): ParagraphLine[] {
  const wrapAtScale = (scale: number) => {
    const scaledFont = { ...font, size: font.size * scale, isItalic: true };
    const lines = wrapCustomCardText({ runs, width, font: scaledFont, measure });
    const widest = Math.max(...lines.map((line) => line.width));
    const offsetX = kind === CustomCardFramedLine.RULE.value ? width - widest : 0;
    return lines.map((line, index) => ({
      ...line,
      isParagraphStart: index === 0,
      frame: { kind, font: scaledFont, offsetX },
    }));
  };
  const scales = customCardFramedLineMetrics.oneLineScales;
  return scales.map(wrapAtScale).find((lines) => lines.length === 1) ?? wrapAtScale(1);
}

function getFrameInset(fontSize: number): number {
  return 2 * fontSize * customCardFramedLineMetrics.textInsetShare;
}

function getGapBefore({ line, previous, fontSize }: GapParams): number {
  if (!previous || !line.isParagraphStart) {
    return 0;
  }
  return fontSize * (line.frame || previous.frame ? FRAME_GAP_SHARE : PARAGRAPH_GAP_SHARE);
}

function getLinesHeight({ lines, lineHeight }: LinesParams): number {
  return lines.reduce((total, line) => total + lineHeight + line.gapBefore, 0);
}

function fitAtSize({ sections, width, measure, type, fontSize }: SizeParams): FittedSections {
  const font = { family: type.family, size: fontSize, weight: type.weight };
  const lineHeight = fontSize * type.lineHeightShare;
  const fitted = sections.map(({ block, text, fixedHeight }) => {
    const paragraphLines = splitCustomCardText(text).flatMap((runs): ParagraphLine[] => {
      const kind = getCustomCardFramedLine(runs);
      if (kind) {
        return fitFramedLine({ kind, runs, width: width - getFrameInset(fontSize), font, measure });
      }
      return wrapCustomCardText({ runs, width, font, measure }).map((line, index) => ({
        ...line,
        isParagraphStart: index === 0,
      }));
    });
    const lines = paragraphLines.map((line, index) => ({
      ...line,
      gapBefore: getGapBefore({ line, previous: paragraphLines[index - 1], fontSize }),
    }));
    return {
      block,
      lines,
      height: fixedHeight + getLinesHeight({ lines, lineHeight }),
      isCut: false,
    };
  });
  return { sections: fitted, font, lineHeight };
}

function getTotalHeight(sections: readonly FittedSection[]): number {
  return sections.reduce((total, section) => total + section.height, 0);
}

function cutToHeight({ sections, width, maxHeight, measure, type }: FitParams): FittedSections {
  const fit = fitAtSize({ sections, width, measure, type, fontSize: type.sizeMin });
  const { font, lineHeight } = fit;
  const shortestFirst = [...fit.sections].sort((left, right) => left.height - right.height);
  let heightLeft = maxHeight;
  const cutByBlock = new Map<CustomCardTextBlock, FittedSection>();
  shortestFirst.forEach((section, index) => {
    const share = heightLeft / (shortestFirst.length - index);
    const fixedHeight = section.height - getLinesHeight({ ...section, lineHeight });
    let lines = section.lines;
    while (lines.length > 1 && fixedHeight + getLinesHeight({ lines, lineHeight }) > share) {
      lines = lines.slice(0, -1);
    }
    const isCut = lines.length < section.lines.length;
    const lastLine = lines.at(-1);
    if (isCut && lastLine) {
      const { frame } = lastLine;
      const line = endLineWithEllipsis({
        line: lastLine,
        width: frame ? width - getFrameInset(font.size) : width,
        font: frame?.font ?? font,
        measure,
      });
      lines = [...lines.slice(0, -1), { ...lastLine, ...line }];
    }
    const height = fixedHeight + getLinesHeight({ lines, lineHeight });
    heightLeft -= height;
    cutByBlock.set(section.block, { ...section, lines, height, isCut });
  });
  return { ...fit, sections: fit.sections.map((section) => cutByBlock.get(section.block) ?? section) };
}

export function fitCustomCardSections({ type = DEFAULT_TYPE, ...params }: Params): FittedSections {
  const { comfortableHeight, maxHeight } = params;
  for (let fontSize = type.sizeMax; fontSize >= type.sizeMin; fontSize -= 1) {
    const fit = fitAtSize({ ...params, type, fontSize });
    const height = getTotalHeight(fit.sections);
    if (height <= comfortableHeight || (fontSize <= type.comfortableSizeMin && height <= maxHeight)) {
      return fit;
    }
  }
  return cutToHeight({ ...params, type });
}
