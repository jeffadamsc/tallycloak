import { test } from "node:test";
import assert from "node:assert/strict";
import {
  profileDefaults,
  nextLanguage,
  languagePlan,
  sheetProfile,
  suggestedLanguages,
} from "../packages/domain/profile.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { act } from "../packages/domain/engine.ts";
import { operation } from "../packages/domain/model.ts";

test("Free-form stories survive profile-only changes and clear independently", () => {
  const original = rangerSample();
  const story = {
    shared: "  <Hook>\n& an emoji 🏹  ",
    private: "Play slowly.\n\n  Ask why.",
  };
  const op = { kind: "profile", data: { alignment: "Wandering" } } as const;
  const s = act(original, [operation.parse({ ...op, story })]).state;
  assert.deepEqual(s.story, story);
  assert.deepEqual(
    act(s, [{ ...op, data: { alignment: "Settled" } }]).state.story,
    story,
  );
  assert.doesNotMatch(JSON.stringify(sheetProfile(s)), /Hook|Play slowly/);
  const cleared = act(s, [{ ...op, story: { ...story, shared: "" } }]).state;
  assert.equal(cleared.story?.private, story.private);
  assert.equal(
    act(cleared, [{ ...op, story: { shared: "", private: "" } }]).state.story,
    undefined,
  );
  assert.throws(() =>
    operation.parse({ ...op, story: { ...story, private: "a".repeat(12001) } }),
  );
});

test("Languages and deities survive custom ancestry and manual profile overrides", () => {
  const s = rangerSample();
  s.build.ancestry = "Custom ancestry";
  s.progress!.origin!.deity = "Desna";
  assert.deepEqual(
    suggestedLanguages(s.build.ancestry),
    suggestedLanguages("Human"),
  );
  assert.equal(profileDefaults(s).deity, "Desna");
  assert.match(profileDefaults(s).languages!, /^Common/);
  s.profile = { deity: "Sarenrae" };
  assert.equal(sheetProfile(s).deity, "Sarenrae");
  const manual = structuredClone(sample);
  delete manual.profile;
  delete manual.progress;
  assert.equal(
    nextLanguage(manual),
    suggestedLanguages(manual.build.ancestry)[0],
  );
});
import { assemble, recommend } from "../packages/domain/planner.ts";
import { actionList } from "../packages/domain/play.ts";
import { hasFeat } from "../packages/domain/feat-rules.ts";
import { heritageNote } from "../packages/content/heritages.ts";
import { strikes } from "../packages/domain/strikes.ts";
test("Core heritages affect guided training, HP, natural attacks, defenses, senses and innate magic", () => {
  const make = (ancestry: string, heritage: string) =>
    assemble(
      recommend({ ancestry, heritage, role: "Fighter", name: "Kip" }),
      [],
    );
  const tripkee = make("Tripkee", "Poisonhide Tripkee");
  assert.ok(hasFeat(tripkee, "Toxic Skin"));
  assert.match(heritageNote(tripkee.progress!.heritage), /Fortitude/);
  const reaction = actionList(tripkee).find((x) => x.name === "Toxic Skin");
  assert.equal(reaction?.cost, -1);
  assert.equal(reaction?.frequency, 3600);
  const tengu = make("Tengu", "Mountainkeeper Tengu");
  assert.ok(
    tengu.spells.some(
      (x) =>
        x.label === "Vitality Lash" &&
        x.cost === null &&
        x.source.includes("Primal"),
    ),
  );
  assert.ok(!hasFeat(tengu, "Toxic Skin"));
  const ant = make("Kholo", "Ant Kholo");
  assert.equal(sheetProfile(ant).size, "Small");
  assert.equal(ant.progress!.skills.Deception, 1);
  assert.equal(sheetProfile(make("Kholo", "Cave Kholo")).senses, "Darkvision");
  assert.equal(sheetProfile(make("Ratfolk", "Snow Rat")).resistances, "Cold 1");
  assert.equal(
    sheetProfile(make("Tengu", "Wavediver Tengu")).specials,
    "Swim 15 ft",
  );
  assert.equal(
    make("Kobold", "Dragonscaled Kobold").hp -
      make("Kobold", "Cavernstalker Kobold").hp,
    4,
  );
  assert.ok(
    strikes(make("Tengu", "Taloned Tengu")).some((x) => x.name === "Talons"),
  );
  assert.equal(
    strikes(make("Tengu", "Dogtooth Tengu")).find((x) => x.name === "Beak")!
      .traits.deadly,
    8,
  );
  assert.ok(
    make("Catfolk", "Liminal Catfolk").spells.some(
      (x) => x.label === "Detect Magic" && x.cost === null,
    ),
  );
  assert.ok(
    make("Hobgoblin", "Shortshanks Hobgoblin").progress!.feats.some(
      (f) => f.label === "Ride",
    ),
  );
});
test("Unusual backgrounds preserve their own boost, skill, lore and spell rules", () => {
  const create = (background: string) =>
    assemble(recommend({ background, role: "Wizard", name: "Nyx" }), []);
  const feral = create("Feral Child");
  assert.equal(feral.progress!.allocation!.backgroundBoosts.length, 1);
  assert.ok(feral.progress!.skills.Survival && feral.progress!.skills.Nature);
  assert.match(sheetProfile(feral).senses!, /scent/);
  assert.equal(
    create("Amnesiac").progress!.allocation!.backgroundBoosts.length,
    3,
  );
  assert.ok(create("Blessed").spells.some((x) => x.label === "Guidance"));
  assert.ok(
    create("Returned").progress!.feats.some((x) => x.label === "Diehard"),
  );
  assert.ok(create("Cursed").progress!.skills["Curse Lore"]);
  assert.ok(create("Feybound").progress!.skills["Fey Lore"]);
  assert.equal(create("Haunted").progress!.skills.Occultism, 1);
  assert.equal(create("Royalty").progress!.skills.Society, 1);
  assert.match(
    create("Raised by Belief").progress!.feats[0].label,
    /Assurance/,
  );
});

