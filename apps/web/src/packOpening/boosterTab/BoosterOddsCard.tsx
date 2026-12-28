import type { BoosterBoxModel } from "@aegis/shared/packOpening/BoosterBoxModel";
import { BoosterRegion } from "@aegis/shared/packOpening/BoosterRegion";
import { useTranslation } from "@/i18n/useTranslation";
import type { Locale } from "@/i18n/locales";
import type { TranslationKey, Translate } from "@/i18n/translationTypes";
import type { BoosterOdds } from "@/packOpening/boosterTab/listBoosterOdds";

type BoosterOddsCardParams = {
  odds: readonly BoosterOdds[];
  model: BoosterBoxModel;
  region: BoosterRegion;
};

type DescribeOddsParams = {
  odds: BoosterOdds;
  packsPerBox: number;
  region: BoosterRegion;
  locale: Locale;
  t: Translate;
};

function getLimitationKey(region: BoosterRegion): TranslationKey | undefined {
  switch (region) {
    case BoosterRegion.JAPAN.value:
      return "redesign.collection.booster.odds.japan";
    case BoosterRegion.CHINA.value:
      return "redesign.collection.booster.odds.china";
    case BoosterRegion.WORLD.value:
      return undefined;
  }
}

function describeOdds({ odds, packsPerBox, region, locale, t }: DescribeOddsParams) {
  if ("slotsPerPack" in odds) {
    const key = odds.isMinimum
      ? "redesign.collection.booster.odds.atLeast"
      : "redesign.collection.booster.odds.perPack";
    return t(key, { count: odds.slotsPerPack });
  }
  if (region === BoosterRegion.WORLD.value) {
    return t("redesign.collection.booster.odds.oneIn", { count: Math.round(packsPerBox / odds.perBox) });
  }
  return t("redesign.collection.booster.odds.perBox", {
    count: odds.perBox.toLocaleString(locale, { maximumFractionDigits: 1 }),
  });
}

export function BoosterOddsCard({ odds, model, region }: BoosterOddsCardParams) {
  const { t, locale } = useTranslation();
  const limitationKey = getLimitationKey(region);
  const title = limitationKey ? "redesign.collection.booster.odds.boxTitle" : "redesign.collection.booster.odds.title";
  return (
    <section className="booster-card" aria-labelledby="booster-odds-title">
      <header className="booster-card__header">
        <h2 id="booster-odds-title">{t(title)}</h2>
        {limitationKey ? null : <p>{t("redesign.collection.booster.odds.description")}</p>}
      </header>
      <div className="booster-card__content">
        <dl className="booster-odds">
          {odds.map((entry) => (
            <div key={entry.kind.value}>
              <dt>{t(entry.kind.labelKey)}</dt>
              <dd>{describeOdds({ odds: entry, packsPerBox: model.packsPerBox, region, locale, t })}</dd>
            </div>
          ))}
        </dl>
        {limitationKey ? (
          <div className="booster-odds__note">
            <p>{t(limitationKey)}</p>
            <p>
              {t("redesign.collection.booster.odds.sources")}{" "}
              {model.sourceUrls.map((url, index) => (
                <a key={url} href={url} target="_blank" rel="noreferrer" aria-label={new URL(url).hostname}>
                  [{index + 1}]
                </a>
              ))}
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
