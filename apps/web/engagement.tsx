import { useState, type FormEvent } from "react";
import {
  canRaise,
  deployGroup,
  engagementSchema,
  moveGroup,
  northGate,
  orderSchema,
  preview,
  raiseSignal,
  snapshotGroup,
  type Engagement,
  type Contact,
  type Order,
  type Response,
} from "../../packages/domain/engagement.ts";
import type { Npc } from "../../packages/domain/npcs.ts";
import { Card, Num, str, num } from "./shared.tsx";

type Props = {
  value: Engagement;
  people: Contact[];
  round: number;
  npcs: Npc[];
  save: (value: Engagement, npcs?: Npc[]) => void;
  apply: (participants: Response[]) => void;
};
type Context = Pick<Props, "people" | "value" | "npcs" | "save">;

const kinds = {
  none: "No automatic response",
  join: "Join immediately",
  sight: "Respond on sight",
  noise: "Investigate noise",
  ally: "Defend an ally",
  signal: "Join on signal",
  hold: "Hold post",
  flee: "Flee",
  negotiate: "Negotiate",
  neutral: "Remain neutral",
};

function submit(fn: (form: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    fn(new FormData(e.currentTarget));
  };
}
function text(label: string, name: string, value = "", area = false) {
  return (
    <label>
      {label}
      <input
        name={name}
        defaultValue={value}
        maxLength={100}
        list={area ? "gm-areas" : undefined}
        required
        pattern=".*\S.*"
      />
    </label>
  );
}
function options(items: { id: string; name: string }[]) {
  return items.map((item) => (
    <option key={item.id} value={item.id}>
      {item.name}
    </option>
  ));
}

function readOrder(f: FormData) {
  return orderSchema.parse({
    kind: str(f, "kind"),
    ref: str(f, "ref"),
    delay: num(f, "delay"),
    note: str(f, "note"),
    perception: str(f, "perception") || "clear",
    exclusive: str(f, "exclusive"),
  });
}

