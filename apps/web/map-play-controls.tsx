import { useState } from "react";
import {
  mapSkills,
  visionTypes,
  type MapCheckRequest,
  type MapMiniature,
  type MapMove,
  type MapOrder,
  type MapPosition,
  type MapRun,
  type MapSkill,
  type MapToken,
  type MapView,
  type MapVision,
  type Point,
} from "../../packages/domain/maps.ts";
import { MiniaturePicker } from "./miniature-picker.tsx";
import { miniatureArt } from "./map-miniature.tsx";

type Controls = { busy: boolean; onOrder: (order: MapOrder) => void };

function areaLabel(area: Point, radius: number) {
  return `Tile ${Math.floor(area.x) + 1}, ${Math.floor(area.y) + 1} · ${radius ? radius + " ft radius" : "this tile only"}`;
}

export function PlayerCheck({
  check,
  name,
  busy,
  onMove,
}: {
  check: NonNullable<MapView["check"]>;
  name: string;
  busy: boolean;
  onMove: (move: MapMove) => void;
}) {
  const { id, secret, skill, area, radius, roll, status } = check;
  return (
    <div className="notice map-play-section" aria-live="polite">
      <b>
        {secret ? "Secret" : "Open"} {skill} · {name}
      </b>
      <small>{areaLabel(area, radius)}</small>
      {status === "pending" && (
        <>
          <small>
            {secret
              ? "The server rolls for you. Only the GM sees the numbers."
              : "Roll here or enter a physical d20. Your current sheet supplies the modifier."}
          </small>
          <div className="map-tools">
            <button
              className="primary"
              disabled={busy}
              onClick={() => onMove({ action: "check", request: id })}
            >
              Roll {skill}
            </button>
            {!secret && (
              <form
                className="map-tools"
                onSubmit={(e) => {
                  e.preventDefault();
                  onMove({
                    action: "check",
                    request: id,
                    die: Number(new FormData(e.currentTarget).get("die")),
                  });
                }}
              >
                <label>
                  Physical d20
                  <input name="die" type="number" min={1} max={20} required />
                </label>
                <button disabled={busy}>Enter result</button>
              </form>
            )}
          </div>
        </>
      )}
      {roll && (
        <output>
          Last roll · {name} · {skill} · d20 {roll.die} · Total {roll.total}
        </output>
      )}
      {status === "rolled" && (
        <span>
          Sent to the GM · Awaiting a ruling
          {secret ? " · Roll stays private" : ""}
        </span>
      )}
      {status === "cancelled" && (
        <span>Check cancelled. Wait for a new request.</span>
      )}
      {status === "ruled" && (
        <span className="lines">GM ruling · {check.ruling}</span>
      )}
    </div>
  );
}

