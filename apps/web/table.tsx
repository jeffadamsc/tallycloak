import { useEffect, useId, useRef, useState } from "react";
import type { GmSession } from "../api/gm-session.ts";
import type { OfferReview } from "../api/table.ts";
import type { View } from "../../packages/storage/store.ts";

import { skillKey } from "../../packages/content/creation.ts";
import {
  initiativeProposal,
  recordedInitiative,
  type GmItem,
  type GmMail,
  type PlayerMail,
  type TableItem,
} from "../../packages/domain/table.ts";
import { api, Card, Field, Num, num, str, useRoster } from "./shared.tsx";

const decisions = {
  action: "Action",
  reaction: "Reaction",
  alert: "Alert response",
  join: "Join encounter",
};
function describe(body: TableItem["body"]) {
  switch (body.kind) {
    case "initiative":
      return (
        body.skill +
        " initiative · " +
        body.total +
        (body.rolled ? " (rolled)" : " (physical)")
      );
    case "damage":
      return body.amount + " damage" + (body.impact ? " · " + body.impact : "");
    case "condition":
      return (
        (body.value ? body.label + " " + body.value : "Remove " + body.label) +
        (body.seconds ? " · " + body.seconds + " seconds" : "")
      );
    case "xp":
      return body.amount + " XP";
    default:
      return decisions[body.kind] + " · " + body.details;
  }
}

function isOffer(item: TableItem) {
  return ["damage", "condition", "xp"].includes(item.body.kind);
}
function outstanding(item: TableItem) {
  return item.status === "pending" || item.status === "correction";
}

// If the response was lost, retry the same draft with its original request key.
function useSubmission() {
  const last = useRef<{ draft: string; key: string } | null>(null);
  return async (body: object) => {
    const draft = JSON.stringify(body);
    if (last.current?.draft !== draft)
      last.current = { draft, key: crypto.randomUUID() };
    await api("table", { ...body, key: last.current.key });
    last.current = null;
  };
}

// Pause polling during writes. Ignore late replies after switching campaigns,
// changing characters or completing an action that requires a fresh read.
function useInbox<T>(id: string, actor?: string, revision?: number) {
  const { busy } = useRoster();
  const [mail, setMail] = useState<T>();
  const [error, fail] = useState("");
  const [attempt, refresh] = useState(0);
  useEffect(() => {
    if (busy) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const next = await api<T>(
          "table",
          actor
            ? { action: "playerRead", id, actor }
            : { action: "gmRead", id },
        );
        if (live) {
          setMail(next);
          fail("");
        }
      } catch (e) {
        if (live) {
          setMail(undefined);
          fail((e as Error).message);
        }
      }
      if (live) timer = setTimeout(load, 4000);
    }
    void load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [id, actor, revision, busy, attempt]);
  return {
    mail,
    controls: (
      <div className="wrap">
        {error && <span role="alert">{error}</span>}
        <button
          type="button"
          disabled={busy}
          onClick={() => refresh(attempt + 1)}
        >
          Refresh inbox
        </button>
      </div>
    ),
  };
}