function Orders({
  people,
  value,
  rule,
}: {
  people: Contact[];
  value: Engagement;
  rule?: Order;
}) {
  const [kind, set] = useState<Order["kind"]>(rule?.kind ?? "none");
  const responds = ["join", "sight", "noise", "ally", "signal"].includes(kind);
  return (
    <div className="gm-fields">
      <label>
        Response
        <select
          name="kind"
          value={kind}
          onChange={(e) => set(e.target.value as Order["kind"])}
        >
          {Object.entries(kinds).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {(kind === "signal" || kind === "ally") && (
        <label>
          {kind === "signal" ? "Signal" : "Ally"}
          <select key={kind} name="ref" required defaultValue={rule?.ref ?? ""}>
            <option value="">Choose…</option>
            {options(kind === "signal" ? value.signals : people)}
          </select>
        </label>
      )}
      {responds && (
        <>
          <Num
            title="Delay in rounds"
            name="delay"
            max={999}
            value={rule?.delay ?? 0}
          />
          <label>
            Perception
            <select name="perception" defaultValue={rule?.perception}>
              <option value="clear">Confirmed</option>
              <option value="check">GM check needed</option>
              <option value="missed">Missed</option>
            </select>
          </label>
          <label>
            Alternative group
            <input
              name="exclusive"
              defaultValue={rule?.exclusive}
              maxLength={100}
              placeholder="Only one can join"
            />
          </label>
        </>
      )}
      <label>
        Reason or orders
        <input name="note" defaultValue={rule?.note} maxLength={240} />
      </label>
    </div>
  );
}

function Groups({ value, people, npcs, save }: Context) {
  const { groups, templates } = value;
  const editor = (g?: Engagement["groups"][number]) => (
    <form
      key={JSON.stringify(g)}
      onSubmit={submit((f) => {
        const updated = {
          id: g?.id ?? crypto.randomUUID(),
          name: str(f, "name"),
          members: f.getAll("members").map(String),
          order: readOrder(f),
        };
        save({
          ...value,
          groups: g
            ? groups.map((group) => (group === g ? updated : group))
            : [...groups, updated],
        });
      })}
    >
      {text("Group name", "name", g?.name)}
      <div className="wrap">
        {npcs.map((n) => (
          <label key={n.id} className="row">
            <input
              type="checkbox"
              name="members"
              value={n.id}
              defaultChecked={g?.members.includes(n.id)}
            />
            {n.name} · {n.role}
          </label>
        ))}
      </div>
      <Orders people={people} value={value} rule={g?.order} />
      <button>{g ? "Save group" : "Create group"}</button>
    </form>
  );
  return (
    <Card title="Groups and templates" icon="users">
      <small>
        Membership can overlap. A personal response replaces group orders.
        Before setting initiative, use Share initiative in Deployment for groups
        with at least two included NPCs.
      </small>
      <details key={groups.length}>
        <summary>Create a group</summary>
        {editor()}
      </details>
      {groups.map((g) => {
        const present = people.filter((p) => !p.pc && g.members.includes(p.id));
        return (
          <details key={g.id} className="gm-entry">
            <summary>
              {g.name} · {present.length} present · {kinds[g.order.kind]}
            </summary>
            <p>
              {present.map((n) => n.name).join(", ") || "No members present."}{" "}
              {present.length < g.members.length &&
                "Missing members stay behind."}
            </p>
            {editor(g)}
            {!!present.length && (
              <>
                <form
                  className="wrap"
                  onSubmit={submit((f) =>
                    save(
                      value,
                      moveGroup(value, npcs, g.id, str(f, "place"), people),
                    ),
                  )}
                >
                  {text("Destination", "place", "", true)}
                  <button>Bring in existing group</button>
                </form>
                <form
                  className="wrap"
                  onSubmit={submit((f) =>
                    save(snapshotGroup(value, npcs, g.id, str(f, "name"))),
                  )}
                >
                  {text("Template name", "name", g.name)}
                  <button>Save group template</button>
                </form>
              </>
            )}
            <button
              onClick={() =>
                save({
                  ...value,
                  groups: groups.filter((x) => x !== g),
                  group: value.group === g.id ? "" : value.group,
                })
              }
            >
              Disband group
            </button>
          </details>
        );
      })}
      {templates.map((t) => (
        <details key={t.id} className="gm-entry">
          <summary>
            Template · {t.name} · {t.npcs.length} NPCs
          </summary>
          <small>
            {t.npcs.map((n) => n.name + " (" + n.role + ")").join(", ")}
          </small>
          <form
            className="wrap"
            onSubmit={submit((f) => {
              const fresh = deployGroup(value, npcs, t.id, str(f, "place"));
              save(fresh.value, fresh.npcs);
            })}
          >
            {text("Starting location", "place", "", true)}
            <button disabled={npcs.length + t.npcs.length > 500}>
              Deploy a fresh group
            </button>
          </form>
          <button
            onClick={() =>
              save({ ...value, templates: templates.filter((x) => x !== t) })
            }
          >
            Remove template
          </button>
        </details>
      ))}
    </Card>
  );
}

function Routes({
  value,
  npcs,
  people,
  save,
  round,
}: Context & { round: number }) {
  const available = people.filter((p) => !p.pc);
  const { routes } = value;
  function editor(r?: Engagement["routes"][number]) {
    return (
      <form
        key={JSON.stringify(r)}
        onSubmit={submit((f) => {
          const route = {
            from: str(f, "from"),
            to: str(f, "to"),
            rounds: num(f, "rounds"),
            open: f.has("open"),
            opened: r?.open ? r.opened : round,
            sight: f.has("sight"),
            sound: f.has("sound"),
          };
          save({
            ...value,
            routes: r
              ? routes.map((existing) => (existing === r ? route : existing))
              : [...routes, route],
          });
        })}
      >
        <div className="gm-fields">
          {text("From", "from", r?.from, true)}
          {text("To", "to", r?.to, true)}
          <Num
            title="Travel rounds"
            name="rounds"
            max={999}
            value={r?.rounds ?? 1}
          />
        </div>
        <div className="wrap">
          {(["open", "sight", "sound"] as const).map((k) => (
            <label className="row" key={k}>
              <input
                name={k}
                type="checkbox"
                defaultChecked={r ? r[k] : k === "open"}
              />
              {{ open: "Open for travel", sight: "Sight", sound: "Sound" }[k]}
            </label>
          ))}
          <button>{r ? "Save route" : "Add route"}</button>
        </div>
      </form>
    );
  }
  return (
    <Card title="Locations and routes" icon="compass">
      <p>
        Routes work in both directions. Sight and sound travel directly.
        Responders take the quickest open path, including detours.
      </p>
      {routes.map((r, i) => (
        <div key={i} className="gm-entry">
          <div className="wrap">
            <div className="grow">
              {r.from} ↔ {r.to}
              <small>
                {r.open ? r.rounds + " rounds" : "Blocked"}
                {r.sight && " · Sight"}
                {r.sound && " · Sound"}
              </small>
            </div>
            <button
              aria-label={
                (r.open ? "Block " : "Open ") + r.from + " to " + r.to
              }
              onClick={() =>
                save({
                  ...value,
                  routes: routes.with(i, {
                    ...r,
                    open: !r.open,
                    opened: round,
                  }),
                })
              }
            >
              {r.open ? "Block route" : "Open route"}
            </button>
          </div>
          <details>
            <summary>Edit route</summary>
            {editor(r)}
            <button
              onClick={() =>
                save({ ...value, routes: routes.filter((x) => x !== r) })
              }
            >
              Remove route
            </button>
          </details>
        </div>
      ))}
      <details key={routes.length}>
        <summary>Connect locations</summary>
        {editor()}
      </details>
      {available.length > 0 && (
        <form
          className="wrap"
          onSubmit={submit((f) => {
            save(
              value,
              npcs.map((n) =>
                n.id === str(f, "id")
                  ? { ...n, location: str(f, "location") }
                  : n,
              ),
            );
          })}
        >
          <label>
            Move an individual<select name="id">{options(available)}</select>
          </label>
          {text("New location", "location", "", true)}
          <button>Move NPC</button>
        </form>
      )}
    </Card>
  );
}

export function EngagementPanel({
  value,
  npcs,
  people,
  round,
  apply,
  save: commit,
}: Props) {
  const [error, report] = useState("");
  const { initiator, target, group, signals, overrides } = value;
  const save: Props["save"] = (next, cards) => {
    const result = engagementSchema.safeParse(next);
    if (!result.success) {
      report(
        "Check the group, order or route. " + result.error.issues[0].message,
      );
      return;
    }
    report("");
    commit(result.data, cards);
  };
  const props = { value, people, npcs, save };
  const rows = preview(value, people, round);
  const participants = rows
    .flatMap((row) => (row.response ? [row.response] : []))
    .sort((a, b) => a.round - b.round);
  const places = [
    ...new Set([
      ...people.map((p) => p.location),
      ...value.routes.flatMap((r) => [r.from, r.to]),
    ]),
  ].filter(Boolean);
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <datalist id="gm-areas">
        {places.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <Card title="First contact" icon="fort">
        <div className="wrap">
          <small className="grow">
            Start with one person or a group. Add the North Gate example for six
            NPCs, two warnings and three routes.
          </small>
          <button
            disabled={
              npcs.length > 494 ||
              value.groups.length > 98 ||
              value.overrides.length > 598 ||
              value.routes.length > 197 ||
              signals.length > 98 ||
              signals.some((s) => s.name === "Bell")
            }
            onClick={() => {
              const added = northGate(
                value,
                npcs,
                people.find((p) => p.pc)?.id,
                round,
              );
              save(added.value, added.npcs);
            }}
          >
            Add North Gate example
          </button>
        </div>
        <form
          key={JSON.stringify([
            initiator,
            target,
            group,
            value.linked,
            value.start,
          ])}
          onSubmit={submit((f) => {
            const choice = str(f, "target");
            const actor = str(f, "initiator");
            if (!choice && !actor) {
              report("Choose an initiator or a target.");
              return;
            }
            if (choice === "p" + actor) {
              report("Choose a different target.");
              return;
            }
            save({
              ...value,
              initiator: actor,
              target: choice.startsWith("p") ? choice.slice(1) : "",
              group: choice.startsWith("g") ? choice.slice(1) : "",
              linked: f.has("linked"),
              start: num(f, "start"),
            });
          })}
        >
          <div className="gm-fields">
            <label>
              Initiator
              <select name="initiator" defaultValue={initiator}>
                <option value="">Unspecified</option>
                {options(people)}
              </select>
            </label>
            <label>
              Target
              <select
                name="target"
                defaultValue={group ? "g" + group : target ? "p" + target : ""}
              >
                <option value="">No target</option>
                <optgroup label="Engage one">
                  {people.map((p) => (
                    <option key={p.id} value={"p" + p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Engage group">
                  {value.groups.map((g) => (
                    <option key={g.id} value={"g" + g.id}>
                      {g.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
            <Num
              name="start"
              title="Contact round"
              min={1}
              max={round}
              value={target || group || initiator ? value.start : round}
            />
          </div>
          <div className="wrap">
            <label className="row">
              <input
                name="linked"
                type="checkbox"
                defaultChecked={value.linked}
              />
              Include linked responses
            </label>
            <button>Preview engagement</button>
          </div>
        </form>
      </Card>
      <Card title="What changes if…" icon="compass">
        <small>
          Round {round} · Raising a signal records who heard it. Silencing it
          later keeps that warning. Check movement routes below before applying.
        </small>
        {signals.map((s, i) => (
          <div className="wrap gm-entry" key={s.id}>
            <div className="grow">
              <b>{s.name}</b>
              <small>
                {s.sender
                  ? (people.find((p) => p.id === s.sender)?.name ??
                    "Sender missing")
                  : "At the scene"}{" "}
                ·{" "}
                {s.sent
                  ? "Heard in round " + s.sent.round
                  : s.cut
                    ? "Silenced"
                    : "Possible"}
              </small>
            </div>
            {!s.sent && (
              <button
                disabled={!canRaise(s, participants, round)}
                onClick={() => save(raiseSignal(value, people, s.id, round))}
              >
                Raise {s.name}
              </button>
            )}
            <button
              onClick={() =>
                save({
                  ...value,
                  signals: signals.with(i, { ...s, cut: !s.cut }),
                })
              }
            >
              {s.cut ? "Restore" : "Silence"} {s.name}
            </button>
            {!s.sent && (
              <button
                aria-label={"Remove " + s.name}
                onClick={() =>
                  save({ ...value, signals: signals.filter((x) => x !== s) })
                }
              >
                Remove
              </button>
            )}
          </div>
        ))}
        <details key={signals.length}>
          <summary>Add a signal</summary>
          <form
            className="wrap"
            onSubmit={submit((f) =>
              save({
                ...value,
                signals: [
                  ...signals,
                  {
                    id: crypto.randomUUID(),
                    name: str(f, "name"),
                    sender: str(f, "sender"),
                    cut: false,
                  },
                ],
              }),
            )}
          >
            {text("Signal name", "name")}
            <label>
              Sender
              <select name="sender">
                <option value="">At the scene</option>
                {options(people)}
              </select>
            </label>
            <button>Add signal</button>
          </form>
        </details>
      </Card>
      <Card title="Individual responses" icon="users">
        <small>
          Hearing trouble doesn’t reveal a hidden attacker. Resolve perception
          and player decisions with individual responses. Check PC attendance
          separately in Party.
        </small>
        {rows.map(({ person, status, reason, response }) => {
          const rule = overrides.find((o) => o.id === person.id)?.order;
          const others = overrides.filter((o) => o.id !== person.id);
          return (
            <details key={person.id} className="gm-entry">
              <summary>
                {person.name}
                {person.location && " · " + person.location}
                {participants.length > 0 && (
                  <>
                    {" "}
                    · {status}
                    {response &&
                      (response.reserve
                        ? " · Possible in round "
                        : " · Round ") + response.round}
                    <small>{reason}</small>
                  </>
                )}
                {rule && (
                  <small>Individual response · {kinds[rule.kind]}</small>
                )}
              </summary>
              <form
                key={JSON.stringify(rule)}
                onSubmit={submit((f) =>
                  save({
                    ...value,
                    overrides: [
                      ...others,
                      { id: person.id, order: readOrder(f) },
                    ],
                  }),
                )}
              >
                <Orders people={people} value={value} rule={rule} />
                <button>Save individual response</button>
              </form>
              {rule && (
                <button onClick={() => save({ ...value, overrides: others })}>
                  Clear individual response
                </button>
              )}
            </details>
          );
        })}
        <small>
          Apply to replace planned NPCs and review threats before combining
          forces. Existing combat turns stay in place.
        </small>
        <button
          className="primary"
          disabled={!participants.length}
          onClick={() => apply(participants)}
        >
          Apply participants
        </button>
      </Card>
      <Routes {...props} round={round} />
      <Groups {...props} />
    </>
  );
}
