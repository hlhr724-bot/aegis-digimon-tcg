import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { hasDraftChanges } from "@/customCards/lab/shared/hasDraftChanges";
import { VersionHistory } from "@/customCards/lab/shared/VersionHistory";
import { getNextVersion } from "@/customCards/lab/workspace/getNextVersion";
import { isCardChanged } from "@/customCards/lab/workspace/isCardChanged";
import { Icons } from "@/design/icons";
import { Badge } from "@/design/primitives";
import type { Translate } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

type Props = { set: OwnCustomSet };

function getDraftSummary({ set, t }: Props & { t: Translate }): string {
  const version = set.latestBuild?.version ?? null;
  if (version === null) {
    return t("cardLab.workspace.neverPublished");
  }
  const count = set.cards.filter((card) => isCardChanged({ card, set })).length;
  if (count > 0) {
    return t(count === 1 ? "cardLab.workspace.changedOne" : "cardLab.workspace.changedOther", { count, version });
  }
  return t(hasDraftChanges(set) ? "cardLab.workspace.edited" : "cardLab.workspace.noChanges", { version });
}

export function WorkspaceVersions({ set }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <p className="cc-lab-lead">{t("cardLab.workspace.versionsLead")}</p>
      <VersionHistory
        builds={set.builds.filter(({ kind }) => kind === CustomBuildKind.PUBLISHED.value)}
        draft={
          <>
            <div className="cc-versions__title">
              <b>{t("cardLab.workspace.draftOf", { version: getNextVersion(set) })}</b>
              <Badge>
                <Icons.Lock size={12} />
                {t("cardLab.workspace.onlyYou")}
              </Badge>
            </div>
            <p>{getDraftSummary({ set, t })}</p>
          </>
        }
      />
    </>
  );
}
