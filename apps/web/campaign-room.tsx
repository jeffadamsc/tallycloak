import { useState, useEffect, useRef } from "react";
import type { Room, Readiness } from "../api/campaign-room.ts";
import type { CampaignList } from "../api/campaigns.ts";
import { skillKey } from "../../packages/content/creation.ts";
import { api, useApp } from "./shared.tsx";
import "./campaign-room.css";

type Seat = { id: string; actor?: string };
type Check = Room["checks"][number];
type Send = (change: object, done?: () => void) => void;
function useRoom({ id, actor }: Seat) {
  const [room, show] = useState<Room>();
  const [submission, reject] = useState("");
  const [failure, fail] = useState("");
  const [busy, wait] = useState(false);
  const [again, refresh] = useState(0);
  const version = useRef(0);
  const retry = useRef<() => void>();
  useEffect(() => {
    if (busy) return;
    const epoch = ++version.current;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await api<Room>("campaign-room", {
          action: "read",
          id,
          actor,
        });
        if (epoch !== version.current) return;
        show(next);
        fail("");
      } catch (e) {
        if (epoch !== version.current) return;
        const error = e as Error & { status?: number };
        fail(error.message);
        if ([401, 403, 409].includes(error.status ?? 0)) {
          show(undefined);
          return;
        }
      }
      timer = setTimeout(poll, 2500);
    }
    void poll();
    return () => {
      version.current++;
      clearTimeout(timer);
    };
  }, [id, actor, busy, again]);
  const send: Send = (change, done) => {
    if (!room || busy) return;
    const payload = {
      id,
      actor,
      action: "post",
      as: room.as,
      key: crypto.randomUUID(),
      revision: room.revision,
      ...change,
    };
    async function deliver() {
      version.current++;
      wait(true);
      reject("");
      fail("");
      try {
        show(await api<Room>("campaign-room", payload));
        retry.current = undefined;
        done?.();
      } catch (e) {
        const error = e as Error & { status?: number };
        retry.current =
          !error.status || error.status >= 500 ? deliver : undefined;
        reject(error.message);
        if (error.status === 403 || error.status === 401) show(undefined);
      } finally {
        wait(false);
      }
    }
    void deliver();
  };
  const alert = (submission || failure) && (
    <div role="alert" className="error">
      {submission || failure}
      {retry.current ? (
        <button type="button" disabled={busy} onClick={retry.current}>
          Retry delivery
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            reject("");
            refresh((n) => n + 1);
          }}
        >
          Refresh chat
        </button>
      )}
    </div>
  );
  return { room, alert, busy: busy || !!retry.current, send };
}
function Agents({ room }: { room: Room }) {
  if (room.phase === "complete") return null;
  const agents = room.seats.filter((s) => s.status);
  return agents.length ? (
    <div className="room-agents">
      <strong>Automatic replies</strong>
      {agents.map((s) => (
        <span key={s.id}>
          {s.name} · {s.status}
        </span>
      ))}
      <small>
        Requires the signed-in Mac or other runner to stay connected. Messages
        wait for reconnection. There’s no player time limit.
      </small>
    </div>
  ) : (
    <small>Manual replies · No agents connected.</small>
  );
}
export function BeforeBuild({ id, level }: { id: string; level: number }) {
  const [ready, show] = useState<Readiness>();
  const [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const data = await api<Readiness>("campaign-readiness", { id });
        if (!active) return;
        show(data);
        fail("");
      } catch (e) {
        if (!active) return;
        show(undefined);
        fail((e as Error).message);
      }
      timer = setTimeout(check, 10000);
    }
    void check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id]);
  return (
    <small>
      {location.host} ·{" "}
      {error ||
        (!ready ? (
          "Checking chat…"
        ) : ready.level !== level ? (
          "Starting level changed. Refresh campaigns before building."
        ) : (
          <>
            Chat available · GM {ready.gm}
            {!!ready.companions &&
              " · Agent companions connected " +
                ready.connected +
                " of " +
                ready.companions}
          </>
        ))}
    </small>
  );
}
export function RoomReadiness({ id }: Seat) {
  const { room, alert } = useRoom({ id });
  return (
    <div className="room-readiness">
      {alert}
      {room && (
        <>
          <p>Chat available · {room.seats.length - 1} saved characters</p>
          <Agents room={room} />
          <label>
            Player chat link
            <input
              readOnly
              value={location.origin + "/#campaigns/chat/" + id}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <small>
            Check the host, starting level and expected agents before players
            build. The chat link works after approval and character selection.
          </small>
        </>
      )}
    </div>
  );
}
function CheckCard({
  c,
  room,
  send,
  busy,
  original,
}: {
  c: Check;
  room: Room;
  send: Send;
  busy: boolean;
  original?: { die: number; modifier: number };
}) {
  const gm = room.as === "gm";
  const rolled = !!c.roll || c.sent;
  const [manual, setManual] = useState(false);
  const [face, roll] = useState("");
  const [mod, adjust] = useState("");
  const [ruling, rule] = useState("");
  const present = room.seats.find((s) => s.id === c.seat);
  return (
    <div className="room-check">
      <b>
        {c.skill} · {present?.name} · {c.secret ? "Secret" : "Open"}
      </b>
      <span>
        {c.intent} · {c.stakes}
      </span>
      {c.roll && (
        <b>
          d20 {c.roll.die} {c.roll.modifier >= 0 ? "+" : "−"}{" "}
          {Math.abs(c.roll.modifier)} = {c.roll.total}
        </b>
      )}
      {c.cancelled ? (
        <span>Cancelled</span>
      ) : c.ruling ? (
        <span>GM ruling · {c.ruling}</span>
      ) : (
        <>
          <span>
            {rolled
              ? "Sent · awaiting GM ruling"
              : c.secret
                ? "Player authorizes a hidden roll. Only the GM sees the result."
                : "Player rolls or sends the original die and modifier."}
          </span>
          {gm ? (
            <div className="wrap">
              {rolled && (
                <>
                  <label>
                    Ruling for the player
                    <input
                      value={ruling}
                      maxLength={500}
                      onChange={(e) => rule(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy || !ruling.trim()}
                    onClick={() =>
                      send({ direct: { rule: { id: c.id, ruling } } })
                    }
                  >
                    Send ruling
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  send({ direct: { rule: { id: c.id, ruling: null } } })
                }
              >
                Cancel request
              </button>
            </div>
          ) : (
            !rolled &&
            present?.present && (
              <>
                {!c.secret && !original && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={manual}
                      onChange={(e) => setManual(e.target.checked)}
                    />
                    Enter original roll
                  </label>
                )}
                {manual && !original && (
                  <div className="wrap">
                    <label>
                      d20
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={face}
                        onChange={(e) => roll(e.target.value)}
                      />
                    </label>
                    <label>
                      Total modifier
                      <input
                        type="number"
                        value={mod}
                        onChange={(e) => adjust(e.target.value)}
                      />
                    </label>
                  </div>
                )}
                <button
                  type="button"
                  disabled={busy || (manual && !original && (!face || !mod))}
                  onClick={() =>
                    send({
                      action: "roll",
                      check: c.id,
                      original: c.secret
                        ? undefined
                        : (original ??
                          (manual
                            ? { die: +face, modifier: +mod }
                            : undefined)),
                    })
                  }
                >
                  {c.secret
                    ? "Authorize secret roll"
                    : original
                      ? "Send original roll"
                      : manual
                        ? "Send result"
                        : "Roll and send"}
                </button>
                <small>
                  Uses the sheet modifier for a new roll. Record action costs
                  and special effects separately.
                </small>
              </>
            )
          )}
        </>
      )}
    </div>
  );
}
function Direction({
  room,
  send,
  busy,
}: {
  room: Room;
  send: Send;
  busy: boolean;
}) {
  const party = room.seats.slice(1);
  const [ask, request] = useState(false);
  const [stage, phase] = useState(room.phase);
  return (
    <details className="room-direction">
      <summary>Direct scene or request a check</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          send({
            message: fields.get("scene") || undefined,
            direct: {
              phase: stage,
              notes: fields.get("notes"),
              away: party.filter((s) => !fields.has(s.id)).map((s) => s.id),
              request:
                ask && stage !== "complete"
                  ? {
                      seat: fields.get("seat"),
                      skill: fields.get("skill"),
                      intent: fields.get("intent"),
                      stakes: fields.get("stakes"),
                      secret: fields.has("secret"),
                    }
                  : undefined,
            },
          });
        }}
      >
        <label>
          Adventure phase
          <select
            value={stage}
            onChange={(e) => phase(e.target.value as Room["phase"])}
          >
            <option value="opening">Opening</option>
            <option value="play">In play</option>
            <option value="epilogue">Resolved · optional epilogue</option>
            <option value="complete">End adventure · close chat</option>
          </select>
        </label>
        <label>
          GM only · goals, NPC promises and loose ends
          <textarea name="notes" maxLength={8000} defaultValue={room.notes} />
        </label>
        <strong>Present for this scene</strong>
        {party.map((s) => (
          <label key={s.id} className="row">
            <input type="checkbox" name={s.id} defaultChecked={s.present} />
            {s.name}
          </label>
        ))}
        <label>
          {stage === "complete"
            ? "Closing message · final"
            : "Scene for those present"}
          <textarea
            name="scene"
            required={stage === "complete"}
            maxLength={3000}
            placeholder="Where are we, who needs help and what happens next?"
          />
        </label>
        {party.length > 0 && stage !== "complete" && (
          <label className="row">
            <input
              type="checkbox"
              checked={ask}
              onChange={(e) => request(e.target.checked)}
            />
            Request a check
          </label>
        )}
        {ask && stage !== "complete" && (
          <>
            <small>
              Friendly conversations can succeed without dice. When an NPC
              resists, agree on the approach and consequence first.
            </small>
            <label>
              Who rolls
              <select name="seat">
                {party.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Requested skill
              <input
                name="skill"
                list="room-skills"
                required
                maxLength={100}
                placeholder="Arcana, Diplomacy or a Lore skill"
              />
            </label>
            <datalist id="room-skills">
              {["Perception", ...Object.keys(skillKey)].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </datalist>
            <label>
              Intent
              <input name="intent" required maxLength={400} />
            </label>
            <label>
              Stakes
              <input name="stakes" required maxLength={400} />
            </label>
            <label className="row">
              <input type="checkbox" defaultChecked name="secret" />
              Secret roll · usual for Recall Knowledge
            </label>
          </>
        )}
        <button disabled={busy}>
          {stage === "complete" ? "Post ending and close" : "Update scene"}
        </button>
      </form>
    </details>
  );
}
// Activity is ephemeral. No draft text goes on the wire.
function useTyping(id: string, actor: string | undefined, as?: string) {
  const last = useRef(0);
  useEffect(
    () => () => {
      last.current = 0;
    },
    [id, actor, as],
  );
  return (active: boolean) => {
    const now = Date.now();
    if (!as || (active ? now - last.current < 2500 : !last.current)) return;
    last.current = active ? now : 0;
    void api("campaign-room", {
      action: "typing",
      id,
      actor,
      as,
      active,
    }).catch(() => {
      // The server expires activity even if the blur signal is lost.
    });
  };
}
const wrapRequest = "Please wrap up the adventure.";
function Conversation({ id, actor }: Seat) {
  const { room, alert, busy, send } = useRoom({ id, actor });
  const typing = useTyping(id, actor, room?.as);
  const [line, write] = useState("");
  const [to, address] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const bottom = useRef(true);
  const last = room?.messages.at(-1)?.seq;
  useEffect(() => {
    if (log.current && bottom.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [last]);
  if (!room) return alert || <p>Connecting to chat…</p>;
  const gm = !actor;
  const me = room.seats.find((s) => s.id === room.as)!;
  const complete = room.phase === "complete";
  const writing = room.seats.filter(
    (s) =>
      s.present &&
      s.id !== me.id &&
      (s.typing || s.status === "generating" || s.status === "retrying"),
  );
  const retry = room.retry;
  const activeChecks = room.checks.filter((c) => !c.ruling && !c.cancelled);
  const destination =
    room.seats.some((s) => s.present && s.id === to) || to === "table"
      ? to
      : "";
  return (
    <section className="campaign-chat" aria-label="Campaign chat">
      <strong>
        {
          {
            opening: "Opening",
            play: "In play",
            epilogue: "Resolved · epilogue is optional",
            complete: "Adventure complete · no further action required",
          }[room.phase]
        }
      </strong>
      <small>
        Present ·{" "}
        {room.seats
          .filter((s) => s.present)
          .map((s) => s.name)
          .join(", ")}
      </small>
      <Agents room={room} />
      <details>
        <summary>What can the agents do?</summary>
        <p>
          Companions hear the lines spoken while present. Address one to invite
          a reply. An automatic GM can request and rule on checks, direct a
          scene and update a running map. Only requested results are sent.
          Private character notes and solo rolls stay off chat.
        </p>
        <p>
          If an agent is unavailable, a person signed into that role can respond
          here. Volunteer a hook in your own words, or use Backstory for the GM
          on your sheet. Review rewards separately.
        </p>
      </details>
      <div
        role="log"
        ref={log}
        onScroll={(e) => {
          const el = e.currentTarget;
          bottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 36;
        }}
      >
        {!room.messages.length && (
          <p>
            {gm
              ? "Set the scene when everyone is ready."
              : "Send a message to the GM to start the scene."}
            {!gm &&
              me.present &&
              room.phase === "opening" &&
              !busy &&
              !line.trim() && (
                <button
                  type="button"
                  onClick={() =>
                    send({
                      message: "I’m ready. Please open the scene.",
                      to: "gm",
                    })
                  }
                >
                  Ask GM to begin
                </button>
              )}
          </p>
        )}
        {room.messages.map((m) => (
          <div key={m.seq}>
            <b>
              {m.name}
              {m.recipient &&
                m.recipient !== "gm" &&
                " → " +
                  (m.recipient === "table"
                    ? "Entire table"
                    : (room.seats.find((p) => p.id === m.recipient)?.name ??
                      "companion"))}
            </b>
            <p>{m.message}</p>
          </div>
        ))}
      </div>
      {alert}
      {!gm &&
        me.present &&
        room.phase === "epilogue" &&
        !activeChecks.length &&
        !line.trim() &&
        room.messages.at(-1)?.message !== wrapRequest && (
          <div className="wrap">
            <small>
              The main goal is resolved. Keep talking or request an ending.
            </small>
            <button
              type="button"
              disabled={busy}
              onClick={() => send({ message: wrapRequest, to: "gm" })}
            >
              Ask GM to wrap up
            </button>
          </div>
        )}
      {!complete && me.present && (
        <div className="room-activity" role="status" aria-live="polite">
          {writing.map((s) => (
            <span key={s.id}>{s.name} is typing…</span>
          ))}
          {retry && (
            <div className="wrap">
              <span>Reply paused. Your message is saved.</span>
              <button
                disabled={busy}
                type="button"
                onClick={() => send({ action: "retry", ...retry })}
              >
                Retry {room.seats.find((s) => s.id === retry.seat)?.name} reply
              </button>
            </div>
          )}
        </div>
      )}
      {activeChecks.length > 0 && (
        <div className="room-pending">
          <strong>
            {gm
              ? "Open checks"
              : activeChecks.some((c) => !c.roll && !c.sent)
                ? "Your roll is needed"
                : "Waiting for a ruling"}
          </strong>
          {activeChecks.map((c) => (
            <CheckCard key={c.id} c={c} room={room} send={send} busy={busy} />
          ))}
        </div>
      )}
      {!complete &&
        (me.present ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (line.trim() && !busy) {
                typing(false);
                send({ message: line, to: destination || undefined }, () => {
                  write("");
                  address("");
                  bottom.current = true;
                });
              }
            }}
          >
            <label>
              Speak as {me.name}
              <textarea
                required
                maxLength={3000}
                value={line}
                disabled={busy}
                onChange={(e) => {
                  write(e.target.value);
                  typing(!!e.target.value.trim());
                }}
                onBlur={() => typing(false)}
              />
            </label>
            <div className="wrap">
              <label>
                Invite a reply
                <select
                  value={destination}
                  onChange={(e) => address(e.target.value)}
                >
                  <option value="">{gm ? "Leave the floor open" : "GM"}</option>
                  <option value="table">Entire table</option>
                  {room.seats
                    .slice(1)
                    .filter((s) => s.present && s.id !== me.id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </label>
              <button disabled={busy || !line.trim()} className="primary">
                Send message
              </button>
            </div>
            <small>
              Everyone present can hear this.{" "}
              {destination === "table" &&
                !gm &&
                "The GM coordinates the table’s response."}
            </small>
          </form>
        ) : (
          <p>You’re away from this scene. The GM can bring you back in.</p>
        ))}
      {gm && !complete && (
        <Direction key={room.revision} room={room} send={send} busy={busy} />
      )}
      {room.checks
        .filter((c) => c.ruling || c.cancelled)
        .map((c) => (
          <CheckCard key={c.id} c={c} room={room} send={send} busy={busy} />
        ))}
    </section>
  );
}
export function CampaignChat({
  active,
  id,
  actor,
}: Seat & { active?: boolean }) {
  const [open, toggle] = useState(false);
  const expanded = actor ? !!active : open;
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) anchor.current?.scrollIntoView({ block: "start" });
  }, [active]);
  return (
    <div ref={anchor} className="chat-entry">
      <button
        aria-expanded={expanded}
        onClick={() => {
          if (actor)
            location.hash = expanded ? "campaigns" : "campaigns/chat/" + id;
          else toggle(!open);
        }}
      >
        {expanded ? "Close chat" : "Open chat"}
      </button>
      {expanded && <Conversation id={id} actor={actor} />}
    </div>
  );
}

