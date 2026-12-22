// Read-only observations for docs/single-character-audit.md. The published
// expectations live in the audit. No user rosters or external services needed.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { ancestries, classes, paths } from "../packages/content/creation.ts";
import { spellGuide } from "../packages/content/spell-guides.ts";
import { allowedKeys, createHero } from "../packages/domain/builder.ts";
import { act } from "../packages/domain/engine.ts";
import { quote } from "../packages/domain/market.ts";
import {
  eligible,
  nextLevel,
  propose,
  recommend,
} from "../packages/domain/planner.ts";
import { castingInfo } from "../packages/domain/play.ts";
import { spellChoices } from "../packages/domain/spells.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

function character(role, options = {}) {
  return createHero(recommend({ role, name: "Audit", ...options }));
}

// Check the necessary prerequisites in the audit independently of the planner.
// Separate class branches can have different requirements for the same feat.
const prerequisites = {
  Rogue: {
    "Methodical Debilitations": (s) => s.progress.path === "Mastermind",
  },
  Ranger: { "Legendary Shot": (s) => has(s, "Far Shot") },
  Bard: {
    "Courageous Onslaught": (s) =>
      has(s, "Courageous Advance") && has(s, "Courageous Assault"),
  },
  Monk: {
    "Master of Many Styles": (s) => has(s, "Reflexive Stance"),
    "Return Fire": (s) =>
      has(s, "Deflect Projectile") && has(s, "Monastic Archer Stance"),
  },
  Wizard: {
    "Clever Counterspell": (s) =>
      has(s, "Counterspell") && has(s, "Quick Recognition"),
  },
  Oracle: {
    "Knowledge of Shapes": (s) =>
      has(s, "Reach Spell") || has(s, "Widen Spell"),
  },
};
function has(s, name) {
  return s.progress.feats.some((feat) => feat.label === name);
}

const suggested = Object.fromEntries(
  Object.values(prerequisites).flatMap((rules) =>
    Object.keys(rules).map((name) => [name, 0]),
  ),
);
const invalidChoices = [];
// Start from grants to catch spells absent from the preset list itself.
const spells = new Set();
const missing = new Map();
const reviewed = new Set();
let plans = 0;
for (const role of Object.keys(classes))
  for (const path of paths[role] ?? [""])
    for (const key of allowedKeys(role, path))
      for (const ancestry of Object.keys(ancestries)) {
        let state = character(role, { path, key, ancestry });
        plans++;
        for (let level = 1; level <= 20; level++) {
          if (level > 1) state = nextLevel(state, propose(state));
          const rules = prerequisites[role];
          if (rules)
            for (const feat of state.progress.feats) {
              if (feat.level !== level || !Object.hasOwn(rules, feat.label))
                continue;
              suggested[feat.label]++;
              if (!rules[feat.label](state))
                invalidChoices.push({
                  role,
                  path,
                  key,
                  ancestry,
                  level,
                  feat: feat.label,
                });
            }
          for (const spell of state.spells) {
            if (spell.grant !== "Class") continue;
            const label = spell.label.toLowerCase().replaceAll("’", "'");
            spells.add(label);
            const rank = spell.rank || Math.ceil(level / 2);
            const id = JSON.stringify([spell.label, rank]);
            if (reviewed.has(id)) continue;
            reviewed.add(id);
            if (!spellGuide(spell.label, rank) && !missing.has(label))
              missing.set(label, {
                role,
                path,
                key,
                ancestry,
                level,
                rank,
                spell: spell.label,
              });
          }
        }
      }

const encounter = { kind: "mode", mode: "Encounter" };
const stunned = act(character("Fighter"), [
  encounter,
  { kind: "activity", label: "Stride", cost: 1 },
  { kind: "condition", label: "Stunned", value: 1, seconds: 0 },
]).state;
const oracle = character("Oracle", { path: "Bones" });
const nudge = { kind: "activity", label: "Nudge the Scales", cost: 1 };
const twice = act(oracle, [encounter, nudge, nudge]).state;
let thirdUse;
try {
  thirdUse = {
    accepted: true,
    actions: act(twice, [nudge]).state.turn.actions,
  };
} catch (error) {
  thirdUse = { accepted: false, reason: error.message };
}

const monk = recommend({ role: "Monk", name: "Audit" });
monk.choices.Class = "Qi Spells";
monk.features = { "Qi tradition": "Divine", "Qi spell": "Inner Upheaval" };
const trained = createHero(monk);
function familiar(state, abilities) {
  return act(state, [
    { kind: "familiar", familiar: { ...state.familiar, abilities } },
  ]).state;
}
const witch = character("Witch");
let fourthRank = witch;
for (let level = 2; level <= 7; level++)
  fourthRank = nextLevel(fourthRank, propose(fourthRank));

