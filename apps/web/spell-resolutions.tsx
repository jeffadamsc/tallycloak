import {
  casterDuration,
  sustained,
} from "../../packages/content/spell-durations.ts";
import { bySpellName } from "../../packages/content/spells.ts";
import {
  checkLimits,
  describeLimits,
  spellLimits,
} from "../../packages/content/spell-limits.ts";
import { useState } from "react";
import {
  barrier,
  composition,
  consumption,
  fatalAria,
  foodServings,
  protection,
  raiseCost,
  shatterDamage,
  summonLimit,
} from "../../packages/content/spell-resolutions.ts";
import type { Degree } from "../../packages/domain/dice.ts";
import { durability } from "../../packages/domain/durability.ts";
import { active, underRevival } from "../../packages/domain/health.ts";
import type { Op, State } from "../../packages/domain/model.ts";
import { Select } from "./dropdown.tsx";
import { Dice, useDice } from "./rolls.tsx";

// Inputs about an off-sheet target are optional. Only a confirmed local
// target can produce an HP or equipment operation.
export function useSpellResolution(
  s: State,
  key: string,
  rank: number,
  variant: string | undefined,
  incoming: boolean,
  actions: number,
  grade?: Degree,
) {
  const limits = spellLimits(key, rank, actions, variant);
  const summary = describeLimits(limits);
  const [distance, enterDistance] = useState("");
  const [count, enterCount] = useState("");
  const [override, adjust] = useState(false);
  const measured = !!(limits.feet || limits.miles);
  const counted = !!(
    limits.additional ||
    (limits.targets && limits.targets > 1) ||
    (key === "force barrage" && count)
  );
  const errors = checkLimits(
    limits,
    measured && distance ? +distance : undefined,
    counted && count ? +count : undefined,
  );
  const [amount, setAmount] = useState("");
  const [level, setLevel] = useState("");
  const [hp, setHP] = useState("");
  const [apply, toggle] = useState(false);
  const [item, choose] = useState(-1);
  const [size, setSize] = useState<keyof typeof consumption>("Medium");
  const [strength, setStr] = useState(String(s.progress?.attributes.Str ?? ""));
  const chance = [
    "ancestral defense",
    "hunter's luck",
    "loremaster's etude",
    "know the enemy",
    "zeal for battle",
  ].includes(key);
  const dead = key === "revival" && variant === "Dead target";
  const shatter = key === "shatter";
  const dice = useDice(
    dead
      ? "10d8+40"
      : shatter
        ? rank + "d10"
        : chance
          ? "2d20"
          : key === "interplanar teleport"
            ? "1d20"
            : "",
  );
  const total = amount === "" ? dice.value?.total : +amount;
  const ops: Op[] = [];
  let pending = false;
  let detail = "";
  let controls;
  const checkbox = (text: string) => (
    <label className="row">
      <input
        type="checkbox"
        checked={apply}
        onChange={(e) => toggle(e.target.checked)}
      />
      {text}
    </label>
  );
  const number = (
    text: string,
    value: string,
    change: (v: string) => void,
    min = 0,
    max = 99999,
  ) => (
    <label>
      {text}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
  const roll = (label: string, min: number, max: number) => (
    <>
      <Dice dice={dice} preset title={label} />
      {number("Use a shared total", amount, setAmount, min, max)}
    </>
  );
  const limit = summonLimit(key, rank);
  const wall = barrier(key, rank);
  const ward = protection(key, rank, +strength);
  const song = grade && composition(key, grade);
  if (key === "raise dead" || dead) {
    const allowed = rank * 2 + 1;
    if (incoming) {
      const eligible =
        !s.hp &&
        s.build.level <= allowed &&
        !underRevival(s) &&
        s.air?.rounds !== 0;
      if (eligible && apply) {
        pending = dead && (total === undefined || total < 50 || total > 120);
        if (!pending) {
          if (dead && !amount)
            ops.push(...dice.ops("Revival · shared healing"));
          ops.push({
            kind: "raiseDead",
            rank,
            revival: dead ? total : undefined,
          });
          detail = dead
            ? total + " temporary HP · no healing"
            : "Return at 1 HP";
        }
      }
      controls = (
        <>
          <small>
            Level {allowed} or lower. Confirm death within 3 days, an intact
            body and a willing soul. The target loses daily resources and takes
            Clumsy, Drained and Enfeebled 2 for a week.
          </small>
          {eligible ? (
            checkbox("The GM confirms this character can return to life")
          ) : (
            <small>
              Requires an eligible dead target at 0 HP with access to air.
            </small>
          )}
          {dead && apply && eligible && roll("Shared Revival roll", 50, 120)}
        </>
      );
    } else if (dead) {
      pending = total !== undefined && (total < 50 || total > 120);
      if (total !== undefined) {
        detail = total + " temporary HP for eligible dead targets";
        if (!amount) ops.push(...dice.ops("Revival · shared healing"));
      }
      controls = roll("Shared Revival roll", 50, 120);
    } else {
      if (level) detail = raiseCost(rank, +level) + " gp in gems on success";
      controls = (
        <>
          {number("Dead target level", level, setLevel, -1, allowed)}
          <small>
            Maximum level {allowed}. The gems are kept if the soul declines or
            the GM rules out a return.
          </small>
        </>
      );
    }
  } else if (shatter) {
    const items = incoming
      ? s.items.flatMap((x, i) => {
          const stats = durability(x);
          return x.grip === "dropped" && stats?.hp
            ? [{ name: x.label, i, stats }]
            : [];
        })
      : [];
    const target = items.find((x) => x.i === item);
    const hardness = target?.stats.hardness ?? (hp ? +hp : undefined);
    pending =
      (!!target && total === undefined) ||
      (total !== undefined && (total < rank || total > rank * 10));
    if (total !== undefined) {
      if (!amount) ops.push(...dice.ops("Shatter · sonic"));
      if (hardness !== undefined) {
        const damage = shatterDamage(rank, hardness, total);
        detail = damage + " sonic damage after Hardness";
        if (target && damage)
          ops.push({ kind: "itemHP", index: item, delta: -damage });
      } else detail = total + " sonic damage before Hardness";
    }
    controls = (
      <>
        <small>
          Target an unattended object. Ignore Hardness up to {rank * 2}.
        </small>
        {!!items.length && (
          <label>
            Unattended object
            <Select value={item} onChange={(e) => choose(+e.target.value)}>
              <option value={-1}>Other object</option>
              {items.map((t) => (
                <option key={t.i} value={t.i}>
                  {t.name} · {t.stats.hp} HP
                </option>
              ))}
            </Select>
          </label>
        )}
        {target ? (
          <small>Hardness {hardness}</small>
        ) : (
          number("Object Hardness", hp, setHP)
        )}
        {roll("Object damage", rank, rank * 10)}
      </>
    );
  } else if (limit !== undefined) {
    if (level) detail = "Summoned level " + level;
    controls = (
      <>
        <small>
          Maximum level {limit}. The summoned minion gets two actions on arrival
          and on subsequent turns when you Sustain. Confirm its traits and
          available space.
        </small>
        {number("Summoned creature level", level, setLevel, -1, limit)}
      </>
    );
  } else if (wall) {
    const before = hp ? +hp : wall.hp;
    if (amount) {
      const loss = Math.max(0, +amount - wall.hardness);
      detail =
        Math.max(0, before - loss) +
        " HP left" +
        (key === "protector tree"
          ? " · ally takes " + Math.max(0, loss - before)
          : "");
    }
    controls = (
      <>
        <small>
          AC 10 · Hardness {wall.hardness} · {wall.hp} HP per {wall.unit}.{" "}
          {wall.extra}
        </small>
        <details className="adjust">
          <summary>Resolve a hit</summary>
          <div>
            {number("Remaining object HP", hp, setHP, 0, wall.hp)}
            {number("Damage before Hardness", amount, setAmount)}
          </div>
        </details>
      </>
    );
  } else if (ward || key === "champion's sacrifice") {
    const redirect = !ward || ward.redirect;
    const needsStr = key === "enduring might";
    const known = !needsStr || strength !== "";
    if (amount && known) {
      const reduced = Math.min(+amount, ward?.amount ?? +amount);
      detail =
        +amount -
        reduced +
        " remaining · " +
        reduced +
        (redirect ? " redirected" : " resisted");
      if (apply && redirect && !incoming && reduced)
        ops.push({ kind: "damage", amount: reduced });
    }
    controls = (
      <>
        {needsStr &&
          number("Caster Strength modifier", strength, setStr, -5, 10)}
        {ward && known && (
          <small>
            {ward.redirect ? "Redirect up to " : "Resistance "}
            {ward.amount} against {ward.against}.
          </small>
        )}
        {number(
          redirect
            ? "Damage after ally’s defenses"
            : "Damage before resistance",
          amount,
          setAmount,
        )}
        {redirect &&
          !incoming &&
          amount &&
          checkbox("Take the redirected damage without applying my defenses")}
      </>
    );
  } else if (key === "create food") {
    detail =
      foodServings(rank, size) + " full " + size + " servings for one day";
    controls = (
      <label>
        Creature size
        <Select
          value={size}
          onChange={(e) => setSize(e.target.value as keyof typeof consumption)}
        >
          {Object.keys(consumption).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </Select>
      </label>
    );
  } else if (key === "fatal aria") {
    const l = incoming ? String(s.build.level) : level;
    const h = incoming ? String(s.hp) : hp;
    if (l && (+l !== 17 || h)) detail = fatalAria(+l, +h);
    controls = (
      <>
        {!incoming && number("Target level", level, setLevel, -1, 30)}
        {!incoming && +l === 17 && number("Current HP", hp, setHP)}
        <small>
          Confirm death and immunities with the GM. At level 18 or higher,
          reaching 0 HP from this damage also kills the target.
        </small>
      </>
    );
  } else if (key === "community restoration") {
    const available = 2 * +level;
    const gain = incoming ? +amount : available;
    pending = !!level && incoming && (!gain || gain > available);
    if (level) {
      detail =
        available +
        " temporary HP to caster and " +
        available +
        " to divide among allies";
      if (gain && (gain > s.temp || apply) && !pending) {
        ops.push(
          {
            kind: "condition",
            label: "Community Restoration",
            value: 1,
            seconds: 60,
          },
          { kind: "temp", amount: gain, source: "Community Restoration" },
        );
      }
    }
    controls = (
      <>
        {number("Triggering wizard spell rank", level, setLevel, 1, 10)}
        {level &&
          incoming &&
          number(
            "Temporary HP allocated to me",
            amount,
            setAmount,
            1,
            available,
          )}
        {gain > 0 &&
          gain <= s.temp &&
          checkbox("Replace my existing temporary HP")}
      </>
    );
  } else if (chance || key === "interplanar teleport") {
    if (dice.value) {
      detail = chance
        ? "Use d20 face " + Math.max(...dice.value.faces)
        : dice.value.total * 25 + " miles from the previous location";
      if (chance) {
        for (const face of dice.value.faces)
          ops.push({
            kind: "dice",
            label: "Compare d20s",
            formula: "1d20",
            faces: [face],
          });
      } else ops.push(...dice.ops("Planar arrival"));
    }
    controls = (
      <>
        {chance ? (
          <div className="row">
            <button type="button" onClick={dice.generate}>
              Roll two d20s
            </button>
            {dice.value && <b>{dice.value.faces.join(" and ")}</b>}
          </div>
        ) : (
          <Dice
            dice={dice}
            preset
            title="Distance from the previous location"
          />
        )}
        <small>
          {chance
            ? "Apply each relevant modifier separately. Resolve secret checks with the GM."
            : "If all travelers are new to the plane, the GM picks a random location."}
        </small>
      </>
    );
  } else if (key === "augury") {
    if (level) detail = "GM’s prediction · " + level;
    controls = (
      <label>
        Proposed course within 30 minutes
        <Select value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">Await the GM’s secret check</option>
          {["Good", "Bad", "Mixed", "Nothing"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
      </label>
    );
  } else if (key === "read omens" || key === "read fate") {
    detail = level;
    controls = (
      <label>
        {key === "read omens" ? "Omen for the coming week" : "Word from the GM"}
        <input
          value={level}
          maxLength={140}
          onChange={(e) => setLevel(e.target.value)}
        />
      </label>
    );
  } else if (key === "hypercognition") {
    if (level) detail = level + " Recall Knowledge actions";
    controls = number("Recall Knowledge actions", level, setLevel, 1, 6);
  } else if (key === "manifestation") {
    controls = (
      <>
        {checkbox("Duplicate a spell from the same tradition")}
        {number(
          "Rank of the duplicated spell",
          level,
          setLevel,
          1,
          apply ? 9 : 7,
        )}
        <small>
          Confirm access to the spell and resolve its effects separately.
        </small>
      </>
    );
    if (level) detail = "Duplicate rank " + level;
  } else if (key === "arcane countermeasure") {
    if (level && amount)
      detail =
        "Effective rank " +
        Math.max(+amount, +level - 1) +
        " · +2 status to defenses and checks against the spell";
    controls = (
      <>
        {number("Triggering spell rank", level, setLevel, 1, 10)}
        {number("Minimum spell rank", amount, setAmount, 1, +level || 10)}
      </>
    );
  } else if (key === "cleanse cuisine") {
    detail =
      1 +
      Math.floor((rank - 1) / 2) +
      " cubic feet of contiguous food and drink";
  } else if (key === "spectral advance") {
    detail = actions === 2 ? "Stride or Fly twice" : "Stride or Fly once";
  } else if (key === "illusory creature" && variant !== "Image Strike") {
    detail =
      "Maximum size " +
      (rank >= 4 ? "Gargantuan" : rank === 3 ? "Huge" : "Large");
  } else if (song) {
    detail =
      (song.bonus
        ? "Status bonus +" + song.bonus
        : "Duration " + song.rounds + " rounds") +
      (song.refund ? " · keep the Focus Point" : "");
  }
  const duration =
    !incoming &&
    !sustained.has(key) &&
    key !== "laughing fit" &&
    key !== "telekinetic hand"
      ? casterDuration(key, rank, variant)
      : undefined;
  const name = bySpellName.get(key)?.label;
  const reminder = "Sustaining " + name;
  if (duration && apply && !active(s, reminder))
    ops.push({
      kind: "condition",
      label: reminder,
      value: 1,
      seconds: duration,
      sustain: s.turn ? true : undefined,
    });
  const targets =
    summary &&
    (measured || counted ? (
      <details className="adjust">
        <summary>{summary} · Check limits</summary>
        <div>
          {measured &&
            number(
              limits.miles
                ? "Distance in miles"
                : limits.area
                  ? "Distance to origin in feet"
                  : "Distance in feet",
              distance,
              enterDistance,
            )}
          {counted &&
            number(
              limits.additional ? "Additional targets" : "Number of targets",
              count,
              enterCount,
              limits.additional ? 0 : 1,
            )}
          {errors.length > 0 && (
            <>
              <b>{errors.join(" · ")}</b>
              <label className="row">
                <input
                  type="checkbox"
                  checked={override}
                  onChange={(e) => adjust(e.target.checked)}
                />
                The GM confirmed a different limit
              </label>
            </>
          )}
        </div>
      </details>
    ) : (
      <small>{summary}</small>
    ));
  const log = [
    detail,
    measured && distance && distance + (limits.miles ? " mi" : " ft"),
    counted &&
      count &&
      count +
        (limits.additional
          ? " additional targets"
          : +count === 1
            ? " target"
            : " targets"),
    errors.length > 0 && override && "GM adjusted limits",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    count:
      counted &&
      Number.isInteger(+count) &&
      +count > 1 &&
      +count <= (limits.targets ?? 1)
        ? +count
        : 1,
    detail: log,
    pending: pending || (errors.length > 0 && !override),
    ops,
    controls: (
      <>
        {targets}
        {controls}
        {detail && <b>{detail}</b>}
        {duration && checkbox("Track Sustain for " + name + " on my sheet")}
      </>
    ),
  };
}
