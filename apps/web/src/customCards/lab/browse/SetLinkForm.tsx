import { useState, type FormEvent } from "react";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { parseCustomCardsPath } from "@/customCards/navigation/parseCustomCardsPath";
import { Button, Field } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import type { AppRoute } from "@/routes";
import "@/customCards/lab/browse/browseSets.css";

type Props = Pick<CustomCardsScreenProps, "navigate">;

function parseSetLink(link: string): AppRoute | undefined {
  try {
    const route = parseCustomCardsPath(new URL(link, window.location.origin).pathname);
    return route?.customCards?.kind === "set" ? route : undefined;
  } catch {
    return undefined;
  }
}

export function SetLinkForm({ navigate }: Props) {
  const { t } = useTranslation();
  const [link, setLink] = useState("");
  const [isInvalid, setIsInvalid] = useState(false);

  function openLink(event: FormEvent) {
    event.preventDefault();
    const route = parseSetLink(link.trim());
    if (route) {
      navigate(route);
      return;
    }
    setIsInvalid(true);
  }

  return (
    <form className="cc-set-link" noValidate onSubmit={openLink}>
      <div>
        <h2>{t("cardLab.browse.linkTitle")}</h2>
        <p>{t("cardLab.browse.linkHint")}</p>
      </div>
      <div className="cc-set-link__field">
        <Field
          label={<span className="aegis-sr-only">{t("cardLab.browse.linkLabel")}</span>}
          type="url"
          autoComplete="off"
          value={link}
          placeholder={t("cardLab.browse.linkPlaceholder")}
          error={isInvalid ? t("cardLab.browse.linkInvalid") : undefined}
          onChange={(event) => {
            setLink(event.target.value);
            setIsInvalid(false);
          }}
        />
        <Button type="submit" variant="secondary" disabled={!link.trim()}>
          {t("customCards.action.openSet")}
        </Button>
      </div>
    </form>
  );
}
