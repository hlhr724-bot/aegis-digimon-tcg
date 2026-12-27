import { useId, useState, type FormEvent } from "react";
import type { PackCard } from "@aegis/shared/packOpening/PackCard";
import { Icons } from "@/design/icons";
import { Alert, Button, Dialog } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import { BOOSTER_BINDER_NAME_MAX, type BoosterBinder } from "@/packOpening/binders/BoosterBinder";
import { groupBinderCards } from "@/packOpening/binders/groupBinderCards";
import { readBoosterBinders } from "@/packOpening/binders/readBoosterBinders";
import { saveBoosterBinders } from "@/packOpening/binders/saveBoosterBinders";
import type { BoosterBox } from "@/packOpening/BoosterProgress";
import { getPackCardKey } from "@/packOpening/getPackCardKey";
import { PackResultCard } from "@/packOpening/PackResultCard";
import { CardDetailDrawer } from "@/screens/CardDetailDrawer";

type BoosterBindersParams = { box: BoosterBox | null };

export function BoosterBinders({ box }: BoosterBindersParams) {
  const { t } = useTranslation();
  const nameId = useId();
  const deleteTitleId = useId();
  const [binders, setBinders] = useState(readBoosterBinders);
  const [name, setName] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<BoosterBinder | null>(null);
  const [inspected, setInspected] = useState<PackCard | null>(null);
  const openedCards = box?.packs.flatMap((pack) => pack.cards) ?? [];
  const openBinder = binders.find((binder) => binder.id === openId);
  const openGroups = openBinder ? groupBinderCards(openBinder) : [];

  function updateBinders(next: BoosterBinder[]): boolean {
    const saved = saveBoosterBinders(next);
    setSaveFailed(!saved);
    if (saved) {
      setBinders(next);
    }
    return saved;
  }

  function saveBinder(event: FormEvent) {
    event.preventDefault();
    const binderName = name.trim();
    if (!box || openedCards.length === 0 || !binderName) {
      return;
    }
    const binder = { id: crypto.randomUUID(), name: binderName, setId: box.setId, cards: openedCards };
    if (updateBinders([binder, ...readBoosterBinders()])) {
      setName("");
    }
  }

  function deleteBinder(id: string) {
    updateBinders(readBoosterBinders().filter((binder) => binder.id !== id));
    setDeleting(null);
  }

  return (
    <section className="booster-binders" aria-label={t("boosterBinder.title")}>
      <header>
        <h2>{t("boosterBinder.title")}</h2>
        <p>{t("boosterBinder.hint")}</p>
      </header>
      <form className="booster-binders__form" onSubmit={saveBinder}>
        <div className="aegis-field">
          <label className="aegis-field__label" htmlFor={nameId}>
            {t("boosterBinder.name")}
          </label>
          <input
            id={nameId}
            className="aegis-field__control"
            value={name}
            maxLength={BOOSTER_BINDER_NAME_MAX}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={openedCards.length === 0 || !name.trim()}>
          {t("boosterBinder.save", { count: openedCards.length })}
        </Button>
      </form>
      {saveFailed ? <Alert tone="danger">{t("boosterBinder.storageError")}</Alert> : null}
      {binders.length === 0 ? <p>{t("boosterBinder.empty")}</p> : null}
      {binders.length > 0 ? (
        <ul className="booster-binders__list">
          {binders.map((binder) => (
            <li key={binder.id}>
              <button
                type="button"
                className="booster-binders__toggle"
                aria-expanded={binder.id === openId}
                onClick={() => setOpenId(binder.id === openId ? null : binder.id)}
              >
                {binder.id === openId ? <Icons.ChevronDown size={18} /> : <Icons.ChevronRight size={18} />}
                <strong>{binder.name}</strong>
                <span>
                  {binder.setId} · {t("common.cards", { count: binder.cards.length })}
                </span>
              </button>
              <Button
                size="sm"
                variant="secondary"
                icon={Icons.Trash}
                aria-label={`${t("boosterBinder.delete")}: ${binder.name}`}
                onClick={() => setDeleting(binder)}
              >
                {t("boosterBinder.delete")}
              </Button>
              {binder.id === openId ? (
                <ul className="pack-opening-results__grid booster-binders__cards">
                  {openGroups.map(({ card, count }, index) => (
                    <li key={getPackCardKey(card)}>
                      <PackResultCard
                        card={card}
                        index={index}
                        foilEnabled={false}
                        onInspect={() => setInspected(card)}
                      />
                      <span className="booster-binders__count">×{count}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {inspected ? (
        <CardDetailDrawer cardId={inspected.cardId} initialArtId={inspected.artId} onClose={() => setInspected(null)} />
      ) : null}
      {deleting ? (
        <Dialog labelledBy={deleteTitleId} onClose={() => setDeleting(null)}>
          <header className="aegis-dialog__header">
            <h2 id={deleteTitleId}>{t("deck.deleteTitle", { name: deleting.name })}</h2>
            <p>{t("boosterBinder.deleteHint")}</p>
          </header>
          <footer className="booster-binders__actions">
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              {t("common.cancel")}
            </Button>
            <Button variant="danger" onClick={() => deleteBinder(deleting.id)}>
              {t("boosterBinder.delete")}
            </Button>
          </footer>
        </Dialog>
      ) : null}
    </section>
  );
}
