import { test } from "node:test";
import assert from "node:assert/strict";
import {
  afflictionGuides,
  sourceFor,
} from "../packages/content/affliction-guides.ts";
import { act, stats } from "../packages/domain/engine.ts";
import { frame, type Op, type State } from "../packages/domain/model.ts";
import { active } from "../packages/domain/health.ts";
import { rollRange } from "../packages/domain/dice.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { conditions } from "../packages/content/play.ts";
import { Store, validateBackup } from "../packages/storage/store.ts";
const apply = (s: State, ...ops: Op[]) => act(s, ops).state;
const save = (
  id: number,
  grade: Extract<Op, { kind: "affliction" }>["grade"],
  hits?: number[],
  exposure = true,
): Op => ({
  kind: "affliction",
  source: sourceFor(afflictionGuides.get(id)!),
  grade,
  exposure,
  hits,
});
const advance = (seconds: number): Op => ({ kind: "advance", seconds });
const end = (label: string): Op => ({ kind: "endAffliction", label });

test("All GM Core disease and Player Core 2 poison presets have reachable, typed stages and allow an initial success", () => {
  assert.equal(afflictionGuides.size, 60);
  for (const [id, g] of afflictionGuides) {
    const source = sourceFor(g);
    assert.equal(source.maxStage, g.stages.length);
    assert.match(
      g.url,
      new RegExp("ID=" + (source.type === "Curse" ? id - 100 : id) + "$"),
    );
    assert.equal(apply(sample, save(id, "Success")).afflictions, undefined);
    for (const stage of g.stages) {
      for (const { formula } of stage.damage)
        assert.ok(rollRange(formula).min > 0);
      for (const label of Object.keys(stage.effects))
        assert.ok(conditions.has(label), label);
    }
  }
});
test("Poison stages apply damage with defenses once, retain other sources and expire without a final extra save", () => {
  const s = structuredClone(sample);
  s.profile = { ...s.profile, resistances: "poison 2" };
  const start = apply(
    s,
    { kind: "condition", label: "Enfeebled", value: 1, seconds: 0 },
    save(3335, "Critical failure", [8]),
  );
  assert.equal(start.hp, s.hp - 6);
  assert.equal(start.afflictions![0].due, s.time + 6);
  assert.equal(start.afflictions![0].expires, s.time + 36);
  assert.throws(() => apply(start, save(3335, "Failure", [12], false)), /due/);
  const high = apply(start, advance(6), save(3335, "Failure", [12], false));
  assert.equal(high.hp, start.hp - 10);
  assert.equal(active(high, "Enfeebled")!.value, 2);
  const repeat = apply(high, save(3335, "Failure", [3]));
  assert.equal(repeat.afflictions![0].expires, s.time + 36);
  assert.equal(repeat.hp, high.hp - 1);
  const clean = apply(repeat, end("Giant Scorpion Venom"));
  assert.equal(active(clean, "Enfeebled")!.value, 1);
  const adder = apply(
    sample,
    save(3324, "Failure", [4]),
    advance(6),
    save(3324, "Failure", [6], false),
    advance(6),
    save(3324, "Failure", [8], false),
    advance(6),
  );
  assert.equal(adder.afflictions, undefined);
  assert.equal(adder.hp, sample.hp - 18);
});
test("Delayed exposure preserves the original onset and duration, resolves damage once and survives store replay and undo", () => {
  const store = new Store(":memory:");
  try {
    const { id } = store.create(sample, "");
    const commit = (ops: Op[]) =>
      store.execute(store.preview(id, store.view(id).revision, ops, "ui").id)
        .state;
    const a = commit([
      save(3322, "Failure"),
      advance(120),
      save(3322, "Failure"),
    ]);
    assert.equal(a.afflictions![0].onset, a.time + 480);
    assert.equal(a.afflictions![0].expires, a.time + 780);
    assert.equal(active(a, "Sickened"), undefined);
    assert.throws(() => apply(a, advance(500)), /Arsenic/);
    const ready = commit([advance(480)]);
    assert.equal(ready.afflictions![0].pending, true);
    const roll: Op = { kind: "symptoms", label: "Arsenic", hits: [4] };
    const hit = commit([roll]);
    assert.equal(hit.hp, a.hp - 4);
    assert.equal(active(hit, "Sickened")!.value, 2);
    assert.throws(() => apply(hit, roll), /pending/);
    assert.deepEqual(
      validateBackup(store.backup(id)).events.at(-1)?.state,
      hit,
    );
    assert.deepEqual(
      store.reverse(id, store.view(id).revision, "undo", "undo").state,
      ready,
    );
  } finally {
    store.close();
  }
});
test("Disease onset, Speed, fatigue, independent conditions, cure and stage reduction use the sheet clock", () => {
  const s = apply(sample, save(26, "Critical failure"));
  assert.equal(stats(s, "Speed").total, 30);
  const symptoms = apply(s, advance(86400));
  assert.equal(stats(symptoms, "Speed").total, 25);
  assert.equal(stats(symptoms, "Reflex").total, 12);
  const lower = apply(symptoms, { kind: "cleanse", label: "Bog Rot" });
  assert.equal(stats(lower, "Speed").total, 30);
  assert.equal(stats(lower, "Reflex").total, 12);
  const clean = apply(
    lower,
    advance(86400),
    save(26, "Success", undefined, false),
  );
  assert.equal(stats(clean, "Reflex").total, 13);
  assert.equal(clean.afflictions, undefined);
  const pl = apply(sample, save(31, "Failure"), advance(86400));
  assert.ok(active(pl, "Fatigued"));
  assert.ok(
    active(
      apply(pl, {
        kind: "longRest",
        advance: false,
        prepare: false,
        poorRest: false,
        healing: 0,
      }),
      "Fatigued",
    ),
  );
});
test("Independent sources of the same condition keep distinct timers and reduce together at turn end", () => {
  const s = apply(
    sample,
    { kind: "mode", mode: "Encounter" },
    {
      kind: "condition",
      label: "Frightened",
      origin: "Aura",
      value: 2,
      seconds: 0,
    },
    {
      kind: "condition",
      label: "Frightened",
      origin: "Spell",
      value: 3,
      seconds: 6,
    },
  );
  assert.equal(stats(s, "AC").total, 20);
  assert.equal(active(s, "Frightened")!.value, 3);
  const later = apply(s, { kind: "nextTurn" });
  assert.equal(active(later, "Frightened")?.value, 1);
  assert.equal(
    apply(later, {
      kind: "condition",
      label: "Frightened",
      origin: "Aura",
      value: 0,
      seconds: 0,
    }).effects.length,
    0,
  );
  assert.throws(
    () => frame.parse({ ...s, effects: [...s.effects, s.effects[0]] }),
    /Duplicate/,
  );
});

