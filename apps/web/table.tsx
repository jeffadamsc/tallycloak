import { useEffect, useId, useRef, useState } from "react";
import type { GmSession } from "../api/gm-session.ts";
import type { Participation } from "../api/participation.ts";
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
    case "heal":
      return body.amount + " healing" + (body.magical ? " · magical" : "");
    case "condition":
      return (
        (body.value ? body.label + " " + body.value : "Remove " + body.label) +
        (body.seconds ? " · " + body.seconds + " seconds" : "")
      );
    case "xp":
      return body.amount + " XP" + (body.reason ? " · " + body.reason : "");
    default:
      return decisions[body.kind] + " · " + body.details;
  }
}

function isOffer(item: TableItem) {
  return ["damage", "heal", "condition", "xp"].includes(item.body.kind);
}
function outstanding(item: TableItem) {
  return item.status === "pending" || item.status === "correction";
}

function awaitingReview(item: TableItem) {
  return (
    item.status === "pending" &&
    !isOffer(item) &&
    item.body.kind !== "initiative"
  );
}
function playerStatus(item: TableItem) {
  if (item.body.kind === "initiative") {
    const status =
      item.status === "reviewed"
        ? "reviewed · Receipt only"
        : item.status === "pending"
          ? "Awaiting GM review"
          : item.status;
    return (item.early ? "Sent before initiative · " : "") + status;
  }
  return awaitingReview(item) ? "Awaiting GM inbox review" : item.status;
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
function useInbox<T>(
  id: string,
  actor?: string,
  revision?: number,
  refreshOrder?: () => void,
) {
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
          onClick={() => {
            refreshOrder?.();
            refresh(attempt + 1);
          }}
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

// The two forms have independent revisions. Submitting initiative must not
// acknowledge an intervening turn change on an unfinished reaction.
function useDecisionDraft(
  id: string,
  actor: string,
  stamp: string,
  synced: boolean,
) {
  const { task, busy } = useRoster();
  const submit = useSubmission();
  const [draft, started] = useState<{
    stamp: string;
    error?: string;
    retry?: boolean;
  }>();
  const [sent, receipt] = useState(false);
  const changed = draft !== undefined && draft.stamp !== stamp;
  const disabled = busy || changed || !synced;
  function edit() {
    started(draft ?? { stamp });
    receipt(false);
  }
  function send(body: object, form: HTMLFormElement) {
    if (disabled) return;
    task(async () => {
      try {
        await submit({ action: "decide", id, actor, stamp, body });
      } catch (e) {
        started({ stamp, error: (e as Error).message });
        return;
      }
      form.reset();
      started(undefined);
      receipt(true);
    });
  }
  const notice =
    !synced && draft ? (
      <small>Unsent · Waiting for the current turn.</small>
    ) : changed ? (
      <div className="notice" role="alert">
        <p>
          Unsent · The table changed while you were writing. Check the current
          turn before sending.
        </p>
        <button type="button" onClick={() => started({ stamp, retry: true })}>
          Use updated table
        </button>
      </div>
    ) : draft?.error ? (
      <p role="alert">Unsent · {draft.error}</p>
    ) : draft?.retry ? (
      <small role="status">
        Unsent draft · Review the details and send again.
      </small>
    ) : sent ? (
      <small role="status">Sent to the GM. Check the inbox for review.</small>
    ) : null;
  return { edit, send, disabled, notice, retry: draft?.retry };
}

function PlayerDecisions({
  id,
  actor,
  stamp,
  synced,
  recorded,
  submitted,
  accepted,
  before,
}: PlayerProps & {
  stamp: string;
  synced: boolean;
  recorded?: boolean;
  submitted?: TableItem;
  accepted?: Participation["accepted"];
  before: boolean;
}) {
  const list = useId();
  const [conflict, setConflict] = useState(false);
  const initiative = useDecisionDraft(id, actor, stamp, synced);
  const decision = useDecisionDraft(id, actor, stamp, synced);
  return (
    <>
      {!synced && <small>Waiting for the table and inbox to refresh.</small>}
      <b>Send initiative to the GM</b>
      {synced && (before || recorded !== undefined || submitted) && (
        <div className="notice" role="status">
          {before && (
            <small>
              Wait for the GM to start initiative unless asked to roll early.
              The GM must enter early totals manually.
            </small>
          )}
          {accepted ? (
            <b>The GM accepted your {describe(accepted.body)}.</b>
          ) : (
            recorded && (
              <b>
                The GM recorded your initiative privately. Ask the GM to verify
                the total.
              </b>
            )
          )}
          {recorded === false && !submitted && (
            <b>Waiting for your initiative.</b>
          )}
          {submitted?.early ? (
            <p>
              You submitted {describe(submitted.body)} · Sent before initiative.
              Confirm with the GM before rolling again.
            </p>
          ) : (
            submitted && (
              <p>
                You submitted {describe(submitted.body)}. Awaiting GM review.
              </p>
            )
          )}
          {!submitted?.early && (recorded || submitted) && (
            <small>
              Send another total only if the GM asks for a correction.
            </small>
          )}
        </div>
      )}
      <small>
        Leave the total blank to roll a d20 using your sheet. The GM sees your
        skill and total. Enter only the net adjustment missing from your sheet.
        Include all adjustments in a physical total.
      </small>
      <form
        onChange={(e) => {
          initiative.edit();
          const data = new FormData(e.currentTarget);
          setConflict(!!str(data, "total") && !!str(data, "adjustment"));
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          initiative.send(
            {
              kind: "initiative",
              skill: str(data, "skill"),
              total: str(data, "total") ? num(data, "total") : undefined,
              adjustment: str(data, "adjustment")
                ? num(data, "adjustment")
                : undefined,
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
        <Num
          title="Initiative adjustment (sheet roll only)"
          name="adjustment"
          min={-100}
          max={100}
          required={false}
        />
        {conflict && (
          <small role="alert">
            Clear the adjustment or the physical total to send initiative.
          </small>
        )}
        {initiative.notice}
        <button disabled={initiative.disabled || conflict}>
          Send initiative
        </button>
      </form>
      <form
        onChange={decision.edit}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          decision.send(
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
        {decision.notice}
        <button disabled={decision.disabled}>
          {decision.retry ? "Review and send again" : "Send decision"}
        </button>
      </form>
    </>
  );
}
export function PlayerInbox({
  id,
  actor,
  stamp,
  recorded,
  accepted,
  before,
  refreshOrder,
}: PlayerProps & {
  stamp: string;
  recorded?: boolean;
  accepted?: Participation["accepted"];
  before: boolean;
  refreshOrder: () => void;
}) {
  const { mail, controls } = useInbox<PlayerMail>(
    id,
    actor,
    undefined,
    refreshOrder,
  );
  const offers =
    mail?.items
      .filter((item) => isOffer(item) && outstanding(item))
      .reverse() ?? [];
  const submitted =
    mail?.items.find((item) => item.id === mail.submitted) ??
    (!recorded
      ? mail?.items.find((item) => item.early && item.status === "pending")
      : undefined);
  const recent =
    mail?.items.filter(
      (item) =>
        item !== submitted &&
        item.id !== accepted?.id &&
        (!isOffer(item) || !outstanding(item)),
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
            <small>
              Offers appear oldest first. Review each before it changes your
              character.
            </small>
          )}
          {offers.map((item) => (
            <SheetOffer key={item.id} id={id} actor={actor} item={item} />
          ))}
          {recent.length > 0 && (
            <div>
              <b>Recent messages</b>
              {recent.some(awaitingReview) && (
                <small>
                  The GM may already have ruled in chat. Inbox review only
                  acknowledges your message.
                </small>
              )}
              {recent.slice(0, 3).map((item) => (
                <p key={item.id}>
                  {describe(item.body)} · {playerStatus(item)}
                </p>
              ))}
              {recent.length > 3 && (
                <details>
                  <summary>Earlier messages</summary>
                  {recent.slice(3).map((item) => (
                    <p key={item.id}>
                      {describe(item.body)} · {playerStatus(item)}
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
            before={before}
            accepted={accepted}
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
function AwardPicker({
  session,
  seat,
  items,
  invalidate,
  apply,
}: {
  session: GmSession;
  seat: string;
  items: GmItem[];
  invalidate: () => void;
  apply: (amount: number) => void;
}) {
  const [chosen, choose] = useState<string[]>([]);
  const [credit, setCredit] = useState("");
  const { aftermath, challengeAwards } = session.state;
  const options = [
    ...aftermath.history.flatMap((entry, index) => {
      const xp = entry.arrivals.find(
        (f) => f.kind === "pc" && f.id === seat,
      )?.award;
      return xp
        ? [
            {
              id: "encounter-" + entry.id,
              label:
                (entry.name || "Encounter") +
                " · " +
                xp +
                " XP · #" +
                (aftermath.history.length - index),
              xp,
            },
          ]
        : [];
    }),
    ...challengeAwards.flatMap((entry, index) =>
      entry.xp
        ? [
            {
              id: "challenge-" + entry.id,
              label:
                entry.name +
                " · " +
                entry.xp +
                " XP · Challenge #" +
                (challengeAwards.length - index),
              xp: entry.xp,
            },
          ]
        : [],
    ),
  ];
  const sum = options.reduce(
    (total, item) => (chosen.includes(item.id) ? total + item.xp : total),
    0,
  );
  const remaining = sum - Number(credit);
  const previous = items.filter(
    (item) => item.seat === seat && item.body.kind === "xp",
  );
  return (
    <>
      {previous.length > 0 && (
        <div className="notice">
          <b>Recent XP offers for this character</b>
          {previous.map((item) => (
            <small key={item.id}>
              {item.status[0].toUpperCase() + item.status.slice(1)}{" "}
              {describe(item.body)}
            </small>
          ))}
          <small>
            Check earlier payments with the player. Private sheet entries are
            not visible here.
          </small>
        </div>
      )}
      {options.length > 0 && (
        <details className="award-picker" onChange={invalidate}>
          <summary>Combine XP awards</summary>
          <small>
            Only these encounters include the selected character. Choose
            applicable challenges separately. Names stay private.
          </small>
          {options.map(({ id, label }) => (
            <label className="row" key={id}>
              <input
                type="checkbox"
                checked={chosen.includes(id)}
                onChange={(e) =>
                  choose(
                    e.target.checked
                      ? [...chosen, id]
                      : chosen.filter((c) => c !== id),
                  )
                }
              />
              {label}
            </label>
          ))}
          <label>
            XP already accounted for
            <input
              type="number"
              min={0}
              placeholder="0"
              value={credit}
              onChange={(e) => setCredit(e.target.value)}
            />
          </label>
          <small>
            Selected total · {sum} XP. Include earlier offers and any XP the
            player already recorded for these awards.
          </small>
          {remaining < 0 ? (
            <p role="alert">Credit exceeds the selected total.</p>
          ) : (
            <button
              type="button"
              disabled={
                Number(credit) < 0 ||
                remaining <= 0 ||
                remaining > 99999 ||
                !Number.isInteger(remaining)
              }
              onClick={() => apply(remaining)}
            >
              Use remaining {remaining} XP
            </button>
          )}
        </details>
      )}
    </>
  );
}

function seatLabel(session: GmSession, seat: string) {
  const party = session.party;
  const member = party.find((p) => p.id === seat)!;
  return party.some(
    (p) =>
      p !== member &&
      p.name.trim().toLowerCase() === member.name.trim().toLowerCase(),
  )
    ? member.name + " · Seat " + (party.indexOf(member) + 1)
    : member.name;
}

function OfferForm({
  id,
  session,
  items,
}: Pick<GmProps, "id" | "session"> & { items: GmItem[] }) {
  const { busy, task } = useRoster();
  const [kind, setKind] = useState("damage");
  const [offerXP, setOfferXP] = useState("");
  const [seat, select] = useState(session.party[0].id);
  const [combined, setCombined] = useState(false);
  const [version, reset] = useState(0);
  function amount(value: string, fromPicker = false) {
    setOfferXP(value);
    setCombined(fromPicker);
  }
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
                ...(kind === "xp"
                  ? { reason: str(data, "reason") || undefined }
                  : kind === "heal"
                    ? { magical: data.has("magical") || undefined }
                    : { impact: str(data, "impact") || undefined }),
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
          amount("");
          reset((n) => n + 1);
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
              amount("");
              select(e.target.value);
            }}
          >
            {session.party.map((member) => (
              <option key={member.id} value={member.id}>
                {seatLabel(session, member.id)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Offer type
          <select
            value={kind}
            onChange={(e) => {
              amount("");
              setKind(e.target.value);
            }}
          >
            <option value="damage">Damage</option>
            <option value="heal">Healing</option>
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
                  onChange={(e) => amount(e.target.value)}
                />
              </label>
            ) : (
              <Num
                key={member.id + kind}
                title="Amount"
                name="amount"
                min={1}
              />
            )}
            {kind === "xp" && !combined && award !== undefined && (
              <small>
                Last encounter · Recorded for {member.name} · {award} XP
                {latest.corrections?.length ? " · Corrected in History" : ""}
                {offerXP &&
                  Number(offerXP) !== award &&
                  " · This offer differs from the recorded award."}
              </small>
            )}
            {kind === "xp" && !!award && award <= 99999 && (
              <button type="button" onClick={() => amount(String(award))}>
                Use {award} XP from {latest.name || "last encounter"}
              </button>
            )}
            {kind === "heal" && (
              <label key={member.id + version} className="row">
                <input type="checkbox" name="magical" />
                Magical healing
              </label>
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
      {kind === "xp" && (
        <div key={member.id + "-" + version}>
          <AwardPicker
            session={session}
            seat={member.id}
            items={items}
            invalidate={() => {
              if (combined) amount("");
            }}
            apply={(xp) => amount(String(xp), true)}
          />
          <label>
            Reason visible to player
            <input
              name="reason"
              maxLength={140}
              placeholder="Optional public explanation"
            />
          </label>
          <small>
            Confirm the amount with the player before sending. Only the amount
            and optional explanation are shared.
          </small>
        </div>
      )}
      {kind === "condition" && (
        <small>
          Use value 0 to remove a condition. A duration of 0 means no timer.
        </small>
      )}
      {kind === "damage" && (
        <small>
          Enter final damage after adjustments. The sheet will apply temporary
          HP. Skip hits the player already applied, including Shield Block.
        </small>
      )}
      {kind === "heal" && (
        <small>
          Enter healing before the recipient’s adjustments. The player previews
          and confirms the HP change.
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
      {item.body.kind === "initiative" && !item.battle && (
        <small>
          Sent before initiative. Confirm the encounter and enter this total
          manually. Mark reviewed only acknowledges the message.
        </small>
      )}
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

export function GmInbox(props: GmProps & { decisionsOnly?: boolean }) {
  const { id, session } = props;
  const { mail, controls } = useInbox<GmMail>(id, undefined, session.revision);
  const members = new Map(
    session.party.map((member) => [member.id, seatLabel(session, member.id)]),
  );
  const pending =
    mail?.items
      .filter(
        (item) => outstanding(item) && (!props.decisionsOnly || !isOffer(item)),
      )
      .reverse() ?? [];
  const recent = mail?.items.filter((item) => !outstanding(item)) ?? [];
  const stale =
    mail &&
    (mail.revision !== session.revision ||
      mail.items.some((item) => !members.has(item.seat)));
  if (props.decisionsOnly && (!pending.length || stale)) return null;
  return (
    <Card
      title={props.decisionsOnly ? "Player decisions" : "Table inbox"}
      icon="users"
      action={controls}
    >
      {stale ? (
        <p role="alert">
          The encounter or party changed. Reload the encounter to continue.
        </p>
      ) : (
        mail && (
          <>
            <small>
              Mark each suggestion reviewed after your ruling. Review only
              acknowledges the message. Oldest first.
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
            {!props.decisionsOnly && (
              <>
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
                    <OfferForm id={id} session={session} items={mail.items} />
                  </>
                ) : (
                  <p>
                    Players can receive offers after choosing a campaign
                    character.
                  </p>
                )}
              </>
            )}
          </>
        )
      )}
    </Card>
  );
}
