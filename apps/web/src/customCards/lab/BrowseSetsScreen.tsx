import { useCallback, useEffect, useState, type FormEvent } from "react";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomSetSort } from "@aegis/shared/customCards/CustomSetSort";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { EmptyState } from "@/customCards/components/EmptyState";
import { FanMadeNotice } from "@/customCards/components/FanMadeNotice";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { FeaturedSet } from "@/customCards/lab/browse/FeaturedSet";
import { OwnSetsStrip } from "@/customCards/lab/browse/OwnSetsStrip";
import { SetTile } from "@/customCards/lab/browse/SetTile";
import { useListedSets } from "@/customCards/lab/browse/useListedSets";
import { CreateSetDialog } from "@/customCards/lab/mine/CreateSetDialog";
import { DashedAction } from "@/customCards/lab/shared/DashedAction";
import { LabSection } from "@/customCards/lab/shared/LabSection";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { SearchField } from "@/customCards/lab/shared/SearchField";
import { SignInDialog } from "@/customCards/lab/shared/SignInDialog";
import { useRequest } from "@/customCards/lab/shared/useRequest";
import { parseSetLink } from "@/customCards/navigation/parseSetLink";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/browse/browseSets.css";

const SEARCH_DELAY_MS = 300;
const SEARCH_MAX_LENGTH = 100;

export function BrowseSetsScreen({ signedIn, onSignIn, navigate }: CustomCardsScreenProps) {
  const { t } = useTranslation();
  const [typedSearch, setTypedSearch] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<CustomSetSort>(CustomSetSort.NEW.value);
  const [isCreating, setIsCreating] = useState(false);
  const { sets, page, hasMore, isLoading, error, loadNextPage } = useListedSets({ search, sort });

  const loadOwnSets = useCallback(
    async () => (signedIn ? await customCardsApi.listMySets() : { sets: [] }),
    [signedIn],
  );
  const ownSets = useRequest(loadOwnSets).value?.sets ?? [];
  const canCreateSet = ownSets.length < customCardLimits.setsPerAccount;
  const linkedSet = parseSetLink(typedSearch.trim());
  const typedTerm = linkedSet ? "" : typedSearch.trim().slice(0, SEARCH_MAX_LENGTH);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(typedTerm), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [typedTerm]);

  const featuredSet = search ? undefined : sets[0];
  const tiles = featuredSet ? sets.slice(1) : sets;
  const hasNoSets = !isLoading && error === undefined && sets.length === 0;
  const startSet = () => setIsCreating(true);

  function openLinkedSet(event: FormEvent) {
    event.preventDefault();
    if (linkedSet) {
      navigate(linkedSet);
    }
  }

  return (
    <>
      <div className="cc-browse" aria-busy={isLoading}>
        <OwnSetsStrip sets={ownSets} navigate={navigate} onNewSet={canCreateSet ? startSet : undefined} />
        <form className="cc-browse__tools" role="search" onSubmit={openLinkedSet}>
          <SearchField
            label={t("cardLab.browse.search")}
            placeholder={t("cardLab.browse.searchHint")}
            value={typedSearch}
            onChange={setTypedSearch}
          />
          {linkedSet ? (
            <Button type="submit">{t("customCards.action.openSet")}</Button>
          ) : (
            <select
              className="aegis-field__control"
              aria-label={t("cardLab.browse.sort")}
              value={sort}
              onChange={(event) =>
                setSort(
                  event.target.value === CustomSetSort.PLAYED.value
                    ? CustomSetSort.PLAYED.value
                    : CustomSetSort.NEW.value,
                )
              }
            >
              <option value={CustomSetSort.NEW.value}>{t("cardLab.browse.sortNew")}</option>
              <option value={CustomSetSort.PLAYED.value}>{t("cardLab.browse.sortPlayed")}</option>
            </select>
          )}
        </form>
        {isLoading && sets.length === 0 ? <LabSkeleton shape="tiles" /> : null}
        {featuredSet ? <FeaturedSet key={featuredSet.setId} set={featuredSet} navigate={navigate} /> : null}
        {hasNoSets && search ? (
          <EmptyState
            compact
            title={t("cardLab.browse.noMatchTitle", { search })}
            body={t("cardLab.browse.noMatchBody")}
            actions={
              <Button variant="secondary" onClick={() => setTypedSearch("")}>
                {t("cardLab.browse.clear")}
              </Button>
            }
          />
        ) : null}
        {hasNoSets && !search ? (
          <EmptyState
            compact
            title={t("cardLab.browse.emptyTitle")}
            body={t("cardLab.browse.emptyBody")}
            actions={canCreateSet ? <Button onClick={startSet}>{t("cardLab.newSet")}</Button> : undefined}
          />
        ) : null}
        {sets.length > 0 ? (
          <LabSection title={t(search ? "cardLab.browse.results" : "cardLab.browse.all")}>
            <div className="cc-browse__grid">
              {tiles.map((set) => (
                <SetTile key={set.setId} set={set} navigate={navigate} />
              ))}
              {search || hasMore || !canCreateSet ? null : (
                <DashedAction
                  title={t("cardLab.browse.inviteTitle")}
                  hint={t("cardLab.browse.inviteBody")}
                  onClick={startSet}
                />
              )}
            </div>
          </LabSection>
        ) : null}
        {error === undefined ? null : (
          <LoadFailure title={t("cardLab.browse.failed")} error={error} onRetry={() => void loadNextPage()} />
        )}
        {hasMore && error === undefined ? (
          <Button
            className="cc-browse__more"
            variant="secondary"
            disabled={isLoading || page === 0}
            onClick={() => void loadNextPage()}
          >
            {t(isLoading ? "common.loading" : "cardLab.browse.loadMore")}
          </Button>
        ) : null}
        <FanMadeNotice />
      </div>
      {isCreating && signedIn ? <CreateSetDialog navigate={navigate} onClose={() => setIsCreating(false)} /> : null}
      {isCreating && !signedIn ? <SignInDialog onSignIn={onSignIn} onClose={() => setIsCreating(false)} /> : null}
    </>
  );
}
