import type { Express, Request } from "express";
import { getSanctionDurationEntry } from "@aegis/shared/moderation/getSanctionDurationEntry";
import { isAccountSanctionKind } from "@aegis/shared/moderation/isAccountSanctionKind";
import { MAX_SANCTION_REASON_LENGTH } from "@aegis/shared/moderation/maxSanctionReasonLength";
import type { AuthSession } from "#api/accounts/AccountStore";
import { createAdminRoute } from "#api/accounts/roles/createAdminRoute";
import type { AccountSanctionStore } from "#api/accounts/sanctions/AccountSanctionStore";
import { isUuid } from "#api/community/CommunityDeckStore";
import { parseId } from "#api/http/parseId";

type Params = {
  app: Express;
  store: AccountSanctionStore;
  session: (req: Request) => Promise<AuthSession | undefined>;
};

export function installAccountSanctionRoutes({ app, store, session }: Params): void {
  const adminRoute = createAdminRoute({ session });

  app.get(
    "/account/admin/sanctions/:accountId",
    adminRoute(async (req, res) => {
      const accountId = String(req.params.accountId);
      if (!isUuid(accountId)) {
        res.status(400).json({ error: "invalid_account" });
        return;
      }
      res.json({ sanctions: await store.list(accountId) });
    }),
  );

  app.put(
    "/account/admin/sanctions/:accountId/:kind",
    adminRoute(async (req, res, auth) => {
      const accountId = String(req.params.accountId);
      const { kind } = req.params;
      const duration = getSanctionDurationEntry(req.body?.duration);
      const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
      if (
        !isUuid(accountId) ||
        !isAccountSanctionKind(kind) ||
        !duration ||
        !reason ||
        reason.length > MAX_SANCTION_REASON_LENGTH
      ) {
        res.status(400).json({ error: "invalid_sanction" });
        return;
      }
      const result = await store.impose({
        accountId,
        kind,
        reason,
        days: duration.days,
        actorId: auth.account.id,
        feedbackId: parseId(req.body.feedbackId),
      });
      if ("error" in result) {
        res.status(result.error === "account_not_found" ? 404 : 409).json({ error: result.error });
        return;
      }
      res.json(result);
    }),
  );

  app.delete(
    "/account/admin/sanctions/:accountId/:kind",
    adminRoute(async (req, res, auth) => {
      const accountId = String(req.params.accountId);
      const { kind } = req.params;
      if (!isUuid(accountId) || !isAccountSanctionKind(kind)) {
        res.status(400).json({ error: "invalid_sanction" });
        return;
      }
      res.json({ sanctions: await store.lift({ accountId, kind, actorId: auth.account.id }) });
    }),
  );
}