test("Restricted HP is distinct from maximum HP and limits magic, automatic healing, rests and additional Wounded", () => {
  const fever = apply(sample, save(37, "Failure", [8]));
  const harmed = apply(fever, { kind: "damage", amount: 4 });
  assert.equal(apply(harmed, { kind: "heal", amount: 12 }).hp, 40);
  assert.equal(
    apply(harmed, {
      kind: "longRest",
      advance: false,
      prepare: false,
      poorRest: false,
      healing: 10,
    }).hp,
    40,
  );
  assert.equal(
    apply(
      harmed,
      { kind: "mode", mode: "Encounter" },
      { kind: "condition", label: "Fast Healing", seconds: 0, value: 12 },
      { kind: "nextTurn" },
    ).hp,
    40,
  );
  assert.equal(
    apply(fever, end("Nightmare Fever"), { kind: "heal", amount: 12 }).hp,
    48,
  );
  const second = apply(sample, save(32, "Critical failure"), advance(86400), {
    kind: "symptoms",
    label: "Scarlet Leprosy",
    hits: [4],
  });
  const down = apply(
    second,
    { kind: "damage", amount: 44 },
    { kind: "heal", amount: 2 },
  );
  assert.equal(active(down, "Wounded")?.value, 2);
  const third = apply(second, advance(86400), save(32, "Failure", [6], false));
  assert.throws(() => apply(third, { kind: "heal", amount: 1 }), /heal/i);
  const cold = apply(
    sample,
    save(33, "Critical failure"),
    advance(86400),
    { kind: "damage", amount: 10, types: ["cold"] },
    { kind: "damage", amount: 2 },
    { kind: "heal", amount: 12 },
  );
  assert.equal(cold.hp, 38);
});
test("Each listed stage applies with its dice, effects and timing, and can be removed", () => {
  for (const [id, g] of afflictionGuides) {
    let s = structuredClone(sample);
    for (const [i, t] of g.stages.entries()) {
      if (i && sourceFor(g).type === "Curse") s = structuredClone(sample);
      const hits = t.damage.map((d) => rollRange(d.formula).min);
      const hours = id === 3340 && i === 3 ? 2 : undefined;
      s = apply(s, {
        kind: "affliction",
        source: sourceFor(g),
        grade:
          i && sourceFor(g).type === "Curse" ? "Critical failure" : "Failure",
        exposure: i === 0 || sourceFor(g).type === "Curse",
        early: true,
        hits,
        hours,
      });
      if (!i && g.onset) s = apply(s, advance(g.onset));
      if (s.afflictions?.[0].pending)
        s = apply(s, { kind: "symptoms", label: g.name, hits, hours });
      const a = s.afflictions![0];
      if (a.triggers)
        s = apply(s, {
          kind: "afflictionTrigger",
          label: g.name,
          grade: "Success",
        });
      assert.equal(a.stage, i + 1, g.name);
      assert.equal(
        a.due,
        t.interval ? s.time + (hours ? hours * 3600 : t.interval) : undefined,
        g.name,
      );
      for (const [label, v] of Object.entries(t.effects))
        assert.ok((active(s, label)?.value ?? 0) >= v, g.name + " " + label);
      assert.ok(!apply(s, end(g.name)).effects.some((e) => e.stageBound));
    }
  }
});

