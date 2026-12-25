import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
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
