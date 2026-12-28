import type { AddressInfo } from "node:net";
import { ALL_FAMOUS_DECKS, isFamousDeckAvailable } from "@aegis/shared";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountStore } from "#api/accounts/AccountStore";
import { installAccountRoutes } from "#api/accounts/routes";
import { createMemoryPool } from "#api/db/memoryPool.fixture";

type Player = { id: string; cookie: string };

const WEB_ORIGIN = "https://aegis.test";
const GENERIC_TITLE = '<meta property="og:title" content="Aegis">';
const GENERIC_IMAGE = `<meta property="og:image" content="${WEB_ORIGIN}/branding/aegis-app-icon-512.png">`;
const MISSING_ID = "00000000-0000-4000-8000-000000000000";
const [legalList] = ALL_FAMOUS_DECKS.filter(isFamousDeckAvailable)
  .map((deck) => deck.decklist)
  .filter((list) => list.mainDeck.length === 50 && list.eggDeck.length <= 5);

let store: AccountStore;
let baseUrl: string;
let closeServer: () => Promise<void>;

beforeEach(async () => {
  vi.stubEnv("AEGIS_WEB_URL", WEB_ORIGIN);
  store = new AccountStore(createMemoryPool());
  const app = express();
  app.use(express.json());
  installAccountRoutes(app, store);
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  closeServer = () => new Promise<void>((resolve) => server.close(() => resolve()));
});

afterEach(async () => {
  await closeServer();
  await store.close();
  vi.unstubAllEnvs();
});

async function signIn(name: string, { admin = false } = {}): Promise<Player> {
  const account = await store.accountForIdentity("discord", name, name);
  if (admin) {
    await store.pool.query("UPDATE accounts SET roles=ARRAY['admin'] WHERE id=$1", [account.id]);
  }
  const session = await store.issueSession(account);
  return { id: account.id, cookie: `aegis_session=${session.id}` };
}

