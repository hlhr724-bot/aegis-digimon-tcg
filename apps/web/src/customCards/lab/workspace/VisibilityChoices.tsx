import { useId } from "react";
import type { OwnCustomSet, UpdateCustomSetRequest } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { useAction } from "@/customCards/lab/shared/useAction";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<ReturnType<typeof useAction>, "isPending" | "run"> & {
  set: OwnCustomSet;
  onChanged: (set: OwnCustomSet) => void;
};

export function VisibilityChoices({ set, isPending, run, onChanged }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const isListed = set.visibility === CustomSetVisibility.LISTED.value;

  function changeVisibility(visibility: UpdateCustomSetRequest["visibility"]) {
    if (isPending) {
      return;
    }
    void run(async () => {
      onChanged(await customCardsApi.updateSet({ setId: set.setId, request: { visibility } }));
    });
  }

  const choices = [
    {
      value: CustomSetVisibility.DRAFT.value,
      icon: Icons.Pencil,
      label: t("customCards.status.draft"),
      hint: t("cardLab.visibility.draftHint"),
    },
    {
      value: CustomSetVisibility.UNLISTED.value,
      icon: Icons.Link2,
      label: t("customCards.status.unlisted"),
      hint: t("cardLab.visibility.unlistedHint"),
    },
  ];
  return (
    <fieldset className="cc-choices" aria-describedby={`${id}-hint`}>
      <legend>{t("cardLab.visibility.title")}</legend>
      <p id={`${id}-hint`}>{t("cardLab.visibility.hint")}</p>
      {choices.map(({ value, icon: Icon, label, hint }) => (
        <label key={value}>
          <input
            type="radio"
            name={id}
            value={value}
            checked={set.visibility === value}
            onChange={() => changeVisibility(value)}
          />
          <Icon size={18} />
          <span>
            <b>{label}</b>
            <small>{hint}</small>
          </span>
        </label>
      ))}
      {isListed ? (
        <label>
          <input type="radio" name={id} value={set.visibility} checked readOnly />
          <Icons.Globe size={18} />
          <span>
            <b>{t("customCards.status.listed")}</b>
            <small>{t("cardLab.visibility.listedHint")}</small>
          </span>
        </label>
      ) : null}
    </fieldset>
  );
}
