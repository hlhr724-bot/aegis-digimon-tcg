import { useId, useRef, useState, type FormEvent } from "react";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { getRefusedSetDetails } from "@/customCards/lab/setDetails/getRefusedSetDetails";
import { getSetDetailsErrors } from "@/customCards/lab/setDetails/getSetDetailsErrors";
import type { SetDetails } from "@/customCards/lab/setDetails/SetDetails";
import { SetDetailsFields } from "@/customCards/lab/setDetails/SetDetailsFields";
import { suggestSetCode } from "@/customCards/lab/mine/suggestSetCode";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { useAction } from "@/customCards/lab/shared/useAction";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/mine/mySets.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & { onClose: () => void };

const EMPTY_DETAILS: SetDetails = { name: "", setCode: "", description: "" };

export function CreateSetDialog({ navigate, onClose }: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [hasOwnCode, setHasOwnCode] = useState(false);
  const [isAttempted, setIsAttempted] = useState(false);
  const { isPending, error, run } = useAction();
  const invalidDetails = getSetDetailsErrors(details);
  const refusedDetails = getRefusedSetDetails(error);

  function changeDetails(change: Partial<SetDetails>) {
    const ownsCode = change.setCode === undefined ? hasOwnCode : change.setCode !== "";
    setHasOwnCode(ownsCode);
    setDetails((current) => ({
      ...current,
      ...change,
      ...(change.name !== undefined && !ownsCode && { setCode: suggestSetCode(change.name) }),
    }));
  }

  function createSet(event: FormEvent) {
    event.preventDefault();
    setIsAttempted(true);
    const invalidField = (["name", "setCode"] as const).findIndex((field) => invalidDetails[field]);
    if (invalidField >= 0) {
      formRef.current?.querySelectorAll("input")[invalidField]?.focus();
      return;
    }
    void run(async () => {
      const { setId } = await customCardsApi.createSet({
        request: { ...details, name: details.name.trim(), description: details.description.trim() },
      });
      navigate(customCardsRoutes.setWorkspace({ setId }));
    });
  }

  return (
    <SheetDialog
      title={t("cardLab.newSet")}
      closeOnBackdrop={!details.name && !details.description}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("customCards.action.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {t(isPending ? "cardLab.form.creating" : "cardLab.mine.create")}
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} className="cc-create-set" noValidate onSubmit={createSet}>
        <div className="cc-create-set__preview">
          <SetGlyph name={details.name.trim()} colors={[]} size="huge" label={t("cardLab.form.symbolPreview")} />
        </div>
        <SetDetailsFields
          details={details}
          errors={{ ...refusedDetails, ...(isAttempted && invalidDetails) }}
          onChange={changeDetails}
        />
        {refusedDetails.name || refusedDetails.setCode ? null : <ActionError error={error} />}
      </form>
    </SheetDialog>
  );
}
