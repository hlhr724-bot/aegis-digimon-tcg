import type { Pool } from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { runMigrations } from "#api/db/migrator";
import { migrations } from "#api/db/migrations/index";

const REPORTER = "10000000-0000-4000-8000-000000000001";
const OFFENDER = "10000000-0000-4000-8000-000000000002";
const CHAT = "Match chat abuse report";
const DIRECT = "Direct message abuse report";
const messages = [{ senderId: OFFENDER, text: "you are a ****", sentAt: 5 }];

type StoredReport = { summary: string; description: string; reporterName?: string };
type InsertParams = { report: StoredReport; reporterId?: string | null };

let pool: Pool;

async function insert({ report, reporterId = REPORTER }: InsertParams): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    "INSERT INTO feedback_reports (reporter_account_id, report, created_at, github_status) VALUES ($1,$2,1,'disabled') RETURNING id",
    [reporterId, JSON.stringify({ kind: "other", cardIds: [], ...report })],
  );
  return rows[0]!.id;
}

async function readReport(id: number) {
  return (await pool.query("SELECT report FROM feedback_reports WHERE id=$1", [id])).rows[0].report;
}

beforeEach(async () => {
  pool = createMemoryPool();
  await runMigrations(
    pool,
    migrations.slice(
      0,
      migrations.findIndex(({ id }) => id === "086-account-sanctions"),
    ),
  );
  await pool.query("INSERT INTO accounts (id, display_name, created_at) VALUES ($1,'Reporter',1),($2,'Offender',1)", [
    REPORTER,
    OFFENDER,
  ]);
});

afterEach(async () => {
  await pool.end();
});

describe("086-account-sanctions", () => {
  it("adds structured evidence to server-filed abuse reports and keeps their description", async () => {
    const chatDescription = JSON.stringify({ reporterId: REPORTER, reportedId: OFFENDER, messages });
    const chat = await insert({ report: { summary: CHAT, description: chatDescription } });
    const direct = await insert({
      report: { summary: DIRECT, description: JSON.stringify({ senderId: OFFENDER, body: "rude", createdAt: 7 }) },
    });
    await runMigrations(pool, migrations);
    expect(await readReport(chat)).toMatchObject({
      description: chatDescription,
      abuse: { source: "match_chat", messages },
    });
    expect((await readReport(direct)).abuse).toEqual({
      source: "direct_message",
      messages: [{ senderId: OFFENDER, text: "rude", sentAt: 7 }],
    });
  });

  it("ignores forged and malformed reports", async () => {
    const description = JSON.stringify({ messages });
    const ids = [
      await insert({ report: { summary: CHAT, description, reporterName: "Reporter" } }),
      await insert({ report: { summary: CHAT, description }, reporterId: null }),
      await insert({ report: { summary: CHAT, description: "not json" } }),
      await insert({ report: { summary: DIRECT, description: "null" } }),
      await insert({ report: { summary: "A normal idea", description } }),
    ];
    await runMigrations(pool, migrations);
    for (const id of ids) {
      expect(await readReport(id)).not.toHaveProperty("abuse");
    }
  });
});
