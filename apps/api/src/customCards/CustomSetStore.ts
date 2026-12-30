import { listFreeCustomCardNumbers } from "@aegis/shared/customCards/listFreeCustomCardNumbers";
import { countFreeCustomCardSlots } from "@aegis/shared/customCards/countFreeCustomCardSlots";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomDeckContents, CustomShowcaseDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import type { CustomKeyword, CustomKeywordContents } from "@aegis/shared/customCards/CustomKeywordContracts";
import { CustomListingStatus } from "@aegis/shared/customCards/CustomListingStatus";
import type {
  CreateCustomSetRequest,
  CustomListing,
  CustomSetCard,
  PutCustomCardRequest,
  OwnCustomSet,
  OwnCustomSetSummary,
  UpdateCustomSetRequest,
  UpdateCustomSetResponse,
  DeleteCustomCardRequest,
} from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { normalizeCustomKeywordName } from "@aegis/shared/customCards/normalizeCustomKeywordName";
import type { AccountStore } from "#api/accounts/AccountStore";
import type { Queryable } from "#api/db/migrator";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { insertCustomSet } from "#api/customCards/insertCustomSet";
import { moveCustomCard } from "#api/customCards/moveCustomCard";
import { readOwnCustomSet } from "#api/customCards/readOwnCustomSet";
import { readOwnCustomSets } from "#api/customCards/readOwnCustomSets";
import { refreshCustomScriptProblems } from "#api/customCards/refreshCustomScriptProblems";
import { requireAllowedCustomText } from "#api/customCards/requireAllowedCustomText";
import { requireOwnCustomSet } from "#api/customCards/requireOwnCustomSet";
import { requireOwnCustomImage } from "#api/customCards/requireOwnCustomImage";
import { requireUniqueTokenNames } from "#api/customCards/requireUniqueTokenNames";
import { reviewCustomCard } from "#api/customCards/reviewCustomCard";
import { reviewCustomCardBatch } from "#api/customCards/reviewCustomCardBatch";
import { reviewCustomKeyword } from "#api/customCards/reviewCustomKeyword";
import { runCustomCardsTransaction } from "#api/customCards/runCustomCardsTransaction";

type SetTarget = { accountId: string; setId: string };
type CardTarget = SetTarget & { cardNumber: number };
type PutCardParams = CardTarget & { input: PutCustomCardRequest };
type CardSlots = { cardNumbers: readonly number[]; retiredCardNumbers?: readonly number[] };
type ShowcaseTarget = SetTarget & { deckId: string };
type CreateSetParams = { accountId: string; input: CreateCustomSetRequest };
type UpdateSetParams = SetTarget & { input: UpdateCustomSetRequest };
type CreateCardsParams = SetTarget & { cards: readonly unknown[] };
type PutShowcaseParams = ShowcaseTarget & { input: CustomDeckContents };
type UpdateTimeParams = { database: Queryable; setId: string };
type KeywordTarget = SetTarget & { keywordId: string };
type PutKeywordParams = KeywordTarget & { input: CustomKeywordContents };
type KeywordChange = SetTarget & { change: (keywords: CustomKeyword[]) => CustomKeyword[] };
type ShowcaseChange = SetTarget & { change: (decks: CustomShowcaseDeck[]) => CustomShowcaseDeck[] };

export class CustomSetStore {
  constructor(private readonly accounts: AccountStore) {}

  async list(accountId: string): Promise<OwnCustomSetSummary[]> {
    await this.accounts.ensureReady();
    return readOwnCustomSets({ database: this.accounts.pool, accountId });
  }

  async get({ accountId, setId }: SetTarget): Promise<OwnCustomSet> {
    await this.accounts.ensureReady();
    return readOwnCustomSet({ database: this.accounts.pool, accountId, setId });
  }

