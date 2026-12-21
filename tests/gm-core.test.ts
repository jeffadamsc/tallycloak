import { test } from "node:test";
import assert from "node:assert/strict";
import { traps, hazardGuide, vehicles } from "../packages/content/gm-core.ts";
import { spellFactor } from "../packages/domain/play.ts";
import { projectSetup } from "../packages/domain/campaign-model.ts";
import { createProject, vehicleStats } from "../packages/domain/campaign.ts";
import { rollRange } from "../packages/domain/dice.ts";
test("Hazards declare defenses, checks, damage and degree exceptions", () => {
  assert.equal(traps.size, 32);
  for (const [name, p] of traps) {
    const g = hazardGuide(name);
    assert.ok(g);
    assert.ok(
      g?.source?.includes("Hazards.aspx?ID=") && g.hint && p.level >= 0,
    );
    if (g.damage) assert.ok(rollRange(g.damage), name);
    if (!["AC", "None"].includes(g.defense)) assert.ok(g.dc);
  }
  assert.equal(hazardGuide("unknown"), undefined);
  const fire = hazardGuide("  fireball rune ")!;
  assert.equal(fire.dc, 22);
  assert.equal(fire.damage, "6d6");
  assert.equal(spellFactor(fire, "Success"), 0.5);
  const song = hazardGuide("Ghostly Choir")!;
  assert.deepEqual(
    song.effects?.("Critical failure").map((x) => x.label),
    ["Frightened", "Fleeing"],
  );
  assert.equal(song.effects?.("Failure")[0].value, 2);
  assert.equal(song.effects?.("Critical success").length, 0);
  assert.equal(spellFactor(hazardGuide("Flensing Blades")!, "Success"), 0);
  assert.equal(
    spellFactor(hazardGuide("Slamming Door")!, "Critical failure"),
    1,
  );
});
test("Vehicle profiles create real campaign projects with skill-specific DCs, speed and breakage", () => {
  assert.equal(vehicles.size, 23);
  for (const [name, d] of vehicles) {
    for (const [skill, dc] of Object.entries(d.piloting)) {
      const project = createProject(
        projectSetup.parse({
          type: "Vehicle",
          model: name,
          piloting: skill,
          dc,
          speed: d.speed ?? 25,
          ac: d.ac,
          hp: d.hp,
          hardness: d.hardness,
          collision: d.collision,
        }),
      );
      if (project.type !== "Vehicle") assert.fail();
      assert.equal(project.maximum, d.hp);
      assert.equal(vehicleStats({ ...project, hp: 0 }).dc, dc + 5);
      assert.ok(rollRange(d.damage), name);
    }
  }
  assert.equal(vehicles.get("Airship")?.piloting["Piloting Lore"], 30);
  assert.equal(vehicles.get("Airship")?.piloting.Arcana, 32);
  assert.equal(vehicles.get("Cart")?.speed, undefined);
});
