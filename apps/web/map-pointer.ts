import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";

// Keep following the same pointer even if the SVG loses keyboard focus or
// pointer capture. Only a completed release commits a stroke.
export function useMapPointer() {
  const active = useRef<AbortController>();
  useEffect(() => () => active.current?.abort(), []);

  return function track(
    event: ReactPointerEvent,
    move: (e: PointerEvent) => void,
    release: (e: PointerEvent) => void,
    cancel: () => void,
  ) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const { pointerId, currentTarget } = event;
    // Capture keeps the drag working outside the board. The window listeners
    // also handle a pointer that the browser has already released.
    try {
      currentTarget.setPointerCapture(pointerId);
    } catch (error) {
      if (!(error instanceof DOMException) || error.name !== "NotFoundError")
        throw error;
    }
    function stop() {
      controller.abort();
      cancel();
    }
    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerId === pointerId) move(e);
      },
      { signal, capture: true },
    );
    window.addEventListener(
      "pointerup",
      (e) => {
        if (e.pointerId !== pointerId) return;
        controller.abort();
        release(e);
      },
      { signal, capture: true },
    );
    window.addEventListener(
      "pointercancel",
      (e) => {
        if (e.pointerId === pointerId) stop();
      },
      { signal, capture: true },
    );
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        stop();
      },
      { signal, capture: true },
    );
    window.addEventListener("blur", stop, { signal });
  };
}

// The tool buttons and their palette swatches both select on click and
// stamp one tile on drop. A captured drag can also generate a click.
export function useBrushButton<T extends string>(
  drag?: (item: T, event?: PointerEvent, drop?: boolean) => void,
) {
  const track = useMapPointer();
  const dragged = useRef(false);
  return (item: T | undefined, choose: () => void) => {
    if (!drag || item === undefined) return { onClick: choose };
    return {
      style: { touchAction: "none" },
      onPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
        if (!e.isPrimary || e.button !== 0) return;
        dragged.current = false;
        const { clientX, clientY } = e;
        function moved(event: PointerEvent) {
          return (dragged.current ||=
            Math.hypot(event.clientX - clientX, event.clientY - clientY) >= 5);
        }
        track(
          e,
          (event) => {
            if (moved(event)) drag(item, event);
          },
          (event) => {
            if (moved(event)) drag(item, event, true);
          },
          () => {
            dragged.current = true;
            drag(item);
          },
        );
      },
      onClick(e: ReactMouseEvent) {
        if (!e.detail || !dragged.current) choose();
      },
    };
  };
}
