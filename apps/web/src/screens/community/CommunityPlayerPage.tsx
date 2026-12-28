import { useEffect, useState } from "react";
import type { CommunityPlayer } from "@aegis/shared/decks/CommunityPlayer";
import { communityApi } from "@/community/client";
import { Icons } from "@/design/icons";
import type { CommunityDeckSummary } from "@aegis/shared/decks/community";
import { TrophyCabinet } from "@/achievements/TrophyCabinet";
import { CoverThumb } from "@/design/cards";
import { Avatar } from "@/design/primitives";
import { Panel } from "@/design/surfaces";
import { useTranslation } from "@/i18n/useTranslation";
import { useDocumentTitle } from "@/publicPages/useDocumentTitle";
import "@/ranked/ranked.css";
import { CopyLinkButton } from "@/screens/CopyLinkButton";
import { CommunityDeckTile } from "@/screens/community/CommunityDeckTile";
import { CommunityPlayerStatsPanel } from "@/screens/community/CommunityPlayerStatsPanel";

type CommunityPlayerPageParams = {
  playerId: string;
  signedIn: boolean;
  accountId: string | undefined;
  onBack: () => void;
  onOpenDeck: (id: string) => void;
  onPlay: (id: string) => void;
  onCopy: (id: string) => void;
};

type Load = { status: "loading" } | { status: "missing" } | { status: "ready"; player: CommunityPlayer };

export function CommunityPlayerPage({
  playerId,
  signedIn,
  accountId,
  onBack,
  onOpenDeck,
  onPlay,
  onCopy,
}: CommunityPlayerPageParams) {
  const { t, locale } = useTranslation();
  const [load, setLoad] = useState<Load>({ status: "loading" });

  useEffect(() => {
    let current = true;
    setLoad({ status: "loading" });
    communityApi
      .player(playerId)
      .then((player) => {
        if (current) setLoad({ status: "ready", player });
      })
      .catch(() => {
        if (current) setLoad({ status: "missing" });
      });
    return () => {
      current = false;
    };
  }, [playerId]);

  useDocumentTitle({ title: load.status === "ready" ? `${load.player.displayName} on Aegis` : undefined });

  const back = (
    <button type="button" className="community-back" onClick={onBack}>
      <Icons.ArrowLeft size={16} />
      {t("community.back")}
    </button>
  );

  if (load.status !== "ready") {
    return (
      <div className="community-player-page">
        {back}
        <p className="community-empty" role="status">
          {load.status === "loading" ? t("common.loading") : t("community.playerNotFound")}
        </p>
      </div>
    );
  }

  const { player } = load;
  const renderTile = (deck: CommunityDeckSummary) => (
    <CommunityDeckTile
      key={deck.id}
      deck={deck}
      signedIn={signedIn}
      accountId={accountId}
      onOpen={() => onOpenDeck(deck.id)}
      onCopy={() => onCopy(deck.id)}
      onPlay={() => onPlay(deck.id)}
    />
  );
  const memberSince = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long" }).format(player.memberSince);
  const totals = [
    { key: "publicProfile.likes", value: player.totals.likes },
    { key: "publicProfile.copies", value: player.totals.copies },
  ] as const;
  return (
    <div className="community-player-page">
      {back}
      <Panel as="div" className="community-player-hero">
        <div className="community-player-hero__banner" aria-hidden="true">
          {player.favoriteCardId ? (
            <CoverThumb key={player.favoriteCardId} coverCardId={player.favoriteCardId} objectPosition="center 30%" />
          ) : null}
        </div>
        <div className="community-player-hero__identity">
          <span
            className={`community-player-hero__avatar${player.equippedRankedTier ? " ranked-equipped" : ""}`}
            data-tier={player.equippedRankedTier ?? undefined}
          >
            <Avatar name={player.displayName} avatarId={player.avatarId} avatarUrl={player.avatarUrl} size={88} />
          </span>
          <div className="community-player-hero__name">
            <h2 className="aegis-page-title">{player.displayName}</h2>
            <p>{t("publicProfile.memberSince", { date: memberSince })}</p>
          </div>
          <CopyLinkButton route={{ screen: "community", communityPlayerId: player.id }} size="sm" />
        </div>
        <div className="community-player-hero__stats">
          <dl className="community-player-hero__totals">
            {totals.map((total) => (
              <div key={total.key}>
                <dt>{t(total.key)}</dt>
                <dd>{total.value.toLocaleString(locale)}</dd>
              </div>
            ))}
          </dl>
          {player.stats ? <CommunityPlayerStatsPanel stats={player.stats} /> : null}
        </div>
      </Panel>
      {player.trophies && player.trophies.length > 0 ? (
        <TrophyCabinet accountId={player.id} items={player.trophies} />
      ) : null}
      <section aria-labelledby="community-player-decks">
        <h3 id="community-player-decks" className="community-player-page__title">
          {t("community.playerDecks")}
        </h3>
        {player.decks.length === 0 && !player.showcaseDeck ? (
          <p className="community-empty" role="status">
            {t("community.playerNoDecks")}
          </p>
        ) : (
          <div className="community-deck-grid">
            {player.showcaseDeck ? (
              <section className="community-player-page__showcase" aria-labelledby="community-player-showcase">
                <h4 id="community-player-showcase" className="community-player-page__showcase-label">
                  <Icons.Star size={14} />
                  {t("publicProfile.showcase")}
                </h4>
                {renderTile(player.showcaseDeck)}
              </section>
            ) : null}
            {player.decks.map(renderTile)}
          </div>
        )}
      </section>
    </div>
  );
}
