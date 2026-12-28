import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  isKeptManual: boolean;
  onMakeAutomatic: () => void;
  onEditText: () => void;
  onBuild: () => void;
  onCopy: () => void;
  onKeepManual: () => void;
};

export function ScriptDecision({ isKeptManual, onMakeAutomatic, onEditText, onBuild, onCopy, onKeepManual }: Props) {
  const { t } = useTranslation();
  if (isKeptManual) {
    return (
      <section className="cc-script-decision">
        <h3>{t("customCards.editor.manual.title")}</h3>
        <p>{t("customCards.editor.manual.cost")}</p>
        <Button variant="secondary" onClick={onMakeAutomatic}>
          {t("customCards.editor.manual.undo")}
        </Button>
      </section>
    );
  }
  return (
    <section className="cc-script-decision">
      <h3>{t("customCards.editor.decision.title")}</h3>
      <p>{t("customCards.editor.decision.body")}</p>
      <div>
        <Button variant="secondary" icon={Icons.Pencil} onClick={onEditText}>
          {t("customCards.editor.decision.editText")}
        </Button>
        <Button variant="secondary" icon={Icons.Plus} onClick={onBuild}>
          {t("customCards.editor.decision.build")}
        </Button>
        <Button variant="secondary" icon={Icons.Copy} onClick={onCopy}>
          {t("customCards.editor.decision.copy")}
        </Button>
        <Button variant="ghost" icon={Icons.Hand} onClick={onKeepManual}>
          {t("customCards.editor.decision.manual")}
        </Button>
      </div>
      <small>{t("customCards.editor.manual.cost")}</small>
    </section>
  );
}
