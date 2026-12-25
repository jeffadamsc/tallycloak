import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Point } from "../../packages/domain/maps.ts";
import type { MapEdge } from "./map-editor-tools.ts";

const edgeSpace = 32;

// Logical coordinates are square. Shorten the displayed north-south axis
// for the elevated view. Pointer measurement always goes through the inverse.
export const depth = 0.83;

export function useMapCamera(
  width: number,
  height: number,
  editor: boolean,
  origin?: Point,
  selection?: Point,
) {
  const scroll = useRef<HTMLDivElement>(null);
  const canvas = useRef<SVGSVGElement>(null);
  const [size, resize] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number | "fit">();
  const [hand, pan] = useState(false);
  const growth = useRef<MapEdge>();
  const margin = editor ? edgeSpace : 0;
  const [grid, showGrid] = useState(true);
  const [names, showNames] = useState(false);
  const fit =
    size.x && size.y
      ? Math.max(
          1,
          Math.min(
            (size.x - 2 * margin) / width,
            (size.y - 2 * margin) / height / depth,
          ),
        )
      : 1;
  const tile =
    zoom === "fit"
      ? fit
      : (zoom ?? (editor ? Math.max(48, Math.min(fit, 72)) : fit));
  const max = Math.max(160, fit * 2);
  const pending = useRef<{ point: Point; offset: Point }>();
  const first = useRef(true);
  const dimensions = useRef({ width, height });
  useLayoutEffect(() => {
    if (
      editor &&
      (width !== dimensions.current.width ||
        height !== dimensions.current.height)
    ) {
      dimensions.current = { width, height };
      pending.current = undefined;
      const edge = growth.current;
      growth.current = undefined;
      if (!edge) setZoom("fit");
      else {
        const frame = scroll.current!;
        if (edge === "top" || edge === "bottom")
          frame.scrollTop = edge === "top" ? 0 : frame.scrollHeight;
        else frame.scrollLeft = edge === "left" ? 0 : frame.scrollWidth;
      }
    }
  }, [editor, width, height]);

  useLayoutEffect(() => {
    const frame = scroll.current!;
    function measure() {
      resize({ x: frame.clientWidth, y: frame.clientHeight });
    }
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  function change(scale: number | "fit", anchor?: Point) {
    const frame = scroll.current!,
      rect = frame.getBoundingClientRect();
    const pos = canvas.current!.getBoundingClientRect();
    const offset = anchor
      ? { x: anchor.x - rect.left, y: anchor.y - rect.top }
      : { x: size.x / 2, y: size.y / 2 };
    const next = scale === "fit" ? scale : Math.min(max, Math.max(fit, scale));
    if (next !== zoom) {
      pending.current = {
        point: {
          x: (rect.left + offset.x - pos.left) / tile,
          y: (rect.top + offset.y - pos.top) / (tile * depth),
        },
        offset,
      };
      setZoom(next);
    }
  }

  useLayoutEffect(() => {
    const frame = scroll.current!;
    if (!size.x || !size.y) return;
    if (first.current) {
      if (editor)
        frame.closest(".map-editor")?.scrollIntoView({ block: "start" });
      if (origin)
        pending.current = {
          point: origin,
          offset: { x: size.x / 2, y: size.y / 2 },
        };
      first.current = false;
    }
    if (pending.current) {
      const { point, offset } = pending.current;
      frame.scrollTo(
        margin + point.x * tile - offset.x,
        margin + point.y * tile * depth - offset.y,
      );
      pending.current = undefined;
    }
  }, [size, tile, zoom, origin, editor]);
  // Following a link can jump to an offset landing beyond the viewport.
  // Keep the camera still when the selected tile is already in view.
  useLayoutEffect(() => {
    if (!selection) return;
    const frame = scroll.current!;
    const rect = frame.getBoundingClientRect(),
      pos = canvas.current!.getBoundingClientRect();
    const x = pos.left + selection.x * tile,
      y = pos.top + selection.y * tile * depth;
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
      frame.scrollTo(
        margin + selection.x * tile - frame.clientWidth / 2,
        margin + selection.y * tile * depth - frame.clientHeight / 2,
      );
    }
  }, [selection, tile]);

  useEffect(() => {
    const frame = scroll.current!;
    function wheel(e: WheelEvent) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      change(tile * Math.exp(-Math.min(80, Math.max(-80, e.deltaY)) * 0.01), {
        x: e.clientX,
        y: e.clientY,
      });
    }
    frame.addEventListener("wheel", wheel, { passive: false });
    return () => frame.removeEventListener("wheel", wheel);
  });
  return {
    tile,
    fit,
    max,
    canvas,
    scroll,
    change,
    hand,
    pan,
    margin,
    growth,
    size,
    grid,
    showGrid,
    names,
    showNames,
  };
}
