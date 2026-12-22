import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { portraitSize } from "../../packages/storage/portrait.ts";
import type { View } from "../../packages/storage/store.ts";
import { api, useApp } from "./shared.tsx";
import { Icon } from "./icons.tsx";
import "./portrait.css";

export function Portrait({
  version,
  sample,
}: {
  version: string | null;
  sample: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  if (version && failed !== version)
    return (
      <img
        alt=""
        src={"/v1/portrait?id=" + version}
        onError={() => setFailed(version)}
      />
    );
  return sample ? (
    <img src="/elara.png" alt="" />
  ) : (
    <Icon name="logo" size={54} />
  );
}

type Crop = { image: ImageBitmap; zoom: number; x: number; y: number };
function frame(
  image: ImageBitmap,
  zoom = 1,
  x = image.width / 2,
  y = image.height / 2,
) {
  const radius = Math.min(image.width, image.height) / (2 * zoom);
  const center = (point: number, length: number) =>
    Math.max(radius, Math.min(length - radius, point));
  return { image, zoom, x: center(x, image.width), y: center(y, image.height) };
}
const extent = ({ image, zoom }: Crop) =>
  Math.min(image.width, image.height) / zoom;

function pixels(canvas: HTMLCanvasElement) {
  const bytes = canvas
    .getContext("2d")!
    .getImageData(0, 0, portraitSize, portraitSize).data;
  let result = "";
  for (let i = 0; i < bytes.length; i += 16384)
    result += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(result);
}

export function PortraitEditor() {
  const { v, task, save, busy, close } = useApp();
  const file = useRef<HTMLInputElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [crop, setCrop] = useState<Crop>(),
    [removing, remove] = useState(false);
  const image = crop?.image;
  useEffect(() => () => image?.close(), [image]);
  useLayoutEffect(() => {
    if (!crop) return;
    const ctx = canvas.current!.getContext("2d")!;
    const side = extent(crop);
    ctx.clearRect(0, 0, portraitSize, portraitSize);
    // Exclude the corners hidden by the circular preview from the upload.
    const radius = portraitSize / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(radius, radius, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      crop.image,
      crop.x - side / 2,
      crop.y - side / 2,
      side,
      side,
      0,
      0,
      portraitSize,
      portraitSize,
    );
    ctx.restore();
  }, [crop]);
  function choose(input: File) {
    task(async () => {
      setCrop(undefined);
      if (input.size > 10 * 1024 * 1024)
        throw Error("Choose an image up to 10 MB.");
      if (!["image/png", "image/jpeg", "image/webp"].includes(input.type))
        throw Error("Choose a PNG, JPEG or WebP image.");
      try {
        const bitmap = await createImageBitmap(input);
        setCrop(frame(bitmap));
      } catch {
        throw Error(
          "Could not open this image. Try a different PNG, JPEG or WebP file.",
        );
      }
    });
  }
  function submit() {
    task(async () =>
      save(
        await api<View>("set-portrait", {
          actor: v.id,
          previous: v.portrait,
          pixels: removing ? null : pixels(canvas.current!),
        }),
      ),
    );
  }
  const drag = useRef<{ x: number; y: number }>();
  function move(dx: number, dy: number) {
    setCrop(
      (c) =>
        c && frame(c.image, c.zoom, c.x - dx * extent(c), c.y - dy * extent(c)),
    );
  }
  return (
    <div className="portrait-editor">
      <h3>{v.state.build.name}</h3>
      <div className="portrait-frame">
        {crop ? (
          <canvas
            width={portraitSize}
            height={portraitSize}
            ref={canvas}
            tabIndex={0}
            aria-label="Portrait crop"
            aria-describedby="crop-hint"
            onPointerDown={(e) => {
              if (!e.isPrimary) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (
                !drag.current ||
                !e.currentTarget.hasPointerCapture(e.pointerId)
              )
                return;
              const width = e.currentTarget.clientWidth;
              move(
                (e.clientX - drag.current.x) / width,
                (e.clientY - drag.current.y) / width,
              );
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onLostPointerCapture={() => {
              drag.current = undefined;
            }}
            onKeyDown={(e) => {
              const delta: Record<string, [number, number]> = {
                ArrowUp: [0, -1],
                ArrowDown: [0, 1],
                ArrowLeft: [-1, 0],
                ArrowRight: [1, 0],
              };
              if (!Object.hasOwn(delta, e.key)) return;
              e.preventDefault();
              const [x, y] = delta[e.key];
              move(x / 40, y / 40);
            }}
          />
        ) : (
          <Portrait version={v.portrait} sample={v.state.sample} />
        )}
      </div>
      {removing ? (
        <p>Remove this portrait and return to the default image?</p>
      ) : (
        <>
          {crop && (
            <>
              <p id="crop-hint">Drag or use arrow keys to move the image.</p>
              <div className="portrait-zoom">
                <label htmlFor="portrait-zoom">Zoom</label>
                <input
                  type="range"
                  id="portrait-zoom"
                  min={1}
                  max={4}
                  step={0.05}
                  value={crop.zoom}
                  onChange={(e) =>
                    setCrop(
                      frame(crop.image, Number(e.target.value), crop.x, crop.y),
                    )
                  }
                />
                <button
                  className="link"
                  onClick={() => setCrop(frame(crop.image))}
                >
                  Reset
                </button>
              </div>
            </>
          )}
          <input
            type="file"
            hidden
            ref={file}
            accept="image/jpeg,image/png,image/webp"
            aria-label="Portrait image"
            onChange={(e) => {
              const input = e.target.files?.[0];
              e.target.value = "";
              if (input) choose(input);
            }}
          />
          <button
            disabled={busy}
            className={crop ? "" : "primary"}
            onClick={() => file.current!.click()}
          >
            <Icon name="upload" />
            {crop
              ? "Choose another image"
              : v.portrait
                ? "Replace image"
                : "Choose image"}
          </button>
          {!crop && <small>PNG, JPEG or WebP · Up to 10 MB</small>}
        </>
      )}
      <footer>
        {v.portrait && !crop && !removing && (
          <button className="link" disabled={busy} onClick={() => remove(true)}>
            Remove portrait
          </button>
        )}
        <button disabled={busy} onClick={close}>
          Cancel
        </button>
        {(crop || removing) && (
          <button className="primary" disabled={busy} onClick={submit}>
            {removing ? "Confirm removal" : "Save portrait"}
          </button>
        )}
      </footer>
    </div>
  );
}
