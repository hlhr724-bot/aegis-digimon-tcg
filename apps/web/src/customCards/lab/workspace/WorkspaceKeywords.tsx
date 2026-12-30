import { useState } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomKeyword } from "@aegis/shared/customCards/CustomKeywordContracts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { formatCustomKeywordText } from "@aegis/shared/customCards/formatCustomKeywordText";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { DashedAction } from "@/customCards/lab/shared/DashedAction";
import { KeywordEditor } from "@/customCards/lab/workspace/KeywordEditor";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { EffectText } from "@/game/EffectText";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  set: OwnCustomSet;
  onChanged: (set: OwnCustomSet) => void;
  onSaved: () => void;
  onDelete: (keyword: CustomKeyword) => void;
  onShow: () => void;
};

export function WorkspaceKeywords({ set, navigate, onChanged, onSaved, onDelete, onShow }: Props) {
  const { t } = useTranslation();
  const [edited, setEdited] = useState<CustomKeyword>();
  const { keywords } = set;
  const limit = customCardLimits.keywordsPerSet;

  if (edited) {
    return (
      <KeywordEditor
        key={edited.keywordId}
        set={set}
        keyword={edited}
        navigate={navigate}
        onShow={onShow}
        onClose={() => setEdited(undefined)}
        onSaved={(saved) => {
          onChanged(saved);
          setEdited(undefined);
          onSaved();
        }}
      />
    );
  }
  return (
    <>
      <p className="cc-lab-lead">
        {keywords.length < limit
          ? t("cardLab.keywords.lead", { example: "＜Berserk＞" })
          : t("cardLab.keywords.full", { count: limit })}
      </p>
      <ul className="cc-keywords">
        {keywords.map((keyword) => (
          <li key={keyword.keywordId}>
            <p>
              <EffectText text={formatCustomKeywordText(keyword)} />
            </p>
            <Button
              variant="secondary"
              size="sm"
              icon={Icons.Pencil}
              aria-label={t("cardLab.mine.editNamed", { name: keyword.name })}
              onClick={() => setEdited(keyword)}
            >
              {t("cardLab.keywords.edit")}
            </Button>
            <IconButton
              variant="ghost"
              label={t("cardLab.workspace.deleteNamed", { name: keyword.name })}
              onClick={() => onDelete(keyword)}
            >
              <Icons.Trash size={18} />
            </IconButton>
          </li>
        ))}
      </ul>
      {keywords.length < limit ? (
        <DashedAction
          title={t("cardLab.keywords.add")}
          onClick={() => setEdited({ keywordId: crypto.randomUUID(), name: "", reminder: "", script: null })}
        />
      ) : null}
    </>
  );
}
