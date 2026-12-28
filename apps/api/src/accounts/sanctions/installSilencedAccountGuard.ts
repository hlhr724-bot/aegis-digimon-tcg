import type { Express, NextFunction, Request, Response } from "express";
import type { AccountStore, AuthSession } from "#api/accounts/AccountStore";
import { findActiveSanctions } from "#api/accounts/sanctions/findActiveSanctions";

type Params = {
  app: Express;
  accounts: AccountStore;
  session: (req: Request) => Promise<AuthSession | undefined>;
};

const COMMENT_PATHS = [
  "/community/decks/:id/comments",
  "/replays/comments/:matchId",
  "/feedback/:board/:id/comments",
  "/account/feedback/:board/:id/comments",
];
const VOTE_REASON_PATHS = ["/feedback/bugs/:id/vote", "/account/feedback/bugs/:id/vote"];

export function installSilencedAccountGuard({ app, accounts, session }: Params): void {
  const refuseSilenced = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const auth = await session(req);
    if (auth && (await findActiveSanctions({ db: accounts.pool, accountId: auth.account.id })).length > 0) {
      res.status(403).json({ error: "account_silenced" });
      return;
    }
    next();
  };
  app.post(COMMENT_PATHS, refuseSilenced);
  app.put(VOTE_REASON_PATHS, refuseSilenced);
}
