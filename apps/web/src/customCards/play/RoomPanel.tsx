import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { SegmentedControl } from "@/customCards/components/SegmentedControl";
import type { CustomRoomMode } from "@/customCards/play/CustomRoomInvite";
import { getDeckModeProblem } from "@/customCards/play/getDeckModeProblem";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  deck: ResolvedCustomDeck;
  payload: CustomBuildPayload;
  mode: CustomPlayMode;
  onChange: (mode: CustomRoomMode) => void;
  reopenedCode: string | undefined;
};

export function RoomPanel({ deck, payload, mode, onChange, reopenedCode }: Props) {
  const { t } = useTranslation();
  const automaticProblem = getDeckModeProblem({ deck, payload, mode: CustomPlayMode.PRIVATE_AUTOMATIC.value, t });
  const isManual = mode === CustomPlayMode.PRIVATE_MANUAL.value;
  return (
    <>
      {reopenedCode ? <p>{t("customCards.room.reopens", { code: reopenedCode })}</p> : null}
      <SegmentedControl<CustomRoomMode>
        label={t("customCards.room.table")}
        options={[
          {
            value: CustomPlayMode.PRIVATE_AUTOMATIC.value,
            label: t("customCards.room.automatic"),
            disabled: automaticProblem !== undefined,
          },
          { value: CustomPlayMode.PRIVATE_MANUAL.value, label: t("customCards.name.manualTable") },
        ]}
        value={isManual ? CustomPlayMode.PRIVATE_MANUAL.value : CustomPlayMode.PRIVATE_AUTOMATIC.value}
        onChange={onChange}
      />
      <p>{t(isManual ? "customCards.room.manualHint" : "customCards.room.automaticHint")}</p>
      {automaticProblem ? <p>{automaticProblem}</p> : null}
      {payload.version === null ? null : <p>{t("customCards.room.staysOnVersion", { version: payload.version })}</p>}
    </>
  );
}
