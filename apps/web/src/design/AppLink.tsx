import type { AnchorHTMLAttributes } from "react";

type AppLinkParams = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick"> & {
  href: string;
  onOpen: () => void;
};

export function AppLink({ onOpen, ...anchor }: AppLinkParams) {
  return (
    <a
      {...anchor}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }
        event.preventDefault();
        onOpen();
      }}
    />
  );
}
