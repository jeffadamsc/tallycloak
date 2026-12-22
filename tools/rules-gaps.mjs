// Every local record stays in the review queue until its individual rules are verified.
import { playReferences } from "../packages/storage/reference.ts";
import { rituals, recipe } from "../packages/content/rituals.ts";
import { sources as campaignSources } from "../packages/domain/campaign-model.ts";
import assert from "node:assert/strict";
import {
  afflictionGuides,
  sourceFor,
} from "../packages/content/affliction-guides.ts";
import { durationText, conditionTitle } from "../packages/content/play.ts";
import { mkdirSync, writeFileSync } from "node:fs";
import { elixirProtection } from "../packages/domain/elixirs.ts";
import { thrownGuide } from "../packages/domain/bombs.ts";
import { featFact, grantedActions } from "../packages/content/feat-facts.ts";
import {
  featActivity,
  featCosts,
  featReminder,
  mythicCost,
} from "../packages/domain/feat-rules.ts";
import { paired } from "../packages/domain/paired.ts";
import { strikeFeats } from "../packages/domain/strike-feats.ts";
import { records } from "../packages/content/catalog.ts";
import {
  featureActions,
  healingDice,
  spellGuide,
} from "../packages/content/guidance.ts";
import {
  spellPersistent,
  spellModes,
} from "../packages/content/spell-guides.ts";
import { spellList } from "../packages/content/spells.ts";
import { degrees, rollRange } from "../packages/domain/dice.ts";
import { batch } from "../packages/domain/model.ts";
import { repeatTiming } from "../packages/domain/repeat-saves.ts";
import { spellLimits } from "../packages/content/spell-limits.ts";
import { summonLimit, barrier } from "../packages/content/spell-resolutions.ts";
import { casterDuration } from "../packages/content/spell-durations.ts";
import { outcomeDamage, spellBuff } from "../packages/domain/spell-effects.ts";
import {
  itemRules,
  itemOutcome,
  itemSaves,
} from "../packages/content/consumable-effects.ts";
import { oils } from "../packages/domain/oils.ts";
import { talismans } from "../packages/content/talismans.ts";
import { snares, snareBleed } from "../packages/content/snares.ts";
import { spellResult } from "../packages/content/degree-effects.ts";
import { drinkProfile } from "../packages/domain/drinks.ts";
import { stockByName, consumableGuide } from "../packages/content/gear.ts";
import {
  actionList,
  actionType,
  spellFactor,
} from "../packages/domain/play.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { classes } from "../packages/content/creation.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { strikes } from "../packages/domain/strikes.ts";

// Inspect what the actual Overview would offer with each weapon equipped.
const holder = rangerSample();
function weaponProfile(record) {
  if (record.kind !== "Equipment" || !record.detail.startsWith("Weapons ·"))
    return;
  const item = {
    label: record.name,
    quantity: 1,
    category: "Weapons",
    equipped: true,
  };
  const attack = strikes({ ...holder, items: [item] }).find(
    (x) => x.itemIndex === 0,
  );
  return {
    supported: !!attack,
    group: attack?.group,
    ammo: attack?.ammo,
    reload: attack?.reload,
    capacity: attack?.capacity || undefined,
  };
}