test("Blinded and Deafened affect different senses, including temporary immunities and precise sense alternatives", async () => {
  const { mitigation } = await import("../packages/domain/damage.ts");
  const { unavailable } = await import("../packages/domain/turn.ts");
  const { targetVisibility, visibilityDC } =
    await import("../packages/domain/senses.ts");
  const condition = (label: string): Op => ({
    kind: "condition",
    label,
    value: 1,
    seconds: 0,
  });
  const dazzled = apply(sample, condition("Dazzled"));
  const blind = apply(dazzled, condition("Blinded"));
  const both = apply(blind, condition("Deafened"));
  assert.equal(
    stats(both, "Perception").total,
    stats(sample, "Perception").total! - 4,
  );
  assert.equal(mitigation(both, "mental", "visual").immune, "visual");
  assert.equal(mitigation(both, "mental", "auditory").immune, "auditory");
  assert.equal(targetVisibility(dazzled), "Concealed");
  assert.equal(targetVisibility(blind), "Hidden");
  assert.equal(visibilityDC(sample, "Hidden"), 11);
  assert.equal(visibilityDC(sample, "Concealed"), 5);
  assert.equal(visibilityDC(sample, "Hidden", true), 0);
  assert.equal(visibilityDC(sample, "Hidden", false, true), 11);
  assert.equal(visibilityDC(sample, "Concealed", false, true), 0);
  blind.profile = { senses: "Tremorsense (precise)" };
  assert.equal(
    stats(blind, "Perception").total,
    stats(sample, "Perception").total,
  );
  assert.equal(targetVisibility(blind), "Observed");
  assert.match(
    unavailable(apply(sample, condition("Paralyzed")), 1, "Strike"),
    /Paralyzed/,
  );
  assert.equal(
    unavailable(apply(sample, condition("Paralyzed")), 1, "Recall Knowledge"),
    "",
  );
  assert.match(
    unavailable(apply(sample, condition("Immobilized")), 1, "Stride"),
    /Immobilized/,
  );
  assert.match(
    unavailable(
      apply(sample, save(27, "Failure"), advance(172800)),
      1,
      "Retch",
    ),
    /Scarlet/,
  );
});
test("Stable unconscious recovery requires time or GM confirmation and does not bypass dying, suffocation or massive damage", () => {
  const down = apply(sample, {
    kind: "damage",
    amount: 48,
    impact: "nonlethal",
  });
  const awake = apply(down, { kind: "wake", minutes: 10 });
  assert.equal(awake.time, down.time + 600);
  assert.equal(awake.hp, 1);
  assert.ok(!active(awake, "Unconscious"));
  assert.ok(active(awake, "Prone"));
  assert.equal(apply(down, { kind: "wake" }).time, down.time);
  assert.throws(() => apply(down, { kind: "wake", minutes: 9 }));
  for (const amount of [48, 96])
    assert.throws(
      () => apply(sample, { kind: "damage", amount }, { kind: "wake" }),
      /recovery/i,
    );
  assert.throws(() => apply(sample, { kind: "wake" }), /recovery/i);
  const sleeping = apply(
    { ...sample, hp: 30 },
    { kind: "condition", label: "Unconscious", value: 1, seconds: 0 },
  );
  assert.ok(
    !active(apply(sleeping, { kind: "heal", amount: 1 }), "Unconscious"),
  );
  assert.ok(
    !active(apply(sleeping, { kind: "damage", amount: 1 }), "Unconscious"),
  );
  assert.ok(
    active(
      apply(
        sample,
        save(3340, "Critical failure"),
        advance(60),
        save(3340, "Failure", undefined, false),
        { kind: "damage", amount: 3 },
      ),
      "Unconscious",
    ),
  );
});

