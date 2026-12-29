import { useState } from "react";
import type { CustomPublishBlocker } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { useAction } from "@/customCards/lab/shared/useAction";
import { BlockerList } from "@/customCards/lab/workspace/BlockerList";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { useTranslation } from "@/i18n/useTranslation";

type Params = Pick<CustomCardsScreenProps, "navigate"> & { set: OwnCustomSet };

export function useBotPreview({ set, navigate }: Params) {
  const { t } = useTranslation();
  const [blockers, setBlockers] = useState<CustomPublishBlocker[]>();
  const { isPending, error, run } = useAction();
  const { setId } = set;
  function testWithBot() {
    void run(async () => {
      const result = await customCardsApi.createBuild({
        setId,
        request: { kind: CustomBuildKind.PREVIEW.value, notes: "" },
      });
      if (!result.ok) {
        setBlockers(result.blockers);
        return;
      }
      navigate(customCardsRoutes.play({ setId, build: result.build.build, mode: CustomPlayMode.BOT.value }));
    });
  }
  const feedback = blockers ? (
    <SheetDialog title={t("cardLab.workspace.testBlockedTitle")} onClose={() => setBlockers(undefined)}>
      <p>{t("cardLab.workspace.testBlockedBody")}</p>
      <BlockerList set={set} blockers={blockers} navigate={navigate} />
    </SheetDialog>
  ) : (
    <ActionError error={error} />
  );
  return { isTesting: isPending, testWithBot, feedback };
}
