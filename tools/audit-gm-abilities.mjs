// In-memory census of the actions a GM actually receives after deployment.
// Passing means that cost, persistence and replay agree. It doesn't establish
// eligibility, prove that an effect is complete or validate the printed rule.
import assert from "node:assert/strict";
import { Console } from "node:console";
import { ancestries, classes, paths } from "../packages/content/creation.ts";
import { allowedKeys } from "../packages/domain/builder.ts";
import { createClassNpc } from "../packages/domain/npc-builder.ts";
import { createNpc, maxNpcActions, npcRoles } from "../packages/domain/npcs.ts";
import {
  classBuilds,
  creatureBuilds,
  starterNpc,
} from "../packages/domain/npc-starters.ts";
import { emptySession, planSlot } from "../packages/domain/gm-session.ts";
import { buildBattle, prepare } from "../packages/domain/encounter-plan.ts";
import { battleSchema } from "../packages/domain/battle.ts";
import {
  advancePhase,
  beginInitiative,
} from "../packages/domain/initiative.ts";
import {
  cardAction,
  declareAction,
  interrupt,
  pairedStrike,
  resolveAction,
  usesSpent,
} from "../packages/domain/combat.ts";

const rows = new Map();
const inventory = new Map();
const list = process.argv.includes("--list");
const restore = (b) => battleSchema.parse(JSON.parse(JSON.stringify(b)));

// Give every entry a fresh turn and a visible target. A pending
// declaration provides a response window even for a triggered free action.
function exercise(turn, response, action) {
  const reaction = action.cost === "reaction";
  if (reaction) assert.ok(action.trigger, action.name + " has no trigger");
  const responding = reaction || (action.cost === 0 && !!action.trigger);
  const input = {
    action,
    targets: [{ id: "guest", face: 10, saveFace: 10 }],
    rolled: action.damage ? 4 : undefined,
    second: { face: 10, rolled: 4 },
    recharge: 1,
  };
  const block = action.name === "Shield Block" && reaction;
  if (block) {
    const attack = structuredClone(response);
    delete attack.pending;
    attack.fighters[1].shield = 20;
    attack.fighters[1].hardness = 5;
    response = declareAction(attack, {
      action: {
        name: "Hit",
        kind: "Strike",
        cost: 1,
        attack: 95,
        damage: "10",
        damageType: "slashing",
        effect: "",
      },
      targets: [{ id: "npc", face: 10 }],
      rolled: 10,
    });
    input.targets = [];
  }
  const pending = responding
    ? interrupt(response, {
        actor: "npc",
        at: block ? "Damage" : "Declaration",
        mode: reaction ? "Reaction" : "Free action",
        input,
      })
    : declareAction(turn, input);
  const saved = restore(pending);
  const [target, actor] = saved.fighters;
  assert.equal(target.hp, turn.fighters[0].hp);
  assert.equal(actor.actions, responding ? 0 : 3 - action.cost);
  assert.equal(actor.reaction, !reaction);
  if (action.uses) assert.equal(usesSpent(actor, action.ability), 1);
  if (action.ammunition && actor.ammo !== undefined)
    assert.equal(
      actor.ammo,
      turn.fighters[1].ammo - (pairedStrike(action) ? 2 : 1),
    );
  const resumed = resolveAction(saved);
  if (block) {
    assert.equal(resumed.pending.results[0].block, 5);
    assert.equal(resumed.pending.actor, "guest");
  } else if (responding) {
    assert.deepEqual(resumed.pending, {
      ...response.pending,
      eligible: [target.id],
    });
  } else assert.equal(resumed.pending, undefined);
  assert.deepEqual(restore(resumed), restore(resolveAction(pending)));
  return resumed.fighters[0];
}