const guides = new Map(
  spellList.map((s) => [
    s.label,
    spellGuide(s.label, s.minimum || s.rank || 1),
  ]),
);
// Record the outcomes a player can actually preview. Keep target rolls and
// modifiers separate from resource use and from GM-supplied DCs.
const spellReview = [];
for (const spell of spellList) {
  const { label } = spell;
  const key = label.toLowerCase().replaceAll("’", "'");
  for (let rank = spell.minimum || spell.rank || 1; rank <= 10; rank++)
    for (const mode of spellModes(key, rank, true) ?? [undefined])
      for (const actions of spellGuide(label, rank, 2, mode).variable ?? [
        spellGuide(label, rank, 2, mode).actions,
      ]) {
        const g = spellGuide(label, rank, actions, mode);
        const outcomes = {};
        for (const degree of g.defense === "None" ? [undefined] : degrees) {
          const formula = outcomeDamage(g, degree);
          const modifiers =
            degree &&
            g.effects?.(degree)?.map((effect) => ({
              ...effect,
              repeat: repeatTiming(label, effect.label, degree),
            }));
          if (modifiers?.length)
            batch.parse(
              modifiers.map((effect) => ({ kind: "condition", ...effect })),
            );
          const persistent = spellPersistent(label, rank, degree, mode);
          for (const dice of [formula, persistent?.formula, g.healing])
            if (dice) assert.ok(rollRange(dice).max > 0, label);
          const result = spellResult(label, degree, mode);
          if (formula || modifiers?.length || persistent || result)
            outcomes[degree ?? "No defense roll"] = {
              damage: formula && {
                formula,
                type: g.type,
                factor: spellFactor(g, degree),
              },
              effects: modifiers?.length ? modifiers : undefined,
              persistent,
              result,
            };
        }
        const recipient =
          g.defense === "None"
            ? spellBuff(holder, label, rank, mode)
            : undefined;
        if (recipient) batch.parse([{ kind: "condition", ...recipient }]);
        const limits = g.event ? {} : spellLimits(key, rank, actions, mode);
        assert.ok(
          (limits.targets ?? 1) > 0 &&
            (limits.additional ?? 1) > 0 &&
            !((limits.range || limits.miles) && limits.feet !== undefined),
          label,
        );
        spellReview.push({
          limits: Object.keys(limits).length ? limits : undefined,
          summonedLevel: summonLimit(key, rank),
          barrier: g.event ? undefined : barrier(key, rank),
          name: label,
          rank,
          mode,
          actions,
          minutes: g.minutes,
          source: g.source,
          defense: g.attackDC ? g.attackDC + " DC" : g.defense,
          basic: g.basic,
          traits: g.traits,
          healing: g.healing,
          recipient,
          event: g.event,
          sustained:
            !g.event && casterDuration(key, rank, mode) ? true : undefined,
          sustainSeconds: g.event ? undefined : casterDuration(key, rank, mode),
          outcomes,
          manual: !!g.atTable,
          hint: g.hint,
        });
      }
}
assert.equal(new Set(spellReview.map((x) => x.name)).size, spellList.length);
assert.equal(
  new Set(
    spellReview.map((x) => JSON.stringify([x.name, x.rank, x.mode, x.actions])),
  ).size,
  spellReview.length,
);
const profiles = new Map(
  records.filter((r) => r.kind === "Class").map((r) => [r.name, r.url]),
);
function review({ kind, name, status }) {
  if (kind === "Spell")
    return guides.get(name)?.atTable
      ? "Resolve effect at table"
      : "Check outcomes, targets, heightened effects and exceptions";
  if (kind.endsWith(" feat") || (kind === "Archetype" && featFact(name)))
    return featFact(name)?.cost === null
      ? "Check requirements, automatic bonuses and separately granted abilities"
      : "Verify trigger, subordinate checks, target effects and all four degrees";
  if (kind === "Class feature")
    return featureActions.has(name)
      ? "Check prompt, trigger, cost, duration and exceptions"
      : "Classify passive benefits, granted actions, gates and costs";
  if (kind === "Equipment") {
    if (itemRules.get(name)?.ammo)
      return "Check weapon eligibility, activation, ammunition, the hit and any secondary roll";
    if (itemRules.get(name)?.poison)
      return "Confirm delivery, exposure, onset and stages on the affected creature";
    if (snares.has(name))
      return "Check site, crafting requirements, trigger, reuse and area";
    if (talismans.has(name))
      return "Check the affixed item, trigger, training and subordinate action";
    if (oils.has(name) || drinkProfile(name))
      return "Verify eligible recipient, duration, stacking, counteracts and external effects";
  }
  if (kind === "Equipment")
    return thrownGuide(name)
      ? "Check splash, follow-up saves, thrower choices and exceptions"
      : elixirProtection(name)
        ? "Verify the save type, item bonus, expiration and eligibility"
        : healingDice(name)
          ? "Verify healing, traits and exclusions"
          : "Check use, bonuses, depletion, activation, damage and repair";
  if (kind === "Condition")
    return "Verify sources, stacking, removal, duration and affected rolls";
  return status === "Manual"
    ? "Manual resolution"
    : "Check eligibility, effects and exceptions";
}
const spellMetrics = [
  [
    "Damage dice or a fixed amount",
    (s) => Object.values(s.outcomes).some((row) => row.damage),
  ],
  ["Healing dice or a fixed amount", (s) => s.healing],
  [
    "Conditions by degree",
    (s) => Object.values(s.outcomes).some((row) => row.effects),
  ],
  [
    "Persistent damage",
    (s) => Object.values(s.outcomes).some((row) => row.persistent),
  ],
  [
    "Repeat save prompts",
    (s) =>
      s.recipient?.repeat ||
      Object.values(s.outcomes).some((row) =>
        row.effects?.some((e) => e.repeat),
      ),
  ],
  ["Recipient effects or clocks", (s) => s.recipient],
  ["Sustain reminders for the caster", (s) => s.sustained],
  ["Range, area or target limits", (s) => s.limits],
  ["Later events on a recipient", (s) => s.event],
  ["Creature level limit", (s) => s.summonedLevel !== undefined],
  ["Object defenses", (s) => s.barrier],
  ["Manual controls", (s) => s.manual],
];
const spellRows = Object.groupBy(spellReview, (s) => s.name);
const spellSummary = Object.entries(spellRows).map(([name, rows]) => ({
  name,
  source: rows[0].source,
  combinations: rows.length,
  features: spellMetrics
    .filter(([, test]) => rows.some(test))
    .map(([feature]) => feature),
}));
const queue = records.map((r) => {
  const feat =
    r.kind.endsWith(" feat") || (r.kind === "Archetype" && !!featFact(r.name));
  const role =
    r.kind === "Class feat" ? r.detail.split(" · ")[0] : holder.build.role;
  const fact = feat && featFact(r.name, role);
  const row = feat
    ? featActivity({ ...holder, build: { ...holder.build, role } }, r.name)
    : undefined;
  if (feat) {
    assert.ok(
      fact && row && featReminder(r.name),
      "Missing feat profile " + r.name,
    );
    if (r.kind !== "Archetype" || !r.name.endsWith(")"))
      assert.equal(fact.level, r.level, r.detail + " " + r.name);
  }
  const guide = r.kind === "Spell" ? guides.get(r.name) : undefined;
  const item = r.kind === "Equipment";
  const thrown = item && thrownGuide(r.name);
  const protection = item && elixirProtection(r.name);
  const drink = item ? drinkProfile(r.name) : undefined;
  const snare = snares.get(r.name);
  const supply = itemRules.get(r.name),
    charm = talismans.get(r.name);
  return {
    kind: r.kind,
    name: r.name,
    edition: r.edition,
    level: r.level,
    context: r.detail,
    source: row?.source ?? guide?.source ?? r.url,
    ...(item
      ? {
          incomingSave: itemSaves.has(r.name)
            ? {
                defense: itemSaves.get(r.name).defense,
                dc: itemSaves.get(r.name).dc,
                outcomes: degrees.map((grade) => {
                  const effects = itemSaves
                    .get(r.name)
                    .effects?.(grade)
                    .map((e) => ({
                      ...e,
                      repeat: repeatTiming(r.name, e.label, grade),
                    }));
                  if (effects?.length)
                    batch.parse(
                      effects.map((e) => ({ kind: "condition", ...e })),
                    );
                  return { grade, effects };
                }),
              }
            : undefined,
          activationCost:
            charm?.cost ?? supply?.cost ?? stockByName.get(r.name)?.cost,
          supply: supply
            ? {
                ...supply,
                outcomes: supply.save
                  ? degrees.map((grade) => itemOutcome(supply, grade))
                  : undefined,
              }
            : undefined,
          dailyUses: stockByName.get(r.name)?.daily,
          oil: oils.get(r.name),
          talisman: charm
            ? {
                ...charm,
                outcomes: charm.result
                  ? {
                      Failure: charm.result(false),
                      "Critical failure": charm.result(true),
                    }
                  : undefined,
              }
            : undefined,
          use:
            supply?.hint ??
            oils.get(r.name)?.hint ??
            talismans.get(r.name)?.hint ??
            drink?.summary ??
            snare?.hint ??
            consumableGuide(r.name)?.use,
          snare: snare
            ? {
                ...snare,
                outcomes: degrees.map((d) => ({
                  degree: d,
                  effects: snare.effects?.(d),
                  bleed: snareBleed(r.name, d),
                })),
              }
            : undefined,
          drink,
          healing: healingDice(r.name),
          protection: protection?.summary,
          seconds:
            supply?.duration ??
            charm?.seconds ??
            oils.get(r.name)?.seconds ??
            drink?.seconds ??
            protection?.effect.seconds,
          thrown: thrown || undefined,
        }
      : {}),
    ...(r.kind === "Spell"
      ? {
          defense: guide?.attackDC ? guide.attackDC + " DC" : guide?.defense,
          costs: [
            ...new Set(
              spellRows[r.name].filter((s) => !s.event).map((s) => s.actions),
            ),
          ],
          minutes: guide?.minutes,
          variants: spellRows[r.name].some((s) => s.mode)
            ? [...new Set(spellRows[r.name].map((s) => s.mode).filter(Boolean))]
            : undefined,
          damage: guide?.damage,
          damageByDegree: guide?.damageByDegree,
          healing: guide?.healing,
          traits: guide?.traits,
          manualDefault: !!guide?.atTable,
          baseEffect: guide?.hint,
        }
      : {}),
    reference: r.page,
    catalogStatus: r.status,
    weapon: weaponProfile(r),
    ...(row
      ? {
          namedPrompt: !!featReminder(r.name),
          timing: actionType(row),
          check: row.check,
          cost: row.benefit ? undefined : row.cost,
          costs: featCosts.get(r.name),
          minutes: row.minutes,
          usageSeconds: row.frequency,
          traits: row.traits,
          resource: mythicCost.has(r.name) ? "Mythic Points" : undefined,
          usesStrike:
            paired.has(r.name) ||
            strikeFeats.has(r.name) ||
            [
              "Hunted Shot",
              "Vicious Swing",
              "Vicious Swing (Mauler)",
              "Sudden Charge",
              "Hunter’s Aim",
              "Exacting Strike",
              "Reactive Strike",
            ].includes(r.name),
          baseEffect: row.hint,
          sourceStatus: row.source.includes("/Search.aspx")
            ? "Unverified name"
            : row.source.includes("Playtest")
              ? "Playtest"
              : "Individual link",
          grants: [...grantedActions]
            .filter(([, grant]) => grant.parent === r.name)
            .map(([name]) => name),
        }
      : {}),
    review: review(r),
  };
});
for (const name of Object.keys(classes))
  for (let level = 1; level <= 20; level++)
    queue.push({
      kind: "Level",
      name,
      level,
      source: profiles.get(name),
      review:
        "Check advancement, options, proficiencies and grants against class table",
    });