type PlayerProps = { id: string; actor: string };
function SheetOffer({ id, actor, item }: { item: TableItem } & PlayerProps) {
  const { task, busy, save, v } = useRoster();
  const [plan, review] = useState<OfferReview>();
  const target = { id, actor, message: item.id };
  return (
    <div className="notice">
      <b>{describe(item.body)}</b>
      {item.status === "correction" ? (
        <p>
          The GM undid this decision. Check your sheet history with the GM
          before correcting it. Your sheet hasn't changed.
        </p>
      ) : (
        <>
          {plan && (
            <>
              <p>{plan.summary}</p>
              <div className="diff">
                {plan.changes.map((change, i) => (
                  <div key={i}>
                    <span>{change.field}</span>
                    <div>
                      {change.before} → <b>{change.after}</b>
                    </div>
                  </div>
                ))}
              </div>
              {plan.warnings.map((warning, i) => (
                <small key={i}>{warning}</small>
              ))}
            </>
          )}
          <div className="wrap">
            {plan ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => review(undefined)}
                >
                  Cancel preview
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="primary"
                  onClick={() =>
                    task(async () => {
                      try {
                        const next = await api<View>("table", {
                          action: "confirm",
                          ...target,
                          key: plan.key,
                          confirm: true,
                        });
                        if (v?.id === actor) save(next);
                      } finally {
                        review(undefined);
                      }
                    })
                  }
                >
                  Confirm offer
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  task(async () =>
                    review(
                      await api<OfferReview>("table", {
                        action: "preview",
                        ...target,
                      }),
                    ),
                  )
                }
              >
                Preview offer
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                task(async () => {
                  await api("table", { action: "dismiss", ...target });
                })
              }
            >
              Dismiss offer
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function PlayerDecisions({
  id,
  actor,
  stamp,
  synced,
  recorded,
  submitted,
}: PlayerProps & {
  stamp: string;
  synced: boolean;
  recorded?: boolean;
  submitted?: TableItem;
}) {
  const { task, busy } = useRoster();
  const list = useId();
  const submit = useSubmission();
  const [draft, started] = useState<{ stamp: string; error?: string }>();
  const edit = () => started(draft ?? { stamp });
  const changed = draft !== undefined && draft.stamp !== stamp;
  const disabled = busy || changed || !synced;
  const send = (body: object, form: HTMLFormElement) => {
    if (disabled) return;
    task(async () => {
      try {
        await submit({ action: "decide", id, actor, stamp, body });
      } catch (e) {
        // Keep a failed submission with the draft it belongs to. When both
        // reads advance, the review prompt replaces the old revision's error.
        started({ stamp, error: (e as Error).message });
        return;
      }
      form.reset();
      started(undefined);
    });
  };
  return (
    <>
      {!synced && <small>Waiting for the table and inbox to refresh.</small>}
      {synced && !changed && draft?.error && <p role="alert">{draft.error}</p>}
      {synced && changed && (
        <div className="notice" role="alert">
          <p>
            The table changed while you were writing. Check the current turn
            before sending.
          </p>
          <button type="button" onClick={() => started({ stamp })}>
            Use updated table
          </button>
        </div>
      )}
      <b>Send initiative to the GM</b>
      {synced && (recorded !== undefined || submitted) && (
        <div className="notice" role="status">
          {recorded && <b>Your initiative is recorded.</b>}
          {recorded === false && !submitted && (
            <b>Waiting for your initiative.</b>
          )}
          {submitted && (
            <p>You submitted {describe(submitted.body)}. Awaiting GM review.</p>
          )}
          {(recorded || submitted) && (
            <small>
              Send another total only if the GM asks for a correction.
            </small>
          )}
        </div>
      )}
      <small>
        Leave the total blank to roll a d20 using your sheet. The GM sees your
        skill and total. The GM decides when to add you to the order.
      </small>
      <form
        onChange={edit}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          send(
            {
              kind: "initiative",
              skill: str(data, "skill"),
              total: str(data, "total") ? num(data, "total") : undefined,
            },
            e.currentTarget,
          );
        }}
      >
        <label>
          Initiative skill
          <input
            list={list}
            name="skill"
            required
            maxLength={100}
            defaultValue="Perception"
          />
          <datalist id={list}>
            {["Perception", ...Object.keys(skillKey)].map((skill) => (
              <option key={skill} value={skill} />
            ))}
          </datalist>
        </label>
        <Num
          title="Physical initiative total"
          name="total"
          min={-100}
          max={200}
          required={false}
        />
        <button disabled={disabled}>Send initiative</button>
      </form>
      <form
        onChange={edit}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          send(
            { kind: str(data, "kind"), details: str(data, "details") },
            e.currentTarget,
          );
        }}
      >
        <label>
          Decision type
          <select name="kind">
            {Object.entries(decisions).map(([kind, label]) => (
              <option key={kind} value={kind}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Decision details
          <textarea
            name="details"
            required
            maxLength={500}
            placeholder="I use my reaction to Shield Block."
          />
        </label>
        <button disabled={disabled}>Send decision</button>
      </form>
    </>
  );
}
export function PlayerInbox({
  id,
  actor,
  stamp,
  recorded,
}: PlayerProps & { stamp: string; recorded?: boolean }) {
  const { mail, controls } = useInbox<PlayerMail>(id, actor);
  const offers =
    mail?.items.filter((item) => isOffer(item) && outstanding(item)) ?? [];
  const submitted = mail?.items.find((item) => item.id === mail.submitted);
  const recent =
    mail?.items.filter(
      (item) => item !== submitted && (!isOffer(item) || !outstanding(item)),
    ) ?? [];
  return (
    <>
      <div className="campaign-member">
        <b>Table inbox</b>
        {controls}
      </div>
      {mail && (
        <>
          {offers.length > 0 && (
            <small>Review each offer before it changes your character.</small>
          )}
          {offers.map((item) => (
            <SheetOffer key={item.id} id={id} actor={actor} item={item} />
          ))}
          {recent.length > 0 && (
            <div>
              <b>Recent messages</b>
              {recent.slice(0, 3).map((item) => (
                <p key={item.id}>
                  {describe(item.body)} · {item.status}
                </p>
              ))}
              {recent.length > 3 && (
                <details>
                  <summary>Earlier messages</summary>
                  {recent.slice(3).map((item) => (
                    <p key={item.id}>
                      {describe(item.body)} · {item.status}
                    </p>
                  ))}
                </details>
              )}
            </div>
          )}
          <PlayerDecisions
            id={id}
            actor={actor}
            stamp={stamp}
            recorded={recorded}
            submitted={submitted}
            synced={mail.stamp === stamp}
          />
        </>
      )}
    </>
  );
}

type GmProps = {
  id: string;
  session: GmSession;
  acceptRoll: (message: string) => void;
};
function OfferForm({ id, session }: Pick<GmProps, "id" | "session">) {
  const { busy, task } = useRoster();
  const [kind, setKind] = useState("damage");
  const [offerXP, setOfferXP] = useState("");
  const [seat, select] = useState(session.party[0].id);
  const member = session.party.find((m) => m.id === seat) ?? session.party[0];
  const latest = session.state.aftermath.history[0];
  const award = latest?.arrivals.find(
    (f) => f.kind === "pc" && f.id === member.id && f.name === member.name,
  )?.award;
  const submit = useSubmission();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const body =
          kind === "condition"
            ? {
                kind,
                label: str(data, "label"),
                value: num(data, "value"),
                seconds: num(data, "seconds"),
              }
            : {
                kind,
                amount: num(data, "amount"),
                impact: str(data, "impact") || undefined,
              };
        task(async () => {
          await submit({
            action: "offer",
            id,
            seat: str(data, "seat"),
            revision: session.revision,
            body,
          });
          const field = form.elements.namedItem(
            kind === "condition" ? "label" : "amount",
          ) as HTMLInputElement;
          field.value = "";
          setOfferXP("");
        });
      }}
    >
      <div className="gm-fields">
        <label>
          Offer recipient
          <select
            name="seat"
            required
            value={member.id}
            onChange={(e) => {
              setOfferXP("");
              select(e.target.value);
            }}
          >
            {session.party.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Offer type
          <select
            value={kind}
            onChange={(e) => {
              setOfferXP("");
              setKind(e.target.value);
            }}
          >
            <option value="damage">Damage</option>
            <option value="condition">Condition</option>
            <option value="xp">XP</option>
          </select>
        </label>
        {kind === "condition" ? (
          <>
            <Field name="label" title="Condition name" />
            <Num name="value" title="Condition value" value={1} />
            <Num
              name="seconds"
              title="Duration in seconds"
              max={31536000}
              value={0}
            />
          </>
        ) : (
          <>
            {kind === "xp" ? (
              <label>
                Amount
                <input
                  type="number"
                  name="amount"
                  min={1}
                  max={99999}
                  required
                  value={offerXP}
                  onChange={(e) => setOfferXP(e.target.value)}
                />
              </label>
            ) : (
              <Num title="Amount" name="amount" min={1} />
            )}
            {kind === "xp" && award !== undefined && (
              <small>
                Recorded for {member.name} · {award} XP
                {latest.corrections?.length ? " · Corrected in History" : ""}
                {offerXP &&
                  Number(offerXP) !== award &&
                  " · This offer differs from the recorded award."}
              </small>
            )}
            {kind === "xp" && !!award && award <= 99999 && (
              <button type="button" onClick={() => setOfferXP(String(award))}>
                Use {award} XP from {latest.name || "last encounter"}
              </button>
            )}
            {kind === "damage" && (
              <label>
                Impact
                <select name="impact">
                  <option value="">Ordinary</option>
                  <option value="critical">Critical</option>
                  <option value="nonlethal">Nonlethal</option>
                </select>
              </label>
            )}
          </>
        )}
      </div>
      {kind === "condition" && (
        <small>
          Use value 0 to remove a condition. A duration of 0 means no timer.
        </small>
      )}
      {kind === "damage" && (
        <small>
          Enter final damage after adjustments. The sheet will apply temporary
          HP.
        </small>
      )}
      <button disabled={busy} className="primary">
        Send offer
      </button>
    </form>
  );
}