test("Brain Worms and Nightmare Fever queue an independent Will save for each qualifying damage event", () => {
  const blame = "Brain Worms";
  const other = {
    kind: "condition" as const,
    label: "Confused",
    value: 1,
    seconds: 0,
  };
  const worms = apply(
    sample,
    save(38, "Critical failure"),
    advance(86400),
    other,
  );
  const hurt = apply(
    worms,
    { kind: "damage", amount: 3 },
    { kind: "damage", amount: 1 },
  );
  const trigger: Op = {
    kind: "afflictionTrigger",
    label: blame,
    grade: "Failure",
  };
  assert.equal(hurt.afflictions![0].triggers, 2);
  assert.throws(() => apply(hurt, advance(6)), /Will/);
  const confused = apply(hurt, trigger, { ...trigger, grade: "Success" });
  assert.equal(
    confused.effects.filter((e) => e.label === "Confused").length,
    2,
  );
  assert.throws(() => apply(confused, trigger), /pending/i);
  assert.equal(
    apply(confused, advance(6)).effects.filter((e) => e.label === "Confused")
      .length,
    1,
  );
  const high = apply(
    confused,
    advance(86400),
    save(38, "Failure", undefined, false),
    { kind: "damage", amount: 1 },
    trigger,
  );
  assert.equal(
    high.effects.find((e) => e.origin === blame && e.label === "Confused")
      ?.until,
    high.time + 60,
  );
  const fever = apply(
    sample,
    save(37, "Critical failure", [5]),
    advance(86400),
    save(37, "Failure", [4], false),
    { kind: "damage", amount: 2, types: ["fire"] },
  );
  assert.equal(fever.afflictions![0].triggers, 1);
  const afraid = apply(fever, { ...trigger, label: "Nightmare Fever" });
  assert.equal(active(afraid, "Frightened")?.value, 2);
  const last = apply(afraid, advance(86400), save(37, "Failure", [7], false), {
    ...trigger,
    label: "Nightmare Fever",
  });
  assert.equal(active(last, "Paralyzed")?.until, last.time + 6);
});
test("Exposure and stage effects respect immunities and cannot overwrite ordinary named sources", () => {
  const immune = { ...sample, profile: { immunities: "poison, disease" } };
  assert.equal(
    apply(immune, save(3335, "Failure", [9])).afflictions,
    undefined,
  );
  assert.equal(apply(immune, save(38, "Failure")).afflictions, undefined);
  const protectedState = apply(
    { ...sample, profile: { immunities: "enfeebled" } },
    save(3335, "Failure", [9]),
  );
  assert.equal(active(protectedState, "Enfeebled"), undefined);
  const source = apply(sample, save(3335, "Failure", [6]));
  assert.throws(
    () =>
      apply(source, {
        kind: "condition",
        origin: "Giant Scorpion Venom",
        label: "Enfeebled",
        value: 0,
        seconds: 0,
      }),
    /affliction/,
  );
  assert.throws(
    () =>
      apply(source, {
        kind: "condition",
        origin: "X",
        label: "dying",
        value: 1,
        seconds: 0,
      }),
    /main sheet/,
  );
  assert.throws(
    () => frame.parse({ ...source, afflictions: undefined }),
    /affliction/,
  );
  assert.throws(
    () =>
      frame.parse({
        ...source,
        afflictions: [{ ...source.afflictions![0], dc: 999 }],
      }),
    /profile/,
  );
});

