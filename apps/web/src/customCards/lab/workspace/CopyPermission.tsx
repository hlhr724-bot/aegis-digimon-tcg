import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { useAction } from "@/customCards/lab/shared/useAction";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<ReturnType<typeof useAction>, "isPending" | "run"> & {
  set: OwnCustomSet;
  onChanged: (set: OwnCustomSet) => void;
};

export function CopyPermission({ set, isPending, run, onChanged }: Props) {
  const { t } = useTranslation();

  function changePermission(allowsCopies: boolean) {
    if (isPending) {
      return;
    }
    void run(async () => {
      onChanged(await customCardsApi.updateSet({ setId: set.setId, request: { allowsCopies } }));
    });
  }

  return (
    <fieldset className="cc-choices">
      <legend>{t("cardLab.copy.title")}</legend>
      <label>
        <input
          type="checkbox"
          checked={set.allowsCopies}
          onChange={(event) => changePermission(event.target.checked)}
        />
        <span>
          <b>{t("cardLab.copy.allow")}</b>
          <small>{t("cardLab.copy.allowHint")}</small>
        </span>
      </label>
    </fieldset>
  );
}
