import { useEffect, useRef, type RefObject } from "react";

/**
 * Closes a popover (the profile menu, the notifications list) while it is open: on a click outside
 * `containerRef` and on Escape. After Escape the focus goes back to `triggerRef` (the button that opened it),
 * so a keyboard user is not left on an element that has just disappeared.
 */
export function useDismiss(
  open: boolean,
  onClose: () => void,
  containerRef: RefObject<HTMLElement>,
  triggerRef?: RefObject<HTMLElement>,
) {
  const latestOnClose = useRef(onClose);

  useEffect(() => {
    latestOnClose.current = onClose;
  });

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        latestOnClose.current();
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      latestOnClose.current();
      triggerRef?.current?.focus();
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, containerRef, triggerRef]);
}