test("Curse of Nightmares changes long rests to 12 hours and permits preparations without recovery", () => {
  const cursed = apply({ ...sample, hp: 19 }, save(115, "Failure"), {
    kind: "condition",
    label: "Drained",
    value: 1,
    seconds: 0,
  });
  const rest = apply(cursed, {
    kind: "longRest",
    advance: true,
    prepare: true,
    poorRest: false,
    healing: 22,
  });
  assert.equal(rest.hp, cursed.hp);
  assert.equal(rest.time, cursed.time + 13 * 3600);
  assert.equal(rest.lastPrep, rest.time - 3600);
  assert.ok(active(rest, "Drained"));
  assert.throws(() => apply(cursed, { kind: "longTermRest" }), /Nightmares/);
  const cured = apply(rest, end("Curse of Nightmares"), {
    kind: "longRest",
    advance: false,
    prepare: false,
    poorRest: false,
    healing: 22,
  });
  assert.equal(cured.hp, cursed.hp + 22);
  assert.equal(active(cured, "Drained"), undefined);
});
test("Curse of Slumber reacts to damage and distinguishes a one-round failure from indefinite sleep", () => {
  const brief = apply(sample, save(123, "Failure"));
  assert.ok(active(brief, "Unconscious"));
  assert.equal(active(apply(brief, advance(6)), "Unconscious"), undefined);
  const lasting = apply(sample, save(123, "Critical failure"), advance(600), {
    kind: "damage",
    amount: 4,
  });
  assert.equal(lasting.afflictions![0].due, lasting.time);
  assert.ok(active(lasting, "Unconscious"));
  assert.equal(
    active(
      apply(lasting, save(123, "Success", undefined, false)),
      "Unconscious",
    ),
    undefined,
  );
});
test("Weekly and daily curse intervals, cursed areas and re-exposure follow the curse entry", () => {
  const thirst = apply(
    sample,
    save(126, "Failure"),
    advance(86400),
    save(126, "Success", undefined, false),
  );
  assert.equal(thirst.afflictions, undefined);
  const hungry = apply(sample, save(119, "Failure"));
  assert.equal(hungry.afflictions![0].due, hungry.time + 7 * 86400);
  assert.throws(() => apply(hungry, save(119, "Failure")), /Repeat/);
  const doomed = apply(sample, save(124, "Critical failure"));
  assert.equal(active(doomed, "Doomed")?.value, 2);
  assert.equal(
    active(apply(doomed, end("Reviling Earth")), "Doomed"),
    undefined,
  );
});
test("Profile lookups and ingested poison traits feed heritage benefits, and invalid damage never commits", async () => {
  const { guideNamed } =
    await import("../packages/content/affliction-guides.ts");
  const { incomingCheck } = await import("../packages/domain/play.ts");
  const { rangerSample } = await import("../packages/test-fixtures/ranger.ts");
  const s = rangerSample();
  s.progress!.heritage = "Irongut Goblin";
  assert.equal(guideNamed(" KING’S SLEEP ")?.id, 3338);
  assert.match(guideNamed("Arsenic")!.traits, /ingested/);
  assert.match(guideNamed("Cave Worm Venom")!.traits, /injury/);
  assert.match(guideNamed("Nettleweed Residue")!.traits, /contact/);
  assert.match(guideNamed("Mindfog Mist")!.traits, /inhaled/);
  assert.match(
    incomingCheck(
      s,
      "Fortitude",
      "Poison, " + guideNamed("Arsenic")!.traits,
      "",
    ).explanation,
    /Irongut/,
  );
  assert.throws(() => apply(sample, save(3335, "Failure", [999])), /2d6/);
  const split = apply(sample, save(3342, "Failure"));
  assert.throws(
    () => apply(split, { kind: "symptoms", label: "Nethershade", hits: [3] }),
    /poison/,
  );
  assert.throws(() => apply(split, save(3342, "Failure")), /pending/);
  assert.throws(() => apply(split, advance(5)), /stage/);
});

test("Theft of Thought reduces one selected trained skill only, while initiative can trigger Sellsword’s Folly", async () => {
  const { skillCheck } = await import("../packages/domain/engine.ts");
  const { rangerSample } = await import("../packages/test-fixtures/ranger.ts");
  const s = rangerSample();
  s.progress!.skills.Athletics = 2;
  s.progress!.skills.Arcana = 1;
  const check = (label: string): Op => ({
    kind: "check",
    label,
    modifier: 3,
    dc: null,
    face: 12,
  });
  const cursed = apply(s, save(116, "Failure"), save(122, "Failure"));
  const original = skillCheck(s, "Athletics")!.total;
  assert.equal(skillCheck(cursed, "Athletics")!.total, original - 2);
  const rolled = apply(
    cursed,
    check("Athletics"),
    check("Arcana"),
    check("Initiative · Perception"),
  );
  assert.equal(skillCheck(rolled, "Athletics")!.total, original - 2);
  assert.equal(
    skillCheck(rolled, "Arcana")!.total,
    skillCheck(s, "Arcana")!.total,
  );
  assert.equal(rolled.progress!.skills.Athletics, 2);
  const confused = apply(rolled, {
    kind: "afflictionTrigger",
    label: "Sellsword's Folly",
    grade: "Failure",
  });
  assert.equal(active(confused, "Confused")?.until, confused.time + 6);
  assert.equal(
    skillCheck(apply(confused, end("Theft of Thought")), "Athletics")!.total,
    original,
  );
});
test("Damage from a damaged ward or broken promise uses defenses, and the HP stay locked until cured", () => {
  const s = { ...sample, profile: { resistances: "fire 3, slashing 2" } };
  const ward = apply(s, {
    kind: "affliction",
    source: sourceFor(afflictionGuides.get(120)!),
    grade: "Failure",
    exposure: true,
    hits: [12],
    damageType: "fire",
  });
  assert.equal(ward.hp, s.hp - 9);
  const vow = apply(ward, save(121, "Failure"), {
    kind: "breakPromise",
    amount: 13,
  });
  assert.equal(vow.hp, s.hp - 20);
  assert.throws(() => apply(vow, { kind: "heal", amount: 1 }), /heal/i);
  const free = apply(vow, end("Wizard's Ward"), { kind: "heal", amount: 30 });
  assert.equal(free.hp, s.hp - 11);
  assert.throws(() => apply(s, { kind: "breakPromise", amount: 9 }), /Oath/);
});

