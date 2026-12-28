import type { Express, Request } from "express";
import { AccountRole } from "@aegis/shared/account/AccountRole";
import { isAccountRole } from "@aegis/shared/account/isAccountRole";
import type { AuthSession } from "#api/accounts/AccountStore";
import type { AccountRoleStore } from "#api/accounts/roles/AccountRoleStore";
import { createAdminRoute } from "#api/accounts/roles/createAdminRoute";
import { isUuid } from "#api/community/CommunityDeckStore";

type AccountRoleRouteDeps = {
  app: Express;
  store: AccountRoleStore;
  session: (req: Request) => Promise<AuthSession | undefined>;
};

const SEARCH_MAX_LENGTH = 32;

export function installAccountRoleRoutes({ app, store, session }: AccountRoleRouteDeps): void {
  const adminRoute = createAdminRoute({ session });

  app.get(
    "/account/admin/roles",
    adminRoute(async (req, res) => {
      const query = typeof req.query.query === "string" ? req.query.query : "";
      if (query.length > SEARCH_MAX_LENGTH) {
        res.status(400).json({ error: "invalid_role_search" });
        return;
      }
      res.json({ accounts: await store.findRoleHolders(query) });
    }),
  );

  app.put(
    "/account/admin/roles/:accountId",
    adminRoute(async (req, res, auth) => {
      const accountId = String(req.params.accountId);
      const roles: unknown = req.body?.roles;
      if (!isUuid(accountId) || !Array.isArray(roles) || !roles.every(isAccountRole)) {
        res.status(400).json({ error: "invalid_roles" });
        return;
      }
      if (accountId === auth.account.id && !roles.includes(AccountRole.ADMIN.value)) {
        res.status(409).json({ error: "cannot_remove_own_admin" });
        return;
      }
      const updated = await store.setRoles({ accountId, roles });
      if (!updated) {
        res.status(404).json({ error: "account_not_found" });
        return;
      }
      res.json({ account: updated });
    }),
  );
}
