import type { LibraryCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { SetIdentityRow } from "@/customCards/components/SetIdentityRow";
import { SetVersionTag } from "@/customCards/components/SetVersionTag";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { useAction } from "@/customCards/lab/shared/useAction";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/mine/mySets.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  entry: LibraryCustomSet;
  onChanged: (message: string) => Promise<void>;
};

export function LibrarySetRow({ entry: { set, addedBuild }, onChanged, navigate }: Props) {
  const { t } = useTranslation();
  const { isPending, error, run } = useAction();
  const { setId, name, colors, iconImageHash, authorName, latestBuild } = set;
  const isCurrent = addedBuild.build === latestBuild.build;
  const latestVersion = latestBuild.version ?? latestBuild.build;

  const updateSet = () =>
    run(async () => {
      await customCardsApi.addToLibrary({ setId });
      await onChanged(t("cardLab.set.updated", { version: latestVersion }));
    });
  const removeSet = () =>
    run(async () => {
      await customCardsApi.removeFromLibrary({ setId });
      await onChanged(t("cardLab.set.removed", { name }));
    });

  return (
    <li className="cc-lab-row">
      <SetIdentityRow name={name} colors={colors} iconImageHash={iconImageHash} authorName={authorName} />
      <p className="cc-lab-row__detail">
        <SetVersionTag build={addedBuild} locked />
        <span>{isCurrent ? t("cardLab.mine.upToDate") : t("cardLab.mine.available", { version: latestVersion })}</span>
      </p>
      <div className="cc-lab-row__actions">
        {isCurrent ? null : (
          <Button variant="secondary" size="sm" disabled={isPending} onClick={() => void updateSet()}>
            {t("cardLab.set.updateTo", { version: latestVersion })}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${t("customCards.action.openSet")}: ${name}`}
          onClick={() => navigate(customCardsRoutes.setPage({ setId }))}
        >
          {t("customCards.action.openSet")}
        </Button>
        <IconButton
          variant="ghost"
          label={t("cardLab.mine.removeNamed", { name })}
          disabled={isPending}
          onClick={() => void removeSet()}
        >
          <Icons.Trash size={18} />
        </IconButton>
      </div>
      <ActionError error={error} />
    </li>
  );
}