test("King's Sleep accumulates failed exposures during onset and blocks recovery of that Drained source until cured", () => {
  const poisoned = apply(
    sample,
    save(3338, "Failure"),
    save(3338, "Failure"),
    advance(86400),
  );
  assert.equal(active(poisoned, "Drained")?.value, 2);
  const more = apply(poisoned, save(3338, "Failure"));
  assert.equal(active(more, "Drained")?.value, 4);
  assert.throws(
    () =>
      apply(more, {
        kind: "condition",
        origin: "King's Sleep",
        label: "Drained",
        value: 0,
        seconds: 0,
      }),
    /King/,
  );
  const night: Op = {
    kind: "longRest",
    advance: false,
    prepare: false,
    poorRest: false,
    healing: 0,
  };
  assert.equal(active(apply(more, night), "Drained")?.value, 4);
  assert.equal(
    active(apply(more, end("King's Sleep"), night), "Drained")?.value,
    3,
  );
});
test("Visibility flat checks are binary, cannot receive modifiers and use Blind-Fight when present", async () => {
  const { visibilityDC } = await import("../packages/domain/senses.ts");
  const { rangerSample } = await import("../packages/test-fixtures/ranger.ts");
  const s = rangerSample();
  s.progress!.feats.push({ label: "Blind-Fight", kind: "Class", level: 1 });
  assert.equal(visibilityDC(s, "Hidden"), 5);
  assert.equal(visibilityDC(s, "Concealed"), 0);
  const flat: Op = {
    kind: "check",
    label: "Hidden",
    flat: true,
    modifier: 0,
    face: 1,
    dc: 11,
  };
  assert.throws(() => apply(s, { ...flat, modifier: 1 }), /unmodified/);
  for (const face of [1, 20]) {
    const result = act(s, [{ ...flat, face }]);
    assert.doesNotMatch(JSON.stringify(result.changes), /Critical/);
    assert.match(
      JSON.stringify(result.changes),
      face === 1 ? /Failure/ : /Success/,
    );
  }
});