for (const row of actionList(sample).filter((a) => !featureActions.has(a.name)))
  queue.push({
    kind: "Shared action",
    name: row.name,
    timing: actionType(row),
    check: row.check,
    dc: row.dc,
    context: row.hint,
    secret: row.secret,
    trained: row.trained,
    review: "Verify timing, checks, costs, restrictions and all four outcomes",
  });
for (const [name, row] of featureActions)
  queue.push({
    kind: "Feature prompt",
    name,
    timing: actionType({ ...row, name }),
    check: row.check,
    context: row.hint,
    review: "Verify source, trigger, secondary rolls and consumable resources",
  });
for (const [name, { parent }] of grantedActions) {
  const a = featActivity(holder, name);
  queue.push({
    kind: "Granted action",
    name,
    context: parent,
    source: a.source,
    timing: actionType(a),
    cost: a.cost,
    traits: a.traits,
    usageSeconds: a.frequency,
    baseEffect: a.hint,
    review: "Check the parent benefit, equipment, trigger and target",
  });
}
const profilesForReview = [...afflictionGuides.values()].map((g) => {
  const f = sourceFor(g);
  return {
    kind: "Affliction",
    name: g.name,
    context: f.type,
    source: g.url,
    profile: g.id,
    save: f.save,
    dc: f.dc,
    virulent: f.virulent,
    traits: g.traits,
    onsetSeconds: g.onset,
    maximumSeconds: g.maximum,
    outcomes: g.stages.map((stage, index) => ({
      when:
        f.type === "Curse"
          ? index
            ? "Critical failure"
            : "Failure"
          : "Stage " + (index + 1),
      intervalSeconds: stage.interval,
      damage: stage.damage,
      conditions: stage.effects,
      speed: stage.speed,
      guidance: stage.note,
    })),
    review:
      f.type === "Curse"
        ? "Check triggering circumstances, recurring effects and removal with the GM."
        : "Check special immunities, secondary triggers, lasting conditions, interval exceptions and removal.",
  };
});
queue.push(...profilesForReview);
const ritualRows = rituals.map((r) => ({
  kind: "Ritual",
  name: r.name,
  level: r.rank,
  reference: r.id,
  context:
    (r.id >= 144 ? "Player Core 2 · " : "Player Core · ") +
    r.skills.join(" or "),
  source: "https://2e.aonprd.com/Rituals.aspx?ID=" + r.id,
  training: r.training,
  outcomes: r.outcomes,
  casting: Array.from({ length: 11 - r.rank }, (_, index) => {
    const rank = r.rank + index;
    const { count, hours } = recipe(r.id, rank, r.skills[0], 1);
    return {
      rank,
      count,
      hours,
      roles: r.skills.map((skill) => ({
        skill,
        checks: recipe(r.id, rank, skill, 1).assists,
      })),
    };
  }),
  review:
    "Check access, participant roles, target, components, heightened effects, interruption and duration",
}));
const systems = [
  ...Object.entries(campaignSources).map(([name, id]) => ({
    kind: "Campaign",
    name,
    context: "GM Core",
    source: "https://2e.aonprd.com/Rules.aspx?ID=" + id,
    review:
      "Check player actions, group progress, scene-specific decisions and exceptions",
  })),
  {
    kind: "Variant",
    name: "Stamina",
    context: "Gamemastery Guide",
    source: "https://2e.aonprd.com/Rules.aspx?ID=1378",
    review:
      "Check Stamina, Resolve, recovery, optional stabilization, feats and class exceptions",
  },
];
queue.push(...ritualRows, ...systems);
const extraReferences = playReferences.filter(
  (r) => r.kind !== "Ritual" && r.kind !== "Affliction",
);
for (const note of extraReferences)
  queue.push({
    kind: note.kind,
    name: note.name,
    level: note.level,
    context: note.detail,
    source: note.url,
    reference: note.page,
    catalogStatus: note.status,
    review:
      note.status === "Manual"
        ? "Apply individual effects at the table. Check access, duration and exceptions."
        : "Verify all modifiers, distinct modes, prerequisites and triggers.",
  });