function Pending({
  id,
  session,
  acceptRoll,
  item,
  name,
}: GmProps & { item: GmItem; name: string }) {
  const { busy, task } = useRoster();
  const { state } = session;
  const accept = initiativeProposal(state.battle, item);
  const recorded = recordedInitiative(state.battle, item);
  const update = (action: string) =>
    task(async () => {
      await api("table", {
        action,
        id,
        message: item.id,
        revision: session.revision,
      });
    });
  return (
    <div className="gm-entry">
      <b>{name}</b> · {describe(item.body)}
      {item.battle && (
        <small>
          {item.battle !== state.battle?.id
            ? "Previous encounter"
            : item.round === null || state.battle.phase === "initiative"
              ? "Initiative collection"
              : "Round " + item.round}
        </small>
      )}
      {recorded && item.body.kind === "initiative" && (
        <p>
          Recorded initiative · {recorded.skill} {recorded.total} ·{" "}
          {recorded.total === item.body.total &&
          recorded.skill === item.body.skill
            ? "Matches the proposal."
            : "Differs from the proposal."}
        </p>
      )}
      <div className="wrap">
        {item.status === "correction" ? (
          <>
            <p>
              <b>Correction needed</b> · This offer was confirmed before undo.
              Ask the player to check their sheet history and agree on a
              correction. Only they can change the sheet.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => update("resolve")}
            >
              Mark resolved
            </button>
          </>
        ) : isOffer(item) ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => update("withdraw")}
          >
            Withdraw offer
          </button>
        ) : (
          <>
            {accept && (
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() => acceptRoll(item.id)}
              >
                Accept initiative
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => update(recorded ? "keep" : "review")}
            >
              {recorded ? "Keep recorded initiative" : "Mark reviewed"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function GmInbox(props: GmProps) {
  const { id, session } = props;
  const { mail, controls } = useInbox<GmMail>(id, undefined, session.revision);
  const members = new Map(
    session.party.map((member) => [member.id, member.name]),
  );
  const pending = mail?.items.filter(outstanding) ?? [];
  const recent = mail?.items.filter((item) => !outstanding(item)) ?? [];
  const stale =
    mail &&
    (mail.revision !== session.revision ||
      mail.items.some((item) => !members.has(item.seat)));
  return (
    <Card title="Table inbox" icon="users" action={controls}>
      {stale ? (
        <p role="alert">
          The encounter or party changed. Reload the encounter to continue.
        </p>
      ) : (
        mail && (
          <>
            <small>
              Player decisions are suggestions. Resolve them in combat and mark
              them reviewed here.
            </small>
            {!pending.length && <p>No pending messages.</p>}
            {pending.map((item) => (
              <Pending
                key={item.id}
                {...props}
                item={item}
                name={members.get(item.seat)!}
              />
            ))}
            {recent.length > 0 && (
              <details>
                <summary>Recent messages</summary>
                {recent.map((item) => (
                  <p key={item.id}>
                    {members.get(item.seat)} · {describe(item.body)} ·{" "}
                    {item.status}
                  </p>
                ))}
              </details>
            )}
            <h3>Sheet offers</h3>
            {session.party.length ? (
              <>
                <small>
                  Only the player can preview and confirm a change to their
                  sheet.
                </small>
                <OfferForm id={id} session={session} />
              </>
            ) : (
              <p>
                Players can receive offers after choosing a campaign character.
              </p>
            )}
          </>
        )
      )}
    </Card>
  );
}