test("Repeated symptoms extend their own timer, switch to the next stage and stop when immune or cured", () => {
  const wound: Op = { kind: "damage", amount: 1 };
  const fail: Op = {
    kind: "afflictionTrigger",
    label: "Brain Worms",
    grade: "Failure",
  };
  const delayed = apply(sample, save(38, "Critical failure"), wound);
  assert.equal(delayed.afflictions![0].triggers, undefined);
  const third = apply(
    delayed,
    advance(86400),
    advance(86400),
    save(38, "Failure", undefined, false),
    advance(86375),
  );
  const affected = apply(third, wound);
  assert.throws(
    () => apply(affected, save(38, "Failure", undefined, false)),
    /Will/,
  );
  const protectedState = apply(
    { ...affected, profile: { immunities: "confused" } },
    fail,
  );
  assert.equal(active(protectedState, "Confused"), undefined);
  const repeated = apply(affected, fail, advance(10), wound, fail);
  assert.equal(active(repeated, "Confused")?.until, repeated.time + 60);
  const constant = apply(
    repeated,
    advance(15),
    save(38, "Failure", undefined, false),
  );
  assert.equal(active(constant, "Confused")?.until, null);
  assert.equal(active(constant, "Confused")?.stageBound, true);
  assert.equal(
    active(apply(constant, end("Brain Worms")), "Confused"),
    undefined,
  );
  const nightmare = apply(
    sample,
    save(37, "Critical failure", [4]),
    advance(86400),
    save(37, "Failure", [4], false),
    { kind: "damage", types: ["slashing"], amount: 1 },
  );
  const fear: Op = {
    kind: "afflictionTrigger",
    label: "Nightmare Fever",
    grade: "Failure",
  };
  assert.equal(active(apply(nightmare, fear, fear), "Frightened")?.value, 2);
});
test("Profile integrity, nonstacking cures, timed sleep, variable duration and manual entries", async () => {
  const { sickenedBlocker } = await import("../packages/domain/health.ts");
  const { canRecover } = await import("../packages/domain/knockout.ts");
  const { restSeconds } = await import("../packages/domain/recovery.ts");
  const stage = apply(sample, save(3322, "Failure"));
  const original = sourceFor(afflictionGuides.get(3322)!);
  const { profile, ...custom } = original;
  assert.equal(profile, 3322);
  assert.throws(
    () =>
      apply(stage, {
        kind: "affliction",
        source: custom,
        exposure: false,
        grade: "Failure",
      }),
    /profile/,
  );
  assert.throws(
    () =>
      apply(sample, {
        kind: "affliction",
        source: { ...original, dc: 5 },
        exposure: true,
        grade: "Failure",
      }),
    /listed/,
  );
  assert.throws(
    () =>
      frame.parse({
        ...stage,
        afflictions: [{ ...stage.afflictions![0], triggers: 1 }],
      }),
    /trigger/,
  );
  assert.throws(
    () =>
      frame.parse({
        ...stage,
        afflictions: [{ ...stage.afflictions![0], pending: true }],
      }),
    /pending/,
  );
  assert.equal(
    sickenedBlocker(
      apply(sample, {
        kind: "affliction",
        source: custom,
        exposure: true,
        grade: "Failure",
      }),
    ),
    undefined,
  );
  const asleep = apply(
    sample,
    save(3340, "Critical failure"),
    save(3340, "Critical failure"),
  );
  const pending: Op = { kind: "symptoms", label: "Lethargy Poison", hits: [] };
  assert.throws(() => apply(asleep, pending), /duration/);
  const resolved = apply(asleep, { ...pending, hours: 4 });
  assert.equal(resolved.afflictions?.[0].due, resolved.time + 14400);
  const down = apply(resolved, {
    kind: "damage",
    amount: sample.hp,
    impact: "nonlethal",
  });
  assert.equal(canRecover(down), false);
  const stable = apply(sample, {
    kind: "damage",
    amount: sample.hp,
    impact: "nonlethal",
  });
  const mixed = apply(stable, save(123, "Critical failure"));
  assert.equal(canRecover(mixed), false);
  const night: Op = {
    kind: "longRest",
    advance: true,
    poorRest: false,
    prepare: false,
  };
  assert.equal(restSeconds(night), 28800);
  assert.equal(restSeconds(night, apply(sample, save(115, "Failure"))), 43200);
  assert.equal(restSeconds({ ...night, prepare: true }, sample), 32400);
  assert.equal(
    restSeconds({ kind: "shortRest", advance: true, healing: 0 }),
    600,
  );
  const a = apply(
    sample,
    save(3338, "Failure"),
    advance(86400),
    advance(86400),
    save(3338, "Success", undefined, false),
  );
  assert.equal(active(a, "Drained")?.value, 1);
});

test("Reviled of Nature uses Will on exposure and leaves the animal's later decision to the GM", () => {
  const guide = afflictionGuides.get(127)!;
  assert.equal(guide?.name, "Reviled of Nature");
  assert.equal(guide.dc, 38);
  assert.equal(sourceFor(guide).save, "Will");
  assert.match(guide.stages[0].note!, /animal/i);
  const cursed = apply(sample, save(127, "Failure"), advance(86400));
  assert.equal(cursed.afflictions![0].due, undefined);
  assert.equal(active(cursed, "Confused"), undefined);
  assert.equal(apply(cursed, end(guide.name)).afflictions, undefined);
});

