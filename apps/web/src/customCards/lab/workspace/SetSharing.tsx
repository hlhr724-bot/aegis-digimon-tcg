import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { canShareSet } from "@/customCards/lab/shared/canShareSet";
import { useAction } from "@/customCards/lab/shared/useAction";
import { CopyPermission } from "@/customCards/lab/workspace/CopyPermission";
import { ListingRequest } from "@/customCards/lab/workspace/ListingRequest";
import { VisibilityChoices } from "@/customCards/lab/workspace/VisibilityChoices";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Field } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import { pathForRoute } from "@/routes";
import { CopyLinkButton } from "@/screens/CopyLinkButton";
import "@/customCards/lab/workspace/workspace.css";

type Props = {
  set: OwnCustomSet;
  onChanged: (set: OwnCustomSet) => void;
  onReload: () => Promise<void>;
};

export function SetSharing({ set, onChanged, onReload }: Props) {
  const { t } = useTranslation();
  const { isPending, error, run } = useAction();
  if (set.moderation.state === CustomSetModerationState.BLOCKED.value) {
    return <p>{t("cardLab.workspace.blockedBody")}</p>;
  }
  if (set.latestBuild === null) {
    return <p>{t("cardLab.share.unpublished")}</p>;
  }
  const route = customCardsRoutes.setPage({ setId: set.setId });
  return (
    <div className="cc-set-sharing">
      {canShareSet(set) ? (
        <section>
          <p>{t("cardLab.share.lead")}</p>
          <div className="cc-set-sharing__link">
            <Field
              label={t("cardLab.share.link")}
              readOnly
              value={new URL(pathForRoute(route), window.location.origin).toString()}
              onFocus={(event) => event.target.select()}
            />
            <CopyLinkButton route={route} />
          </div>
        </section>
      ) : (
        <p>{t("cardLab.share.draft")}</p>
      )}
      <VisibilityChoices set={set} isPending={isPending} run={run} onChanged={onChanged} />
      <CopyPermission set={set} isPending={isPending} run={run} onChanged={onChanged} />
      <ListingRequest set={set} isPending={isPending} run={run} onReload={onReload} />
      <ActionError error={error} />
    </div>
  );
}