import { propose, nextLevel } from "../packages/domain/planner.ts";
test("Language suggestions stay optional, named grants and custom entries are distinct", () => {
  const human = assemble(
    recommend({ role: "Wizard", name: "Jo", background: "Emissary" }),
    [],
  );
  assert.equal(profileDefaults(human).languages, "Common");
  const plan = languagePlan(human)!;
  assert.deepEqual(plan.sources, [
    ["Human", 1],
    ["Intelligence", 4],
    ["Emissary · Multilingual", 2],
  ]);
  assert.equal(plan.remaining, 7);
  assert.ok(plan.suggestions.includes("Elven"));
  human.profile = { languages: "Common, Elven, elven, Dock signs" };
  assert.equal(languagePlan(human)?.remaining, 5);
  assert.equal(sheetProfile(human).languages, human.profile.languages);
  const druid = assemble(
    recommend({
      role: "Druid",
      ancestry: "Halfling",
      heritage: "Nomadic Halfling",
      name: "Nim",
    }),
    [],
  );
  assert.deepEqual(languagePlan(druid)?.granted, [
    "Common",
    "Halfling",
    "Wildsong",
  ]);
  assert.deepEqual(languagePlan(druid, "Common, Dock signs")?.omitted, [
    "Halfling",
    "Wildsong",
  ]);
  assert.ok(languagePlan(druid)!.remaining >= 2);
});
test("Returned characters advance their Boneyard Lore automatically", () => {
  let s = assemble(
    recommend({ background: "Returned", role: "Wizard", name: "Mika" }),
    [],
  );
  for (let level = 1; level <= 15; level++) {
    if (level > 1) s = nextLevel(s, propose(s));
    assert.equal(
      s.progress!.skills["Boneyard Lore"],
      level >= 15 ? 4 : level >= 7 ? 3 : level >= 3 ? 2 : 1,
    );
  }
});