function inspect(group, npc, build) {
  const state = emptySession();
  state.guests = [{ id: "guest", name: "Guest", level: 5 }];
  state.npcs = [npc];
  state.slots = [planSlot({ id: npc.id })];
  const scene = buildBattle(state, prepare(state, [], 5));
  const [guest, actor] = scene.fighters;
  Object.assign(guest, { hp: 100, maxHp: 200, initiative: 10, reaction: true });
  actor.initiative = 20;
  const turn = advancePhase(beginInitiative(scene));
  const response = declareAction(
    advancePhase(advancePhase(advancePhase(turn))),
    {
      action: { name: "Trigger", kind: "Special", effect: "", cost: 0 },
      targets: [],
    },
  );
  const row = rows.get(group) ?? {
    cards: 0,
    full: 0,
    actions: 0,
    special: 0,
    prompts: 0,
    spells: 0,
    reactions: 0,
    noTrigger: 0,
    limited: 0,
  };
  rows.set(group, row);
  row.cards++;
  if (actor.abilities.length === maxNpcActions) row.full++;
  assert.deepEqual(actor.abilities, npc.actions);
  for (const i of actor.abilities.keys()) {
    const a = cardAction(actor, i);
    let target;
    try {
      target = exercise(turn, response, a);
    } catch (error) {
      throw new Error(
        [group, npc.level, npc.notes.split("\n")[0], a.name].join(" · "),
        { cause: error },
      );
    }
    row.actions++;
    if (a.kind === "Special") row.special++;
    const prompt =
      a.kind === "Special" && target.hp === guest.hp && !target.effects.length;
    if (prompt) row.prompts++;
    if (a.spell) row.spells++;
    if (a.uses) row.limited++;
    if (a.cost === "reaction") {
      row.reactions++;
      if (!a.trigger) row.noTrigger++;
    }
    if (list) {
      const key = [
        group,
        a.spell ?? a.name,
        prompt ? "Special (prompt)" : a.kind,
        a.cost,
        a.trigger ? "trigger" : "",
        a.pool ?? (a.uses ? "limited" : ""),
      ].join("\t");
      const entry = inventory.get(key) ?? {
        levels: new Set(),
        paths: new Set(),
        example: [
          npc.level,
          build?.path,
          build?.key,
          build?.ancestry,
          a.name,
          a.attack,
          a.reach,
          a.range,
          a.save && (a.basic ? "Basic " : "") + a.save,
          a.save && a.dc,
          a.area ? "area" : "",
          a.secondary ? a.damage + " + " + a.secondary.formula : a.damage,
          a.healing
            ? "healing"
            : a.secondary
              ? a.damageType + " + " + a.secondary.type
              : a.damageType,
          a.uses,
          a.traits,
          a.trigger,
          a.effect,
        ],
      };
      entry.levels.add(npc.level);
      if (build?.path) entry.paths.add(build.path);
      inventory.set(key, entry);
    }
  }
}

for (let level = -1; level <= 24; level++) {
  for (const role of npcRoles)
    inspect("Role · " + role, createNpc(role, level, "npc"));
  for (const name of [...classBuilds, ...creatureBuilds])
    inspect("Example · " + name, starterNpc(name, level, "npc"));
}
let index = 0;
const origins = Object.keys(ancestries);
for (const role of Object.keys(classes)) {
  for (const path of paths[role] ?? [""]) {
    for (const key of allowedKeys(role, path)) {
      for (let level = 1; level <= 20; level++) {
        const ancestry = origins[(index + level - 1) % origins.length];
        const build = { role, path, key, ancestry, automaticBonus: true };
        inspect("PC · " + role, createClassNpc(build, level, "npc"), build);
      }
      index++;
    }
  }
}

if (list) {
  console.log(
    [
      "Source",
      "Ability or spell",
      "Default",
      "Cost",
      "Trigger field",
      "Resource",
      "Observed levels",
      "Observed paths",
      ...[
        "level",
        "path",
        "key",
        "ancestry",
        "name",
        "attack",
        "reach",
        "range",
        "save",
        "DC",
        "area",
        "formula",
        "type",
        "uses",
        "traits",
        "trigger",
        "effect",
      ].map((field) => "Sample " + field),
    ].join("\t"),
  );
  for (const key of [...inventory.keys()].sort()) {
    const { levels, paths, example } = inventory.get(key);
    const fields = [
      [...levels].sort((a, b) => a - b).join(","),
      [...paths].join(", "),
      ...example,
    ];
    console.log(
      key +
        "\t" +
        fields
          .map((x) => String(x ?? "").replace(/[\r\n\t]+/g, " "))
          .join("\t"),
    );
  }
}
if (!list || process.argv.includes("--summary")) {
  const out = list ? new Console(process.stderr) : console;
  const totals = Object.fromEntries(
    Object.keys(rows.values().next().value).map((key) => [
      key,
      [...rows.values()].reduce((sum, row) => sum + row[key], 0),
    ]),
  );
  out.table({ ...Object.fromEntries(rows), Total: totals });
  out.log(
    index,
    "class/path/key combinations with",
    origins.length,
    "rotating ancestries",
  );
}
