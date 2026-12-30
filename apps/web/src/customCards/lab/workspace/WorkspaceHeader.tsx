import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { hasDraftChanges } from "@/customCards/lab/shared/hasDraftChanges";
import { OwnSetBadge } from "@/customCards/lab/shared/OwnSetBadge";
import { getNextVersion } from "@/customCards/lab/workspace/getNextVersion";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = {
  set: OwnCustomSet;
  isLocked: boolean;
  isTesting: boolean;
  onTest: () => void;
  onShare: () => void;
  onPublish: () => void;
};

export function WorkspaceHeader({ set, isLocked, isTesting, onTest, onShare, onPublish }: Props) {
  const { t } = useTranslation();
  const { name, colors, iconImageHash, cards, latestBuild } = set;
  const version = latestBuild?.version ?? null;
  const nextVersion = getNextVersion(set);
  let draftLine = t("cardLab.workspace.firstDraft");
  if (version !== null) {
    draftLine = hasDraftChanges(set)
      ? t("cardLab.workspace.draftOf", { version: nextVersion })
      : t("cardLab.workspace.noChanges", { version });
  }
  return (
    <header className="cc-workspace-header">
      <SetGlyph name={name} colors={colors} iconImageHash={iconImageHash} size="large" />
      <div className="cc-workspace-header__copy">
        <h1>{name}</h1>
        <p>
          <OwnSetBadge set={set} />
          <span>{draftLine}</span>
        </p>
      </div>
      {isLocked || (!cards.length && !latestBuild) ? null : (
        <div className="cc-workspace-header__actions">
          <Button variant="secondary" icon={Icons.Bot} disabled={isTesting || cards.length === 0} onClick={onTest}>
            {t(isTesting ? "cardLab.workspace.testing" : "cardLab.workspace.test")}
          </Button>
          {latestBuild ? (
            <Button variant="secondary" icon={Icons.Link2} onClick={onShare}>
              {t("cardLab.workspace.share")}
            </Button>
          ) : null}
          <Button className="cc-workspace-header__publish" icon={Icons.Upload} onClick={onPublish}>
            {t("cardLab.workspace.publish", { version: nextVersion })}
          </Button>
        </div>
      )}
    </header>
  );
}
