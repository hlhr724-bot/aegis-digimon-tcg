import type { ReactNode } from "react";
import type { CustomBuildSummary } from "@aegis/shared/customCards/CustomBuildContracts";
import type { CardColor } from "@aegis/shared/schema/enums";
import { SetVersionTag } from "@/customCards/components/SetVersionTag";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import type { SetGlyphSize } from "@/customCards/glyph/SetGlyphSize";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/setIdentityRow.css";

type Props = {
  name: string;
  colors: readonly CardColor[];
  iconImageHash?: string | null;
  authorName?: string;
  build?: Pick<CustomBuildSummary, "build" | "version"> | null;
  locked?: boolean;
  glyphSize?: SetGlyphSize;
  trailing?: ReactNode;
};

export function SetIdentityRow({
  name,
  colors,
  iconImageHash,
  authorName,
  build,
  locked,
  glyphSize = "medium",
  trailing,
}: Props) {
  const { t } = useTranslation();
  return (
    <div className="cc-set-identity">
      <SetGlyph name={name} colors={colors} iconImageHash={iconImageHash} size={glyphSize} />
      <div className="cc-set-identity__copy">
        <span className="cc-set-identity__title">
          <b>{name}</b>
          {build === undefined ? null : <SetVersionTag build={build} locked={locked} />}
        </span>
        {authorName ? <small>{t("customCards.set.byAuthor", { author: authorName })}</small> : null}
      </div>
      {trailing ? <div className="cc-set-identity__trailing">{trailing}</div> : null}
    </div>
  );
}