test("Retch can reduce Spider Venom until its next stage, but arsenic disallows the reduction", async () => {
  const { outcomeEffect } = await import("../packages/domain/play.ts");
  const actRetch = (s: State, grade: "Success" | "Critical success") =>
    apply(s, { kind: "condition", ...outcomeEffect(s, "Retch", grade)! });
  const venom = apply(sample, save(3346, "Critical failure", [7]));
  const better = actRetch(venom, "Success");
  assert.equal(active(better, "Sickened")?.value, 1);
  assert.equal(active(better, "Sickened")?.stageBound, true);
  const well = actRetch(better, "Critical success");
  assert.equal(active(well, "Sickened"), undefined);
  assert.equal(active(well, "Clumsy")?.value, 1);
  assert.equal(
    active(
      apply(well, advance(6), save(3346, "Failure", [3], false)),
      "Sickened",
    )?.value,
    3,
  );
  const arsenic = apply(sample, save(3322, "Failure"), advance(600), {
    kind: "symptoms",
    label: "Arsenic",
    hits: [2],
  });
  assert.throws(() => actRetch(arsenic, "Success"), /Arsenic/);
});

test("An unlisted affliction and a delayed poison cannot apply a stage before it exists", async () => {
  const { applyStage, profileOf } =
    await import("../packages/domain/afflictions.ts");
  const s = apply(sample, save(3322, "Failure"));
  const delayed = s.afflictions![0];
  const manual = {
    label: "Table poison",
    save: "Fortitude" as const,
    type: "Poison" as const,
    stage: 1,
    maxStage: 2,
    dc: null,
    virulent: false,
  };
  assert.equal(profileOf(manual), undefined);
  const before = structuredClone(s);
  const unexpected = () =>
    assert.fail("No damage or state changes before onset");
  const warnings: string[] = [];
  for (const a of [manual, delayed])
    applyStage(s, a, unexpected, warnings, unexpected, [2]);
  assert.deepEqual(s, before);
  assert.deepEqual(warnings, []);
});

test("A successful virulent save against King’s Sleep cannot reapply Drained after an immunity ends", () => {
  const s = apply(
    { ...sample, profile: { immunities: "drained" } },
    save(3338, "Failure"),
    advance(86400),
    advance(86400),
  );
  assert.equal(active(s, "Drained"), undefined);
  assert.equal(s.afflictions![0].delayedDrain, undefined);
  const better = apply(
    { ...s, profile: {} },
    save(3338, "Success", undefined, false),
  );
  assert.equal(better.afflictions![0].success, true);
  assert.equal(active(better, "Drained"), undefined);
  const worse = apply(
    better,
    advance(86400),
    save(3338, "Failure", undefined, false),
  );
  assert.equal(active(worse, "Drained")?.value, 1);
});

test("Spider Sting uses the caster's DC, includes the first poison damage once and expires after four rounds", async () => {
  const { stingVenom } = await import("../packages/domain/afflictions.ts");
  assert.equal(stingVenom(sample, "Success", 25), undefined);
  assert.equal(stingVenom(sample, "Critical success", 25), undefined);
  const failure = stingVenom(sample, "Failure", 25)!;
  assert.throws(
    () => apply(sample, { ...failure, hits: [4] }),
    /initial Spider Sting/,
  );
  const initial = apply(
    sample,
    { kind: "damage", amount: 5, types: ["piercing", "poison"] },
    failure,
  );
  assert.equal(initial.hp, sample.hp - 5);
  assert.equal(initial.afflictions![0].dc, 25);
  assert.equal(initial.afflictions![0].due, sample.time + 6);
  assert.equal(initial.afflictions![0].expires, sample.time + 24);
  assert.equal(active(initial, "Enfeebled")?.value, 1);
  const follow = {
    kind: "affliction" as const,
    grade: "Failure" as const,
    exposure: false,
    source: failure.source,
    hits: [3],
  };
  let next = apply(initial, advance(6), follow);
  assert.equal(next.hp, initial.hp - 3);
  assert.equal(active(next, "Enfeebled")?.value, 2);
  assert.throws(
    () =>
      apply(next, advance(6), {
        ...follow,
        source: { ...failure.source, dc: 21 },
      }),
    /existing/,
  );
  next = apply(next, advance(6), follow, advance(6), follow, advance(6));
  assert.equal(next.afflictions, undefined);
  assert.equal(active(next, "Enfeebled"), undefined);
  const critical = apply(sample, stingVenom(sample, "Critical failure", null)!);
  assert.equal(active(critical, "Enfeebled")?.value, 2);
  assert.equal(critical.afflictions![0].dc, null);
  assert.equal(stingVenom(initial, "Failure", 19)!.source.dc, 25);
  assert.equal(sourceFor(afflictionGuides.get(3346)!, 19).dc, 22);
});
