import { useMemo, useState } from "react";
import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import type { CardColor } from "@aegis/shared/schema/enums";
import { getCustomImageUrl } from "@/customCards/api/getCustomImageUrl";
import { buildSetCoverPaths, type SetCoverTone } from "@/customCards/lab/shared/buildSetCoverPaths";
import { COLORS, colorKey, type GameColor } from "@/design/theme";
import "@/customCards/lab/shared/lab.css";

type Props = { set: Pick<CustomSetSummary, "name" | "colors" | "coverImageHash"> };

function getPalette(color: CardColor | undefined): GameColor {
  return COLORS[color === undefined ? "White" : colorKey(color)];
}

function getBrightColor({ base }: GameColor): string {
  return `color-mix(in srgb, ${base} 58%, white)`;
}

export function SetCover({ set: { name, colors, coverImageHash } }: Props) {
  const [failedHash, setFailedHash] = useState<string>();
  const paths = useMemo(() => buildSetCoverPaths(name), [name]);
  const main = getPalette(colors[0]);
  const second = getPalette(colors[1] ?? colors[0]);
  const fills: Record<SetCoverTone, string> = {
    base: main.base,
    bright: getBrightColor(main),
    deep: main.knock,
    edge: getBrightColor(second),
    spark: second.knock,
    accent: second.base,
  };
  return (
    <span className="cc-set-cover" aria-hidden="true">
      {coverImageHash && coverImageHash !== failedHash ? (
        <img
          src={getCustomImageUrl(coverImageHash)}
          alt=""
          loading="lazy"
          onError={() => setFailedHash(coverImageHash)}
        />
      ) : (
        <svg viewBox="0 0 56 32" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges">
          {(Object.keys(paths) as SetCoverTone[]).map((tone) => (
            <path key={tone} d={paths[tone]} fill={fills[tone]} />
          ))}
        </svg>
      )}
    </span>
  );
}
