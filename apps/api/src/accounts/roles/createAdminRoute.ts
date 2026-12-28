import type { NextFunction, Request, Response } from "express";
import { hasAccountCapability } from "@aegis/shared/account/hasAccountCapability";
import type { AuthSession } from "#api/accounts/AccountStore";

type Params = { session: (req: Request) => Promise<AuthSession | undefined> };
type Handler = (req: Request, res: Response, auth: AuthSession) => Promise<void>;

export function createAdminRoute({ session }: Params) {
  return (handler: Handler) =>
    (req: Request, res: Response, next: NextFunction): void => {
      res.set("Cache-Control", "no-store");
      void (async () => {
        const auth = await session(req);
        if (!auth) {
          res.status(401).json({ error: "authentication_required" });
          return;
        }
        if (!hasAccountCapability({ roles: auth.account.roles, capability: "canAdminister" })) {
          res.status(403).json({ error: "admin_required" });
          return;
        }
        await handler(req, res, auth);
      })().catch(next);
    };
}
