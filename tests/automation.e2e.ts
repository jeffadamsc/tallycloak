import { test, expect } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";

test("Drinking uses stock, counteracts conflicting mutagens and applies a timed benefit", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button, capture } = controls(page);
  const first = "Juggernaut Mutagen (Moderate)",
    next = "Quicksilver Mutagen (Moderate)",
    energy = "Potion of Resistance (Greater)";
  await openSampleCopy(page, (s) => {
    s.temp = 0;
    for (const label of [first, next, energy])
      s.items.push({
        label,
        quantity: 2,
        equipped: false,
        category: "Consumables",
      });
  });
  await click("Filter equipment");
  await click("Use " + first);
  await expect(dialog).toContainText("10 temporary HP");
  await review();
  await expect(dialog).toContainText("Temporary HP");
  await confirm();
  await expect(button("Use " + first)).toContainText("1 left");
  await click("Use " + next);
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("stays active");
  await capture("mutagen-counteract");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(first);
  await click("Use " + next);
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("takes effect");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(next);
  await click("Undo");
  await expect(page.locator(".conditions")).toContainText(first);
  await click("Use " + energy);
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("Energy in this potion").selectOption("Fire");
  await review();
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Fireball");
  await dialog.getByLabel("Save DC").fill("25");
  await dialog.getByLabel("d20 face").fill("6");
  await expect(dialog).toContainText(/fire 15|Resistance 15/i);
  await click("Cancel");
});
test("Incoming damage and persistent conditions follow the spell and final save", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Blood Vendetta");
  await dialog.getByLabel("Save DC").fill("20");
  await dialog.getByLabel("d20 face").fill("13");
  await expect(dialog).toContainText("2d6 × ½");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(/bleed/i);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Vampiric Maiden");
  await dialog.getByLabel("Save DC").fill("25");
  await dialog.getByLabel("d20 face").fill("7");
  await expect(dialog).toContainText("Immobilized");
  await expect(dialog).toContainText("piercing");
  await expect(dialog).toContainText("void");
  await capture("maiden-save");
  await click("Cancel");
});
test("Outgoing persistent damage and Frightened depend on the target's save", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Spells");
  await click("Add spell");
  await dialog.locator("[name=rank]").selectOption("2");
  await dialog.locator("[name=label]").fill("Blistering Invective");
  await dialog.getByRole("checkbox", { name: /at will/i }).check();
  await review();
  await confirm();
  await click("Overview");
  await click("Filter spells");
  await click("Cast Blistering Invective");
  const save = dialog.getByLabel(/Ask the target for a Will save/);
  await save.selectOption("Critical failure");
  await expect(dialog).toContainText("Persistent fire · 2d6 × 2");
  await expect(dialog).toContainText("Target gains Frightened 2");
  await save.selectOption("Success");
  await expect(dialog).toContainText("Persistent fire · 2d6 × ½");
  await expect(dialog).not.toContainText("Target gains Frightened");
  await review();
  await confirm();
});
test("Remedies use the stored source, and a placed snare triggers once at its location", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    for (const label of ["Rending Snare", "Surging Serum (Major)"])
      s.items.push({
        label,
        category: "Consumables",
        equipped: false,
        quantity: 2,
      });
    s.effects.push({
      label: "Clumsy",
      value: 1,
      until: null,
      origin: "Fear",
      sourceDC: 21,
      sourceRank: 2,
    });
  });
  await click("Filter equipment");
  await click("Use Surging Serum (Major)");
  await expect(dialog.getByLabel("DC", { exact: true })).toHaveValue("21");
  await expect(dialog.getByLabel("Rank", { exact: true })).toHaveValue("2");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Counteracted");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Clumsy");
  await click("Use Rending Snare");
  await dialog.getByLabel("Location").fill("Bridge");
  await dialog.getByRole("checkbox").check();
  await review();
  await confirm();
  await click("Filter actions");
  const trigger = "Use Trigger Rending Snare · Bridge";
  await click(trigger);
  await dialog.getByLabel(/Target’s Reflex/).selectOption("Failure");
  await expect(dialog).toContainText("Persistent bleed · 2d6");
  await expect(dialog).toContainText("Clumsy 2");
  await capture("snare-trigger");
  await review();
  await confirm();
  await expect(button(trigger)).toHaveCount(0);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Rending Snare");
  await dialog.getByLabel("d20 face").fill("12");
  await expect(dialog).toContainText(/bleed/i);
  await expect(dialog).toContainText("10d8");
  await click("Cancel");
});
test("Energy breath costs an action and returns only after the rolled recharge", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Energy Breath Potion (Moderate)",
      category: "Consumables",
      equipped: false,
      quantity: 1,
    });
  });
  await click("Start encounter");
  await confirm();
  await click("Filter equipment");
  await click("Use Energy Breath Potion (Moderate)");
  await dialog.getByLabel("Energy in this potion").selectOption("Sonic");
  await review();
  await confirm();
  await click("Filter actions");
  await click("Use Energy Breath");
  await expect(dialog).toContainText("Basic Fortitude DC 29");
  await expect(button("Review")).toBeDisabled();
  await dialog
    .getByText("Enter a physical total or change dice")
    .last()
    .click();
  await dialog.getByLabel("Recharge in rounds").fill("2");
  await button("Roll").first().click();
  await click("Roll");
  await capture("energy-breath");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await expect(button("Use Energy Breath")).toHaveCount(0);
  await click("Next turn");
  await confirm();
  await expect(button("Use Energy Breath")).toHaveCount(0);
  await click("Next turn");
  await confirm();
  await expect(button("Use Energy Breath")).toBeVisible();
});
test("Time Shield skips rounds without shortening a sustained ward", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Time Shield Potion",
      category: "Consumables",
      equipped: false,
      quantity: 1,
    });
    s.effects.push({
      label: "Protective Wards",
      until: s.time + 12,
      sustainLimit: s.time + 60,
      value: 1,
    });
  });
  await click("Start encounter");
  await confirm();
  await click("Filter equipment");
  await click("Use Time Shield Potion");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Time outside play · rounds").fill("2");
  await click("Roll");
  await review();
  await confirm();
  await click("Next turn");
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Time Shield Potion");
  await click("Next turn");
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText(
    "Time Shield Potion",
  );
  await click("Next turn");
  await confirm();
  await click("Filter actions");
  const ward = "Use Sustain · Protective Wards";
  await click(ward);
  await review();
  await confirm();
  await expect(button(ward)).toHaveCount(0);
  await expect(page.locator(".conditions")).toContainText("Protective Wards");
  await expect(page.locator(".turnbar")).toContainText("2 left");
});
test("Affixing, retrieving and using a talisman updates the weapon without changing its permanent runes", async ({
  page,
}) => {
  const { click, review, confirm, button, dialog, capture } = controls(page);
  const crystal = "Potency Crystal (Major)";
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: crystal,
      quantity: 1,
      category: "Consumables",
      equipped: false,
    });
  });
  for (let i = 0; i < 2; i++) {
    await click("Filter equipment");
    await click("Use " + crystal);
    await dialog.getByLabel("Attach to").selectOption("0");
    await dialog.getByRole("checkbox").check();
    await review();
    await confirm();
    await click("Filter actions");
    if (!i) {
      await click("Use Remove " + crystal + " · Shortbow");
      await dialog.getByRole("checkbox").check();
      await review();
      await confirm();
    }
  }
  const activate = "Use Activate " + crystal + " · Shortbow";
  await click(activate);
  await expect(button("Review")).toBeDisabled();
  await dialog.getByRole("checkbox").check();
  await capture("crystal");
  await review();
  await confirm();
  await expect(button(activate)).toHaveCount(0);
  await expect(page.locator(".conditions")).toContainText("Potency Crystal");
  await click("Undo");
  await expect(button(activate)).toBeVisible();
});
test("Oils limit eligible targets and a cabochon spends exactly one reaction on a lowered shield", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Steel shield",
      category: "Shields",
      quantity: 1,
      equipped: true,
      talismans: ["Swift Block Cabochon"],
    });
    s.items.push({
      label: "Oil of Potency (Major)",
      category: "Consumables",
      quantity: 1,
      equipped: false,
    });
  });
  await click("Filter equipment");
  await click("Use Oil of Potency (Major)");
  await dialog.getByRole("combobox", { name: "Item" }).selectOption("1");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Oil of Potency");
  await click("Start encounter");
  await confirm();
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill("99");
  await dialog.getByLabel("Damage type", { exact: true }).fill("slashing");
  await dialog.getByLabel("Damage before doubling").fill("8");
  await dialog.getByLabel(/Swift Block Cabochon/).check();
  await expect(dialog).toContainText("Shield HP 20 → 14");
  await capture("swift-block");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("Reaction spent");
  await expect(page.locator(".conditions")).toContainText("Raised shield");
});
test("Special ammunition rolls a weapon Strike, applies a target save and spends no ordinary arrow", async ({
  page,
}) => {
  const { click, review, confirm, dialog, button, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    for (const label of [
      "Freezing Ammunition",
      "Slumber Arrow",
      "Glue Bomb (Moderate)",
    ])
      s.items.push({
        label,
        quantity: 2,
        equipped: false,
        category: "Consumables",
      });
  });
  await click("Start encounter");
  await confirm();
  await click("Filter equipment");
  await click("Use Freezing Ammunition");
  await expect(dialog).toContainText("2 actions including Strike");
  await dialog.getByLabel("Target AC").fill("23");
  await dialog.getByLabel("d20 face").fill("11");
  await dialog
    .getByLabel(/Target’s Fortitude save/)
    .selectOption("Critical failure");
  await expect(dialog).toContainText("Slowed 1 for 1 minute");
  await capture("freezing-ammunition");
  await review();
  await confirm();
  await expect(button("Use Freezing Ammunition")).toContainText("1 left");
  await expect(button("Use Arrows")).toContainText("40 left");
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await click("Use Glue Bomb (Moderate)");
  await dialog.getByLabel("Target AC").fill("10");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Immobilized");
  await review();
  await confirm();
  await click("Next turn");
  await confirm();
  await click("Use Slumber Arrow");
  await dialog.getByLabel("Target AC").fill("22");
  await dialog.getByLabel("d20 face").fill("12");
  await expect(dialog.getByLabel("Damage dice")).toHaveCount(0);
  await dialog.getByLabel(/Target’s Will save/).selectOption("Failure");
  await expect(dialog).toContainText("−5 feet");
  await review();
  await confirm();
});
test("Injury poison remains on a missed attack and leaves the weapon when it hits", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Black Adder Venom",
      quantity: 1,
      category: "Consumables",
      equipped: false,
    });
  });
  await click("Filter equipment");
  await click("Use Black Adder Venom");
  await dialog.getByLabel("Apply poison to").selectOption("Shortbow");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(
    "Poisoned · Black Adder Venom",
  );
  await click("Filter actions");
  await click("Shortbow attack 1 +14");
  await dialog.getByLabel("Target AC").fill("21");
  await dialog.getByLabel("d20 face").fill("3");
  await expect(dialog).toContainText("Poison remains");
  await review();
  await confirm();
  await click("Shortbow attack 1 +14");
  await dialog.getByLabel("Target AC").fill("21");
  await dialog.getByLabel("d20 face").fill("11");
  await expect(dialog).toContainText("Fortitude DC");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText(
    "Poisoned · Black Adder Venom",
  );
});
test("A scroll uses the spell dialog, a smoke ball uses its timer, and a dose can preview poison stages", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page, (s) => {
    for (const label of ["3rd-rank Scroll", "Smoke Ball (Lesser)", "Arsenic"])
      s.items.push({
        label,
        quantity: 2,
        category: "Consumables",
        equipped: false,
      });
  });
  await click("Filter equipment");
  await click("Use 3rd-rank Scroll");
  await dialog.getByLabel("Spell on this scroll").selectOption("Fireball");
  await expect(dialog).toContainText("6d6");
  await review();
  await confirm();
  await expect(button("Use 3rd-rank Scroll")).toContainText("1 left");
  await click("Use Smoke Ball (Lesser)");
  await expect(dialog).toContainText("5-foot burst");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(
    "Smoke Ball (Lesser)",
  );
  await click("Use Arsenic");
  await dialog
    .getByLabel(/Target’s Fortitude/)
    .selectOption("Critical failure");
  await expect(dialog).toContainText("Stage 2 after 10 min");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Arsenic");
});
test("Terrifying ammunition fills Will DC from the item and preserves frightened until the character calms down", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page);
  await click("Start encounter");
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Terrifying Ammunition");
  await expect(dialog.getByLabel("Save DC")).toHaveValue("20");
  await dialog.getByLabel("d20 face").fill("2");
  await expect(dialog).toContainText("Frightened");
  await review();
  await confirm();
  await click("Next turn");
  await confirm();
  await click("Filter actions");
  await click("Use Calm down");
  await review();
  await confirm();
  await expect(button("Use Calm down")).toHaveCount(0);
  await click("Next turn");
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Frightened");
});
test("Petrify reloads its Fortitude save and DC, then resolves before actions refresh", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page);
  await click("Start encounter");
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Petrify");
  await dialog.getByLabel("Save DC").fill("23");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Save at turn end");
  await page.reload();
  await click("Next turn");
  await expect(dialog).toContainText(/Fortitude save .*DC 23/);
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("Permanently petrified");
  await capture("petrify-save");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Petrified");
  await click("Undo");
  await expect(page.locator(".conditions")).toContainText("Slowed 2");
  await click("Next turn");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Slowed 1");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Slowed 1");
});
test("Will saves for Confusion and a dangerous order from Dominate occur at distinct times", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.effects.push(
      {
        label: "Controlled",
        origin: "Dominate",
        sourceRank: 6,
        value: 1,
        until: null,
        repeat: "Against nature",
        sourceDC: 21,
      },
      {
        label: "Confused",
        origin: "Confusion",
        sourceRank: 4,
        value: 1,
        until: s.time + 60,
        repeat: "Turn end",
        sourceDC: 21,
      },
    );
  });
  await click("Start encounter");
  await confirm();
  await click("Next turn");
  await expect(dialog).toContainText("Confusion");
  await dialog.getByLabel("Decline this turn’s save").check();
  await review();
  await confirm();
  await click("Order against my nature");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Controlled ends");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Controlled");
  await click("Next turn");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Confused");
});
