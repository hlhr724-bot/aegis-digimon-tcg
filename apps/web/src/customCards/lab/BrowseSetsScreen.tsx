import { useEffect, useState } from "react";
import { CustomSetSort } from "@aegis/shared/customCards/CustomSetSort";
import { EmptyState } from "@/customCards/components/EmptyState";
import { FanMadeNotice } from "@/customCards/components/FanMadeNotice";
import { SegmentedControl } from "@/customCards/components/SegmentedControl";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { FeaturedSet } from "@/customCards/lab/browse/FeaturedSet";
import { SetLinkForm } from "@/customCards/lab/browse/SetLinkForm";
import { SetTile } from "@/customCards/lab/browse/SetTile";
import { useListedSets } from "@/customCards/lab/browse/useListedSets";
import { CreateSetDialog } from "@/customCards/lab/mine/CreateSetDialog";
import { DashedAction } from "@/customCards/lab/shared/DashedAction";
import { LabSection } from "@/customCards/lab/shared/LabSection";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import { SearchField } from "@/customCards/lab/shared/SearchField";
import { SignInDialog } from "@/customCards/lab/shared/SignInDialog";
import { Icons } from "@/design/icons";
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

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(typedSearch.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [typedSearch]);

  const featuredSet = search ? undefined : sets[0];
  const tiles = featuredSet ? sets.slice(1) : sets;
  const hasNoSets = !isLoading && error === undefined && sets.length === 0;
  const startSet = () => setIsCreating(true);

  return (
    <>
      <div className="cc-lab-tab__aside">
        <Button variant="secondary" icon={Icons.Plus} onClick={startSet}>
          {t("cardLab.newSet")}
        </Button>
      </div>
      <div className="cc-browse" aria-busy={isLoading}>
        <div className="cc-browse__tools" role="search">
          <SearchField
            label={t("cardLab.browse.search")}
            placeholder={t("cardLab.browse.searchHint")}
            value={typedSearch}
            maxLength={SEARCH_MAX_LENGTH}
            onChange={setTypedSearch}
          />
          <SegmentedControl
            label={t("cardLab.browse.sort")}
            value={sort}
            options={[
              { value: CustomSetSort.NEW.value, label: t("cardLab.browse.sortNew") },
              { value: CustomSetSort.PLAYED.value, label: t("cardLab.browse.sortPlayed") },
            ]}
            onChange={setSort}
          />
        </div>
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
            actions={<Button onClick={startSet}>{t("cardLab.newSet")}</Button>}
          />
        ) : null}
        {sets.length > 0 ? (
          <LabSection title={t(search ? "cardLab.browse.results" : "cardLab.browse.all")}>
            <div className="cc-browse__grid">
              {tiles.map((set) => (
                <SetTile key={set.setId} set={set} navigate={navigate} />
              ))}
              {search || hasMore ? null : (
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
        <footer className="cc-browse__foot">
          <SetLinkForm navigate={navigate} />
          <FanMadeNotice />
        </footer>
      </div>
      {isCreating && signedIn ? <CreateSetDialog navigate={navigate} onClose={() => setIsCreating(false)} /> : null}
      {isCreating && !signedIn ? <SignInDialog onSignIn={onSignIn} onClose={() => setIsCreating(false)} /> : null}
    </>
  );
}