  async create({ accountId, input }: CreateSetParams): Promise<OwnCustomSet> {
    requireAllowedCustomText([input.setCode, input.name, input.description]);
    return runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const setId = await insertCustomSet({ database, accountId, input });
        return readOwnCustomSet({ database, accountId, setId });
      },
    });
  }

  async update({ accountId, setId, input }: UpdateSetParams): Promise<UpdateCustomSetResponse> {
    requireAllowedCustomText([input.setCode, input.name, input.description]);
    return runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const set = await readOwnCustomSet({ database, accountId, setId });
        const expected = input.expectedDetails;
        if (
          expected &&
          (expected.setCode !== set.setCode || expected.name !== set.name || expected.description !== set.description)
        ) {
          throw new CustomCardsFailure(CustomCardsError.SET_CHANGED.value);
        }
        if (input.setCode !== undefined && input.setCode !== set.setCode && set.latestBuild !== null) {
          throw new CustomCardsFailure(CustomCardsError.SET_CODE_LOCKED.value);
        }
        if (input.coverImageHash) {
          await requireOwnCustomImage({ database, accountId, hash: input.coverImageHash });
        }
        if (input.iconImageHash && !set.cards.some(({ faceImageHash }) => faceImageHash === input.iconImageHash)) {
          throw new CustomCardsFailure(CustomCardsError.IMAGE_NOT_FOUND.value);
        }
        const isVisibilityChanged = input.visibility !== undefined && input.visibility !== set.visibility;
        if (isVisibilityChanged && input.visibility !== CustomSetVisibility.DRAFT.value) {
          requirePublishedSet(set);
        }
        const codeChanged = input.setCode !== undefined && input.setCode !== set.setCode;
        const hasNewContent = codeChanged || (input.name !== undefined && input.name !== set.name);
        await database.query(
          `UPDATE custom_sets SET set_code=$2, name=$3, description=$4, cover_image_hash=$5, updated_at=$6,
             allows_copies=$7, icon_image_hash=$8 WHERE id=$1`,
          [
            setId,
            input.setCode ?? set.setCode,
            input.name ?? set.name,
            input.description ?? set.description,
            input.coverImageHash === undefined ? set.coverImageHash : input.coverImageHash,
            hasNewContent ? Math.max(Date.now(), set.updatedAt + 1) : set.updatedAt,
            input.allowsCopies ?? set.allowsCopies,
            input.iconImageHash === undefined ? set.iconImageHash : input.iconImageHash,
          ],
        );
        if (codeChanged) {
          await database.query(
            "UPDATE custom_set_cards SET face_image_hash=NULL, updated_at=GREATEST(updated_at+1,$2) WHERE set_id=$1",
            [setId, Date.now()],
          );
        }
        if (isVisibilityChanged) {
          await database.query(
            `UPDATE custom_sets SET visibility=$2, listing_status=$3, listing_note=NULL,
               listing_requested_at=NULL, listed_at=NULL WHERE id=$1`,
            [setId, input.visibility, CustomListingStatus.NONE.value],
          );
        }
        const updated = await readOwnCustomSet({ database, accountId, setId });
        if (!codeChanged) {
          return updated;
        }
        const invalidatedFaces = set.cards.map(({ cardNumber, faceImageHash, updatedAt }) => ({
          cardNumber,
          faceImageHash,
          updatedAt,
        }));
        return { ...updated, invalidatedFaces };
      },
    });
  }

  async delete({ accountId, setId }: SetTarget): Promise<void> {
    await this.accounts.ensureReady();
    const deleted = await this.accounts.pool.query(
      "UPDATE custom_sets SET deleted_at=$3 WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL",
      [setId, accountId, Date.now()],
    );
    if (deleted.rowCount !== 1) {
      throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
    }
  }

  async createCards({ accountId, setId, cards }: CreateCardsParams): Promise<OwnCustomSet> {
    if (cards.length > customCardLimits.cardsPerSet) {
      const set = await this.get({ accountId, setId });
      throw createCardLimitFailure({
        cardNumbers: set.cards.map(({ cardNumber }) => cardNumber),
        retiredCardNumbers: set.retiredCardNumbers,
      });
    }
    const reviewedFacts = reviewCustomCardBatch(cards);
    return runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const { retiredCardNumbers } = await requireOwnCustomSet({ database, accountId, setId });
        const { rows } = await database.query<{ card_number: number; facts: CustomCardFacts }>(
          "SELECT card_number, facts FROM custom_set_cards WHERE set_id=$1",
          [setId],
        );
        const cardNumbers = rows.map((row) => row.card_number);
        const freeNumbers = listFreeCustomCardNumbers({ cardNumbers, retiredCardNumbers });
        if (reviewedFacts.length > freeNumbers.length) {
          throw createCardLimitFailure({ cardNumbers, retiredCardNumbers });
        }
        requireUniqueTokenNames([...rows.map(({ facts }) => facts), ...reviewedFacts]);
        const updatedAt = Date.now();
        for (const [index, facts] of reviewedFacts.entries()) {
          await database.query(
            `INSERT INTO custom_set_cards (set_id, card_number, facts, art_mode, script_problems, updated_at)
             VALUES ($1,$2,$3,$4,'[]',$5)`,
            [setId, freeNumbers[index], JSON.stringify(facts), CustomCardArtMode.NONE.value, updatedAt],
          );
        }
        if (reviewedFacts.some(({ isToken }) => isToken)) {
          await this.refreshScripts({ database, accountId, setId });
        }
        await markCustomSetUpdated({ database, setId });
        return readOwnCustomSet({ database, accountId, setId });
      },
    });
  }

  async putCard({
    accountId,
    setId,
    cardNumber,
    input: { expectedUpdatedAt, expectedSetCode, previousCardNumber = cardNumber, ...input },
  }: PutCardParams): Promise<CustomSetCard> {
    return runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const { retiredCardNumbers, setCode, keywords } = await requireOwnCustomSet({ database, accountId, setId });
        const { rows } = await database.query<{ card_number: number; facts: CustomCardFacts; updated_at: string }>(
          "SELECT card_number, facts, updated_at FROM custom_set_cards WHERE set_id=$1",
          [setId],
        );
        const previous = rows.find((row) => row.card_number === previousCardNumber);
        const others = rows.filter((row) => row !== previous);
        const { facts, scriptProblems } = reviewCustomCard({ ...input, set: { keywords, cards: others } });
        requireUniqueTokenNames([...others.map((row) => row.facts), facts]);
        const previousTime = previous ? Number(previous.updated_at) : null;
        if (
          (previousCardNumber === cardNumber && retiredCardNumbers.includes(cardNumber)) ||
          (previousCardNumber !== cardNumber && !previous) ||
          (expectedSetCode !== undefined && expectedSetCode !== setCode) ||
          (expectedUpdatedAt !== undefined && previousTime !== expectedUpdatedAt)
        ) {
          throw new CustomCardsFailure(CustomCardsError.CARD_CHANGED.value);
        }
        if (previousCardNumber !== cardNumber) {
          if (retiredCardNumbers.includes(cardNumber) || others.some((row) => row.card_number === cardNumber)) {
            throw new CustomCardsFailure(CustomCardsError.CARD_NUMBER_TAKEN.value);
          }
          await moveCustomCard({ database, accountId, setId, from: previousCardNumber, to: cardNumber });
        }
        if (!previous && rows.length >= customCardLimits.cardsPerSet) {
          throw new CustomCardsFailure(CustomCardsError.LIMIT_REACHED.value);
        }
        const card = {
          ...input,
          facts,
          scriptProblems,
          cardNumber,
          updatedAt: Math.max(Date.now(), (previousTime ?? 0) + 1),
        };
        if (card.artImageHash !== null) {
          await requireOwnCustomImage({ database, accountId, hash: card.artImageHash });
        }
        if (card.faceImageHash !== null) {
          await requireOwnCustomImage({ database, accountId, hash: card.faceImageHash, isFace: true });
        }
        await database.query(
          `INSERT INTO custom_set_cards
             (set_id, card_number, facts, art_mode, art_image_hash, face_image_hash, script, script_problems, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (set_id, card_number) DO UPDATE SET facts=excluded.facts, art_mode=excluded.art_mode,
             art_image_hash=excluded.art_image_hash, face_image_hash=excluded.face_image_hash,
             script=excluded.script, script_problems=excluded.script_problems, updated_at=excluded.updated_at`,
          [
            setId,
            cardNumber,
            JSON.stringify(facts),
            card.artMode,
            card.artImageHash,
            card.faceImageHash,
            card.script,
            JSON.stringify(scriptProblems),
            card.updatedAt,
          ],
        );
        if (getTokenName(previous?.facts) !== getTokenName(facts)) {
          await this.refreshScripts({ database, accountId, setId });
        }
        await markCustomSetUpdated({ database, setId });
        return card;
      },
    });
  }

  async deleteCard({
    accountId,
    setId,
    cardNumber,
    expectedUpdatedAt,
  }: CardTarget & DeleteCustomCardRequest): Promise<void> {
    await runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const { retiredCardNumbers } = await requireOwnCustomSet({ database, accountId, setId });
        const deleted = await database.query<{ facts: CustomCardFacts }>(
          "DELETE FROM custom_set_cards WHERE set_id=$1 AND card_number=$2 AND updated_at=$3 RETURNING facts",
          [setId, cardNumber, expectedUpdatedAt],
        );
        if (deleted.rowCount !== 1) {
          const current = await database.query("SELECT 1 FROM custom_set_cards WHERE set_id=$1 AND card_number=$2", [
            setId,
            cardNumber,
          ]);
          throw new CustomCardsFailure(
            current.rowCount ? CustomCardsError.CARD_CHANGED.value : CustomCardsError.CARD_NOT_FOUND.value,
          );
        }
        await database.query("UPDATE custom_sets SET retired_card_numbers=$2 WHERE id=$1", [
          setId,
          JSON.stringify([...retiredCardNumbers, cardNumber]),
        ]);
        if (deleted.rows[0]?.facts.isToken) {
          await this.refreshScripts({ database, accountId, setId });
        }
        await markCustomSetUpdated({ database, setId });
      },
    });
  }

  async putShowcaseDeck({ accountId, setId, deckId, input }: PutShowcaseParams): Promise<CustomShowcaseDeck> {
    requireAllowedCustomText([input.name]);
    const deck = { deckId, ...input };
    await this.changeShowcaseDecks({
      accountId,
      setId,
      change: (decks) => {
        if (decks.some((saved) => saved.deckId === deckId)) {
          return decks.map((saved) => (saved.deckId === deckId ? deck : saved));
        }
        if (decks.length >= customCardLimits.showcaseDecksPerSet) {
          throw new CustomCardsFailure(CustomCardsError.LIMIT_REACHED.value);
        }
        return [...decks, deck];
      },
    });
    return deck;
  }

  async deleteShowcaseDeck({ accountId, setId, deckId }: ShowcaseTarget): Promise<void> {
    await this.changeShowcaseDecks({
      accountId,
      setId,
      change: (decks) => {
        if (!decks.some((saved) => saved.deckId === deckId)) {
          throw new CustomCardsFailure(CustomCardsError.DECK_NOT_FOUND.value);
        }
        return decks.filter((saved) => saved.deckId !== deckId);
      },
    });
  }

  async putKeyword({ accountId, setId, keywordId, input }: PutKeywordParams): Promise<OwnCustomSet> {
    const keyword = { keywordId, ...input };
    reviewCustomKeyword(keyword);
    return this.changeKeywords({
      accountId,
      setId,
      change: (keywords) => {
        const others = keywords.filter((saved) => saved.keywordId !== keywordId);
        const name = normalizeCustomKeywordName(keyword.name);
        if (others.some((saved) => normalizeCustomKeywordName(saved.name) === name)) {
          throw new CustomCardsFailure(CustomCardsError.INVALID_KEYWORD.value);
        }
        if (others.length < keywords.length) {
          return keywords.map((saved) => (saved.keywordId === keywordId ? keyword : saved));
        }
        if (keywords.length >= customCardLimits.keywordsPerSet) {
          throw new CustomCardsFailure(CustomCardsError.LIMIT_REACHED.value);
        }
        return [...keywords, keyword];
      },
    });
  }

  async deleteKeyword({ accountId, setId, keywordId }: KeywordTarget): Promise<OwnCustomSet> {
    return this.changeKeywords({
      accountId,
      setId,
      change: (keywords) => {
        if (!keywords.some((saved) => saved.keywordId === keywordId)) {
          throw new CustomCardsFailure(CustomCardsError.KEYWORD_NOT_FOUND.value);
        }
        return keywords.filter((saved) => saved.keywordId !== keywordId);
      },
    });
  }

  async requestListing({ accountId, setId }: SetTarget): Promise<CustomListing> {
    return runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const set = await readOwnCustomSet({ database, accountId, setId });
        requirePublishedSet(set);
        if (set.visibility === CustomSetVisibility.DRAFT.value) {
          throw new CustomCardsFailure(CustomCardsError.NOT_PUBLISHED.value);
        }
        if (
          set.listing.status === CustomListingStatus.PENDING.value ||
          set.listing.status === CustomListingStatus.APPROVED.value
        ) {
          return set.listing;
        }
        await database.query(
          "UPDATE custom_sets SET listing_status=$3, listing_note=NULL, listing_requested_at=$2 WHERE id=$1",
          [setId, Date.now(), CustomListingStatus.PENDING.value],
        );
        return { status: CustomListingStatus.PENDING.value, note: null };
      },
    });
  }

  async withdrawListing({ accountId, setId }: SetTarget): Promise<CustomListing> {
    await this.accounts.ensureReady();
    const withdrawn = await this.accounts.pool.query(
      `UPDATE custom_sets SET listing_status=$3, listing_note=NULL, listing_requested_at=NULL, listed_at=NULL,
         visibility=CASE WHEN visibility=$4 THEN $5 ELSE visibility END
       WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL`,
      [
        setId,
        accountId,
        CustomListingStatus.NONE.value,
        CustomSetVisibility.LISTED.value,
        CustomSetVisibility.UNLISTED.value,
      ],
    );
    if (withdrawn.rowCount !== 1) {
      throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
    }
    return { status: CustomListingStatus.NONE.value, note: null };
  }

  private async refreshScripts({ database, accountId, setId }: SetTarget & UpdateTimeParams): Promise<void> {
    await refreshCustomScriptProblems({ database, set: await readOwnCustomSet({ database, accountId, setId }) });
  }

  private async changeKeywords({ accountId, setId, change }: KeywordChange): Promise<OwnCustomSet> {
    return runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const set = await readOwnCustomSet({ database, accountId, setId });
        const keywords = change(set.keywords);
        await database.query("UPDATE custom_sets SET keywords=$2 WHERE id=$1", [setId, JSON.stringify(keywords)]);
        await refreshCustomScriptProblems({ database, set: { ...set, keywords } });
        await markCustomSetUpdated({ database, setId });
        return readOwnCustomSet({ database, accountId, setId });
      },
    });
  }

  private async changeShowcaseDecks({ accountId, setId, change }: ShowcaseChange): Promise<void> {
    await runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        await requireOwnCustomSet({ database, accountId, setId });
        const { rows } = await database.query<{ showcase_decks: CustomShowcaseDeck[] }>(
          "SELECT showcase_decks FROM custom_sets WHERE id=$1",
          [setId],
        );
        const decks = change(rows[0]?.showcase_decks ?? []);
        await database.query("UPDATE custom_sets SET showcase_decks=$2 WHERE id=$1", [setId, JSON.stringify(decks)]);
        await markCustomSetUpdated({ database, setId });
      },
    });
  }
}

function createCardLimitFailure({ cardNumbers, retiredCardNumbers }: CardSlots): CustomCardsFailure {
  return new CustomCardsFailure(
    CustomCardsError.LIMIT_REACHED.value,
    undefined,
    countFreeCustomCardSlots({ cardCount: cardNumbers.length, retiredCardNumbers }),
  );
}

function getTokenName(facts: CustomCardFacts | undefined): string | undefined {
  return facts?.isToken ? facts.name : undefined;
}

function requirePublishedSet(set: OwnCustomSet): void {
  if (set.moderation.state === CustomSetModerationState.BLOCKED.value) {
    throw new CustomCardsFailure(CustomCardsError.SET_BLOCKED.value);
  }
  if (set.latestBuild === null) {
    throw new CustomCardsFailure(CustomCardsError.NOT_PUBLISHED.value);
  }
}

async function markCustomSetUpdated({ database, setId }: UpdateTimeParams): Promise<void> {
  await database.query("UPDATE custom_sets SET updated_at=GREATEST(updated_at+1,$2) WHERE id=$1", [setId, Date.now()]);
}
