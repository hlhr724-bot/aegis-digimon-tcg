import { AccountSanctionKind } from "@aegis/shared/moderation/AccountSanctionKind";
import type { Response } from "express";
import type { Account, AccountStore } from "#api/accounts/AccountStore";
import { getMagicLinkPageHeaders } from "#api/accounts/getMagicLinkPageHeaders";
import { magicLinkPage } from "#api/accounts/magicLinkPage";
import { findActiveSanctions } from "#api/accounts/sanctions/findActiveSanctions";

type Params = { store: AccountStore; account: Account; homeUrl: string; res: Response };

export async function refuseSuspended({ store, account, homeUrl, res }: Params): Promise<boolean> {
  const sanctions = await findActiveSanctions({ db: store.pool, accountId: account.id });
  const sanction = sanctions.find(({ kind }) => kind === AccountSanctionKind.SUSPENSION.value);
  if (!sanction) {
    return false;
  }
  res
    .status(403)
    .set(getMagicLinkPageHeaders({ homeUrl }))
    .type("html")
    .send(magicLinkPage({ kind: "suspended", homeUrl, sanction }));
  return true;
}
