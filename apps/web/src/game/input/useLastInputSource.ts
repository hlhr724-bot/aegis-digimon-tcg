import { useLayoutEffect, useRef } from "react";
import { InputSource } from "@aegis/shared/protocol/InputSource";
import { isInputSource } from "@aegis/shared/protocol/isInputSource";

export function useLastInputSource() {
  const source = useRef<InputSource>(undefined);
  useLayoutEffect(() => {
    function onPointerDown(event: PointerEvent) {
      source.current = isInputSource(event.pointerType) ? event.pointerType : undefined;
    }
    function onKeyDown() {
      source.current = InputSource.KEYBOARD.value;
    }
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);
  return source;
}
