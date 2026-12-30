import "@/replays/publicReplays.css";
import { useId, useState } from "react";
import { historicalDeckFormats, isDeckFormat, type DeckFormat } from "@aegis/shared/deckFormat";
import type { PublicReplayPage } from "@aegis/shared/replays/PublicReplay";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import { PublicReplayCard } from "@/replays/PublicReplayCard";
import type { PublicReplayRequest } from "@/replays/fetchPublicReplays";
import { usePublicReplayArchetypes } from "@/replays/usePublicReplayArchetypes";
import { usePublicReplays } from "@/replays/usePublicReplays";
import { deckFormatLabel } from "@/screens/deckFormatLabel";

const RULE_FORMATS: DeckFormat[] = ["standard", "pauper", "unlimited"];

type PublicReplaysScreenParams = {
  onOpen: (replayId: string) => void;
  load?: (request: PublicReplayRequest) => Promise<PublicReplayPage>;
  loadArchetypes?: (format: DeckFormat | undefined) => Promise<string[]>;
};

export function PublicReplaysScreen({ onOpen, load, loadArchetypes }: PublicReplaysScreenParams) {
  const { t } = useTranslation();
  const filterId = useId();
  const archetypeFilterId = useId();
  const [format, setFormat] = useState<DeckFormat>();
  const [archetype, setArchetype] = useState<string>();
  const {
    archetypes,
    outdated: archetypesOutdated,
    retry: retryArchetypes,
  } = usePublicReplayArchetypes({ format, load: loadArchetypes });
  const { replays, loading, failed, canShowMore, showMore, retry } = usePublicReplays({ format, archetype, load });
  const formats = [...RULE_FORMATS, ...historicalDeckFormats().reverse()];

  function selectFormat(value: string) {
    setFormat(isDeckFormat(value) ? value : undefined);
    setArchetype(undefined);
  }

  function reload() {
    retry();
    retryArchetypes();
  }

  function getContent() {
    if (replays.length > 0) {
      return (
        <ul className="public-replays__grid">
          {replays.map((replay) => (
            <PublicReplayCard key={replay.id} replay={replay} onOpen={onOpen} />
          ))}
        </ul>
      );
    }
    if (failed) {
      return (
        <div className="public-replays__state">
          <p role="alert">{t("publicReplays.error")}</p>
          <Button variant="secondary" size="sm" onClick={reload}>
            {t("publicReplays.retry")}
          </Button>
        </div>
      );
    }
    if (loading) {
      return (
        <p className="public-replays__state" aria-busy="true">
          {t("common.loading")}
        </p>
      );
    }
    return (
      <div className="public-replays__state">
        <Icons.Play size={28} aria-hidden="true" />
        <p>
          <strong>{t("publicReplays.empty")}</strong>
        </p>
        <p>{t("publicReplays.emptyHint")}</p>
      </div>
    );
  }

  return (
    <main className="public-replays-screen">
      <header className="public-replays-screen__header">
        <div>
          <h1>{t("publicReplays.title")}</h1>
          <p>{t("publicReplays.description")}</p>
        </div>
        <div className="public-replays-screen__filters">
          <label className="public-replays-screen__filter" htmlFor={filterId}>
            {t("publicReplays.filterLabel")}
            <select id={filterId} value={format ?? ""} onChange={(event) => selectFormat(event.target.value)}>
              <option value="">{t("publicReplays.allFormats")}</option>
              {formats.map((value) => (
                <option key={value} value={value}>
                  {deckFormatLabel(value, t)}
                </option>
              ))}
            </select>
          </label>
          {archetypes.length > 0 ? (
            <label className="public-replays-screen__filter" htmlFor={archetypeFilterId}>
              {t("ranked.season.archetype")}
              <select
                id={archetypeFilterId}
                value={archetype ?? ""}
                disabled={archetypesOutdated}
                onChange={(event) => setArchetype(event.target.value || undefined)}
              >
                <option value="">{t("publicReplays.allArchetypes")}</option>
                {archetypes.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </header>
      {getContent()}
      {replays.length > 0 && failed ? (
        <p className="public-replays__state" role="alert">
          {t("publicReplays.error")}
        </p>
      ) : null}
      {canShowMore ? (
        <Button className="public-replays__more" variant="secondary" onClick={showMore}>
          {t("publicReplays.showMore")}
        </Button>
      ) : null}
    </main>
  );
}