const casting = [
  [character("Champion", { devotion: "Lay on Hands" }), "Lay on Hands"],
  [rangerSample(), "Gravity Weapon"],
  [
    character("Fighter", {
      ancestry: "Tengu",
      heritage: "Mountainkeeper Tengu",
    }),
    "Vitality Lash",
  ],
].map(([state, label]) => {
  const spell = state.spells.find((s) => s.label === label);
  const { attackText, dc } = castingInfo(state, spell);
  return {
    role: state.build.role,
    level: state.build.level,
    spell: spell.label,
    attributes: state.progress.attributes,
    attackText,
    dc,
  };
});

let animist = character("Animist");
const apparitions = [];
for (let level = 1; level <= 20; level++) {
  if (level > 1) animist = nextLevel(animist, propose(animist));
  const slots = animist.pools.filter((p) =>
    p.label.startsWith("Apparition · Rank "),
  );
  apparitions.push({
    level,
    byRank: Object.fromEntries(slots.map((p) => [p.label, p.max])),
  });
}

const observations = {
  plans,
  suggested,
  invalidChoices,
  distinctClassGrants: spells.size,
  withoutGuide: [...missing.values()],
  stunned: {
    remaining: stunned.turn.actions,
    effects: stunned.effects,
    nextTurn: act(stunned, [{ kind: "nextTurn" }]).state.turn.actions,
  },
  casting,
  oracle: { afterTwo: twice.cursebound, thirdUse },
  monk: {
    spells: trained.spells,
    pools: trained.pools,
    repeatOffered: eligible(
      "Class",
      "Monk",
      monk.ancestry,
      2,
      trained.progress.skills,
      trained.progress.feats.map((f) => f.label),
    ).includes("Qi Spells"),
  },
  witch: {
    cantrips: [witch, familiar(witch, "Cantrip Connection")].map(
      (s) => spellChoices(s, 0).capacity,
    ),
    rankOneSlots: [fourthRank, familiar(fourthRank, "Spell Battery")].map(
      (s) => spellChoices(s, 1).capacity,
    ),
  },
  apparitions,
  wandPriceGP:
    quote({
      id: "Magic wand · rank 5",
      mode: "list",
      quantity: 1,
      description: "Heal",
    }).cost / 100,
};
const output = "test-results/player-rules-review.json";
mkdirSync("test-results", { recursive: true });
writeFileSync(output, JSON.stringify(observations, null, 2) + "\n");
console.log(
  invalidChoices.length,
  "choices failing the targeted prerequisite checks",
);
console.log(
  plans,
  "plans,",
  spells.size,
  "distinct class grants,",
  missing.size,
  "without guides",
);
console.log(
  "Compare the observations in",
  output,
  "with docs/single-character-audit.md",
);

// Save the reproducing examples before failing the command.
// Prevent a truncated traversal or missing grants from looking like success.
assert.ok(plans >= 4004, "Expected at least the audited standard plans");
assert.ok(spells.size >= 227, "Expected at least the audited class grants");
assert.equal(invalidChoices.length, 0);
assert.equal(missing.size, 0);
assert.deepEqual(observations.stunned, {
  remaining: 1,
  effects: [],
  nextTurn: 3,
});
assert.deepEqual(
  casting.map((x) => x.dc),
  [13, 20, 13],
);
assert.equal(twice.cursebound, 2);
assert.equal(thirdUse.accepted, false);
assert.equal(observations.monk.repeatOffered, true);
assert.ok(
  trained.spells.some(
    (x) => x.label === "Inner Upheaval" && x.cost === "Focus Points",
  ),
);
assert.ok(trained.pools.some((x) => x.label === "Focus Points" && x.max === 1));
assert.deepEqual(observations.witch, {
  cantrips: [5, 6],
  rankOneSlots: [3, 4],
});
assert.equal(observations.wandPriceGP, 1400);
for (const { level, byRank } of apparitions) {
  const top = Math.ceil(level / 2);
  assert.equal(Object.keys(byRank).length, top);
  for (let rank = 1; rank <= 10; rank++) {
    const expected = rank > top ? 0 : level >= 10 && rank <= top - 2 ? 2 : 1;
    assert.equal(
      byRank["Apparition · Rank " + rank] ?? 0,
      expected,
      "Animist " + level + " rank " + rank,
    );
  }
}
