import type { Migration } from "#api/db/migrator";

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS account_sanctions (
     id serial PRIMARY KEY,
     account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     kind text NOT NULL CHECK (kind IN ('mute', 'suspension')),
     reason text NOT NULL,
     feedback_id integer REFERENCES feedback_reports(id) ON DELETE SET NULL,
     created_by uuid REFERENCES accounts(id) ON DELETE SET NULL,
     created_at bigint NOT NULL,
     expires_at bigint,
     lifted_by uuid REFERENCES accounts(id) ON DELETE SET NULL,
     lifted_at bigint
   )`,
  "CREATE INDEX IF NOT EXISTS account_sanctions_account_idx ON account_sanctions(account_id)",
  "ALTER TABLE direct_messages ADD COLUMN IF NOT EXISTS original_body text",
];

type StoredReport = { summary: string; description: string; reporterName?: string };
type ReportRow = { id: number; report: StoredReport };

export const accountSanctions: Migration = {
  id: "086-account-sanctions",
  up: async (db) => {
    for (const statement of STATEMENTS) {
      await db.query(statement);
    }
    const { rows } = await db.query<ReportRow>(
      `SELECT id, report FROM feedback_reports WHERE reporter_account_id IS NOT NULL
       AND report->>'summary' IN ('Match chat abuse report', 'Direct message abuse report')`,
    );
    for (const { id, report } of rows) {
      const abuse = report.reporterName === undefined ? readEvidence(report) : undefined;
      if (abuse) {
        await db.query("UPDATE feedback_reports SET report=$2 WHERE id=$1", [id, JSON.stringify({ ...report, abuse })]);
      }
    }
  },
};

function readEvidence({ summary, description }: StoredReport): object | undefined {
  try {
    const evidence = JSON.parse(description);
    if (summary === "Match chat abuse report") {
      return Array.isArray(evidence.messages) ? { source: "match_chat", messages: evidence.messages } : undefined;
    }
    return typeof evidence.body === "string"
      ? {
          source: "direct_message",
          messages: [{ senderId: evidence.senderId, text: evidence.body, sentAt: evidence.createdAt }],
        }
      : undefined;
  } catch {
    return undefined;
  }
}