export function RequestCheck({
  busy,
  onOrder,
  run,
  target,
  token,
  layer,
}: Controls & {
  run: MapRun;
  target?: Point;
  token?: MapToken;
  layer: string;
}) {
  const players = run.plan.tokens.filter(
    (t) => t.seat && t.layer === layer && !t.reserve,
  );
  const [seat, choose] = useState("");
  const player =
    players.find((t) => t.seat === seat) ??
    players.find((t) => t === token) ??
    players[0];
  if (!player) return null;
  const current = run.requests?.find((r) => r.seat === player.seat);
  const waiting = current?.status === "pending" || current?.status === "rolled";
  const at = target ?? player;
  return (
    <details>
      <summary>Request a map check</summary>
      <form
        className="map-play-section"
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          onOrder({
            action: "requestCheck",
            seat: player.seat!,
            skill: fields.get("skill") as MapSkill,
            area: { layer, x: at.x, y: at.y },
            radius: Number(fields.get("radius")),
            secret: fields.has("secret"),
          });
        }}
      >
        <label>
          Character on this floor
          <select value={player.seat} onChange={(e) => choose(e.target.value)}>
            {players.map((t) => (
              <option key={t.id} value={t.seat}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Search skill
          <select name="skill">
            {mapSkills.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <small>
          Centered on tile {Math.floor(at.x) + 1}, {Math.floor(at.y) + 1}.
          Select a point on the board to change it. Use 0 to check that tile
          alone.
        </small>
        <label>
          Search radius (ft)
          <input
            type="number"
            name="radius"
            min={0}
            max={500}
            defaultValue={10}
            required
          />
        </label>
        <label className="row">
          <input type="checkbox" name="secret" defaultChecked />
          Secret check
        </label>
        {waiting && (
          <small>Finish the current check below the board first.</small>
        )}
        <button disabled={busy || waiting}>Request check</button>
      </form>
    </details>
  );
}

export function GmCheck({
  request,
  token,
  busy,
  onOrder,
}: Controls & { request: MapCheckRequest; token: MapToken }) {
  const { id, skill, area, radius, secret, status, roll } = request;
  return (
    <div className="map-play-section map-history">
      <b>
        {token.name} · {secret ? "Secret" : "Open"} {skill} ·{" "}
        {areaLabel(area, radius)}
      </b>
      {status === "pending" && (
        <div className="map-tools">
          <small>Waiting for {token.name} to roll</small>
          <button
            disabled={busy}
            onClick={() => onOrder({ action: "cancelCheck", request: id })}
          >
            Cancel check
          </button>
        </div>
      )}
      {status === "rolled" && roll && (
        <form
          className="map-tools"
          onSubmit={(e) => {
            e.preventDefault();
            onOrder({
              action: "ruleCheck",
              request: id,
              ruling: String(new FormData(e.currentTarget).get("ruling")),
            });
          }}
        >
          <span>
            d20 {roll.die} · Total {roll.total}
          </span>
          <label className="grow">
            Ruling for {token.name}
            <input
              name="ruling"
              required
              maxLength={400}
              placeholder="Describe what they notice"
            />
          </label>
          <button disabled={busy}>Send ruling</button>
          {secret && (
            <small>
              Keep the die, degree and hidden details out of the ruling.
            </small>
          )}
        </form>
      )}
      {status === "ruled" && <small>Sent · {request.ruling}</small>}
      {status === "cancelled" && <small>Cancelled</small>}
    </div>
  );
}

export function PlaceNpc({
  target,
  busy,
  onOrder,
}: Controls & { target?: MapPosition }) {
  const [name, setName] = useState("");
  const [art, choose] = useState<MapMiniature>();
  const suggestion = miniatureArt({ kind: "npc", name });
  return (
    <details>
      <summary>Add a visible NPC</summary>
      <form
        className="map-play-section"
        onSubmit={(e) => {
          e.preventDefault();
          if (target)
            onOrder({
              action: "placeNpc",
              name,
              art: art ?? suggestion,
              to: target,
            });
        }}
      >
        <label>
          Public name
          <input
            maxLength={80}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <MiniaturePicker
          label="Public art"
          art={art ?? suggestion}
          suggestion={suggestion}
          choose={choose}
        />
        <small>
          Choose a point on the board. Players in sight see this name and art.
          Use Withdraw to hide the figure.
        </small>
        <button disabled={busy || !target || !name.trim()}>Add NPC here</button>
      </form>
    </details>
  );
}

export function VisionControls({
  token,
  busy,
  onOrder,
}: Controls & { token: MapToken }) {
  return (
    <details>
      <summary>Vision and carried light</summary>
      <form
        className="map-play-section"
        key={JSON.stringify([token.id, token.vision, token.light])}
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          onOrder({
            action: "senses",
            token: token.id,
            vision: (fields.get("vision") as MapVision) ?? "ordinary",
            light: Number(fields.get("light")),
          });
        }}
      >
        {token.seat && (
          <label>
            Vision
            <select name="vision" defaultValue={token.vision ?? "ordinary"}>
              {visionTypes.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Bright radius (ft)
          <input
            type="number"
            name="light"
            min={0}
            max={500}
            defaultValue={token.light ?? 0}
            required
          />
        </label>
        <small>
          Dim light reaches twice as far. Use 0 to put the light out.
        </small>
        <button disabled={busy}>Apply to {token.name}</button>
      </form>
    </details>
  );
}