// Repeated feat names in different classes must remain distinguishable.
const ids = new Set();
for (const row of queue) {
  const id = JSON.stringify([
    row.kind,
    row.name,
    row.level,
    row.context,
    row.reference,
  ]);
  assert.ok(!ids.has(id), "Duplicate review task " + id);
  ids.add(id);
  if (row.kind === "Spell")
    assert.ok(
      guides.has(row.name) && row.source.includes("Spells.aspx?ID="),
      row.name,
    );
  if (row.kind === "Level") assert.ok(row.source, row.name);
}
mkdirSync("test-results", { recursive: true });
writeFileSync(
  "test-results/rules-review.json",
  JSON.stringify(queue, null, 2) + "\n",
);
writeFileSync(
  "test-results/spell-review.json",
  JSON.stringify(spellReview, null, 2) + "\n",
);
console.log(
  spellReview.length,
  "spell combinations by rank, mode and cost in test-results/spell-review.json",
);
console.log("Review queue by family (includes partially automated entries)");
for (const [kind, rows] of Object.entries(Object.groupBy(queue, (r) => r.kind)))
  console.log(kind, rows.length);
console.log(
  "Spells with manual resolution controls in the default mode",
  queue.filter((r) => r.manualDefault).length,
);
console.log(queue.length, "checks in test-results/rules-review.json");

