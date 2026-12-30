import type { Express, NextFunction, Request, Response } from "express";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { customCardRoutes } from "@aegis/shared/customCards/customCardRoutes";
import type {
  CustomCardsConfiguration,
  CustomQueueWaitingResponse,
} from "@aegis/shared/customCards/CustomSetContracts";
import type { AccountStore, AuthSession } from "#api/accounts/AccountStore";
import { canUseCustomCards } from "#api/customCards/canUseCustomCards";
import { createCustomCardRouter } from "#api/customCards/createCustomCardRouter";
import { getCustomCardsAudience } from "#api/customCards/getCustomCardsAudience";
import { installOwnCustomSetRoutes } from "#api/customCards/installOwnCustomSetRoutes";
import { installPublicCustomSetRoutes } from "#api/customCards/installPublicCustomSetRoutes";
import { installStaffCustomSetRoutes } from "#api/customCards/installStaffCustomSetRoutes";

type Params = {
  app: Express;
  accounts: AccountStore;
  session: (req: Request) => Promise<AuthSession | undefined>;
  getQueueWaiting?: () => Promise<CustomQueueWaitingResponse>;
};

export function installCustomCardRoutes({
  app,
  accounts,
  session,
  getQueueWaiting = async () => ({ anyWaitingCount: 0, sets: [] }),
}: Params): void {
  app.get(customCardRoutes.getConfiguration.path, (req: Request, res: Response, next: NextFunction) => {
    session(req)
      .then((current) => {
        const configuration: CustomCardsConfiguration = {
          audience: getCustomCardsAudience(),
          canUse: canUseCustomCards(current?.account),
          limits: customCardLimits,
        };
        res.set("Cache-Control", "no-store").json(configuration);
      })
      .catch(next);
  });
  const router = createCustomCardRouter({ app, session });
  installPublicCustomSetRoutes({ router, accounts, getQueueWaiting });
  installOwnCustomSetRoutes({ router, accounts });
  installStaffCustomSetRoutes({ router, accounts });
}
