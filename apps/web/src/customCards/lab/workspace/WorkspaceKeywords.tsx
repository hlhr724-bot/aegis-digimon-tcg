import { useState } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomKeyword } from "@aegis/shared/customCards/CustomKeywordContracts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { DashedAction } from "@/customCards/lab/shared/DashedAction";
import { KeywordEditor } from "@/customCards/lab/workspace/KeywordEditor";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { EffectText } from "@/game/EffectText";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";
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
    <div className="cc-lab-section">
      <p className="cc-lab-lead">
        {keywords.length < limit ? t("cardLab.keywords.lead") : t("cardLab.keywords.full", { count: limit })}
      </p>
      <div className="cc-deck-grid">
        {keywords.map((keyword) => (
          <article key={keyword.keywordId} className="cc-deck-tile cc-keyword-tile">
            <h3>
              <EffectText text={`＜${keyword.name}＞`} />
            </h3>
            {keyword.reminder ? (
              <p>
                <EffectText text={keyword.reminder} />
              </p>
            ) : null}
            <span className="cc-keyword-tile__state" data-automatic={keyword.script !== null || undefined}>
              {keyword.script === null ? <Icons.Hand size={16} /> : <Icons.CircleCheck size={16} />}
              {t(keyword.script === null ? "customCards.editor.status.manual" : "customCards.editor.status.automatic")}
            </span>
            <div className="cc-button-row">
              <Button
                variant="secondary"
                size="sm"
                icon={Icons.Pencil}
                aria-label={t("cardLab.mine.editNamed", { name: keyword.name })}
                onClick={() => setEdited(keyword)}
              >
                {t("common.edit")}
              </Button>
              <IconButton
                variant="ghost"
                label={t("cardLab.workspace.deleteNamed", { name: keyword.name })}
                onClick={() => onDelete(keyword)}
              >
                <Icons.Trash size={18} />
              </IconButton>
            </div>
          </article>
        ))}
        {keywords.length < limit ? (
          <DashedAction
            title={t("cardLab.keywords.add")}
            onClick={() => setEdited({ keywordId: crypto.randomUUID(), name: "", reminder: "", script: null })}
          />
        ) : null}
      </div>
    </div>
  );
}
