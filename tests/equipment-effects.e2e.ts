import { test, expect } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
import type { State } from "../packages/domain/model.ts";

function carry(s: State, ...names: string[]) {
  for (const label of names)
    s.items.push({
      label,
      category: "Consumables",
      quantity: 2,
      equipped: false,
    });
}
test("Void healing previews HP and spends the oil only on confirmation", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  const oil = "Oil of Unlife (Minor)";
  await openSampleCopy(page, (s) => {
    carry(s, oil);
    s.hp = 10;
  });
  await click("Filter equipment");
  await click("Use " + oil);
  await click("Roll");
  await expect(dialog).toContainText("HP 10 →");
  await dialog.getByLabel(/I have void healing/).uncheck();
  await expect(dialog).not.toContainText("HP 10 →");
  await click("Cancel");
  await expect(button("Use " + oil)).not.toContainText("1 left");
  await click("Use " + oil);
  await click("Roll");
  await review();
  await confirm();
  await expect(button("Use " + oil)).toContainText("1 left");
  await click("Undo");
  await expect(button("Use " + oil)).not.toContainText("1 left");
});
test("Counteracting someone else's paralysis leaves the character unaffected", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  const salve = "Salve of Antiparalysis (Greater)";
  await openSampleCopy(page, (s) => carry(s, salve));
  await click("Filter equipment");
  await click("Use " + salve);
  await dialog.getByLabel("Track on my sheet").uncheck();
  await dialog.getByLabel("Effect rank").fill("4");
  await expect(dialog.getByLabel("Effect DC (if known)")).not.toHaveAttribute(
    "required",
  );
  await dialog.getByLabel("d20 face").fill("15");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByRole("button", { name: "Success", exact: true }).click();
  await expect(dialog).toContainText("Counteracted");
  await review();
  await confirm();
  await expect(button("Use " + salve)).toContainText("1 left");
  await expect(page.locator(".conditions")).not.toContainText("Paralyzed");
});
test("Item checks use an adhesive's opposing rank and a salve's fixed Medicine modifier", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  const solvent = "Absolute Solvent (Greater)";
  await openSampleCopy(page, (s) => carry(s, solvent, "Skinstitch Salve"));
  await click("Filter equipment");
  await click("Use " + solvent);
  await dialog.getByLabel("Adhesive").selectOption("other");
  await dialog.getByLabel("Target rank (optional)").fill("3");
  await dialog.getByLabel("Effect DC (if known)").fill("25");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Counteracted");
  await review();
  await confirm();
  await expect(button("Use " + solvent)).toContainText("1 left");
  await click("Use Skinstitch Salve");
  await dialog.getByLabel("Use salve").selectOption("fixed");
  await expect(dialog).toContainText("Medicine +13");
  await dialog.getByLabel("d20 face").fill("10");
  await review();
  await confirm();
  await expect(button("Use Skinstitch Salve")).toContainText("1 left");
});
test("Affixed effects check their trigger, target save and spell rank before discharge", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items[0].talismans = ["Dazing Coil"];
    s.items[5].equipped = true;
    s.items[5].talismans = ["Dispelling Sliver"];
  });
  await click("Filter actions");
  const daze = "Use Activate Dazing Coil · Shortbow";
  await click(daze);
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel(/Damage an off-guard/).check();
  await dialog.getByLabel(/Target’s Will/).selectOption("Critical failure");
  await expect(dialog).toContainText(/stunned/i);
  await capture("coil");
  await review();
  await confirm();
  await expect(button(daze)).toHaveCount(0);
  const dispel = "Use Activate Dispelling Sliver · Dagger";
  await click(dispel);
  await dialog.getByLabel(/Damage the target/).check();
  await dialog.getByLabel("Target rank (optional)").fill("5");
  await dialog.getByLabel("d20 face").fill("18");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByRole("button", { name: "Success", exact: true }).click();
  await expect(dialog).toContainText("Counteracted");
  await review();
  await confirm();
  await expect(button(dispel)).toHaveCount(0);
});
test("Melee talismans include the Strike and an alloy selection stays scoped to the weapon", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items[0].talismans = ["Alloy Orb (Low-Grade)"];
    s.items[5].equipped = true;
    s.items[5].talismans = ["Iron Equalizer"];
  });
  await click("Filter actions");
  await click("Use Activate Alloy Orb (Low-Grade) · Shortbow");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("Material").selectOption("Silver");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Silver");
  const iron = "Use Activate Iron Equalizer · Dagger";
  await click(iron);
  await dialog.getByLabel("Target AC").fill("20");
  await dialog.getByLabel("d20 face").fill("15");
  await review();
  await confirm();
  await expect(button(iron)).toHaveCount(0);
});
test("A snare can't occupy the same location twice and can be disarmed safely", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page, (s) => carry(s, "Rending Snare"));
  await click("Filter equipment");
  const place = async () => {
    await click("Use Rending Snare");
    await dialog.getByLabel("Location").fill("Threshold");
    await dialog.getByRole("checkbox").check();
  };
  await place();
  await review();
  await confirm();
  await place();
  await expect(dialog).toContainText("Already set at this location");
  await expect(button("Review")).toBeDisabled();
  await click("Cancel");
  await click("Filter actions");
  const trigger = "Use Trigger Rending Snare · Threshold";
  await click(trigger);
  await dialog.getByLabel(/Disarm while adjacent/).check();
  await expect(dialog.getByLabel(/Target’s Reflex/)).toHaveCount(0);
  await review();
  await confirm();
  await expect(button(trigger)).toHaveCount(0);
  await click("Undo");
  await expect(button(trigger)).toBeVisible();
});
test("Taking attack damage can clear confusion with a DC 11 flat check in the same review", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) =>
    s.effects.push({
      label: "Confused",
      value: 1,
      origin: "Confusion",
      sourceDC: 23,
      sourceRank: 4,
      until: s.time + 60,
      repeat: "Turn end",
    }),
  );
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill("99");
  await dialog.getByLabel("Damage type", { exact: true }).fill("slashing");
  await dialog.getByLabel("Damage before doubling").fill("4");
  const check = dialog
    .locator(".guidedroll")
    .filter({ hasText: "Recover from confusion" });
  await expect(check).toContainText("DC 11");
  await check.getByLabel("d20 face").fill("10");
  await expect(check).toContainText("Confused continues");
  await check.getByLabel("d20 face").fill("11");
  await expect(check).toContainText("Confused ends");
  await capture("confused-recovery");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Confused");
  await click("Undo");
  await expect(page.locator(".conditions")).toContainText("Confused");
});
test("The book index resolves base actions and variant spellings without adding duplicate shop entries", async ({
  page,
}) => {
  await page.goto("/");
  const { click, capture } = controls(page);
  await click("Reference");
  const kind = page.getByLabel("Filter by kind");
  const query = page.getByLabel("Search Reference");
  for (const [type, term, target] of [
    ["Rule", "Fist", "1d4 bludgeoning"],
    ["Rule", "Unarmored", "full Dexterity modifier"],
    ["Rule", "Alchemical Bomb", "20-foot range increment"],
    ["Equipment", "Alacritous Horsehoes", "Alacritous Horseshoes"],
    ["Equipment", "Meals", "Meal (Fine Dining)"],
    ["Affliction", "Sellswords's Folly", "Sellsword's Folly"],
    ["Affliction", "Cowards's Roots", "Coward's Roots"],
    ["Affliction", "Spider Sting venom", "Player Core · Spider Sting venom"],
  ]) {
    await kind.selectOption(type);
    await query.fill(term);
    await expect(
      page.locator("article").filter({ hasText: target }).first(),
    ).toBeVisible();
  }
  await capture("book-index");
});
test("An ally can spend a carried salve on a paralyzed or petrified character without using that character’s actions", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button, capture } = controls(page);
  const salve = "Salve of Antiparalysis (Greater)";
  await openSampleCopy(page, (s) => {
    carry(s, salve);
    s.effects.push(
      {
        label: "Paralyzed",
        origin: "Paralyze",
        value: 1,
        sourceDC: 27,
        sourceRank: 3,
        until: s.time + 60,
      },
      { label: "Petrified", origin: "Petrify", value: 1, until: null },
    );
  });
  await click("Start encounter");
  await confirm();
  await click("Filter equipment");
  await click("Use " + salve);
  await expect(dialog).toContainText("DC 27");
  await expect(dialog.getByLabel("Effect rank")).toHaveValue("3");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("An ally applies this dose to me").check();
  await expect(dialog).toContainText("Counteracted");
  await expect(dialog).toContainText("Petrified ends");
  await capture("ally-salve");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Paralyzed");
  await expect(page.locator(".conditions")).not.toContainText("Petrified");
  await expect(page.locator(".turnbar")).toContainText("3 left");
  await expect(button("Use " + salve)).toContainText("1 left");
  await click("Undo");
  await expect(page.locator(".conditions")).toContainText("Petrified");
});
test("Two pending saves resolve once each and use incapacitation only for the eligible spell", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.build.level = 13;
    s.effects.push(
      {
        label: "Slowed",
        origin: "Petrify",
        repeat: "Turn end",
        value: 2,
        sourceDC: 30,
        sourceRank: 6,
        until: null,
      },
      {
        label: "Confused",
        origin: "Confusion",
        repeat: "Turn end",
        value: 1,
        sourceDC: 21,
        sourceRank: 4,
        until: s.time + 60,
      },
    );
  });
  await click("Start encounter");
  await confirm();
  await click("Next turn");
  await expect(dialog).toContainText("Incapacitation");
  await expect(dialog).toContainText("Choose Next turn again");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Slowed 1");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(
    "Save resolved this turn",
  );
  await click("Next turn");
  await expect(dialog).toContainText("Confusion");
  await expect(dialog).not.toContainText("Incapacitation");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Confused");
  await expect(page.locator(".turnbar")).toContainText("2 left");
});
test("Cat's Eye Elixir applies only within range and restores the hidden target DC when unchecked", async ({
  page,
}) => {
  const { click, dialog } = controls(page);
  await openSampleCopy(page, (s) =>
    s.effects.push(
      { label: "Blinded", value: 1, until: null },
      { label: "Cat's Eye Elixir", value: 1, until: s.time + 60 },
    ),
  );
  await click("Shortbow attack 1 +14");
  const check = dialog.getByLabel(/target within 30 feet/);
  await expect(dialog).toContainText("Hidden · DC 11");
  await check.check();
  await expect(dialog).toContainText("Hidden · DC 5");
  await check.uncheck();
  await expect(dialog).toContainText("Hidden · DC 11");
});
test("The only eligible armor is selected automatically and an oil with no valid target can be used elsewhere", async ({
  page,
}) => {
  const { dialog, click, review, confirm, button } = controls(page);
  await openSampleCopy(page, (s) => {
    carry(s, "Tricky Liniment", "Shielding Salve", "Oil of Mending");
  });
  await click("Filter equipment");
  await click("Use Tricky Liniment");
  await expect(dialog.getByRole("combobox", { name: "Item" })).toHaveValue("1");
  await expect(dialog).toContainText("8 h");
  await review();
  await confirm();
  await click("Use Shielding Salve");
  await expect(dialog).toContainText("1 round");
  await review();
  await confirm();
  await click("Use Oil of Mending");
  const mine = dialog.getByLabel("Apply to my equipment");
  await expect(mine).not.toBeChecked();
  await mine.check();
  await expect(button("Review")).toBeDisabled();
  await expect(dialog).toContainText("No eligible item");
  await mine.uncheck();
  await review();
  await confirm();
  await expect(button("Use Oil of Mending")).toContainText("1 left");
});
test("Quick snares spend encounter actions, show the movement penalty and distinguish the wheel attack", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    carry(s, "Biting Snare", "Flying Blade Wheel Snare");
    s.progress!.feats.push(
      { kind: "Class feat", level: 4, label: "Snarecrafter Dedication" },
      { kind: "Class feat", level: 4, label: "Lightning Snares" },
    );
  });
  await click("Start encounter");
  await confirm();
  for (const [name, where] of [
    ["Biting Snare", "Ford"],
    ["Flying Blade Wheel Snare", "Path"],
  ]) {
    await click("Filter equipment");
    await click("Use " + name);
    await expect(dialog).toContainText("1 Interact action");
    await dialog.getByLabel("Location").fill(where);
    await dialog.getByRole("checkbox").check();
    await review();
    await confirm();
    await click("Filter actions");
    await click("Use Trigger " + name + " · " + where);
    if (name === "Biting Snare") {
      await dialog
        .getByLabel(/Target’s Reflex/)
        .selectOption("Critical failure");
      await expect(dialog).toContainText(/Speed/);
    } else
      await dialog.getByLabel(/Wheel attack result/).selectOption("Failure");
    await review();
    await confirm();
  }
  await expect(page.locator(".turnbar")).toContainText("1 left");
});
test("Incompatible special ammunition is refused and Spellstrike Ammunition waits for its payload", async ({
  page,
}) => {
  const { click, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    carry(s, "Stone Bullet", "Spellstrike Ammunition (Type I)");
    s.spells = [{ label: "Fear", rank: 1, source: "Test", cost: null }];
  });
  await click("Filter equipment");
  await click("Use Stone Bullet");
  await expect(dialog).toContainText(
    "Equip a loaded ranged weapon for sling bullets first",
  );
  await click("Close");
  await click("Use Spellstrike Ammunition (Type I)");
  await expect(dialog.getByLabel("Target AC")).toHaveCount(0);
  await dialog.getByLabel("Spell to load").selectOption("0");
  await expect(dialog.getByLabel("Target AC")).toBeVisible();
  await expect(dialog).toContainText("spent even on a miss");
});
test("A loaded spell spends its prepared copy and round together and previews the target condition", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  const ammo = "Spellstrike Ammunition (Type I)";
  await openSampleCopy(page, (s) => {
    carry(s, ammo);
    s.spells = [
      { label: "Fear", rank: 1, cost: null, source: "Test", prepared: true },
    ];
  });
  await click("Filter equipment");
  await click("Use " + ammo);
  await dialog.getByLabel("Spell to load").selectOption("0");
  await dialog.getByLabel("Target AC").fill("17");
  await dialog.getByLabel("d20 face").fill("12");
  await dialog.getByLabel(/Target’s Will/).selectOption("Failure");
  await expect(dialog).toContainText("Frightened 2");
  await review();
  await confirm();
  await expect(button("Use " + ammo)).toContainText("1 left");
  await click("Use " + ammo);
  await expect(
    dialog.locator('select option[value="0"]').filter({ hasText: "Fear" }),
  ).toBeDisabled();
  await click("Close");
  await click("Undo");
  await expect(button("Use " + ammo)).not.toContainText("1 left");
});
test("Applying adhesive advances exploration time, and thrown oil requires an ignition check after a hit", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page, (s) => {
    carry(s, "Everlasting Adhesive", "Oil", "Spirit Bulb");
    s.effects.push({
      label: "One minute marker",
      value: 1,
      until: s.time + 60,
    });
  });
  await click("Filter equipment");
  await click("Use Spirit Bulb");
  await expect(dialog).toContainText("Plant Form");
  await click("Close");
  await click("Use Everlasting Adhesive");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText(
    "One minute marker",
  );
  await click("Use Oil");
  await dialog.getByLabel("Target AC").fill("15");
  await dialog.getByLabel("d20 face").first().fill("19");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("d20 face").last().fill("10");
  await expect(dialog).toContainText("1d6");
  await click("Roll");
  await review();
  await confirm();
  await expect(button("Use Oil")).toContainText("1 left");
});
test("Skinstitch Salve can enhance treatment without spending another action", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => carry(s, "Skinstitch Salve"));
  await click("Start encounter");
  await confirm();
  await click("Filter equipment");
  await click("Use Skinstitch Salve");
  await dialog.getByLabel("Use salve").selectOption("free");
  await dialog.getByLabel("d20 face").fill("10");
  await dialog.getByRole("button", { name: "Success", exact: true }).click();
  await expect(dialog.locator(".rollresult")).toContainText("Critical success");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("3 left");
});
test("Quick Fix, missing attachment slots and the shield reaction each show the right next step", async ({
  page,
}) => {
  const { click, dialog, button } = controls(page);
  await openSampleCopy(page, (s) => {
    carry(s, "Potency Crystal", "Swift Block Cabochon");
    s.progress!.feats.push({
      kind: "Class feat",
      label: "Quick Fix",
      level: 4,
    });
    s.items.push({
      label: "Steel shield",
      quantity: 1,
      category: "Shields",
      equipped: true,
      talismans: ["Swift Block Cabochon"],
    });
  });
  await click("Filter equipment");
  await click("Use Potency Crystal");
  await dialog.getByLabel("Attach to").selectOption("0");
  await expect(dialog).toContainText("glue and string");
  await click("Cancel");
  await click("Use Swift Block Cabochon");
  await expect(dialog).toContainText("Carry one compatible item");
  await expect(button("Review")).toBeDisabled();
  await click("Cancel");
  await click("Filter reactions");
  await click("React with Activate Swift Block Cabochon · Steel shield");
  await click("Resolve incoming Strike");
  await expect(dialog.getByLabel("Attacker’s total")).toBeVisible();
});
test("The weapon-specific alloy selection and additional damage dice require the right talisman", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items[0].talismans = ["Bloodseeker Beak"];
    s.items[5].equipped = true;
    s.items[5].talismans = ["Exquisite Alloy Orb (Standard-Grade)"];
  });
  await click("Filter actions");
  await click("Use Activate Exquisite Alloy Orb (Standard-Grade) · Dagger");
  await dialog.getByLabel("Material").selectOption("Dawnsilver");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Dawnsilver");
  const action = "Use Activate Bloodseeker Beak · Shortbow";
  await click(action);
  await dialog.getByLabel(/Hit an off-guard/).check();
  await expect(dialog).toContainText("1d4");
  await click("Roll");
  await review();
  await confirm();
  await expect(button(action)).toHaveCount(0);
});
for (const label of [
  "Eye of Apprehension",
  "Savior Spike",
  "Bronze Bull Pendant",
  "Wolf Fang",
]) {
  test(
    "Resolve the affixed armor trigger and check for " + label,
    async ({ page }) => {
      const { click, dialog, review, confirm, button } = controls(page);
      await openSampleCopy(page, (s) => {
        s.build.level = 16;
        s.items[1].talismans = [label];
        s.items[1].equipped = true;
      });
      await click("Filter actions");
      const action = "Use Activate " + label + " · Leather armor";
      await click(action);
      if (label !== "Bronze Bull Pendant")
        await dialog.getByRole("checkbox").first().check();
      if (label === "Wolf Fang")
        await expect(dialog).toContainText("bludgeoning damage");
      else {
        await dialog.getByLabel("d20 face").fill("7");
        if (label === "Eye of Apprehension")
          await dialog.getByLabel("Second d20").fill("19");
      }
      await review();
      await confirm();
      await expect(button(action)).toHaveCount(0);
    },
  );
}