async function call(path: string, method = "GET", player?: Player, body?: unknown): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(player ? { Cookie: player.cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function publishDeck(player: Player, name: string): Promise<string> {
  await store.saveDeck(player.id, {
    id: "saved-1",
    name,
    mainDeck: [...legalList!.mainDeck],
    eggDeck: [...legalList!.eggDeck],
  });
  const response = await call("/community/publications/saved-1", "PUT", player);
  expect(response.status).toBe(200);
  return ((await response.json()) as { id: string }).id;
}

async function readPreview(path: string): Promise<{ response: Response; html: string }> {
  const response = await call(`/link-preview${path}`);
  return { response, html: await response.text() };
}

describe("public deck link preview", () => {
  it("describes the deck with its cover art as an absolute image url", async () => {
    const author = await signIn("Author");
    const id = await publishDeck(author, "Jesmon Blitz");
    const { response, html } = await readPreview(`/community/decks/${id}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(response.headers.get("cache-control")).toBe("private, max-age=300");
    expect(html).toContain('<meta property="og:title" content="Jesmon Blitz by Author">');
    const description = /<meta property="og:description" content="([^"]+)">/.exec(html)?.[1] ?? "";
    const lines = description.split("\n");
    expect(lines[0]).toMatch(/^[A-Za-z/]+ deck · Standard legal · 50 cards \+ \d+ eggs?$/);
    expect(lines[1]).toMatch(/^Key Digimon: [^,]+(, [^,]+){0,2}$/);
    expect(lines[2]).toMatch(/^\d+ Digimon · \d+ Tamers? · \d+ Options?$/);
    expect(lines.at(-1)).toBe("0 likes · 0 copies");
    expect(html).toContain("<h1>Jesmon Blitz by Author</h1>");
    expect(html).toContain(`<p>${lines[1]}</p>`);
    expect(html).toMatch(/<meta name="theme-color" content="#[0-9a-f]{6}">/);
    expect(html).toContain(`<link rel="canonical" href="${WEB_ORIGIN}/community/decks/${id}">`);
    expect(html).toMatch(
      new RegExp(`<meta property="og:image" content="${WEB_ORIGIN}/assets/card-images/[^"]+\\.webp\\?v=[^"]+">`),
    );
  });

  it("escapes deck and author names in attributes and text", async () => {
    const author = await signIn(`Eve" onload="x`);
    const id = await publishDeck(author, `"><script>alert(1)</script>`);
    const { html } = await readPreview(`/community/decks/${id}`);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain(`" onload="`);
    expect(html).toContain(`content="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; by Eve&quot; onload=&quot;x"`);
  });

  it("shows only the generic preview for unknown, unpublished, and hidden decks", async () => {
    const author = await signIn("Author");
    const admin = await signIn("Admin", { admin: true });
    const hiddenId = await publishDeck(author, "Secret Hidden Deck");
    await call(`/admin/community/decks/${hiddenId}/moderation`, "POST", admin, { action: "hide", reason: "spam" });
    const hidden = await readPreview(`/community/decks/${hiddenId}`);
    expect(hidden.html).toContain(GENERIC_TITLE);
    expect(hidden.html).toContain(GENERIC_IMAGE);
    expect(hidden.html).not.toContain("Secret Hidden Deck");

    const other = await signIn("Other");
    const unpublishedId = await publishDeck(other, "Withdrawn Deck");
    expect((await call("/community/publications/saved-1", "DELETE", other)).status).toBe(204);
    const unpublished = await readPreview(`/community/decks/${unpublishedId}`);
    expect(unpublished.html).toContain(GENERIC_TITLE);
    expect(unpublished.html).not.toContain("Withdrawn Deck");

    for (const id of [MISSING_ID, "not-a-uuid"]) {
      const unknown = await readPreview(`/community/decks/${id}`);
      expect(unknown.response.status).toBe(200);
      expect(unknown.html).toContain(GENERIC_TITLE);
    }
  });
});

describe("public player link preview", () => {
  it("describes a player with public decks", async () => {
    const author = await signIn("Tamer");
    await publishDeck(author, "Jesmon Blitz");
    const { html } = await readPreview(`/community/players/${author.id}`);
    expect(html).toContain('<meta property="og:title" content="Tamer on Aegis">');
    const description = /<meta property="og:description" content="([^"]+)">/.exec(html)?.[1] ?? "";
    expect(description.split("\n")).toEqual([
      "1 public deck · 0 likes · 0 copies",
      expect.stringMatching(/^Member since \w+ \d{4}$/),
    ]);
    expect(html).toMatch(new RegExp(`<meta property="og:image" content="${WEB_ORIGIN}/assets/card-images/`));
  });

  it("adds the showcase, public stats, and ranked reward, and uses the banner card", async () => {
    const author = await signIn("Tamer");
    const deckId = await publishDeck(author, "Jesmon Blitz");
    await store.pool.query("UPDATE accounts SET showcase_deck_id=$2, favorite_card_id='BT4-104' WHERE id=$1", [
      author.id,
      deckId,
    ]);
    await store.pool.query("INSERT INTO ranked_seasons (id, starts_at, ends_at) VALUES (1, 0, 1000)");
    await store.pool.query(
      "INSERT INTO ranked_rewards (season_id,account_id,tier,equipped,granted_at) VALUES (1,$1,'gold',true,1)",
      [author.id],
    );
    const { html } = await readPreview(`/community/players/${author.id}`);
    const description = /<meta property="og:description" content="([^"]+)">/.exec(html)?.[1] ?? "";
    expect(description).toContain("1 public deck · 0 likes · 0 copies");
    expect(description).toContain("Showcase: Jesmon Blitz");
    expect(description).toContain("Ranked season reward: Gold");
    expect(description).not.toContain("win rate");
    expect(html).toContain('<meta name="theme-color" content="#e8c15a">');
    expect(html).toMatch(
      new RegExp(`<meta property="og:image" content="${WEB_ORIGIN}/assets/card-images/BT4-104\\.webp`),
    );
  });

  it("uses an uploaded or linked avatar as an absolute image url", async () => {
    const author = await signIn("Tamer");
    await publishDeck(author, "Jesmon Blitz");
    await store.setAvatarUrl(author.id, "https://cdn.discordapp.com/avatars/1/a.png");
    const { html } = await readPreview(`/community/players/${author.id}`);
    expect(html).toContain('<meta property="og:image" content="https://cdn.discordapp.com/avatars/1/a.png">');
  });

  it("shows only the generic preview for unknown players and players without public decks", async () => {
    const quiet = await signIn("Quiet Tamer");
    const author = await signIn("Hidden Tamer");
    const admin = await signIn("Admin", { admin: true });
    const id = await publishDeck(author, "Hidden Deck");
    await call(`/admin/community/decks/${id}/moderation`, "POST", admin, { action: "hide", reason: "spam" });
    for (const accountId of [quiet.id, author.id, MISSING_ID, "not-a-uuid"]) {
      const { html } = await readPreview(`/community/players/${accountId}`);
      expect(html).toContain(GENERIC_TITLE);
      expect(html).not.toContain("Tamer");
    }
  });
});
