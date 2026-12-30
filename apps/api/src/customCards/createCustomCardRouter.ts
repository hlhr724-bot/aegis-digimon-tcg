import type { Express, NextFunction, Request, Response } from "express";
import type { CustomCardRouteContracts } from "@aegis/shared/customCards/CustomCardRouteContracts";
import { customCardRoutes } from "@aegis/shared/customCards/customCardRoutes";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { Account, AuthSession } from "#api/accounts/AccountStore";
import { canUseCustomCards } from "#api/customCards/canUseCustomCards";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { CustomCardsRouteError } from "#api/customCards/CustomCardsRouteError";
import { getCustomCardsFailureStatus } from "#api/customCards/getCustomCardsFailureStatus";
import type { RateLimiter } from "#api/http/rateLimit";

type RouteName = keyof typeof customCardRoutes;
type Context<Viewer> = { req: Request; res: Response; viewer: Viewer };
type Route<Name extends RouteName, Viewer> = {
  name: Name;
  handler: (context: Context<Viewer>) => Promise<CustomCardRouteContracts[Name]["response"]>;
};
type AccountRoute<Name extends RouteName> = Route<Name, Account> & { limiter?: RateLimiter };
type RouterParams = { app: Express; session: (req: Request) => Promise<AuthSession | undefined> };

const registrationMethods = { GET: "get", POST: "post", PUT: "put", PATCH: "patch", DELETE: "delete" } as const;

export type CustomCardRouter = {
  installPublicRoute: <Name extends RouteName>(route: Route<Name, Account | undefined>) => void;
  installAccountRoute: <Name extends RouteName>(route: AccountRoute<Name>) => void;
  installStaffRoute: <Name extends RouteName>(route: Route<Name, Account>) => void;
};

export function createCustomCardRouter({ app, session }: RouterParams): CustomCardRouter {
  const installPublicRoute: CustomCardRouter["installPublicRoute"] = ({ name, handler }) => {
    const { method, path }: { method: keyof typeof registrationMethods; path: string } = customCardRoutes[name];
    app.route(path)[registrationMethods[method]]((req: Request, res: Response, next: NextFunction) => {
      res.set("Cache-Control", "no-store");
      void (async () => {
        const viewer = (await session(req))?.account;
        if (!canUseCustomCards(viewer)) {
          throw new CustomCardsFailure(CustomCardsError.NOT_AVAILABLE.value);
        }
        sendResponse({ res, body: await handler({ req, res, viewer }) });
      })().catch((error: unknown) => {
        if (error instanceof CustomCardsFailure) {
          const { code, problems, freeCardSlots } = error;
          res.status(getCustomCardsFailureStatus(error)).json({
            error: code,
            ...(problems && { problems }),
            ...(freeCardSlots !== undefined && { freeCardSlots }),
          });
          return;
        }
        next(error);
      });
    });
  };
  const installAccountRoute: CustomCardRouter["installAccountRoute"] = ({ name, handler, limiter }) => {
    installPublicRoute({
      name,
      handler: async ({ req, res, viewer }) => {
        if (viewer === undefined) {
          throw new CustomCardsFailure(CustomCardsRouteError.AUTHENTICATION_REQUIRED.value);
        }
        if (limiter && !limiter(viewer.id)) {
          throw new CustomCardsFailure(CustomCardsRouteError.TOO_MANY_REQUESTS.value);
        }
        return handler({ req, res, viewer });
      },
    });
  };
  const installStaffRoute: CustomCardRouter["installStaffRoute"] = ({ name, handler }) => {
    installAccountRoute({
      name,
      handler: async (context) => {
        if (!context.viewer.isAdmin) {
          throw new CustomCardsFailure(CustomCardsRouteError.ADMIN_REQUIRED.value);
        }
        return handler(context);
      },
    });
  };
  return { installPublicRoute, installAccountRoute, installStaffRoute };
}

function sendResponse({ res, body }: { res: Response; body: unknown }): void {
  if (body === null) {
    res.sendStatus(204);
  } else if (body instanceof Uint8Array) {
    res.send(body);
  } else {
    res.json(body);
  }
}