function SheetRequests({
  id,
  actor,
  name,
  skill,
  die,
  modifier,
}: {
  id: string;
  actor: string;
  name: string;
  skill: string;
  die: number;
  modifier: number;
}) {
  const { room, alert, busy, send } = useRoom({ id, actor });
  return (
    <div>
      {alert}
      {room && (
        <>
          <strong>{name}</strong>
          {!room.checks.length && (
            <p>No GM request. Solo rolls stay on this sheet.</p>
          )}
          {room.checks.map((c) => (
            <CheckCard
              key={c.id}
              c={c}
              room={room}
              send={send}
              busy={busy}
              original={
                skill === c.skill && die > 0 ? { die, modifier } : undefined
              }
            />
          ))}
        </>
      )}
    </div>
  );
}
export function RecallHandoff({
  skill,
  die,
  modifier,
}: {
  skill: string;
  die: number;
  modifier: number;
}) {
  const { v } = useApp();
  const [campaigns, list] = useState<CampaignList>();
  const [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    api<CampaignList>("campaigns")
      .then((c) => {
        if (live) list(c);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [v.id]);
  const joined = campaigns?.joined.filter((c) => c.active && c.actor === v.id);
  return (
    <div className="room-handoff">
      <small>
        Sheet actions stay local. For a campaign check, respond once to the GM
        request below. Keep secret rolls hidden.
      </small>
      {error && <span role="alert">{error}</span>}
      {joined?.map((c) => (
        <SheetRequests
          key={c.id}
          id={c.id}
          actor={v.id}
          name={c.name}
          skill={skill}
          die={die}
          modifier={modifier}
        />
      ))}
    </div>
  );
}
