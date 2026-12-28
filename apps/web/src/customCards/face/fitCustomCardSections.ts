import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import { endLineWithEllipsis } from "@/customCards/face/endLineWithEllipsis";
import { splitCustomCardText } from "@/customCards/face/splitCustomCardText";
import { wrapCustomCardText, type CustomCardTextLine } from "@/customCards/face/wrapCustomCardText";

export type CustomCardSection = { block: CustomCardTextBlock; text: string; fixedHeight: number };
export type FittedParagraphLine = CustomCardTextLine & { isParagraphStart: boolean };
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
  paragraphGap: number;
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
type LinesParams = { lines: readonly FittedParagraphLine[]; lineHeight: number; paragraphGap: number };

const DEFAULT_TYPE: CustomCardTextType = {
  family: customCardFaceFonts.body,
  weight: 520,
  sizeMax: 27,
  comfortableSizeMin: 21,
  sizeMin: 15,
  lineHeightShare: 1.38,
};
const PARAGRAPH_GAP_SHARE = 0.3;

function getLinesHeight({ lines, lineHeight, paragraphGap }: LinesParams): number {
  const gaps = Math.max(0, lines.filter((line) => line.isParagraphStart).length - 1);
  return lines.length * lineHeight + gaps * paragraphGap;
}

function fitAtSize({ sections, width, measure, type, fontSize }: SizeParams): FittedSections {
  const font = { family: type.family, size: fontSize, weight: type.weight };
  const lineHeight = fontSize * type.lineHeightShare;
  const paragraphGap = fontSize * PARAGRAPH_GAP_SHARE;
  const fitted = sections.map(({ block, text, fixedHeight }) => {
    const lines = splitCustomCardText(text).flatMap((runs) =>
      wrapCustomCardText({ runs, width, font, measure }).map((line, index) => ({
        ...line,
        isParagraphStart: index === 0,
      })),
    );
    return {
      block,
      lines,
      height: fixedHeight + getLinesHeight({ lines, lineHeight, paragraphGap }),
      isCut: false,
    };
  });
  return { sections: fitted, font, lineHeight, paragraphGap };
}

function getTotalHeight(sections: readonly FittedSection[]): number {
  return sections.reduce((total, section) => total + section.height, 0);
}

function cutToHeight({ sections, width, maxHeight, measure, type }: FitParams): FittedSections {
  const fit = fitAtSize({ sections, width, measure, type, fontSize: type.sizeMin });
  const { font, lineHeight, paragraphGap } = fit;
  const shortestFirst = [...fit.sections].sort((left, right) => left.height - right.height);
  let heightLeft = maxHeight;
  const cutByBlock = new Map<CustomCardTextBlock, FittedSection>();
  shortestFirst.forEach((section, index) => {
    const share = heightLeft / (shortestFirst.length - index);
    const fixedHeight = section.height - getLinesHeight({ ...section, lineHeight, paragraphGap });
    let lines = section.lines;
    while (lines.length > 1 && fixedHeight + getLinesHeight({ lines, lineHeight, paragraphGap }) > share) {
      lines = lines.slice(0, -1);
    }
    const isCut = lines.length < section.lines.length;
    const lastLine = lines.at(-1);
    if (isCut && lastLine) {
      const line = endLineWithEllipsis({ line: lastLine, width, font, measure });
      lines = [...lines.slice(0, -1), { ...line, isParagraphStart: lastLine.isParagraphStart }];
    }
    const height = fixedHeight + getLinesHeight({ lines, lineHeight, paragraphGap });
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
