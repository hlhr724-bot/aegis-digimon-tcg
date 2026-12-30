import { accountStore } from "../../../api/dist/accounts/runtime.js";
import { createMemoryDatabase } from "../../../api/dist/db/createMemoryDatabase.js";
import { registerMemoryDatabaseFunctions } from "../../../api/dist/db/registerMemoryDatabaseFunctions.js";

const database = createMemoryDatabase({ noAstCoverageCheck: true });
registerMemoryDatabaseFunctions(database);
accountStore.pool = new (database.adapters.createPg().Pool)();

async function createAccount({ name, isAdmin }) {
  const account = await accountStore.accountForIdentity("discord", name, name);
  if (isAdmin) {
    await accountStore.pool.query("UPDATE accounts SET roles=ARRAY['admin'] WHERE id=$1", [account.id]);
  }
  return { id: account.id, name: account.displayName, sessionId: (await accountStore.issueSession(account)).id };
}

process.on("message", ({ requestId, account }) => {
  createAccount(account).then(
    (created) => process.send({ requestId, created }),
    (error) => process.send({ requestId, error: String(error) }),
  );
});

process.on("disconnect", () => process.exit(0));

await import("../../../api/dist/index.js");
