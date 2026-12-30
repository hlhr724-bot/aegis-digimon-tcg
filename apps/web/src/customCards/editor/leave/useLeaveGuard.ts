import { useLayoutEffect, useRef, useState } from "react";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { leaveGuard } from "@/customCards/editor/leave/leaveGuard";
import { routeFromPathname } from "@/routes";

type Params = Pick<CustomCardsScreenProps, "navigate"> & { isDirty: boolean };
type UsedLeaveGuard = { isAsking: boolean; leave: () => void; stay: () => void };

export function useLeaveGuard({ isDirty, navigate }: Params): UsedLeaveGuard {
  const [pendingLeave, setPendingLeave] = useState<{ leave: () => void }>();
  const latestNavigate = useRef(navigate);

  useLayoutEffect(() => {
    latestNavigate.current = navigate;
  }, [navigate]);

  useLayoutEffect(() => {
    if (!isDirty) {
      return undefined;
    }
    const editorPath = window.location.pathname;
    const block = (leave: () => void) => setPendingLeave({ leave });
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    const returnToEditor = (event: PopStateEvent) => {
      const route = routeFromPathname(window.location.pathname) ?? { screen: "home" };
      event.stopImmediatePropagation();
      window.history.pushState(null, "", editorPath);
      block(() => latestNavigate.current(route));
    };
    leaveGuard.set(block);
    window.addEventListener("beforeunload", warn);
    window.addEventListener("popstate", returnToEditor, { capture: true });
    return () => {
      leaveGuard.set(undefined);
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("popstate", returnToEditor, { capture: true });
    };
  }, [isDirty]);

  return {
    isAsking: pendingLeave !== undefined,
    leave: () => {
      setPendingLeave(undefined);
      leaveGuard.set(undefined);
      pendingLeave?.leave();
    },
    stay: () => setPendingLeave(undefined),
  };
}