const heading = (label, items) => "## " + label + " (" + items.length + ")";
const manual = queue.filter((r) => r.manualDefault);
const consumables = queue.filter(
  (r) => r.kind === "Equipment" && r.context.startsWith("Consumables ·"),
);
const printed = [
  "# Tallycloak rules review",
  "",
  "This report covers the built-in catalog. The complete list, including class levels and individual feat records, is in [rules-review.json](rules-review.json). For chapter gaps and GM rules affecting characters, see the [player audit](../docs/player-rules-audit.md).",
  "",
  "See [spell-review.json](spell-review.json) for " +
    spellReview.length +
    " rank, mode and cost combinations. Outcomes list calculable damage, conditions and persistent damage before target-specific adjustments. Empty outcomes can include healing or a table ruling. Check the linked text for other costs and riders.",
  "",
  "## Spell outcomes across all ranks and uses",
  "",
  "Each spell counts once per row if any supported use includes that feature. A timed effect can be a reminder only. Other operations such as resource use, attacks, counteract checks and spell-specific dialogs are outside this table.",
  "",
  "| Feature | Spells | Combinations |",
  "| --- | ---: | ---: |",
  ...spellMetrics.map(
    ([feature, test]) =>
      "| " +
      feature +
      " | " +
      spellSummary.filter((x) => x.features.includes(feature)).length +
      " | " +
      spellReview.filter(test).length +
      " |",
  ),
  "",
  "<details><summary>Show the individual spell checks</summary>",
  "",
  "| Spell | Combinations | Features in one or more uses |",
  "| --- | ---: | --- |",
  ...spellSummary.map(
    (x) =>
      "| [" +
      x.name +
      "](" +
      x.source +
      ") | " +
      x.combinations +
      " | " +
      (x.features.join(", ") || "Check the individual guide") +
      " |",
  ),
  "",
  "</details>",
  "",
  heading("Spells with manual resolution controls in the default mode", manual),
  "",
  "The guide may cover only the first step. Review other modes, timing, heightening, area effects and secondary rolls against the linked source.",
  "",
  "| Spell | Rank | Defense | Current guidance |",
  "| --- | --- | --- | --- |",
  ...manual.map(
    (row) =>
      "| [" +
      row.name +
      "](" +
      row.source +
      ") | " +
      (row.level || "Cantrip") +
      " | " +
      row.defense +
      " | " +
      row.baseEffect.replaceAll("|", "\\|") +
      " |",
  ),
  "",
  heading("Consumable effects", consumables),
  "",
  "See [item use and remaining exceptions](../docs/consumables.md). A successful attack still requires checking the target’s traits and defenses.",
  "",
  "| Item | Initial hit or healing | Incoming item save | Additional effect |",
  "| --- | --- | --- | --- |",
  ...consumables.map(
    (row) =>
      "| " +
      row.name +
      " | " +
      (row.oil?.heal
        ? row.oil.heal + " void healing"
        : row.snare?.damage
          ? row.snare.damage + " " + row.snare.type
          : row.supply?.dice
            ? [row.supply.dice, row.supply.type].filter(Boolean).join(" ")
            : row.healing
              ? row.healing + " healing"
              : row.thrown
                ? row.thrown.direct + " " + row.thrown.type
                : "—") +
      " | " +
      (row.incomingSave
        ? row.incomingSave.defense + " DC " + row.incomingSave.dc
        : "—") +
      " | " +
      (row.protection
        ? row.protection + " · " + row.seconds / 60 + " min"
        : row.thrown
          ? "Splash " + row.thrown.splash + " · " + row.review
          : (row.use ?? row.review)) +
      " |",
  ),
];
for (const kind of ["Shared action", "Feature prompt"]) {
  const rows = queue.filter((r) => r.kind === kind);
  printed.push(
    "",
    heading(
      kind === "Shared action" ? "Shared action checks" : "Feature prompts",
      rows,
    ),
    "",
    "Verify access, action cost, prerequisites, degree effects and resource use. The initial check can depend on the choice of target or approach.",
    "",
    "| Action | Timing | Initial check | Guidance |",
    "| --- | --- | --- | --- |",
    ...rows.map(
      (row) =>
        "| " +
        row.name +
        " | " +
        row.timing +
        " | " +
        [
          row.check || "—",
          row.dc ? "DC " + row.dc : "",
          row.secret ? "secret" : "",
          row.trained ? "trained" : "",
        ]
          .filter(Boolean)
          .join(" · ") +
        " | " +
        (row.context ?? "").replaceAll("|", "\\|") +
        " |",
    ),
  );
}
const ranged = queue.filter(
  (r) => r.weapon?.ammo || r.weapon?.group === "Firearm",
);
printed.push(
  "",
  heading("Weapon loading and ammunition", ranged),
  "",
  "Check hands, availability and exceptions using the [reload guide](../docs/action-audit.md#reload). Zero means loading happens as part of the shot. Capacity counts shots before replenishing a magazine or reloading multiple chambers. See [weapon profiles](../docs/weapons.md) for rotating chambers and multi-action reloads.",
  "",
  "| Weapon | Ammunition | Reload actions | Capacity |",
  "| --- | --- | --- | --- |",
  ...ranged.map(
    (r) =>
      "| " +
      r.name +
      " | " +
      (r.weapon.ammo ?? "Manual") +
      " | " +
      (r.weapon.reload ?? "Manual") +
      " | " +
      (r.weapon.capacity ?? "—") +
      " |",
  ),
);
const featRows = queue.filter((r) => r.namedPrompt !== undefined);
const withoutPrompt = featRows.filter(
  (r) => r.sourceStatus !== "Individual link",
);
console.log(
  "Feat profile totals",
  Object.fromEntries(
    Object.entries(Object.groupBy(featRows, (r) => r.timing)).map(
      ([label, rows]) => [label, rows.length],
    ),
  ),
);
console.log(
  "Profiles with a frequency",
  featRows.filter((r) => r.usageSeconds).length,
);
console.log(
  "Feats with a search or playtest link",
  withoutPrompt.map((r) => r.name).join(", "),
);
printed.push(
  "",
  heading("Feat profiles", featRows),
  "",
  "The [feat audit](../docs/feat-coverage.md) explains how to read this table. Each row still requires verification of prerequisites and individual exceptions.",
  "",
  "| Feat | Context | Timing | Check | Grants |",
  "| --- | --- | --- | --- | --- |",
  ...featRows.map(
    (r) =>
      "| [" +
      r.name +
      "](" +
      r.source +
      ") | " +
      r.context.replaceAll("|", "\\|") +
      " | " +
      r.timing +
      (r.costs ? " · " + r.costs.join(" or ") : "") +
      " | " +
      (r.check ?? "—") +
      " | " +
      (r.grants.join(", ") || "—") +
      " |",
  ),
);
printed.push(
  "",
  heading("Unverified names and playtest entries", withoutPrompt),
  "",
  "Check names, publication status and table approval before using these entries.",
);
for (const [kind, rows] of Object.entries(
  Object.groupBy(withoutPrompt, (r) => r.kind),
)) {
  printed.push(
    "",
    "### " + kind + " (" + rows.length + ")",
    "",
    "| Feat | Eligibility to check |",
    "| --- | --- |",
    ...rows.map(
      (r) =>
        "| [" +
        r.name +
        "](" +
        r.source +
        ") | " +
        r.context.replaceAll("|", "\\|") +
        " |",
    ),
  );
}
printed.push(
  "",
  heading("Poison, disease and curse profiles", profilesForReview),
  "",
  "Timing and saves come from the linked entry. Recheck the guidance for exceptional triggers. Intervals may vary by outcome.",
  "",
);
for (const row of profilesForReview) {
  printed.push(
    "### [" + row.name + "](" + row.source + ")",
    "",
    "- " +
      row.context +
      " · " +
      row.save +
      (row.dc ? " DC " + row.dc : " · DC depends on level") +
      (row.virulent ? " · Virulent" : "") +
      (row.traits ? " · " + row.traits : ""),
    "- " +
      (row.onsetSeconds
        ? "Onset in " + durationText(row.onsetSeconds)
        : "Immediate onset") +
      (row.maximumSeconds
        ? " · Maximum " + durationText(row.maximumSeconds)
        : ""),
  );
  for (const t of row.outcomes) {
    const display = [
      t.when,
      ...t.damage.map(
        (d) =>
          d.formula +
          " " +
          (d.type === "untyped" ? "from the triggering damage" : d.type),
      ),
      ...Object.entries(t.conditions).map(([k, v]) => conditionTitle(k, v)),
      t.speed && t.speed + " ft Speed",
      row.profile === 3340 && t.when === "Stage 4"
        ? "1d4 hours"
        : t.intervalSeconds && durationText(t.intervalSeconds),
      t.guidance,
    ]
      .filter(Boolean)
      .join(" · ");
    printed.push("- " + display);
  }
  printed.push("");
}
printed.push(
  heading("Rituals", ritualRows),
  "",
  "| Ritual | Rank | Primary skills | Secondary casters at base rank |",
  "| --- | ---: | --- | ---: |",
  ...ritualRows.map(
    (r, i) =>
      "| [" +
      r.name +
      "](" +
      r.source +
      ") | " +
      r.level +
      " | " +
      rituals[i].skills.join(", ") +
      " | " +
      r.casting[0].count +
      " |",
  ),
  "",
  heading("Campaign systems and Stamina", systems),
  "",
  ...systems.map(
    (row) => "- [" + row.name + "](" + row.source + ") · " + row.review,
  ),
  "",
);
writeFileSync("test-results/rules-review.md", printed.join("\n") + "\n");
console.log("Review tables in test-results/rules-review.md");
