import { useEffect } from "react";

type Params = { title: string | undefined };

export function useDocumentTitle({ title }: Params): void {
  useEffect(() => {
    if (title) {
      document.title = title;
    }
  }, [title]);
}
