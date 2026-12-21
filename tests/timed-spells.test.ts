import { test } from "node:test";
import assert from "node:assert/strict";
import { applySpell, casterGuide } from "../packages/domain/spell-effects.ts";
import { act, stats, skillCheck } from "../packages/domain/engine.ts";
import { active } from "../packages/domain/health.ts";
import {
  mitigation,
  actionList,
  incomingCheck,
} from "../packages/domain/play.ts";
import { dailyRecovery } from "../packages/domain/recovery.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import type { State } from "../packages/domain/model.ts";
function receive(s: State, label: string, rank: number, variant?: string) {
  return act(s, applySpell(s, label, rank, variant)).state;
}
test("Spell damage, skill bonuses and resistances stack once and expire", () => {
  const s = rangerSample();
  const song = receive(s, "Courageous Anthem", 2);
  assert.equal(casterGuide(song, "Fireball", 4)?.damage, "8d6+1");
  const hero = receive(song, "Stoke the Heart", 5);
  assert.equal(casterGuide(hero, "Fireball", 4)?.damage, "8d6+4");
  const rush = receive(s, "Athletic Rush", 1);
  assert.equal(stats(rush, "Speed").total, stats(s, "Speed").total! + 10);
  assert.equal(
    skillCheck(rush, "Athletics")!.total,
    skillCheck(s, "Athletics")!.total + 2,
  );
  const bless = receive(s, "Protection", 1);
  assert.equal(stats(bless, "AC").total, stats(s, "AC").total! + 1);
  const ward = receive(
    receive(s, "Armor of Bones", 5),
    "Protector's Sphere",
    5,
  );
  assert.equal(mitigation(ward, "piercing", "").resistance, 5);
  assert.equal(mitigation(ward, "sonic", "").resistance, 4);
  assert.equal(
    mitigation(act(ward, [{ kind: "advance", seconds: 60 }]).state, "fire", "")
      .resistance,
    0,
  );
});
test("Daily preparation ends linked wards even if the GM does not advance the clock", () => {
  let s = rangerSample();
  const base = stats(s, "Will").total!;
  s = receive(
    receive(receive(s, "Hidden Mind", 8), "Darkvision", 5),
    "Water Breathing",
    4,
  );
  assert.equal(incomingCheck(s, "Will", "mental", "").total, base + 4);
  assert.equal(incomingCheck(s, "Will", "poison", "").total, base);
  dailyRecovery(s, () => {});
  for (const label of ["Hidden Mind", "Darkvision", "Water Breathing"])
    assert.equal(active(s, label), undefined);
  assert.equal(incomingCheck(s, "Will", "mental", "").total, base);
});
test("Vitality, fast healing, sustained wards and granted actions use the same game clock", () => {
  let s = act(rangerSample(), [{ kind: "mode", mode: "Encounter" }]).state;
  s.hp = 5;
  const vigor = receive(s, "False Vitality", 4);
  assert.equal(vigor.temp, 16);
  assert.equal(vigor.tempSource, "False Vitality");
  const fast = receive(s, "Life Boost", 3);
  assert.equal(act(fast, [{ kind: "nextTurn" }]).state.hp, 11);
  const ops = applySpell(
    s,
    "Protective Wards",
    1,
    undefined,
    undefined,
    false,
    true,
  );
  const aura = act(s, ops).state;
  const round = act(aura, [{ kind: "nextTurn" }]).state;
  assert.ok(
    actionList(round).some((x) => x.name === "Sustain · Protective Wards"),
  );
  assert.equal(
    active(act(round, [{ kind: "nextTurn" }]).state, "Protective Wards"),
    undefined,
  );
  const kept = act(round, [
    { kind: "activity", label: "Sustain · Protective Wards", cost: 1 },
  ]).state;
  assert.equal(kept.turn!.actions, 2);
  assert.equal(active(kept, "Protective Wards")?.until, s.time + 18);
  assert.throws(
    () =>
      act(kept, [
        { kind: "activity", label: "Sustain · Protective Wards", cost: 1 },
      ]),
    /Sustain/,
  );
});
import { spellList } from "../packages/content/spells.ts";
import {
  spellDuration,
  sustained,
} from "../packages/content/spell-durations.ts";
import { spellSelfEffect } from "../packages/content/spell-guides.ts";
import {
  apprenticeWeapons,
  spellBuff,
} from "../packages/domain/spell-effects.ts";
import { operation } from "../packages/domain/model.ts";
test("Across all printed ranks, clocks are nonnegative and every recipient operation can be saved", () => {
  const recipients = new Set<string>();
  for (const { label, rank: base } of spellList) {
    for (let rank = Math.max(1, base); rank <= 10; rank++) {
      const seconds = spellDuration(label.toLowerCase(), rank);
      if (seconds !== undefined)
        assert.ok(Number.isSafeInteger(seconds) && seconds >= 0, label);
      const recipient = spellSelfEffect(label, rank);
      if (!recipient) continue;
      recipients.add(label);
      operation.parse({ kind: "condition", ...recipient });
    }
  }
  assert.ok(recipients.size >= 200);
  assert.equal(spellDuration("invisible item", 7), undefined);
  assert.equal(spellDuration("water breathing", 4), 0);
  assert.ok(sustained.has("summon animal"));
  assert.equal(spellDuration("summon animal", 3), 60);
  assert.equal(spellDuration("phantasmal minion", 3), 600);
});
test("Caster-dependent benefits use the wielded weapon and selected dream or aura", () => {
  const s = rangerSample(),
    dagger = s.items.find((x) => x.label === "Dagger")!;
  dagger.equipped = true;
  const [w] = apprenticeWeapons(s);
  assert.equal(w.name, "Dagger");
  const original = casterGuide(s, "Hand of the Apprentice", 3, 1, w.name)!;
  assert.equal(original.type, w.damageType);
  assert.match(original.hint, /Dagger/);
  const song = receive(s, "Courageous Anthem", 3);
  const withSong = casterGuide(song, "Hand of the Apprentice", 3, 1, w.name)!;
  assert.equal(withSong.damage?.match(/\+1\+1/), null);
  assert.equal(
    apprenticeWeapons(song)[0].damageMods.total,
    w.damageMods.total + 1,
  );
  assert.equal(spellBuff(s, "Fiery Body", 7, "Contact"), undefined);
  assert.equal(spellBuff(s, "Illusory Creature", 3, "Image Strike"), undefined);
  for (const [mode, skill] of [
    ["Voyaging", "Speed"],
    ["Glamor", "Deception"],
    ["Scholarship", "Arcana"],
  ]) {
    const buff = spellBuff(s, "Sweet Dream", 5, mode);
    assert.ok(buff?.adjustment?.targets.includes(skill), mode);
  }
  const fervor = receive(s, "Flaming Fusillade", 9);
  const fire = casterGuide(fervor, "Ignition", 9)!;
  assert.equal(fire.actions, 1);
  assert.match(fire.damage!, /\+9$/);
});
test("Refresh linked healing without duplicating the source or replacing unrelated temp HP", () => {
  const s = receive(rangerSample(), "Life Boost", 1);
  const stronger = receive(s, "Life Boost", 3);
  assert.equal(active(stronger, "Fast Healing")?.value, 6);
  assert.deepEqual(applySpell(stronger, "Life Boost", 2), []);
  assert.deepEqual(applySpell(stronger, "Life Boost", 3), []);
  const hurt = receive(rangerSample(), "Animal Form", 4);
  assert.equal(receive(hurt, "Insect Form", 3).tempSource, "Insect Form");
  const other = { ...s, temp: 30 };
  assert.equal(receive(other, "False Vitality", 2).temp, 30);
  assert.equal(
    act(
      other,
      applySpell(other, "False Vitality", 2, undefined, undefined, true),
    ).state.temp,
    10,
  );
});
import { unavailable } from "../packages/domain/turn.ts";
import { spellTemp } from "../packages/domain/spell-effects.ts";
test("Turn healing, fear, sleep and action restrictions apply only to matching effects", () => {
  const s = act(rangerSample(), [{ kind: "mode", mode: "Encounter" }]).state;
  s.hp = 5;
  const hymn = receive(s, "Hymn of Healing", 2);
  assert.equal(hymn.temp, 4);
  assert.equal(act(hymn, [{ kind: "nextTurn" }]).state.hp, 9);
  assert.equal(spellTemp("Zealous Conviction", 6), 12);
  assert.equal(spellTemp("Zealous Conviction", 9), 18);
  assert.equal(spellBuff(s, "Illusory Creature", 2, "Image Strike"), undefined);
  const fear = receive(s, "Courageous Anthem", 2);
  const base = stats(s, "Will").total!;
  assert.equal(incomingCheck(fear, "Will", "fear", "").total, base + 1);
  fear.effects.push({ label: "Veil of Dreams", value: 1, until: s.time + 60 });
  assert.equal(incomingCheck(fear, "Will", "sleep", "").total, base - 2);
  assert.equal(incomingCheck(fear, "Will", "mental", "").total, base);
  fear.effects.push({ label: "Grounded", value: 1, until: s.time + 6 });
  assert.match(unavailable(fear, 1, "Fly"), /Grounded/);
  fear.turn!.haste = true;
  fear.turn!.allegro = true;
  fear.turn!.actions = 1;
  assert.equal(unavailable(fear, 1, "Step"), "");
  assert.match(unavailable(fear, 1, "Interact"), /Step/);
});
import { spellVariants } from "../packages/content/spell-guides.ts";
import { frame } from "../packages/domain/model.ts";
test("Every recipient spell and use with a timed effect survives saving. Each Sustain has a playable continuation", () => {
  const start = act(rangerSample(), [
    { kind: "mode", mode: "Encounter" },
  ]).state;
  const recipients = new Set<string>(),
    maintained = new Set<string>();
  for (const { label, minimum, rank: base } of spellList) {
    const key = label.toLowerCase().replaceAll("’", "'");
    for (const mode of spellVariants.get(key) ?? [undefined]) {
      for (let rank = minimum || base || 1; rank <= 10; rank++) {
        const buff = spellBuff(start, label, rank, mode);
        if (!buff) continue;
        const note = [label, rank, mode].join(" ");
        recipients.add(label);
        const ops = applySpell(
          start,
          label,
          rank,
          mode,
          undefined,
          false,
          true,
        );
        assert.ok(ops.length, note);
        const applied = frame.parse(act(start, ops).state);
        const found = applied.effects.find(
          (e) => e.label === buff.label && e.origin === buff.origin,
        );
        assert.ok(found, note);
        if (!sustained.has(key) || !found.sustainLimit) continue;
        const next = act(applied, [{ kind: "nextTurn" }]).state;
        const action = "Sustain · " + found.label;
        assert.ok(
          actionList(next).some((a) => a.name === action),
          note,
        );
        const kept = act(next, [
          { kind: "activity", label: action, cost: 1 },
        ]).state;
        assert.equal(kept.turn!.actions, next.turn!.actions - 1, note);
        assert.ok(
          active(kept, found.label)!.until! <= found.sustainLimit,
          note,
        );
        maintained.add(label);
      }
    }
  }
  assert.equal(recipients.size, 250);
  assert.equal(maintained.size, 39);
});

test("An older Shadow Blast defense-only choice retains Will and uses the first damage type", () => {
  const s = rangerSample();
  const guide = casterGuide(s, "Shadow Blast", 5, 2, "Will");
  assert.equal(guide?.defense, "Will");
  assert.equal(guide?.type, "acid");
});
