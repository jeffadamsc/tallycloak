import { test, expect, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
test("Conditions distinguish duration, severity and actions lost in manual and spell flows", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page);
  await click("Add condition");
  const name = dialog.getByLabel("Condition or effect");
  const amount = dialog.locator('[name="value"]');
  await name.fill("Frightened");
  await dialog.getByLabel("Frightened value").fill("3");
  await name.fill("Blinded");
  await expect(amount).toHaveCount(0);
  await expect(dialog).toContainText("You can’t see");
  await dialog.getByLabel("Duration").selectOption("6");
  await capture("blinded");
  await review();
  await expect(dialog).toContainText("Active");
  await expect(dialog).not.toContainText("Blinded 1");
  await confirm();
  const effects = page.locator(".conditions");
  await expect(effects).toContainText("1 round left");
  await expect(effects).not.toContainText("Blinded 1");
  await effects.locator("button.plain").filter({ hasText: "Blinded" }).click();
  await expect(amount).toHaveCount(0);
  await expect(dialog.getByLabel("Duration")).toHaveValue("6");
  await click("Cancel");
  await click("Undo");
  await expect(effects).not.toContainText("Blinded");
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Blindness");
  await dialog.getByLabel("Save DC").fill("25");
  await dialog.getByLabel("d20 face").fill("9");
  await expect(dialog).toContainText("Apply Blinded · 1 min");
  await review();
  await confirm();
  await expect(effects).toContainText("1 min left");
  await click("Undo");
  await expect(effects).not.toContainText("Blinded");
  await click("Incoming effect");
  await click("Custom effect");
  await dialog.getByLabel("Add a condition").check();
  await dialog.getByLabel("Condition", { exact: true }).fill("Stunned");
  await expect(dialog.getByLabel("Total actions lost")).toBeVisible();
  await dialog.getByLabel("Stunned for").selectOption("6");
  await expect(amount).toHaveCount(0);
  await review();
  await confirm();
  await expect(effects).toContainText("Stunned");
  await expect(effects).not.toContainText("Stunned 1");
});

test("Private DCs, enemy attack totals and custom hazards need only the GM’s information", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture, button } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Heal");
  await expect(dialog.getByLabel("Healing from the GM")).toBeVisible();
  await dialog.getByLabel("Spell use").selectOption("Undead target");
  await expect(dialog).toContainText("Basic Fortitude save");
  await expect(dialog.getByLabel("Healing from the GM")).toHaveCount(0);
  await dialog.getByLabel("Spell or effect").fill("Slow");
  await expect(dialog).toContainText("Fortitude save");
  await dialog.getByLabel("d20 face").fill("9");
  await expect(button("Review")).toBeDisabled();
  await click("Failure");
  await expect(dialog).toContainText("Apply Slowed 1 · 1 min");
  await capture("private-save");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Slowed 1");
  await click("Undo");
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill("1");
  await expect(dialog).toContainText("Critical miss · No damage");
  await expect(
    dialog.getByLabel("This weapon deals splash damage"),
  ).toHaveCount(0);
  await dialog.getByLabel("Attacker’s total").fill("22");
  await expect(dialog).toContainText("Miss · No damage");
  await expect(
    dialog.getByLabel("This weapon deals splash damage"),
  ).toBeVisible();
  await expect(dialog.locator("[name=incomingDamage]")).toHaveCount(0);
  await dialog.getByLabel("Attacker’s total").fill("99");
  await dialog.getByLabel("Damage before doubling").fill("7");
  await expect(dialog).toContainText("HP 71 → 57");
  await dialog.getByLabel("GM already doubled").check();
  await expect(dialog).toContainText("HP 71 → 64");
  await review();
  await confirm();
  await click("Undo");
  await click("Incoming effect");
  await click("Custom effect");
  await dialog.getByLabel("Spell or effect").fill("Falling rocks");
  await dialog.getByLabel("Damage from the GM").fill("4");
  await review();
  await expect(dialog).toContainText("Falling rocks");
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "67");
});

test("Outgoing maneuvers and spells supply the skill, defense and result", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page);
  await click("Filter actions");
  await click("Use Trip");
  await expect(dialog).toContainText("Athletics");
  await expect(dialog.getByLabel("Roll type")).toHaveCount(0);
  await dialog.getByLabel("Target Reflex DC").fill("16");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Target falls prone");
  await expect(dialog).toContainText("1d6");
  await capture("trip");
  await review();
  await confirm();
  await click("Spells");
  await click("Add spell");
  await dialog.locator("[name=rank]").selectOption("1");
  await dialog.locator("[name=label]").fill("Fear");
  await dialog.getByRole("checkbox", { name: /at will/i }).check();
  await review();
  await confirm();
  await click("Overview");
  await click("Filter spells");
  await click("Cast Fear");
  await expect(dialog.getByLabel("Action cost")).toBeHidden();
  await expect(dialog.getByLabel("Target defense")).toHaveCount(0);
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await dialog
    .getByLabel(/Ask the target for a Will save/)
    .selectOption("Failure");
  await expect(dialog).toContainText("Target gains Frightened 2");
  await capture("outgoing-save");
  await review();
  await expect(dialog).toContainText("Frightened 2");
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Frightened");
});

test("Resolve incoming spells and check temporary modifiers separately from Build", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await expect(dialog.getByRole("button", { name: "Fireball" })).toHaveCount(0);
  await expect(dialog.getByLabel("Save DC")).toHaveCount(0);
  await dialog.getByLabel("Spell or effect").fill("Fireball");
  await expect(
    dialog.getByRole("combobox", { name: "Defense", exact: true }),
  ).toHaveCount(0);
  await expect(dialog).toContainText("Basic Reflex save +13");
  await expect(dialog).toContainText("6d6 fire damage");
  await expect(dialog.locator("[name=incomingDamage]")).toHaveCount(0);
  await expect(dialog.getByLabel("Total modifier")).toBeHidden();
  await capture("incoming-save");
  await dialog.getByLabel("Save DC").fill("20");
  await dialog.getByLabel("d20 face").fill("8");
  await dialog.getByLabel("Damage before halving").fill("23");
  await expect(dialog).toContainText("11 damage · HP 71 → 60");
  await dialog.getByText("Adjustments & rules").click();
  await dialog.getByLabel("Resistance", { exact: true }).fill("3");
  await expect(dialog).toContainText("8 damage · HP 71 → 63");
  await dialog.getByText("Adjustments & rules").click();
  await capture("fireball");
  await review();
  await expect(dialog).toContainText("Fireball · Reflex");
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "63");
  await click("Undo");
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Fear");
  await dialog.getByLabel("Save DC").fill("20");
  await dialog.getByLabel("d20 face").fill("6");
  await expect(dialog).toContainText("Apply Frightened 2");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Frightened 2");
  await click("Filter checks");
  await click("Roll Arcana");
  await expect(dialog).toContainText("Arcana -1");
  await expect(dialog.getByLabel("Total modifier")).toHaveValue("-1");
  await expect(dialog).toContainText("Frightened -2 status");
  await click("Cancel");
  await click("Build");
  await expect(
    page.locator(".checks button").filter({ hasText: "Arcana" }).locator("b"),
  ).toHaveText("+1");
  await expect(page.locator(".defensechecks")).toContainText("Reflex +13");
  await click("Overview");
  await capture("frightened");
  await click("Undo");
});

test("Turn tracking joins a Strike, potion, reaction and focus spell with their costs", async ({
  page,
}) => {
  const { click, review, confirm, dialog, button, capture } = controls(page);
  await openSampleCopy(page);
  await click("Damage");
  await dialog.getByLabel("Final damage after mitigation").fill("20");
  await expect(dialog).toContainText("71 → 51");
  await click("Confirm damage");
  await click("Start encounter");
  await confirm();
  await expect(button("Shortbow attack 2 +9")).toHaveCount(0);
  await click("Shortbow attack 1 +14");
  await expect(dialog.getByLabel("Action cost")).toBeHidden();
  await expect(dialog.getByLabel("Total modifier")).toBeHidden();
  await expect(dialog.getByLabel("Ammunition")).toBeHidden();
  await expect(dialog).toContainText("Attack 1 +14");
  await capture("attack-start");
  await dialog.getByLabel("Target AC").fill("18");
  await dialog.getByLabel("d20 face").fill("2");
  await expect(dialog).toContainText("Miss · no damage");
  await expect(dialog.getByLabel("Damage dice")).toHaveCount(0);
  await dialog.getByLabel("d20 face").fill("16");
  await expect(dialog).toContainText("Critical success");
  await expect(dialog).toContainText("× 2 + 1d10 deadly");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Damage dice").fill("11");
  await dialog.getByLabel("Deadly dice or total").fill("4");
  await click("Roll");
  await expect(dialog).toContainText("26 damage");
  await dialog.getByText("Enter a physical total or change dice").click();
  await capture("strike");
  await review();
  await expect(dialog).toContainText("11 × 2 = 22");
  await expect(dialog).toContainText("Shortbow · Deadly");
  await confirm();
  await expect(page.locator(".strikes")).toContainText("39 arrows");
  await expect(button("Shortbow attack 2 +9")).toBeVisible();
  await click("Filter equipment");
  await click("Use Healing potion (lesser)");
  await expect(dialog.getByLabel("Healing dice")).toHaveValue("2d8+5");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Healing dice").fill("12");
  await click("Roll");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "63");
  await expect(button("Use Healing potion (lesser)")).toContainText("1 left");
  await click("Filter reactions");
  await click("React with Aid");
  await dialog.getByLabel("d20 face").fill("10");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("Reaction spent");
  await click("Filter spells");
  await click("Cast Gravity Weapon");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("0 left");
  await expect(button("Cast Gravity Weapon")).toContainText("0/1 left");
  await expect(page.locator(".conditions")).toContainText("Gravity Weapon");
  await click("Next turn");
  await confirm();
  await reload(page);
  await expect(page.locator(".turnbar")).toContainText("Turn 2");
  await expect(page.locator(".turnbar")).toContainText("Reaction ready");
  await capture("encounter");
  for (let i = 0; i < 7; i++) {
    await click("Undo");
    await expect(page.locator(".recent .entry").first()).toContainText("Undid");
  }
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "71");
  await expect(page.locator(".strikes")).toContainText("40 arrows");
});

test("Filter action types, resolve a secret check and ready a reaction at the current penalty", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page);
  await click("Filter actions");
  const type = page.getByLabel("Action type", { exact: true });
  await type.selectOption({ label: "Exploration" });
  await click("Use Search");
  await expect(dialog).toContainText("GM rolls Perception");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await dialog.getByLabel("Minutes to advance").fill("10");
  await review();
  await confirm();
  await expect(page.locator(".clock")).toContainText("08:10");
  await click("Start encounter");
  await confirm();
  await type.selectOption({ label: "Free actions" });
  await click("Use Delay");
  await review();
  await confirm();
  await click("Return from Delay");
  await review();
  await confirm();
  await click("Use Release");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("3 left");
  await type.selectOption({ label: "Single actions" });
  await click("Use Force Open");
  await dialog.getByLabel("d20 face").fill("11");
  await review();
  await confirm();
  await type.selectOption({ label: "Activities" });
  await click("Use Ready");
  await dialog.getByLabel("Action to ready").fill("Strike");
  await dialog.getByLabel("Trigger", { exact: true }).fill("Door opens");
  await review();
  await confirm();
  await reload(page);
  await click("Readied · Strike");
  await dialog.getByRole("button", { name: /Shortbow/ }).click();
  await expect(dialog.getByLabel("Total modifier")).toHaveValue("9");
  await dialog.getByLabel("d20 face").fill("11");
  await capture("readied");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("Reaction spent");
  await expect(page.locator(".strikes")).toContainText("39 arrows");
});

test("Rest overrides apply recovery independently of the clock and preserve review and undo", async ({
  page,
}) => {
  const { click, button, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page);
  const hp = page.getByRole("meter");
  const clock = page.locator(".clock");
  await click("Damage");
  await dialog.getByLabel("Final damage after mitigation").fill("30");
  await click("Confirm damage");
  await click("Filter spells");
  await click("Cast Gravity Weapon");
  await review();
  await confirm();
  await click("Time & recovery");
  await dialog.getByRole("button", { name: "Short Rest", exact: true }).click();
  await expect(dialog.getByLabel("Refocus")).toBeChecked();
  await expect(dialog.getByLabel("Advance game clock")).not.toBeChecked();
  await dialog.getByLabel("HP recovered").fill("5");
  await capture("short-rest");
  await review();
  await expect(dialog).toContainText("clock unchanged");
  await click("Edit");
  await expect(dialog.getByLabel("HP recovered")).toHaveValue("5");
  await review();
  await confirm();
  await expect(hp).toHaveAttribute("aria-valuenow", "46");
  await expect(clock).toContainText("08:00");
  await expect(button("Cast Gravity Weapon")).toContainText("1/1 left");
  await click("Undo");
  await expect(button("Cast Gravity Weapon")).toContainText("0/1 left");
  await click("Long Rest");
  await expect(dialog).toContainText("Natural healing");
  const healed = Number(await dialog.getByLabel("HP recovered").inputValue());
  expect(healed).toBeGreaterThan(0);
  await expect(
    dialog.getByLabel("Include daily preparations"),
  ).not.toBeChecked();
  await capture("long-rest");
  await review();
  await confirm();
  await expect(hp).toHaveAttribute("aria-valuenow", String(41 + healed));
  await expect(clock).toContainText("08:00");
  await expect(button("Cast Gravity Weapon")).toContainText("0/1 left");
  await click("Long Rest");
  await dialog.getByLabel("Include daily preparations").check();
  await dialog.getByLabel("Slept in armor").check();
  await dialog.getByLabel("Advance game clock").check();
  await expect(dialog).toContainText("9 hours");
  await review();
  await expect(dialog).toContainText("Fatigued");
  await confirm();
  await reload(page);
  await expect(clock).toContainText("17:00");
  await expect(page.locator(".conditions")).toContainText("Fatigued");
  await expect(page.locator(".conditions")).not.toContainText("Gravity Weapon");
  await click("Filter spells");
  await expect(button("Cast Gravity Weapon")).toContainText("1/1 left");
  await click("Undo");
  await expect(clock).toContainText("08:00");
  await expect(button("Cast Gravity Weapon")).toContainText("0/1 left");
  await click("Redo");
  await expect(clock).toContainText("17:00");
  await click("Short Rest");
  await expect(dialog.getByLabel("Refocus")).toHaveCount(0);
  await dialog.getByLabel("Advance game clock").check();
  await review();
  await confirm();
  await expect(clock).toContainText("17:10");
});
test("Temporary HP, critical knockout, Toughness, recovery roll and healing share one history", async ({
  page,
}) => {
  const { click, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page);
  await click("Temp HP");
  await dialog.locator("[name=amount]").fill("4");
  await click("Confirm temporary hp");
  await click("Damage");
  await dialog.locator("[name=amount]").fill("75");
  await dialog.getByLabel("Knockout").selectOption("critical");
  await expect(dialog).toContainText("DC 11 recovery check");
  await click("Confirm damage");
  await expect(page.locator(".conditions")).toContainText("Dying 2");
  await expect(page.locator(".conditions")).toContainText("Unconscious");
  await click("Recovery check · DC 11");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Critical success");
  await click("Review");
  await expect(dialog).toContainText("Wounded");
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Dying 2");
  await click("Heal");
  await dialog.locator("[name=amount]").fill("6");
  await click("Confirm heal");
  await expect(page.locator(".conditions")).not.toContainText("Unconscious");
  await expect(page.locator(".conditions")).toContainText("Prone");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "6");
  await click("History");
  await expect(page.locator("main")).toContainText("Healed 6 HP");
  await capture("history");
});

test("Edit resources, roll dice, inspect defenses and save session notes", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await page.locator(".defensegrid button").first().click();
  await expect(dialog).toContainText("AC");
  await click("Close");
  await click("Add resource");
  await dialog.getByLabel("Resource name").fill("Favor");
  await dialog.getByLabel("Maximum").fill("4");
  await review();
  await confirm();
  await click("Edit Favor");
  await dialog.getByLabel("Current").fill("3");
  await review();
  await confirm();
  await click("Edit Favor");
  await expect(dialog.getByLabel("Current")).toHaveValue("3");
  await click("Cancel");
  await click("Roll dice");
  await dialog.getByLabel("Roll name").fill("Hazard total");
  await click("d12");
  await click("Roll");
  await expect(dialog.locator(".rollresult")).toContainText("1d12");
  await review();
  await confirm();
  await click("Notes");
  await dialog.getByLabel("Session notes").fill("Return to the ford.");
  await review();
  await confirm();
  await reload(page);
  await click("Notes");
  await expect(dialog.getByLabel("Session notes")).toHaveValue(
    "Return to the ford.",
  );
  await click("Cancel");
  await click("History");
  await expect(page.locator("main")).toContainText("Hazard total");
});

test("A companion and familiar can be added, edited, rolled back and reopened", async ({
  page,
}) => {
  const { click, confirm, dialog, review } = controls(page);
  await openSampleCopy(page);
  await click("Companions");
  await click("Add companion");
  const name = dialog.locator('input[maxlength="100"]');
  await name.fill("Bark");
  await click("Review companion");
  await confirm();
  await click("Edit");
  await name.fill("Sprig");
  await click("Review companion");
  await confirm();
  await expect(page.locator(".petgrid")).toContainText("Sprig");
  await click("Undo");
  await expect(page.locator(".petgrid")).toContainText("Bark");
  await click("Add familiar");
  await dialog.locator("input[name=label]").fill("Birdie");
  await click("Speech");
  await click("Flier");
  await review();
  await confirm();
  await expect(page.locator(".petgrid")).toContainText("Speech, Flier");
  await click("Edit familiar");
  await expect(dialog.locator("input[name=label]")).toHaveValue("Birdie");
});

test("Add a custom item, change its location, adjust coins and verify the history", async ({
  page,
}) => {
  const { click, confirm, dialog } = controls(page);
  await openSampleCopy(page);
  await click("Inventory");
  await click("Adjust coins");
  await dialog.locator(".moneygrid input").first().fill("2");
  await dialog.locator("[name=reason]").fill("Bounty");
  await click("Review balance");
  await confirm();
  await click("Add item");
  await dialog.getByLabel("Item name").fill("Field map");
  await click("Review item");
  await confirm();
  await click("Manage Field map");
  await dialog.locator("[name=location]").fill("Satchel");
  await click("Review item");
  await confirm();
  await expect(page.locator("main")).toContainText("Satchel");
  await click("Undo");
  await expect(page.locator("main")).not.toContainText("Satchel");
  await click("Redo");
  await expect(page.locator("main")).toContainText("Satchel");
});

test("Character settings, advancement, level revision and spell selection", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Build");
  await click("Edit build");
  await expect(dialog.getByLabel("Character name")).toHaveValue("Play test");
  await click("Close");
  await click("Settings");
  await click("Edit character");
  await dialog.getByLabel("Character name").fill("Explorer");
  await click("Review changes");
  await confirm();
  await expect(page.locator("body")).toContainText("Explorer");
  await click("Build");
  await click("Build character");
  await dialog.getByLabel("Character name").fill("Morning");
  await dialog.getByLabel("Class", { exact: true }).selectOption("Wizard");
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  await click("Spells");
  await click("Remove Force Barrage");
  await confirm();
  await click("Choose spells");
  await click("Clear spells");
  await expect(
    dialog.getByRole("button", { name: "Review spells" }),
  ).toBeDisabled();
  await click("Suggest spells");
  await click("Review spells");
  await confirm();
  await expect(page.locator("main")).toContainText("Force Barrage");
});

test("Local pack review, enable, search and disable", async ({ page }) => {
  const { click, dialog } = controls(page);
  await openSampleCopy(page);
  await click("Settings");
  await click("Content packs");
  await click("Load example");
  const source = "Table additions " + test.info().project.name;
  const json = dialog.getByLabel("Pack JSON");
  await json.fill((await json.inputValue()).replace("Table additions", source));
  await click("Review pack");
  await dialog.getByRole("checkbox").check();
  await click("Confirm enable");
  await expect(dialog).toContainText("Enabled");
  await click("Close");
  await click("Reference");
  await page.getByLabel("Filter by source").selectOption({ label: source });
  await expect(page.locator("main")).toContainText("Glimmer Thread");
  await click("Settings");
  await click("Content packs");
  await click("Disable");
  await click("Confirm disable");
  await expect(
    dialog.getByRole("button", { name: "Disable", exact: true }),
  ).toHaveCount(0);
});

test("Manual sheet can adopt a leveling profile and use its Constitution for rest", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  await page.goto("/");
  await click("Switch character");
  await click("New character");
  await click("Blank sheet");
  for (const [field, value] of Object.entries({
    name: "Tansy",
    ancestry: "Human",
    role: "Fighter",
    maxHP: "20",
  }))
    await dialog.locator('[name="' + field + '"]').fill(value);
  await dialog.locator("[name=full]").check();
  await click("Confirm & create");
  await click("Build");
  await click("Review current level");
  await expect(dialog).toContainText("before your first level-up");
  await dialog.screenshot({ path: test.info().outputPath("level-review.png") });
  await expect(dialog.locator('[name="Str"]')).toHaveAttribute("max", "4");
  await expect(dialog.locator('[name="Wis"]')).toHaveAttribute("max", "3");
  for (const [attr, mod] of Object.entries({
    Str: 4,
    Dex: 1,
    Con: 2,
    Int: 0,
    Wis: 1,
    Cha: 1,
  }))
    await dialog.locator('[name="' + attr + '"]').fill(String(mod));
  await dialog.locator('[name="Wis"]').fill("3");
  await expect(dialog.getByRole("alert")).toContainText("budget");
  await expect(
    dialog.getByRole("button", { name: "Review profile" }),
  ).toBeDisabled();
  await dialog.locator('[name="Wis"]').fill("1");
  await dialog.getByLabel("I checked").check();
  await click("Review profile");
  await confirm();
  await expect(
    page.getByRole("button", { name: "Level up", exact: true }),
  ).toBeVisible();
  await click("Overview");
  await click("Long Rest");
  await expect(dialog.getByLabel("HP recovered")).toHaveValue("2");
});

test("Affliction saves retain their DC across stages and undo", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await click("Poison, disease or curse");
  await dialog.getByLabel("Affliction name").fill("Marsh fever");
  await dialog
    .getByRole("combobox", { name: "Type", exact: true })
    .selectOption("Disease");
  await dialog.getByLabel("Highest stage").fill("3");
  await dialog.getByLabel("Save DC").fill("22");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("Critical failure · Stage 2");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await expect(tracker).toContainText("Marsh fever · Stage 2");
  await tracker.getByText("Marsh fever · Stage 2").click();
  await expect(dialog).toContainText("DC 22");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Affliction ends");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Marsh fever");
  await click("Undo");
  await expect(tracker).toContainText("Marsh fever · Stage 2");
});
test("Fall, falling object Reflex save and GM environmental dice produce reversible damage", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  const incoming = async (name: string) => {
    await click("Incoming effect");
    await dialog.getByLabel("Spell or effect").fill(name);
    await dialog.getByLabel("Spell or effect").press("Tab");
  };
  await incoming("Fall");
  await dialog.getByLabel("Distance fallen").fill("20");
  await expect(dialog).toContainText("10 damage · HP 71 → 61 · Prone");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Prone");
  await click("Undo");
  await incoming("Falling object");
  await dialog.getByLabel("Damage the object").fill("40");
  await expect(dialog).toContainText("DC 15");
  await dialog.getByLabel("d20 face").fill("5");
  await expect(dialog).toContainText("10 damage");
  await review();
  await confirm();
  await click("Undo");
  await incoming("Environmental damage");
  await dialog.getByLabel("Damage type").fill("Cold");
  await dialog.getByRole("combobox", { name: "GM’s roll" }).selectOption("4d6");
  await click("Roll");
  await review();
  await expect(dialog).toContainText("4d6");
  await confirm();
  await click("Undo");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "71");
});

test("Heroic Recovery stabilizes at zero without a wound, with undo", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Damage");
  await dialog.locator("[name=amount]").fill("71");
  await click("Confirm damage");
  const hero = page.getByRole("button", {
    name: /Heroic Recovery · spend all/,
  });
  await hero.click();
  await expect(dialog).toContainText("Hero Points");
  await confirm();
  const tracker = page.locator(".conditions");
  await expect(tracker).toContainText("Unconscious");
  await expect(tracker).not.toContainText("Wounded");
  await expect(tracker).not.toContainText("Dying 1");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "0");
  await click("Undo");
  await expect(hero).toBeVisible();
  await click("Undo");
  await click("Damage");
  await dialog.locator("[name=amount]").fill("71");
  await dialog.getByLabel("Knockout").selectOption("nonlethal");
  await click("Confirm damage");
  await expect(tracker).toContainText("Unconscious");
  await expect(hero).toHaveCount(0);
});

test("Private affliction DC, repeated poison and manual expiration", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page);
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Venom");
  await dialog.getByLabel("Highest stage").fill("4");
  await dialog.getByLabel("d20 face").fill("8");
  await expect(button("Review")).toBeDisabled();
  await click("Failure");
  await review();
  await confirm();
  const effects = page.locator(".conditions");
  await effects.getByText("Venom · Stage 1").click();
  await dialog.getByLabel("New exposure").check();
  await dialog.getByLabel("d20 face").fill("1");
  await click("Critical failure");
  await review();
  await confirm();
  await effects.getByText("Venom · Stage 3").click();
  await click("End affliction");
  await confirm();
  await expect(effects).not.toContainText("Venom");
});

test("Daily charges refresh only with preparation and restore on undo", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Inventory");
  await click("Manage Dagger");
  await dialog.getByLabel("Track item charges").check();
  await dialog.locator("[name=capacity]").fill("5");
  await dialog.locator("[name=remaining]").fill("4");
  await dialog.locator("[name=daily]").check();
  await click("Review item");
  await confirm();
  await page.getByLabel("Charges for Dagger").fill("2");
  await click("Spend charges");
  await confirm();
  await expect(page.locator("main")).toContainText("2/5 charges");
  await click("Overview");
  await click("Long Rest");
  await review();
  await expect(dialog).not.toContainText("Dagger charges");
  await confirm();
  await click("Time & recovery");
  await dialog.getByLabel("Activity").selectOption("prepare");
  await review();
  await expect(dialog).toContainText("Dagger charges");
  await confirm();
  await click("Inventory");
  await expect(page.locator("main")).toContainText("5/5 charges");
  await click("Undo");
  await expect(page.locator("main")).toContainText("2/5 charges");
});

test("Healing Hands shows the same rank 2 dice in Overview and when casting", async ({
  page,
}) => {
  const { button, click, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.progress!.feats.push({
      label: "Healing Hands",
      level: 1,
      kind: "Class feat",
    });
    s.spells.push({ label: "Heal", rank: 2, cost: null, source: "Test" });
  });
  await click("Filter spells");
  await expect(button("Cast Heal")).toContainText("2d10+16");
  await click("Cast Heal");
  await expect(dialog).toContainText("2d10+16");
});

test("Buy, equip, prepare and cast from a staff, then expire it on a declared new day", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await page.goto("/");
  await click("Build");
  await click("Build character");
  await dialog.getByLabel("Character name").fill("June");
  await dialog.getByLabel("Class", { exact: true }).selectOption("Cleric");
  await dialog.getByLabel("Starting level").selectOption("5");
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  await click("Inventory");
  await click("Shop");
  const item = "Staff of healing (greater)";
  await dialog.getByLabel("Search shop").fill(item);
  await dialog.locator(".shelfitem").first().click();
  await dialog.getByLabel("Price for " + item).selectOption("free");
  await click("Review cart");
  await confirm();
  const panel = page.locator(".staffactions");
  await page
    .locator(".entry")
    .filter({ has: panel })
    .getByRole("button", { name: "Equip", exact: true })
    .click();
  await confirm();
  await panel.locator("summary").first().click();
  await page.getByLabel("Extra charges").selectOption("1");
  await click("Prepare staff");
  await confirm();
  await expect(panel).toContainText("4 charges");
  await page.getByLabel("Staff spell").selectOption("1");
  await click("Cast Heal");
  await confirm();
  await expect(panel).toContainText("3 charges");
  await click("Undo");
  await expect(panel).toContainText("4 charges");
  await click("Overview");
  await click("Long Rest");
  await dialog.getByLabel("Include daily preparations").check();
  await review();
  await expect(dialog).toContainText("Expired at preparation");
  await confirm();
  await click("Inventory");
  await expect(panel).not.toContainText("4 charges");
});

test("Retraining a feat records its cost and reverses downtime", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  await page.goto("/");
  await click("Build");
  await click("Build character");
  await dialog.getByLabel("Character name").fill("Tarin");
  await click("Review build");
  await click("Confirm & create");
  await click("Build");
  await click("Edit build");
  await dialog
    .getByLabel("Class feat", { exact: true })
    .first()
    .selectOption("Double Slice");
  await dialog.locator(".retraining input").first().check();
  await dialog.locator(".retraining input[type=number][min='0']").fill("50");
  await click("Review retraining");
  await expect(dialog).toContainText("Double Slice");
  await confirm();
  await expect(page.locator("main")).toContainText("Double Slice");
  await click("Undo");
  await expect(page.locator("main")).toContainText("Sudden Charge");
});

test("Dispel Magic uses the casting modifier and counteract ranks without an attack penalty", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Spells");
  await click("Add spell");
  await dialog.locator("[name=rank]").selectOption("2");
  await dialog.locator("[name=label]").fill("Dispel Magic");
  await dialog.getByRole("checkbox", { name: /at will/i }).check();
  await review();
  await confirm();
  await click("Overview");
  await click("Filter spells");
  await click("Cast Dispel Magic");
  await dialog.getByLabel("Target effect DC").fill("15");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Counteracts through rank 5");
  await dialog.getByLabel("Target counteract rank").fill("6");
  await expect(dialog).toContainText("Too strong");
  await dialog.getByLabel("Target counteract rank").fill("4");
  await expect(dialog).toContainText("Counteracted");
  await review();
  await expect(dialog).toContainText("Counteracted");
  await confirm();
});
test("Hero Point rerolls replace a private save result and spend only on confirmation", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Slow");
  const face = dialog.getByLabel("d20 face");
  await face.fill("9");
  await click("Failure");
  await click("Reroll with 1 Hero Point");
  await expect(face).toHaveValue("");
  await click("Cancel reroll");
  await expect(face).toHaveValue("9");
  await click("Reroll with 1 Hero Point");
  await face.fill("17");
  await expect(button("Review")).toBeDisabled();
  await click("Success");
  await review();
  await expect(dialog).toContainText("Keep second d20 · 17");
  await expect(dialog).toContainText("Hero Points");
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Slowed 1");
  await click("Edit Hero Points");
  await expect(dialog.getByLabel("Current")).toHaveValue("0");
  await click("Cancel");
  await click("Undo");
  await click("Edit Hero Points");
  await expect(dialog.getByLabel("Current")).toHaveValue("1");
});

test("Grabbed and Stupefied share one disruption roll and a failed cast consumes actions", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Spells");
  await click("Add spell");
  await dialog.locator("[name=label]").fill("Ignition");
  await dialog.locator("[name=source]").fill("Test");
  await review();
  await confirm();
  await click("Overview");
  for (const label of ["Grabbed", "Stupefied"]) {
    await click("Add condition");
    await dialog.getByLabel("Condition or effect").fill(label);
    await review();
    await confirm();
  }
  await click("Start encounter");
  await confirm();
  await click("Filter spells");
  await click("Cast Ignition");
  await expect(dialog).toContainText("Grabbed + Stupefied · DC 6");
  const gate = dialog.locator("[name=grip],[name=stupefied]");
  await expect(gate).toHaveCount(1);
  await gate.fill("1");
  await expect(dialog).toContainText("Spell disrupted");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await click("Undo");
  await expect(page.locator(".turnbar")).toContainText("3 left");
});

test("Spellstrike shares a single weapon roll, spends the prepared spell and recharges separately", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await page.goto("/");
  await click("Build");
  await click("Build character");
  await dialog.getByLabel("Character name").fill("Ren");
  await dialog.getByLabel("Class", { exact: true }).selectOption("Magus");
  await click("Choose spells");
  await click("Clear spells");
  await click("Review build");
  await click("Confirm & create");
  await click("Spells");
  await click("Add spell");
  await dialog.locator("[name=rank]").selectOption("1");
  await dialog.locator("[name=label]").fill("Fear");
  await review();
  await confirm();
  await click("Overview");
  await click("Start encounter");
  await confirm();
  await click("Filter actions");
  await click("Use Spellstrike");
  const spell = dialog.getByLabel("Imbued spell");
  const fear = await spell
    .locator("option")
    .filter({ hasText: /^Fear · Rank/ })
    .first()
    .getAttribute("value");
  await spell.selectOption(fear!);
  await dialog.locator("[name=face]").fill("13");
  await dialog.locator("[name=dc]").fill("10");
  await expect(dialog).toContainText("Will save");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await expect(page.locator(".conditions")).toContainText(
    "Spellstrike expended",
  );
  await click("Use Recharge Spellstrike");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText(
    "Spellstrike expended",
  );
  await click("Filter spells");
  await expect(button("Cast Fear")).toContainText("Expended");
  await click("Undo");
  await click("Undo");
  await expect(button("Cast Fear")).toContainText("Prepared");
});
test("Drained changes current HP independently of Build and long-term downtime includes sleep", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Add condition");
  await dialog.getByLabel("Condition or effect").fill("Drained");
  await dialog.getByLabel("Drained value").fill("2");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuemax", "61");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "61");
  await click("Build");
  await expect(page.locator("main")).toContainText("Max HP 71");
  await click("Overview");
  await click("Filter actions");
  await page.getByLabel("Action type").selectOption("Downtime");
  await click("Use Long-Term Rest");
  await expect(dialog.locator("[name=minutes]")).toHaveValue("1440");
  await review();
  await confirm();
  await expect(page.locator(".clock")).toContainText("Day 2");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuemax", "66");
  await expect(page.locator(".conditions")).toContainText("Drained 1");
  await expect(page.locator(".conditions")).not.toContainText("Fatigued");
  await click("Undo");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuemax", "61");
});

test("Short Rest can skip Refocus or choose one of multiple depleted pools", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Start encounter");
  await confirm();
  await click("Short Rest");
  await expect(dialog.getByRole("alert")).toContainText("End the encounter");
  await dialog.getByRole("button", { name: "End encounter" }).click();
  await confirm();
  await click("Spend Focus Points");
  await confirm();
  await click("Short Rest");
  await dialog.getByLabel("Refocus").uncheck();
  await review();
  await expect(dialog.locator(".diff")).not.toContainText("Focus Points");
  await confirm();
  await click("Add resource");
  await dialog.getByLabel("Resource name").fill("Table focus");
  await dialog.locator("[name=recovery]").selectOption("Refocus");
  await review();
  await confirm();
  await click("Short Rest");
  await dialog.getByLabel(/Refocus/).selectOption("Table focus");
  await review();
  await expect(dialog.locator(".diff")).toContainText("Table focus");
  await expect(dialog.locator(".diff")).not.toContainText("Focus Points");
  await confirm();
  await click("Edit Focus Points");
  await expect(dialog.getByLabel("Current")).toHaveValue("0");
  await click("Cancel");
  await click("Edit Table focus");
  await expect(dialog.getByLabel("Current")).toHaveValue("1");
});
test("Long Rest requests an explicit GM total for a sheet without Constitution", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await page.goto("/");
  await click("Switch character");
  await click("New character");
  await click("Blank sheet");
  for (const [field, value] of Object.entries({
    name: "Uma",
    ancestry: "Elf",
    role: "Bard",
    maxHP: "16",
  }))
    await dialog.locator('[name="' + field + '"]').fill(value);
  await dialog.locator("[name=full]").uncheck();
  await dialog.getByLabel("Current HP").fill("4");
  await click("Confirm & create");
  await click("Long Rest");
  await expect(dialog).toContainText("Constitution is missing");
  await expect(dialog.getByLabel("HP recovered")).toHaveValue("");
  await click("Review");
  await expect(dialog.getByLabel("HP recovered")).toBeVisible();
  await dialog.getByLabel("HP recovered").fill("3");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "7");
  await click("Undo");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "4");
});

test("Persistent damage rolls once per type, assists, advances one turn, and survives reload", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page);
  await click("Add condition");
  await dialog.getByLabel("Condition or effect").fill("Persistent Damage");
  await expect(dialog.getByLabel("Duration")).toHaveCount(0);
  await dialog.getByLabel("Damage type").fill("fire");
  await dialog.getByLabel("Damage each turn").fill("1d6");
  await review();
  await confirm();
  await click("Incoming effect");
  await click("Custom effect");
  await dialog.getByLabel("Add a condition", { exact: true }).check();
  await dialog
    .getByLabel("Condition", { exact: true })
    .fill("Persistent Damage");
  await dialog.locator('[name="damageType"]').fill("bleed");
  await dialog.getByLabel("Damage each turn").fill("2");
  await review();
  await confirm();
  await click("Start encounter");
  await confirm();
  await page.getByRole("button", { name: "Assist recovery" }).first().click();
  await dialog.getByLabel("fire flat check").fill("8");
  await click("Review assisted recovery");
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await click("Next turn");
  await click("Roll damage and checks");
  await dialog.getByLabel("fire damage", { exact: true }).fill("3");
  await dialog.getByLabel("fire flat check").fill("12");
  await dialog.getByLabel("bleed flat check").fill("15");
  await expect(dialog).toContainText("HP 71 → 66");
  await capture("persistent-end-turn");
  await click("Review next turn");
  await confirm();
  await reload(page);
  await expect(page.locator(".turnbar")).toContainText("Turn 2");
  await expect(page.locator(".conditions")).toContainText(
    "1d6 persistent fire",
  );
  await expect(page.locator(".conditions")).not.toContainText(
    "persistent bleed",
  );
  await click("Undo");
  await expect(page.locator(".conditions")).toContainText("persistent bleed");
  await click("End encounter");
  await confirm();
  await click("Resolve persistent damage");
  await dialog.getByLabel("fire damage", { exact: true }).fill("5");
  await dialog.getByLabel("fire flat check").fill("19");
  await dialog.getByLabel("bleed flat check").fill("16");
  await click("Review damage");
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText(
    "persistent fire",
  );
});
test("Shield Block spends the reaction, breaks a shield and records item HP before temporary HP", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Steel shield",
      category: "Shields",
      equipped: true,
      quantity: 1,
    });
    s.temp = 5;
    s.progress!.feats.push({
      label: "Shield Block",
      level: 3,
      kind: "General feat",
    });
  });
  await click("Start encounter");
  await confirm();
  await page.getByLabel("Search actions").fill("Raise a Shield");
  await click("Use Raise a Shield");
  await review();
  await confirm();
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill("99");
  await dialog.getByLabel("Damage type", { exact: true }).fill("slashing");
  await dialog.getByLabel("Damage before doubling").fill("8");
  await dialog.getByLabel(/Shield Block/).check();
  await expect(dialog).toContainText("Shield HP 20 → 9");
  await expect(dialog).toContainText("HP 71 → 65");
  await capture("shield-block");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("Reaction spent");
  await expect(page.locator(".conditions")).not.toContainText("Raised shield");
  await click("Inventory");
  const item = page
    .locator(".gear button.plain")
    .filter({ hasText: "Steel shield" });
  await expect(item).toContainText("9/20 HP · Broken");
  await item.click();
  await dialog.getByLabel("Change HP").selectOption("restore");
  await dialog.getByLabel("HP restored").fill("11");
  await click("Review item HP");
  await confirm();
  await expect(item).toContainText("20/20 HP");
});
test("Mixed damage uses each resistance once and allows the player to direct a shared resistance", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.profile = { resistances: "all damage 7, fire 4" };
  });
  await click("Incoming effect");
  await click("Custom effect");
  await dialog.getByLabel("Damage type", { exact: true }).fill("fire");
  await dialog.getByLabel("Damage from the GM").fill("8");
  await click("Add damage type or dice total");
  await dialog.getByLabel("Additional type").fill("acid");
  await dialog.getByLabel("Additional damage").fill("8");
  await expect(dialog).toContainText("5 damage · HP 71 → 66");
  await dialog.getByLabel(/Apply all resistance/).selectOption("fire");
  await expect(dialog).toContainText("9 damage · HP 71 → 62");
  await capture("mixed-damage");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "62");
});
test("Thunderstrike separates two damage rolls and Ignition starts persistent fire on a critical hit", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.profile = { immunities: "electricity", weaknesses: "sonic 2" };
  });
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Thunderstrike");
  await dialog.getByLabel("Save DC").fill("21");
  await dialog.getByLabel("d20 face").fill("6");
  await dialog.getByLabel("sonic damage", { exact: true }).fill("3");
  await expect(dialog).toContainText("5 damage · HP 71 → 66");
  await review();
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Ignition");
  await dialog.getByLabel("Attacker’s total").fill("99");
  await dialog.getByLabel("Damage before doubling").fill("4");
  await expect(dialog).toContainText("1d4 persistent fire");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(
    "1d4 persistent fire",
  );
});

test("Session boundaries renew Hero Points separately while Regenerate heals only on turns", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 25;
  });
  await click("Time & recovery");
  await dialog.getByLabel("Activity").selectOption("end");
  await review();
  await confirm();
  await click("Time & recovery");
  await dialog.getByLabel("Activity").selectOption("start");
  await expect(dialog).toContainText("Hero Points · 0 → 1");
  await review();
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Regenerate");
  await expect(dialog).toContainText("Apply Regeneration 15");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "25");
  await click("Start encounter");
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "40");
  await click("Damage");
  await dialog.getByLabel("Final damage after mitigation").fill("7");
  await dialog.getByLabel("Damage types").fill("fire");
  await click("Confirm damage");
  await click("Next turn");
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "33");
  await click("Next turn");
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "48");
});
test("Manage a custom object's durability and direct damage", async ({
  page,
}) => {
  const { click, confirm, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({ label: "Lantern frame", quantity: 1, equipped: false });
  });
  await click("Inventory");
  const item = page
    .locator(".gear button.plain")
    .filter({ hasText: "Lantern frame" });
  await item.click();
  await dialog.getByText("Track object HP").click();
  await dialog.getByLabel("Maximum HP").fill("12");
  await dialog.getByLabel("Broken Threshold").fill("6");
  await dialog.getByLabel("Hardness", { exact: true }).fill("3");
  await click("Track HP");
  await confirm();
  await item.click();
  await dialog.getByLabel("Before Hardness").fill("10");
  await click("Review item HP");
  await confirm();
  await expect(item).toContainText("5/12 HP · Broken");
  await click("Undo");
  await expect(item).toContainText("12/12 HP");
});

test("Reactive Shield rechecks an incoming melee hit and the extra Shield Block survives a spent reaction", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  let targetAC = 0;
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Steel shield",
      category: "Shields",
      equipped: true,
      quantity: 1,
    });
    s.progress!.feats.push(
      ...[
        "Reactive Shield",
        "Shield Block",
        "Quick Shield Block",
        "Tactical Reflexes",
      ].map((label) => ({ label, kind: "Class feat", level: 1 })),
    );
    targetAC = s.build.AC!;
  });
  const bar = page.locator(".turnbar");
  await click("Start encounter");
  await confirm();
  await expect(bar).toContainText("Extra · Shield Block");
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill(String(targetAC));
  await dialog.getByLabel(/Reactive Shield/).check();
  await expect(dialog).toContainText("Miss · No damage");
  await review();
  await confirm();
  await expect(bar).toContainText("Reaction spent");
  await expect(bar).toContainText("Extra · Shield Block");
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill(String(targetAC + 4));
  await dialog.getByLabel("Damage from the GM").fill("8");
  await dialog.getByLabel(/Shield Block/).check();
  await expect(dialog).toContainText("Shield HP 20 → 17");
  await review();
  await expect(dialog).toContainText("Extra reaction · Shield Block");
  await confirm();
  await expect(bar).not.toContainText("Extra · Shield Block");
  await expect(bar).toContainText("Extra · Reactive Strike");
  await click("Next turn");
  await confirm();
  await expect(bar).toContainText("Extra · Shield Block");
  await expect(page.locator(".conditions")).not.toContainText("Raised shield");
});

test("Persistent alternatives validate dice, preserve the GM choice and support an ally's recovery", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.persistent = [{ label: "fire", formula: "1d4" }];
    s.temp = 2;
  });
  const effects = page.locator(".conditions");
  await click("Add condition");
  await dialog.getByLabel("Condition or effect").fill("Persistent Damage");
  await dialog.locator('[name="damageType"]').fill("fire");
  const formula = dialog.getByLabel("Damage each turn");
  await formula.fill("abc");
  await expect(dialog.getByRole("alert")).toContainText("positive dice");
  await formula.fill("1d6");
  await expect(dialog).toContainText("Already taking 1d4 fire");
  await dialog.getByLabel("The GM chose the new amount").check();
  await review();
  await confirm();
  await expect(effects).toContainText("1d6 persistent fire");
  await click("Resolve persistent damage");
  await dialog.getByLabel("fire damage", { exact: true }).fill("7");
  await dialog.getByLabel("fire flat check").fill("4");
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("fire damage", { exact: true }).fill("2");
  await expect(dialog).toContainText("Temporary HP absorbs 2");
  await click("Cancel");
  await click("Assist recovery");
  await dialog.getByLabel("Who helps?").selectOption("ally");
  await click("Roll flat check");
  await dialog.getByLabel("fire flat check").fill("10");
  await dialog.getByLabel("Recovery DC").fill("10");
  await expect(dialog).toContainText("Ends");
  await click("Review assisted recovery");
  await confirm();
  await expect(effects).not.toContainText("persistent fire");
  await click("Undo");
  await click("End persistent fire");
  await confirm();
  await expect(effects).not.toContainText("persistent fire");
});
test("Custom durations retain rounds and regeneration sources through edits", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page);
  const effects = page.locator(".conditions");
  await click("Add condition");
  await dialog.getByLabel("Condition or effect").fill("Regeneration");
  await dialog.getByLabel("Suppressed by damage types").fill("cold, fire");
  await dialog.locator("[name=value]").fill("8");
  await dialog.getByLabel("Duration").selectOption("rounds");
  await dialog
    .getByRole("spinbutton", { name: "Rounds", exact: true })
    .fill("3");
  await review();
  await confirm();
  const effect = effects
    .locator("button.plain")
    .filter({ hasText: "Regeneration" });
  await effect.click();
  await expect(dialog.getByLabel("Suppressed by damage types")).toHaveValue(
    "cold, fire",
  );
  await expect(
    dialog.getByRole("spinbutton", { name: "Seconds", exact: true }),
  ).toHaveValue("18");
  await dialog
    .getByRole("spinbutton", { name: "Minutes", exact: true })
    .fill("2");
  await dialog
    .getByRole("spinbutton", { name: "Seconds", exact: true })
    .fill("24");
  await review();
  await confirm();
  await reload(page);
  await effect.click();
  await expect(
    dialog.getByRole("spinbutton", { name: "Minutes", exact: true }),
  ).toHaveValue("2");
  await expect(
    dialog.getByRole("spinbutton", { name: "Seconds", exact: true }),
  ).toHaveValue("24");
  await expect(dialog.locator("[name=value]")).toHaveValue("8");
});
test("Critical-only and splash amounts apply once and removal recalculates the preview", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill("99");
  await dialog.getByLabel("Damage type", { exact: true }).fill("piercing");
  await dialog.getByLabel("Damage before doubling").fill("4");
  await click("Add damage type or dice total");
  await dialog.getByLabel("Additional type").fill("fire");
  await dialog.getByLabel("Additional damage").fill("3");
  await expect(dialog).toContainText("HP 71 → 57");
  for (const mode of ["critical", "splash"]) {
    await dialog.getByLabel("Damage rule").selectOption(mode);
    await expect(dialog).toContainText("HP 71 → 60");
    if (mode === "critical") {
      await dialog.getByLabel("Attacker’s total").fill("23");
      await expect(dialog).toContainText("HP 71 → 67");
      await expect(dialog).toContainText("Critical only · excluded");
      await dialog.getByLabel("Attacker’s total").fill("99");
    }
  }
  await click("Remove part");
  await expect(dialog).toContainText("HP 71 → 63");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "63");
});

test("Bomb Strikes spend the draw, throw and one item per attempt, including a miss", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture, button } = controls(page);
  const label = "Alchemist’s fire (moderate)";
  await openSampleCopy(page, (s) => {
    s.items.push({
      label,
      category: "Consumables",
      quantity: 3,
      equipped: false,
    });
  });
  await click("Start encounter");
  await confirm();
  await click("Filter equipment");
  await click("Use " + label);
  await expect(dialog).toContainText("Draw and throw · 2 actions");
  await dialog.getByLabel("d20 face").fill("17");
  await click("Critical hit");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Damage dice").fill("8");
  await click("Roll");
  await expect(dialog).toContainText("Target · 18 fire including splash");
  await expect(dialog).toContainText("4 persistent fire");
  await capture("bomb-strike");
  await review();
  await expect(dialog).toContainText("4 persistent fire");
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await expect(button("Use " + label)).toContainText("2 left");
  await click("Use " + label);
  await expect(dialog).toContainText("Not enough actions");
  await dialog.getByLabel("Already in hand").check();
  await dialog.getByLabel("d20 face").fill("6");
  await click("Critical miss");
  await expect(dialog).toContainText("Critical miss · no damage");
  await click("Miss");
  await expect(dialog).toContainText("Target only · 2 fire splash");
  await review();
  await confirm();
  await expect(button("Use " + label)).toContainText("1 left");
  await click("Undo");
  await expect(button("Use " + label)).toContainText("2 left");
});
test("Incoming bombs apply splash once, attach persistent damage and prefill secondary saves", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.profile = { resistances: "acid 1" };
  });
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Acid flask (moderate)");
  await click("Critical miss");
  await expect(dialog).toContainText("Critical miss · No damage");
  await click("Miss");
  await expect(dialog).toContainText("1 damage · HP 71 → 70");
  await expect(dialog).not.toContainText("Track 2d6 persistent");
  await click("Critical hit");
  await expect(dialog).toContainText("3 damage · HP 71 → 68");
  await expect(dialog).toContainText("Track 4d6 persistent acid");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(
    "4d6 persistent acid",
  );
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Blasting stone (moderate)");
  await click("Hit");
  await expect(dialog.getByLabel("Fortitude DC")).toHaveValue("20");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.getByLabel("Damage from the GM").fill("4");
  await expect(dialog).toContainText("Apply Deafened");
  await expect(dialog).toContainText("6 damage · HP 68 → 62");
  await capture("incoming-stone");
  await review();
  await confirm();
  await reload(page);
  await expect(page.locator(".conditions")).toContainText("Deafened");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "62");
});
test("Critical-hit immunity applies to weapon hits and leaves critical save failures unchanged", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.profile = { immunities: "critical hits" };
  });
  await click("Incoming effect");
  await click("Weapon attack");
  await click("Critical hit");
  await expect(dialog).toContainText("Normal damage · immune to critical hits");
  await dialog.getByLabel("Damage from the GM").fill("8");
  await expect(dialog).toContainText("8 damage · HP 71 → 63");
  await click("Miss");
  await dialog.getByLabel("This weapon deals splash damage").check();
  await dialog.getByLabel("Damage type", { exact: true }).fill("fire");
  await dialog.getByLabel("Splash to target").fill("3");
  await expect(dialog).toContainText("3 damage · HP 71 → 68");
  await review();
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Fireball");
  await dialog.getByLabel("Save DC").fill("28");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.getByLabel("Damage before doubling").fill("10");
  await expect(dialog).toContainText("20 damage · HP 68 → 48");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "48");
});

test("Bomber can protect allies, and incoming cold and electricity affect the sheet", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  const label = "Frost vial (lesser)";
  await openSampleCopy(page, (s) => {
    s.build.role = "Alchemist";
    s.progress!.path = "Bomber";
    s.progress!.attributes.Int = 4;
    s.progress!.feats.push({
      label: "Quick Bomber",
      level: 1,
      kind: "Class feat",
    });
    s.items.push({
      label,
      category: "Consumables",
      quantity: 1,
      equipped: false,
    });
  });
  await click("Filter equipment");
  await click("Use " + label);
  await expect(dialog).toContainText("Quick Bomber · 1 action");
  await dialog.getByLabel("Splash on a hit").selectOption("1");
  await dialog.getByLabel("d20 face").fill("12");
  await click("Hit");
  await click("Roll");
  await expect(dialog).toContainText("Only the target takes splash");
  await review();
  await expect(dialog).toContainText("4 cold splash to target only");
  await confirm();
  for (const [bomb, condition] of [
    [label, "Frost vial"],
    ["Bottled lightning (lesser)", "Off-guard"],
  ]) {
    await click("Incoming effect");
    await dialog.getByLabel("Spell or effect").fill(bomb);
    await click("Hit");
    await dialog.getByLabel("Damage from the GM").fill("2");
    await expect(dialog).toContainText("Apply " + condition);
    await review();
    await confirm();
    await expect(page.locator(".conditions")).toContainText(condition);
  }
});

test("Wand overcharging breaks on ten and destroys on nine, repair preserves daily use", async ({
  page,
}) => {
  const { click, confirm } = controls(page);
  const label = "Magic wand · rank 1 · Heal";
  await openSampleCopy(page, (s) => {
    s.items.push({
      label,
      category: "Wands",
      stockId: "Magic wand · rank 1",
      quantity: 1,
      equipped: false,
    });
  });
  await click("Inventory");
  const wand = page.locator(".gear").filter({ hasText: label });
  await click("Use wand");
  await confirm();
  const open = async (n: string) => {
    const details = wand.locator("details");
    if (!(await details.evaluate((el) => el.hasAttribute("open"))))
      await details.locator("summary").click();
    await wand.getByLabel("d20 face").fill(n);
    await click("Review overcharge");
    await confirm();
  };
  await open("10");
  await expect(wand).toContainText("Broken");
  await click("Record repair");
  await confirm();
  await expect(wand).toContainText("Overcharged today");
  await click("Undo");
  await expect(wand).toContainText("Broken");
  await click("Undo");
  await open("9");
  await expect(wand).toHaveCount(0);
  await click("Undo");
  await expect(wand).toContainText("Expended");
});
test("Investment slots persist through stowing and reset only at preparation", async ({
  page,
}) => {
  const { click, dialog, confirm, review } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({ label: "Tide ring", quantity: 1, equipped: true });
  });
  await click("Inventory");
  const main = page.locator("main");
  await click("Manage Tide ring");
  await dialog.getByLabel("Invested", { exact: true }).check();
  await click("Review item");
  await confirm();
  await expect(main).toContainText("2 active · 2 / 10 today");
  await page.getByLabel("Item status").selectOption("Invested");
  await expect(page.locator(".gear")).toHaveCount(2);
  const ring = page.locator(".gear").filter({ hasText: "Tide ring" });
  await ring.getByRole("button", { name: "Stow" }).click();
  await confirm();
  await expect(ring).toHaveCount(0);
  await expect(main).toContainText("1 active · 2 / 10 today");
  await click("Overview");
  await click("Long Rest");
  await review();
  await confirm();
  await click("Inventory");
  await expect(main).toContainText("1 active · 2 / 10 today");
  await click("Overview");
  await click("Time & recovery");
  await dialog.getByLabel("Activity").selectOption("prepare");
  await review();
  await confirm();
  await click("Inventory");
  await expect(main).toContainText("1 active · 1 / 10 today");
});

test("Persistent damage shows immunity, weakness and resistance before committing the combined hit", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.profile = {
      immunities: "fire",
      weaknesses: "cold 4",
      resistances: "acid 3",
    };
    s.persistent = [
      { label: "fire", formula: "1d6" },
      { label: "cold", formula: "2" },
      { label: "acid", formula: "5" },
    ];
  });
  await click("Resolve persistent damage");
  await click("Roll damage and checks");
  await expect(dialog).toContainText("Rolled");
  for (const type of ["fire", "cold", "acid"])
    await dialog.getByLabel(type + " flat check").fill("15");
  await expect(dialog).toContainText("Immune · Ends");
  await expect(dialog).toContainText("6 damage · Weakness 4");
  await expect(dialog).toContainText("2 damage · Resistance 3");
  await expect(dialog).toContainText("8 damage · HP 71 → 63");
  await click("Review damage");
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "63");
  await expect(page.locator(".conditions")).not.toContainText("persistent");
});
test("Bomb attacks on an unbuilt sheet ask for the modifier and preserve a private AC", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  const label = "Frost vial (lesser)";
  await openSampleCopy(page, (s) => {
    delete s.progress;
    s.items.push({
      label,
      category: "Consumables",
      quantity: 2,
      equipped: false,
    });
  });
  await click("Filter equipment");
  await click("Use " + label);
  await expect(dialog.getByLabel("Total modifier")).toHaveValue("");
  await dialog.getByLabel("Total modifier").fill("8");
  await dialog.getByLabel("d20 face").fill("7");
  await expect(button("Review")).toBeDisabled();
  await click("Miss");
  await review();
  await confirm();
  await expect(button("Use " + label)).toContainText("1 left");
});

test("Elixir bonuses drive only the relevant affliction saves until they expire", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  const antidote = "Antidote (lesser)",
    elixir = "Elixir of life (major)";
  await openSampleCopy(page, (s) => {
    s.hp = 48;
    for (const label of [antidote, elixir])
      s.items.push({
        label,
        category: "Consumables",
        equipped: false,
        quantity: 2,
      });
  });
  await click("Filter equipment");
  await click("Use " + antidote);
  await expect(dialog).toContainText(
    "+2 item bonus to Fortitude against poison for 6 hours",
  );
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(antidote);
  await click("Use " + elixir);
  await expect(dialog).toContainText(
    "+3 item bonus to saves against poison and disease",
  );
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Healing dice").fill("19");
  await click("Roll");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "67");
  const check = async (poison: number, disease: number) => {
    await click("Incoming effect");
    await click("Poison, disease or curse");
    await expect(dialog).toContainText("Fortitude +" + poison);
    await dialog
      .getByRole("combobox", { name: "Type", exact: true })
      .selectOption("Disease");
    await expect(dialog).toContainText("Fortitude +" + disease);
    await click("Cancel");
  };
  await check(14, 14);
  await click("Short Rest");
  await dialog.getByLabel("Advance game clock").check();
  await review();
  await confirm();
  await check(13, 11);
  await click("Undo");
  await check(14, 14);
});
test("Holy water restricts incoming damage to unholy characters and uses an outgoing simple Strike", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Holy water",
      category: "Consumables",
      quantity: 1,
      equipped: false,
    });
  });
  await click("Filter equipment");
  await click("Use Holy water");
  await expect(dialog).toContainText(
    "Only creatures with the unholy trait take damage",
  );
  await dialog.getByLabel("Already in hand").check();
  await dialog.getByLabel("d20 face").fill("8");
  await click("Hit");
  await click("Roll");
  await expect(dialog).toContainText("spirit including splash");
  await review();
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Holy water");
  await expect(dialog).toContainText("Holy water cannot damage you");
  await expect(dialog.getByLabel("Attacker’s total")).toHaveCount(0);
  await dialog.getByLabel("I have the unholy trait").check();
  await click("Critical hit");
  await dialog.getByLabel("Damage before doubling").fill("5");
  await expect(dialog).toContainText("11 damage · HP 71 → 60");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "60");
});

test("Heavy crossbow spends one bolt on a miss and a split reload survives a turn and undo", async ({
  page,
}) => {
  const { click, review, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items[0] = {
      label: "Heavy crossbow",
      category: "Weapons",
      equipped: true,
      quantity: 1,
    };
    s.items[2] = {
      label: "Bolts",
      category: "Ammunition",
      equipped: false,
      quantity: 6,
    };
  });
  await click("Use Hunted Shot");
  await expect(dialog).toContainText("Reload 0");
  await click("Close");
  await click("Start encounter");
  await confirm();
  const strikes = page.locator(".strikes");
  await page.getByRole("button", { name: /^Heavy crossbow attack 1/ }).click();
  await expect(dialog).toContainText("Reload for 2 actions");
  await dialog.getByLabel("Target AC").fill("30");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await expect(dialog).toContainText("Unloaded");
  await confirm();
  await expect(strikes).toContainText("5 bolts");
  await click("Reload Heavy crossbow");
  await dialog.getByLabel(/Spend 1 action now/).check();
  await capture("heavy-crossbow");
  await review();
  await confirm();
  await reload(page);
  await expect(strikes).toContainText("Reload · 1 action");
  await click("Next turn");
  await confirm();
  await click("Reload Heavy crossbow");
  await review();
  await confirm();
  await expect(
    page.getByRole("button", { name: /^Heavy crossbow attack 1/ }),
  ).toBeVisible();
  await expect(strikes).toContainText("5 bolts");
  await click("Undo");
  await expect(strikes).toContainText("Reload · 1 action");
});

test("Grabbed can disrupt an initial sling reload and costs one action without firing", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items[0] = {
      label: "Sling",
      category: "Weapons",
      equipped: true,
      quantity: 1,
    };
    s.effects.push({ label: "Grabbed", value: 1, until: null });
  });
  await click("Start encounter");
  await confirm();
  await page.getByRole("button", { name: /^Sling attack 1/ }).click();
  await click("Load before firing");
  await dialog.getByLabel(/Grabbed · DC 5/).fill("4");
  await expect(dialog).toContainText("Disrupted");
  await review();
  await confirm();
  await expect(page.getByLabel("2 actions left")).toBeVisible();
  await click("Reload Sling");
  await click("Roll d20");
  await dialog.getByLabel(/Grabbed · DC 5/).fill("5");
  await review();
  await confirm();
  await expect(
    page.getByRole("button", { name: /^Sling attack 1/ }),
  ).toBeVisible();
  await expect(page.getByLabel("1 action left")).toBeVisible();
});

test("Incoming venom fills the DC and damage, tracks stage timing and preserves other conditions", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.effects.push({
      label: "Enfeebled",
      value: 2,
      origin: "Curse",
      until: null,
    });
  });
  const tracker = page.locator(".conditions");
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Giant Scorpion Venom");
  await expect(dialog).toContainText("Fortitude DC 22");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("Critical failure · Stage 2");
  await click("Roll 2d8");
  await dialog.getByLabel("poison damage").fill("7");
  await expect(dialog).toContainText("7 damage after defenses");
  await review();
  await confirm();
  await expect(tracker).toContainText("From Giant Scorpion Venom");
  await tracker.getByText("Giant Scorpion Venom · Stage 2").click();
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await click("Advance 1 round");
  await confirm();
  await expect(tracker).toContainText("Save due now");
  await tracker.getByText("Giant Scorpion Venom · Stage 2").click();
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Affliction ends");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Scorpion");
  await expect(tracker).toContainText("From Curse");
  await click("Undo");
  await expect(tracker).toContainText("Save due now");
});
test("Delayed arsenic prompts once for damage on onset and prevents Retch until cured", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  const tracker = page.locator(".conditions");
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Arsenic");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("No damage now");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Sickened");
  await tracker.getByText("Arsenic · Stage 2").click();
  await click("Advance 10 min");
  await confirm();
  await tracker.getByText("Arsenic · Stage 2").click();
  await click("Roll 1d6");
  await review();
  await confirm();
  await expect(tracker).toContainText("Sickened 2");
  await tracker.getByText("Arsenic · Stage 2").click();
  await click("End affliction");
  await confirm();
  await expect(tracker).not.toContainText("Sickened");
});

test("Blinded defaults a bow target to hidden, failed targeting uses an attack, undo restores the shot", async ({
  page,
}) => {
  const { click, review, confirm, dialog, button } = controls(page);
  await openSampleCopy(page, (s) =>
    s.effects.push({ label: "Blinded", value: 1, until: null }),
  );
  await click("Start encounter");
  await confirm();
  await click("Shortbow attack 1 +14");
  await expect(dialog).toContainText("Hidden · DC 11 flat check");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await dialog.getByLabel("Hidden · DC 11 flat check").fill("11");
  await expect(dialog.getByLabel("d20 face")).toBeVisible();
  await dialog.getByLabel("Hidden · DC 11 flat check").fill("3");
  await expect(dialog).toContainText("No damage or effects");
  await review();
  await expect(dialog).toContainText("Hidden target · flat check");
  await confirm();
  await expect(button("Shortbow attack 2 +9")).toBeVisible();
  await click("Undo");
  await click("Shortbow attack 1 +14");
  await dialog
    .getByRole("combobox", { name: "Target visibility" })
    .selectOption("Concealed");
  await expect(dialog).toContainText("DC 5 flat check");
  await click("Roll flat check");
  await click("Cancel");
});
test("Stable at zero, advance the GM interval and wake prone at one HP", async ({
  page,
}) => {
  const { click, confirm, button, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 0;
    s.effects.push(
      { label: "Unconscious", value: 1, until: null },
      { label: "Prone", value: 1, until: null },
    );
  });
  await page.getByLabel("Minutes to advance").fill("9");
  await expect(button("Wake at 1 HP")).toBeDisabled();
  await page.getByLabel("Minutes to advance").fill("10");
  await click("Wake at 1 HP");
  await expect(dialog).toContainText("Awaken at 1 HP");
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Prone");
  await expect(page.locator(".conditions")).not.toContainText("Unconscious");
  await click("Undo");
  await expect(button("Wake at 1 HP")).toBeVisible();
});

test("Brain Worms prompts for Will after damage without advancing its stage", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  const tracker = page.locator(".conditions");
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Brain Worms");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await confirm();
  await tracker.getByText("Brain Worms · Stage 2").click();
  await click("Advance 1 day");
  await confirm();
  await click("Damage");
  await dialog.getByLabel("Final damage after mitigation").fill("3");
  await click("Confirm damage");
  await expect(tracker).toContainText("Will save due");
  await tracker.getByText("Brain Worms · Stage 2").click();
  await expect(dialog).toContainText("Will");
  await expect(dialog).toContainText("DC 28");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await confirm();
  await expect(tracker).toContainText("Confused");
  await expect(tracker).toContainText("Brain Worms · Stage 2");
  await expect(tracker).not.toContainText("Will save due");
});

test("Every guided poison, disease and curse selects the listed save, clears the prior roll and hides redundant fields", async ({
  page,
}) => {
  test.slow();
  const { click, dialog } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  const field = dialog.getByLabel("Spell or effect");
  const { afflictionGuides, sourceFor } =
    await import("../packages/content/affliction-guides.ts");
  for (const g of afflictionGuides.values()) {
    const source = sourceFor(g);
    await field.fill(g.name);
    await expect(dialog).toContainText(
      source.type + " · " + source.save + (g.dc ? " DC " + g.dc : ""),
    );
    await expect(dialog.getByLabel("Highest stage")).toHaveCount(0);
    await expect(dialog.getByLabel("d20 face")).toHaveValue("");
    if (g.dc) {
      await expect(dialog.getByLabel("Save DC")).toHaveCount(0);
      await dialog.getByLabel("d20 face").fill("1");
      await expect(dialog.locator(".resolution").first()).toBeVisible();
    } else await expect(dialog.getByLabel("Save DC")).toBeVisible();
  }
});
test("A curse can prevent HP recovery without preventing daily preparations", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 34;
  });
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Curse of Nightmares");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await confirm();
  await click("Long Rest");
  await expect(dialog.getByLabel("HP recovered")).toBeDisabled();
  await expect(dialog).toContainText("12 hours");
  await dialog.getByLabel("Include daily preparations").check();
  await expect(dialog).toContainText("13 hours");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "34");
  await page
    .locator(".conditions")
    .getByText("Curse of Nightmares · Active")
    .click();
  await click("End affliction");
  await confirm();
  await click("Long Rest");
  await expect(dialog.getByLabel("HP recovered")).toBeEnabled();
});
test("Ward damage and broken promises resolve the proper dice and retain their independent healing limits", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  const tracker = page.locator(".conditions");
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Wizard's Ward");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.getByLabel("Damage type dealt to the book").fill("fire");
  await dialog.getByLabel("fire damage").fill("15");
  await review();
  await confirm();
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Oath of the Flesh");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await confirm();
  await tracker.getByText("Oath of the Flesh · Active").click();
  await click("Record broken promise");
  await dialog.getByLabel("slashing damage").fill("9");
  await review();
  await confirm();
  await click("Long Rest");
  await expect(dialog).toContainText("limits healing to 47 HP");
});

test("Independent condition sources keep their own durations across removal, reload and undo", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page);
  const tracker = page.locator(".conditions");
  for (const [source, amount, duration] of [
    ["Frightful aura", "3", "60"],
    ["Haunt", "1", "6"],
  ]) {
    await click("Add condition");
    await dialog.getByLabel("Condition or effect").fill("Frightened");
    await dialog.locator("[name=value]").fill(amount);
    await dialog.getByText("Track a separate source").click();
    await dialog.getByLabel("Condition source").fill(source);
    await dialog.getByLabel("Duration").selectOption(duration);
    await review();
    await confirm();
  }
  await reload(page);
  await expect(tracker).toContainText("From Haunt");
  await expect(tracker).toContainText("From Frightful aura");
  await click("Remove Frightened from Frightful aura");
  await confirm();
  await expect(tracker).not.toContainText("Frightened 3");
  await expect(tracker).toContainText("Frightened 1");
  await click("Undo");
  await expect(tracker).toContainText("Frightened 3");
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Nethershade");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.getByLabel("void damage").fill("9");
  await dialog.getByLabel("poison damage").fill("6");
  await expect(dialog).toContainText("15 damage after defenses");
  await capture("affliction-damage");
});
test("Independent condition sources remain visible when immunity prevents a venom save and the GM supplies a custom DC", async ({
  page,
}) => {
  const { click, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.profile = { ...s.profile, immunities: "poison" };
  });
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Arsenic");
  await expect(dialog).toContainText("Arsenic · Immune");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await click("Use custom details");
  await dialog.getByLabel("Highest stage").fill("3");
  await dialog.getByLabel("Save DC").fill("26");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Resisted");
});
test("Guided clocks allow an early GM save without consuming a second exposure", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page);
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Giant Scorpion Venom");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.getByLabel("poison damage").fill("8");
  await capture("venom");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await tracker.getByText("Giant Scorpion Venom · Stage 2").click();
  await dialog.getByLabel("GM called for the next save now").check();
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Affliction ends");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Enfeebled");
  await click("Undo");
  await tracker.getByText("From Giant Scorpion Venom").click();
  await dialog.getByLabel("New exposure").check();
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(tracker).toContainText("Giant Scorpion Venom · Stage 2");
});
test("Guided clocks show Dazzled targeting and allow the GM to confirm a clearly observed target", async ({
  page,
}) => {
  const { click, dialog, capture } = controls(page);
  await openSampleCopy(page, (s) =>
    s.effects.push({ label: "Dazzled", value: 1, until: null }),
  );
  await click("Shortbow attack 1 +14");
  await expect(dialog).toContainText("Concealed · DC 5 flat check");
  await capture("dazzled-target");
  await dialog
    .getByRole("combobox", { name: "Target visibility" })
    .selectOption("Observed");
  await expect(dialog.getByLabel("d20 face")).toBeVisible();
  await expect(dialog.getByLabel("Concealed · DC 5 flat check")).toHaveCount(0);
});

test("Retch uses Spider Venom’s DC, removes Sickened and preserves the venom stage and Clumsy", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Spider Venom");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.getByLabel("poison damage").fill("4");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await expect(tracker).toContainText("Sickened 2");
  await click("Filter actions");
  await click("Use Retch");
  await expect(dialog).toContainText("DC 22");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Sickened");
  await expect(tracker).toContainText("Clumsy 1");
  await expect(tracker).toContainText("Spider Venom · Stage 2");
});

test("Blind-Fight bypasses concealment and lowers the hidden target check", async ({
  page,
}) => {
  const { click, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.effects.push({ label: "Dazzled", value: 1, until: null });
    s.progress!.feats.push({
      kind: "Class feat",
      level: 8,
      label: "Blind-Fight",
    });
  });
  await click("Shortbow attack 1 +14");
  await expect(dialog).toContainText("Blind-Fight ignores this flat check");
  await expect(dialog.getByLabel("d20 face")).toBeVisible();
  await dialog
    .getByRole("combobox", { name: "Target visibility" })
    .selectOption("Hidden");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await dialog.getByLabel("Hidden · DC 5 flat check").fill("5");
  await expect(dialog.getByLabel("d20 face")).toBeVisible();
});

test("Virulent disease rejects duplicate entry and tracks consecutive successes through undo", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  const { sourceFor, guideNamed } =
    await import("../packages/content/affliction-guides.ts");
  await openSampleCopy(page, (s) => {
    s.afflictions = [
      { ...sourceFor(guideNamed("Sewer Haze")!), stage: 1, due: s.time },
    ];
  });
  const tracker = page.locator(".conditions");
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Sewer Haze");
  await expect(dialog.getByRole("alert")).toContainText("Already active");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await expect(button("Review")).toHaveCount(0);
  await click("Open active affliction");
  await expect(dialog).toContainText("Sewer Haze · Stage 1");
  await dialog.getByLabel("d20 face").fill("14");
  await expect(dialog).toContainText("another success in a row");
  await review();
  await confirm();
  await expect(tracker).toContainText("1 success");
  await tracker.getByText("Sewer Haze · Stage 1").click();
  await dialog.getByLabel("GM called for the next save now").check();
  await dialog.getByLabel("d20 face").fill("14");
  await expect(dialog).toContainText("Affliction ends");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Sewer Haze");
  await click("Undo");
  await expect(tracker).toContainText("1 success");
});

for (const benefit of ["Strong-Blooded Dwarf", "Fast Recovery"]) {
  test(
    benefit + " removes two stages of an ordinary poison on a success",
    async ({ page }) => {
      const { dialog, review, confirm } = controls(page);
      const { sourceFor, guideNamed } =
        await import("../packages/content/affliction-guides.ts");
      await openSampleCopy(page, (s) => {
        if (benefit === "Strong-Blooded Dwarf") s.progress!.heritage = benefit;
        else
          s.progress!.feats.push({
            level: 1,
            kind: "General feat",
            label: benefit,
          });
        s.afflictions = [
          {
            ...sourceFor(guideNamed("Giant Scorpion Venom")!),
            stage: 2,
            due: s.time,
          },
        ];
      });
      const tracker = page.locator(".conditions");
      await tracker.getByText("Giant Scorpion Venom · Stage 2").click();
      await dialog.getByLabel("d20 face").fill("13");
      await expect(dialog).toContainText(benefit);
      await expect(dialog).toContainText("Success · Affliction ends");
      await review();
      await confirm();
      await expect(tracker).not.toContainText("Giant Scorpion Venom");
    },
  );
}

test("Poison expires at its limit in combat without requesting another save", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  const { sourceFor, guideNamed } =
    await import("../packages/content/affliction-guides.ts");
  await openSampleCopy(page, (s) => {
    s.afflictions = [
      {
        ...sourceFor(guideNamed("Giant Scorpion Venom")!),
        stage: 1,
        due: s.time + 6,
        expires: s.time + 6,
      },
    ];
  });
  await click("Start encounter");
  await confirm();
  const tracker = page.locator(".conditions");
  await tracker.getByText("Giant Scorpion Venom · Stage 1").click();
  await expect(dialog).toContainText("Effect ends in 1 round");
  await expect(dialog).toContainText("Advance turns to progress the clock");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await click("Cancel");
  await click("Next turn");
  await confirm();
  await expect(tracker).not.toContainText("Giant Scorpion Venom");
});

test("Curse details identify a lost skill rank and distinguish initiative from slashing damage", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  const { sourceFor, guideNamed } =
    await import("../packages/content/affliction-guides.ts");
  await openSampleCopy(page, (s) => {
    s.profile = { ...s.profile, immunities: "confused" };
    s.afflictions = [
      {
        ...sourceFor(guideNamed("Theft of Thought")!),
        stage: 1,
        skill: "Athletics",
      },
      { ...sourceFor(guideNamed("Sellsword's Folly")!), stage: 1, triggers: 1 },
      {
        ...sourceFor(guideNamed("Nightmare Fever")!),
        stage: 3,
        triggers: 1,
        due: s.time + 86400,
      },
    ];
  });
  const tracker = page.locator(".conditions");
  await tracker.getByText("Theft of Thought · Active").click();
  await expect(dialog).toContainText(
    "Athletics · Proficiency reduced by one rank",
  );
  await click("Cancel");
  await tracker.getByText("Sellsword's Folly · Active").click();
  await expect(dialog).toContainText("After combat initiative");
  await expect(dialog).toContainText("Immune to Confused");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Confused");
  await tracker.getByText("Nightmare Fever · Stage 3").click();
  await expect(dialog).toContainText("After slashing damage");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await confirm();
  await expect(tracker).toContainText("Frightened 2");
  await expect(tracker).not.toContainText("Will save due");
});

test("Phantom Pain remembers its DC and Retch ends both symptoms across reload and undo", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("phantom pain");
  await dialog.getByLabel("Save DC").fill("23");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.locator("[name=incomingDamage]").fill("5");
  await expect(dialog).toContainText("Sickened 2");
  await review();
  await confirm();
  await reload(page);
  const tracker = page.locator(".conditions");
  await expect(tracker).toContainText("Phantom Pain · ends with Sickened");
  await click("Filter actions");
  await click("Use Retch");
  await expect(dialog).toContainText("DC 23");
  await dialog.getByLabel("d20 face").fill("20");
  await capture("retch-phantom-pain");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Sickened");
  await expect(tracker).not.toContainText("persistent mental");
  await click("Undo");
  await expect(tracker).toContainText("persistent mental");
});
test("Tangle Vine Escape clears both consequences without freeing a second restraint", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.effects.push({
      label: "Immobilized",
      origin: "Net",
      value: 1,
      until: null,
      sourceDC: 19,
    });
  });
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Tangle Vine");
  await dialog.getByLabel("Attacker’s total").fill("50");
  await review();
  await confirm();
  await click("Filter actions");
  await click("Use Escape");
  await expect(dialog).toContainText("DC 19");
  await dialog
    .getByLabel(/Restraint to remove/)
    .selectOption("source:Tangle Vine");
  await expect(dialog).toContainText(
    "Success ends Tangle Vine and Immobilized",
  );
  await dialog.getByLabel("Roll type").selectOption("Unarmed attack");
  await dialog.getByLabel("Escape DC").fill("19");
  await dialog.getByLabel("d20 face").fill("20");
  await capture("escape-source");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await expect(tracker).not.toContainText("Tangle Vine");
  await expect(tracker).toContainText("From Net");
});
test("Spider Sting separates the touch from venom and carries the caster DC into later saves", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Spider Sting");
  await dialog.getByLabel("Save DC").fill("21");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog.getByLabel("poison damage", { exact: true })).toHaveCount(
    0,
  );
  await dialog.getByLabel("piercing damage", { exact: true }).fill("3");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.getByLabel("poison damage", { exact: true }).fill("2");
  await expect(dialog).toContainText("HP 71 → 66");
  await expect(dialog).toContainText("Stage 2 · Enfeebled 2");
  await capture("spider-sting");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await expect(tracker).toContainText("Fortitude save DC 21");
  await tracker.getByText("Spider Sting venom · Stage 2").click();
  await click("Advance 1 round");
  await confirm();
  await tracker.getByText("Spider Sting venom · Stage 2").click();
  await expect(dialog).toContainText("Fortitude DC 21");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Enfeebled");
});
test("Spider Sting keeps the piercing die on poison immunity and on a target critical success", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.profile = { ...s.profile, immunities: "poison" };
  });
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Spider Sting");
  await expect(dialog).toContainText("Immune to poison");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await dialog.getByLabel("piercing damage", { exact: true }).fill("2");
  await expect(dialog).toContainText("HP 71 → 69");
  await review();
  await confirm();
  await click("Spells");
  await click("Add spell");
  await dialog.locator("[name=rank]").selectOption("1");
  await dialog.locator("[name=label]").fill("Spider Sting");
  await dialog.getByRole("checkbox", { name: /at will/i }).check();
  await review();
  await confirm();
  await click("Overview");
  await click("Filter spells");
  await click("Cast Spider Sting");
  await dialog
    .getByLabel(/Ask the target for a Fortitude save/)
    .selectOption("Critical success");
  await expect(dialog).toContainText("Sting on touch");
  await expect(dialog).toContainText("No poison damage");
  await click("Roll");
  await review();
  await confirm();
});
test("Scar-Thick Skin and Acid Grip supply the right ongoing effect and assisted recovery DC", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.progress!.feats.push({
      kind: "Ancestry",
      level: 5,
      label: "Scar-Thick Skin",
    });
    s.persistent = [{ label: "bleed", formula: "2" }];
  });
  await click("Assist recovery");
  await expect(dialog.getByLabel("Recovery DC")).toHaveValue("10");
  await dialog.getByLabel(/Especially effective help/).check();
  await expect(dialog.getByLabel("Recovery DC")).toHaveValue("5");
  await dialog.getByLabel("bleed flat check").fill("5");
  await click("Review assisted recovery");
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Acid Grip");
  await dialog.getByLabel("Save DC").fill("28");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.locator("[name=incomingDamage]").fill("6");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await expect(tracker).toContainText("Acid Grip · −10 feet");
  await click("Resolve persistent damage");
  await dialog.getByLabel("acid damage", { exact: true }).fill("3");
  await dialog.getByLabel("acid flat check").fill("15");
  await click("Review damage");
  await confirm();
  await expect(tracker).not.toContainText("Acid Grip");
});

test("Ill Omen follows a failed save into the next skill check and consumes only on confirmation", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Ill Omen");
  await dialog.getByLabel("d20 face").fill("8");
  await click("Failure");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await expect(tracker).toContainText(
    "Ill Omen · next attack roll or skill check",
  );
  await click("Filter checks");
  await click("Roll Arcana");
  await click("Roll twice");
  await expect(dialog.getByLabel("Second d20")).not.toHaveValue("");
  await click("Cancel");
  await click("Roll Arcana");
  await dialog.getByLabel("d20 face").fill("20");
  await dialog.getByLabel("Second d20").fill("4");
  await expect(dialog.locator(".rollresult").first()).toContainText("4 +");
  await capture("ill-omen");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Ill Omen");
  await click("Undo");
  await expect(tracker).toContainText("Ill Omen");
});
test("Ill Omen cancels Sure Strike once and keeps the lower attack die for the rest of a critical failure", async ({
  page,
}) => {
  const { dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.effects.push(
      { label: "Ill Omen", origin: "Ill Omen", value: 2, until: s.time + 6 },
      { label: "Sure Strike", value: 1, until: s.time + 6 },
    );
  });
  const attack = page.getByRole("button", { name: /^Shortbow attack 1/ });
  await attack.click();
  await expect(dialog).toContainText("Sure Strike and Ill Omen cancel");
  await expect(dialog.getByLabel("Second d20")).toHaveCount(0);
  await dialog.getByLabel("Target AC").fill("50");
  await dialog.getByLabel("d20 face").fill("9");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText(
    "Sure Strike immunity",
  );
  await attack.click();
  await dialog.getByLabel("Target AC").fill("50");
  await dialog.getByLabel("d20 face").fill("4");
  await dialog.getByLabel("Second d20").fill("11");
  await expect(dialog.locator(".rollresult").first()).toContainText("4 +");
  await review();
  await confirm();
});
test("Mountain Resilience ticks once for a fully blocked physical attack and returns on undo", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) =>
    s.effects.push({
      label: "Mountain Resilience",
      value: 4,
      until: s.time + 1200,
    }),
  );
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill("28");
  await dialog.getByLabel("Damage type", { exact: true }).fill("slashing");
  await dialog.locator("[name=incomingDamage]").fill("3");
  await expect(dialog).toContainText("Mountain Resilience loses 1 minute");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await expect(tracker).toContainText("19 min left");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "71");
  await click("Undo");
  await expect(tracker).toContainText("20 min left");
});

test("Sound Body remembers the caster DC and rank, pauses the whole source and restores it after a round", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.effects.push({
      label: "Sickened",
      origin: "Phantom Pain",
      sourceDC: 19,
      sourceRank: 4,
      value: 1,
      until: s.time + 60,
    });
    s.persistent = [
      {
        label: "mental",
        origin: "Phantom Pain",
        formula: "4d4",
        until: s.time + 60,
      },
    ];
  });
  await click("Spells");
  await click("Add spell");
  await dialog.locator("[name=rank]").selectOption("2");
  await dialog.locator("[name=label]").fill("Sound Body");
  await dialog.getByRole("checkbox", { name: /at will/i }).check();
  await review();
  await confirm();
  await click("Overview");
  await click("Filter spells");
  await click("Cast Sound Body");
  await dialog
    .getByLabel("Spell target on this sheet")
    .selectOption({ index: 1 });
  await expect(dialog.getByLabel(/Target counteract rank/)).toHaveValue("4");
  await expect(dialog.getByLabel("Target effect DC")).toHaveValue("19");
  // Level 5 + trained 2 + Ranger Wisdom 3 − Sickened 1.
  await expect(dialog.getByLabel("Total modifier")).toHaveValue("9");
  await dialog.getByLabel("d20 face").fill("10");
  await expect(dialog).toContainText("Suppressed until your next turn");
  await capture("sound-body-suppression");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await expect(tracker).toContainText("Phantom Pain · Suppressed");
  await expect(tracker).not.toContainText("persistent mental");
  await reload(page);
  await click("Start encounter");
  await confirm();
  await click("Next turn");
  await confirm();
  await expect(tracker).toContainText("Sickened 1");
  await expect(tracker).toContainText("ends with Sickened or in 60s");
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Sound Body");
  await dialog
    .getByLabel("Spell target on this sheet")
    .selectOption({ index: 1 });
  await dialog.getByLabel(/caster suppressed/).check();
  await expect(dialog).toContainText("Pause this source");
  await dialog.getByLabel(/caster suppressed/).uncheck();
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Phantom Pain");
});
test("Editing a named condition and choosing a Retch source preserves the other cause", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) =>
    s.effects.push(
      {
        label: "Sickened",
        origin: "Fumes",
        value: 2,
        until: null,
        sourceDC: 18,
      },
      {
        label: "Sickened",
        origin: "Miasma",
        value: 1,
        until: null,
        sourceDC: 21,
      },
    ),
  );
  const tracker = page.locator(".conditions");
  await tracker.getByText("From Miasma").click();
  await dialog.getByLabel("Retch DC").fill("20");
  await review();
  await confirm();
  await click("Filter actions");
  await click("Use Retch");
  await expect(dialog).toContainText("DC 18");
  await dialog.getByLabel("Source of Sickened").selectOption("Miasma");
  await expect(dialog).toContainText("DC 20");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(tracker).toContainText("From Fumes");
  await expect(tracker).not.toContainText("From Miasma");
});

test("Custom recovery, durations and source notes survive a round of persistent damage", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 40;
    s.persistent = [{ label: "fire", formula: "2" }];
  });
  await click("Add condition");
  await dialog.getByLabel("Condition or effect").fill("Regeneration");
  await dialog.getByLabel("Suppressed by damage types").fill("cold, fire");
  await dialog.locator("[name=value]").fill("8");
  await dialog.getByLabel("Duration").selectOption("rounds");
  await dialog
    .getByRole("spinbutton", { name: "Rounds", exact: true })
    .fill("3");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await tracker
    .locator("button.plain")
    .filter({ hasText: "Regeneration" })
    .click();
  await dialog
    .getByRole("spinbutton", { name: "Minutes", exact: true })
    .fill("1");
  await dialog
    .getByRole("spinbutton", { name: "Seconds", exact: true })
    .fill("0");
  await review();
  await confirm();
  await click("Start encounter");
  await confirm();
  await click("Next turn");
  await dialog.getByLabel("fire flat check").fill("15");
  await click("Review next turn");
  await confirm();
  await expect(tracker).toContainText("Suppressed");
  await expect(tracker).not.toContainText("persistent fire");
  await click("Undo");
  await expect(tracker).toContainText("2 persistent fire");
});
test("Physical dice, invalid formulas and adjusted defenses go through the same review as a critical Strike", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await page
    .locator(".defensegrid button")
    .filter({ hasText: "Armor Class" })
    .click();
  await expect(dialog).toContainText("AC");
  await click("Close");
  await page
    .locator(".defensegrid button")
    .filter({ hasText: "Reflex" })
    .click();
  await dialog.getByText(/Roll details/).click();
  await dialog.getByLabel("Total modifier").fill("11");
  await dialog.getByLabel("d20 face").fill("7");
  await expect(dialog).toContainText("Adjusted");
  await review();
  await confirm();
  await click("Roll dice");
  await dialog.getByLabel("Roll name").fill("Wild magic");
  await dialog.getByPlaceholder("2d6 + 1d4 + 3").fill("2d1");
  await click("Roll");
  await expect(dialog.getByRole("alert")).toBeVisible();
  await click("d100");
  await click("Roll");
  await expect(dialog.locator(".rollresult")).toContainText("1d100");
  await review();
  await confirm();
  await click("Shortbow attack 1 +14");
  await dialog.getByLabel("Target AC").fill("18");
  await dialog.getByLabel("d20 face").fill("16");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Damage dice").fill("6");
  await dialog.getByLabel("Deadly dice or total").fill("5");
  await click("Roll");
  await expect(dialog).toContainText("17 damage");
  await review();
  await confirm();
  await expect(page.locator(".strikes")).toContainText("39 arrows");
});
test("Incoming restoration offers a spent prepared copy, leaves the others alone and allows an explicit temporary HP replacement", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.temp = 30;
    s.hp = 26;
    s.pools.push({
      label: "Sorcerer · Rank 1",
      current: 0,
      max: 2,
      recovery: "Daily",
    });
    s.pools.push({
      label: "Wizard · Rank 1",
      current: 0,
      max: 2,
      recovery: "Daily",
    });
    for (const label of ["Fear", "Heal"])
      s.spells.push({
        label,
        rank: 1,
        source: "Wizard",
        cost: "Wizard · Rank 1",
        prepared: true,
        spent: true,
      });
  });
  await click("Spells");
  await expect(page.locator("main")).toContainText("Expended");
  await page.getByPlaceholder("Search Spells").fill("no such incantation");
  await expect(page.locator("main")).toContainText("No matches.");
  await click("Overview");
  await click("Incoming effect");
  const spell = dialog.getByLabel("Spell or effect");
  await spell.fill("Divine Inspiration");
  await dialog
    .getByLabel("Restore a spell or slot")
    .selectOption("slot:Sorcerer · Rank 1");
  await expect(dialog).toContainText("Sorcerer · Rank 1 +1");
  await dialog.getByLabel("Restore a spell or slot").selectOption({ index: 1 });
  await review();
  await confirm();
  await click("Incoming effect");
  await spell.fill("Divine Inspiration");
  await expect(
    dialog.getByLabel("Restore a spell or slot").locator("option"),
  ).toHaveCount(3);
  await spell.fill("Animal Form");
  await expect(dialog).toContainText("Keep the current temporary HP");
  await dialog.getByLabel(/Replace 30 temporary HP/).check();
  await expect(dialog).toContainText(/Grant \d+ temporary HP/);
  await review();
  await confirm();
  await click("Undo");
  await click("Incoming effect");
  await spell.fill("Moment of Renewal");
  await expect(dialog).toContainText(/Heal \d+ HP/);
  await review();
  await confirm();
  await click("Incoming effect");
  await spell.fill("Moment of Renewal");
  await expect(dialog).toContainText("Already immune");
});
test("Reference filters clear an invalid rank and existing conditions open for editing", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) =>
    s.effects.push({ label: "Frightened", value: 2, until: null }),
  );
  await click("Reference");
  await page.getByLabel("Level or rank").selectOption("16");
  await page.getByLabel("Filter by kind").selectOption("Spell");
  await expect(page.getByLabel("Level or rank")).toHaveValue("");
  await page.getByLabel("Filter by kind").selectOption("Condition");
  await page.getByLabel("Search Reference").fill("zzznoresult");
  await expect(page.locator("main")).toContainText("No local match");
  await page.getByLabel("Search Reference").fill("Frightened");
  await click("Edit Frightened");
  await dialog.getByLabel("Frightened value").fill("1");
  await review();
  await confirm();
  await click("Overview");
  await expect(page.locator(".conditions")).toContainText("Frightened 1");
});
test("A successful multi-type save rolls all component dice and logs them before applying total damage", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Cataclysm");
  await dialog.getByLabel("d20 face").fill("10");
  await click("Success");
  await click("Roll all five types");
  await expect(
    dialog.getByLabel("fire rolled damage", { exact: true }),
  ).not.toHaveValue("");
  await review();
  await expect(dialog).toContainText("Cataclysm");
  await confirm();
  await expect(page.getByRole("meter")).not.toHaveAttribute(
    "aria-valuenow",
    "71",
  );
});

test("Custom actions show reaction and triggered free costs before spending a resource", async ({
  page,
}) => {
  const { click, confirm, review, dialog } = controls(page);
  await openSampleCopy(page);
  await click("Start encounter");
  await confirm();
  await click("Custom action");
  await dialog.getByLabel("Action name").fill("Ward the grove");
  const cost = dialog.getByLabel("Action cost");
  await cost.selectOption("2");
  await expect(dialog).toContainText("1 left after use.");
  await cost.selectOption("-1");
  await expect(dialog).toContainText("Uses your reaction this turn.");
  await cost.selectOption("Triggered free");
  await expect(dialog).toContainText("Keeps your reaction.");
  await dialog
    .getByRole("textbox", { name: "Trigger", exact: true })
    .fill("An ally enters the grove");
  await dialog
    .getByRole("combobox", { name: "Resource", exact: true })
    .selectOption("Focus Points");
  await review();
  await expect(dialog).toContainText("Focus Points");
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("3 left");
  await click("Custom action");
  await dialog.getByLabel("Action name").fill("Answer the call");
  await cost.selectOption("-1");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("Reaction spent");
  await click("Undo");
  await expect(page.locator(".turnbar")).not.toContainText("Reaction spent");
  await click("Undo");
  await expect(page.locator(".resources")).toContainText("Focus Points");
});
test("A failed reference search can be retried without losing the current character", async ({
  page,
}) => {
  const { click } = controls(page);
  await openSampleCopy(page);
  await page.route(
    "**/v1/catalog?*",
    (route) => route.fulfill({ status: 503, json: { error: "Offline" } }),
    { times: 1 },
  );
  await click("Reference");
  await expect(page.getByText("Unable to load references.")).toBeVisible();
  await page.getByLabel("Search Reference").fill("Frightened");
  await expect(page.getByText("Unable to load references.")).toHaveCount(0);
  await expect(page.locator("main")).toContainText("Frightened");
  await click("Overview");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "71");
});
test("Death threshold and empty resource lists stay explicit and prevent an ordinary recovery roll", async ({
  page,
}) => {
  const { button } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 0;
    s.pools = [];
    s.spells = [];
    s.effects.push(
      { label: "Unconscious", value: 1, until: null },
      { label: "Dying", value: 4, until: null },
    );
  });
  await expect(page.locator("main")).toContainText(
    "Resolve death or an exception with the GM.",
  );
  await expect(
    page.getByRole("button", { name: /Recovery check · DC/ }),
  ).toHaveCount(0);
  await expect(button("Wake at 1 HP")).toHaveCount(0);
  await expect(page.locator(".resources")).toContainText(
    "Add a pool to track points",
  );
});
test("A zero HP character without a qualifying unconscious effect gets a GM reminder", async ({
  page,
}) => {
  const { button } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 0;
  });
  await expect(page.locator("main")).toContainText(
    "At 0 HP, confirm with the GM",
  );
  await expect(button("Wake at 1 HP")).toHaveCount(0);
});

test("An updated export can be compared to a live build without replacing its conditions or level", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 50;
    s.effects.push({ label: "Frightened", value: 1, until: null });
  });
  await click("Manage characters");
  await click("Import JSON");
  const data = {
    name: "Play test",
    class: "Ranger",
    ancestry: "Elf",
    level: 6,
    maxHP: 84,
    acTotal: { acTotal: 25 },
    weapons: [{ name: "Dagger", damageType: "piercing" }],
    familiars: [{ name: "Breeze", abilities: ["Tough"], currentHP: 34 }],
    abilities: {
      breakdown: {
        ancestryFree: ["str"],
        ancestryBoosts: ["dex", "int"],
        ancestryFlaws: ["con"],
        backgroundBoosts: ["dex", "wis"],
        classBoosts: ["dex"],
        mapLevelledBoosts: {
          1: ["str", "con", "dex", "wis"],
          5: ["str", "dex", "con", "wis"],
        },
      },
    },
  };
  await dialog
    .getByLabel("Or paste JSON")
    .fill(JSON.stringify({ build: data }));
  await click("Review import");
  await dialog.getByText("Attribute history from import").click();
  await expect(dialog.locator(".sourcegrid")).toContainText("Level 5");
  await dialog.getByText(/Check against Play test/).click();
  const rows = dialog.locator(".sheetdiff tbody tr");
  const changes = await rows.count();
  expect(changes).toBeGreaterThan(0);
  await dialog.getByLabel("Include matching values").check();
  await expect.poll(() => rows.count()).toBeGreaterThan(changes);
  await dialog.getByText("Review items and spells").click();
  await expect(dialog).toContainText("Dagger");
  await dialog.getByLabel("Start with full HP").check();
  await expect(dialog.getByLabel("Familiar HP")).toHaveCount(0);
  await dialog.getByLabel("Start with full HP").uncheck();
  await expect(dialog.getByLabel("Breeze maximum HP")).toHaveValue("42");
  await expect(dialog.getByLabel("Familiar HP")).toHaveValue("34");
  await click("Compare with Play test’s baseline");
  await expect(dialog).toContainText("Imported level differs");
  await expect(dialog.locator("[name=level]")).toHaveValue("5");
  await click("Back to separate import");
  await click("Compare with Play test’s baseline");
  await expect(dialog.getByLabel("Maximum HP")).toHaveValue("84");
  await click("Compare changes");
  await expect(dialog).toContainText("84");
  await confirm();
  const hp = page.getByRole("meter");
  await expect(hp).toHaveAttribute("aria-valuemax", "84");
  await expect(hp).toHaveAttribute("aria-valuenow", "50");
  await expect(page.locator(".conditions")).toContainText("Frightened 1");
  await click("Undo");
  await expect(hp).toHaveAttribute("aria-valuemax", "71");
});

test("A live poison protects only its own Drained entry from direct removal", async ({
  page,
}) => {
  const { sourceFor, guideNamed } =
    await import("../packages/content/affliction-guides.ts");
  const { click, button, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 45;
    s.afflictions = [
      {
        ...sourceFor(guideNamed("King's Sleep")!),
        stage: 1,
        due: s.time + 86400,
      },
    ];
    for (const origin of ["King's Sleep", "Blood loss"])
      s.effects.push({ label: "Drained", value: 1, origin, until: null });
  });
  await expect(button("Remove Drained from King's Sleep")).toHaveCount(0);
  await click("Remove Drained from Blood loss");
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Drained 1");
  await expect(button("Remove Drained from Blood loss")).toHaveCount(0);
  await click("Undo");
  await expect(button("Remove Drained from Blood loss")).toBeVisible();
});

test("Hunter’s Aim previews the accuracy bonus and the first precision hit can be declined for an immune target", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.progress!.feats.push({
      kind: "Class feat",
      level: 2,
      label: "Hunter’s Aim",
    });
    s.effects.push({ label: "Gravity Weapon", value: 1, until: s.time + 60 });
  });
  await click("Start encounter");
  await confirm();
  await click("Use Hunter’s Aim");
  await dialog.getByRole("button", { name: /Shortbow.*before aim/ }).click();
  await expect(dialog.getByLabel("Total modifier")).toHaveValue("16");
  await dialog.getByLabel("Target AC").fill("20");
  await dialog.getByLabel("d20 face").fill("10");
  const bonus = dialog.getByLabel(/Gravity Weapon · first weapon/);
  await bonus.uncheck();
  await bonus.check();
  const first = dialog.getByLabel(/Precision · first hit/);
  await first.check();
  const immune = dialog.getByLabel("Target immune to precision damage");
  await immune.check();
  await expect(first).toHaveCount(0);
  await immune.uncheck();
  await expect(first).toBeChecked();
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Damage dice").fill("13");
  await click("Roll");
  await review();
  await expect(dialog).toContainText("Hunter’s Aim");
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await expect(page.locator(".strikes")).toContainText("39 arrows");
  await click("Undo");
  await expect(page.locator(".strikes")).toContainText("40 arrows");
});
test("Exacting Strike can trade a hit for the failure effect and retain the current attack penalty", async ({
  page,
}) => {
  const { click, review, confirm, dialog, button } = controls(page);
  await openSampleCopy(page, (s) => {
    s.progress!.feats.push({
      kind: "Class feat",
      level: 1,
      label: "Exacting Strike",
    });
  });
  await click("Start encounter");
  await confirm();
  await click("Shortbow attack 1 +14");
  await dialog.getByLabel("Attacking hunted prey").check();
  await dialog.getByLabel("Target AC").fill("20");
  await dialog.getByLabel("d20 face").fill("2");
  await review();
  await confirm();
  await click("Use Exacting Strike");
  await dialog.getByRole("button", { name: /Shortbow/ }).click();
  await dialog.getByLabel("Target AC").fill("18");
  await dialog.getByLabel("d20 face").fill("12");
  await dialog
    .getByLabel("Apply the failure effect instead of the hit")
    .check();
  await expect(dialog).toContainText(
    "no damage or increase to the attack penalty",
  );
  await review();
  await confirm();
  await expect(button("Shortbow attack 2 +9")).toBeVisible();
  await expect(page.locator(".turnbar")).toContainText("1 left");
});
test("Downtime Assurance uses only proficiency and supports a private result while blinded", async ({
  page,
}) => {
  const { click, review, confirm, dialog } = controls(page);
  await openSampleCopy(page, (s) => {
    s.progress!.feats.push({
      kind: "Skill feat",
      level: 2,
      label: "Assurance (Crafting)",
    });
    s.effects.push({ label: "Blinded", value: 1, until: null });
  });
  await click("Use Earn Income");
  await dialog.getByLabel("Work skill").selectOption("Crafting");
  await dialog.getByLabel(/Use Assurance/).check();
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  const dc = dialog.getByLabel("GM’s DC");
  await dc.fill("15");
  await expect(dialog).toContainText("Success");
  await dc.fill("");
  await click("Success");
  await review();
  await expect(dialog).toContainText("Assurance");
  await confirm();
  await expect(page.locator(".clock")).toContainText("Day 2");
});

test("Scorpion damage and specific familiar grants stay on the companion sheet", async ({
  page,
}) => {
  const { click, confirm, dialog, review } = controls(page);
  await openSampleCopy(page);
  await click("Companions");
  await click("Add companion");
  await dialog
    .getByRole("combobox", { name: "Type", exact: true })
    .selectOption("Scorpion");
  await click("Review companion");
  await confirm();
  const pets = page.locator(".petgrid");
  await expect(pets).toContainText("1d4 poison");
  await expect(pets).toContainText("1d6 persistent poison");
  await click("Add familiar");
  await dialog.locator("input[name=label]").fill("Thistle");
  await dialog.getByLabel("Specific familiar").selectOption("Poppet");
  await expect(dialog).toContainText("Included · Construct");
  await dialog.getByLabel("Find ability").fill("Spee");
  await click("Speech");
  await expect(dialog).toContainText("Daily abilities · 2/");
  await review();
  await confirm();
  await expect(pets).toContainText("Poppet · Construct · Flammable");
  await click("Edit familiar");
  await expect(dialog.getByLabel("Specific familiar")).toHaveValue("Poppet");
  await expect(dialog.getByLabel("Selected abilities")).toHaveValue("Speech");
});

test("Core rules · companion HP, specialization, attack penalty and skill rolls belong to the pet", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Companions");
  await click("Add companion");
  await dialog
    .getByRole("combobox", { name: "Type", exact: true })
    .selectOption("Scorpion");
  await dialog.getByLabel("Companion name").fill("Pip");
  await dialog.getByLabel("Incredible growth").selectOption("Savage");
  await dialog.getByLabel("Specialization").selectOption("Wrecker");
  await dialog.getByLabel("Current HP").fill("8");
  await dialog.getByLabel("Amount").fill("3");
  await dialog.getByRole("button", { name: "Damage", exact: true }).click();
  await expect(dialog.getByLabel("Current HP")).toHaveValue("5");
  await dialog.getByLabel("Amount").fill("2");
  await dialog.getByRole("button", { name: "Heal", exact: true }).click();
  await expect(dialog.getByLabel("Current HP")).toHaveValue("7");
  await click("Review companion");
  await confirm();
  const pets = page.locator(".petgrid");
  await expect(pets).toContainText("7 /");
  await pets
    .getByRole("button", { name: /Pip .* attack 2/ })
    .first()
    .click();
  await expect(dialog).toContainText("Pip");
  await click("Cancel");
  await pets.locator(".checks button").first().click();
  await expect(dialog).toContainText("Pip");
  await click("Cancel");
  await click("Adjust HP");
  await expect(dialog.getByLabel("Incredible growth")).toHaveValue("Savage");
  await expect(dialog.getByLabel("Specialization")).toHaveValue("Wrecker");
});
test("Core rules · an eidolon shares both health dialogs and a construct has its own repairs", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.build.role = "Inventor";
    s.progress!.path = "Construct";
    s.progress!.feats.push({
      label: "Summoner Dedication",
      level: 2,
      kind: "Class",
    });
  });
  await click("Companions");
  const pets = page.locator(".petgrid");
  await expect(pets).toContainText("Eidolon · shared HP");
  await pets.getByRole("button", { name: "Damage", exact: true }).click();
  await expect(dialog).toBeVisible();
  await click("Cancel");
  await pets.getByRole("button", { name: "Heal", exact: true }).click();
  await expect(dialog).toBeVisible();
  await click("Cancel");
  await click("Damage or repair");
  await expect(
    dialog.getByRole("combobox", { name: "Type", exact: true }),
  ).toBeDisabled();
  await dialog.getByLabel("Current HP").fill("1");
  await dialog.getByLabel("Amount").fill("4");
  await dialog.getByRole("button", { name: "Repair", exact: true }).click();
  await click("Review companion");
  await confirm();
  await expect(pets).toContainText("5 /");
});
test("Core rules · a chosen tradition reduces incoming damage only during Superstition Rage", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.build.role = "Barbarian";
    s.progress!.path = "Superstition";
    s.build.level = 9;
    s.progress!.attributes.Con = 3;
    s.effects.push({ label: "Rage", value: 7, until: s.time + 60 });
  });
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Fireball");
  await dialog.getByLabel("Save DC").fill("40");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.getByLabel("Damage before doubling").fill("10");
  await expect(dialog).toContainText("20 damage · HP 71 → 51");
  const chosen = dialog.getByLabel(/Raging Resistance/);
  await chosen.check();
  await expect(dialog).toContainText("14 damage · HP 71 → 57");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "57");
  await click("Undo");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "71");
});

test("Companion limits · a witch can remove surplus abilities without losing the patron or a shared eidolon", async ({
  page,
}) => {
  const { click, dialog, confirm, review } = controls(page);
  await openSampleCopy(page, (s) => {
    s.build.role = "Witch";
    s.progress!.feats.push({
      label: "Summoner Dedication",
      level: 2,
      kind: "Class",
    });
  });
  await click("Companions");
  await click("Edit");
  const type = dialog.getByRole("combobox", { name: "Type", exact: true });
  await expect(type).toHaveValue("Eidolon");
  await expect(type).toBeDisabled();
  await expect(
    dialog.getByRole("button", { name: "Remove companion" }),
  ).toHaveCount(0);
  await click("Cancel");
  await click("Add familiar");
  await dialog.locator("input[name=label]").fill("Bracken");
  await expect(dialog).toContainText("Your patron ability is separate");
  for (const pick of ["Speech", "Flier", "Tough", "Scent"]) await click(pick);
  await expect(dialog).toContainText("Above the usual limit");
  await click("Scent");
  await expect(dialog).not.toContainText("Above the usual limit");
  await expect(dialog).toContainText("Daily abilities · 3/3");
  await review();
  await confirm();
  await expect(page.locator(".petgrid")).toContainText("Bracken");
  await expect(page.locator(".petgrid")).toContainText("Eidolon · shared HP");
});

test("Lantern Court adds a situational adjustment once, keeps the die and records the reason", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.effects.push({
      label: "Coach",
      value: 1,
      until: null,
      adjustment: { amount: 1, type: "circumstance", targets: ["Athletics"] },
    });
  });
  await click("Roll check");
  await dialog.getByLabel("Roll type").selectOption("Athletics");
  await dialog.getByText("Roll details & adjustments").click();
  const total = dialog.getByLabel("Total modifier");
  await expect(total).toHaveValue("10");
  await dialog.getByLabel("d20 face").fill("4");
  await dialog.getByLabel("Situational adjustment").fill("2");
  await dialog.getByLabel("Adjustment source").fill("Towline");
  await dialog.getByLabel("Shared adjustment label").selectOption("Aid");
  await expect(dialog.locator(".rollheading")).toContainText(
    "Includes Aid +2 circumstance (net +1)",
  );
  await expect(total).toHaveValue("11");
  await expect(dialog).toContainText("4 +11 = 15");
  await expect(dialog).toContainText("Coach +1 (doesn’t stack)");
  await dialog.getByLabel("Modifier type").selectOption("status");
  await expect(total).toHaveValue("12");
  await expect(dialog.locator(".rollheading")).toContainText(
    "Includes +2 status",
  );
  await expect(dialog.locator(".rollheading")).not.toContainText("Aid");
  await dialog.getByLabel("Modifier type").selectOption("circumstance");
  await total.fill("14");
  await expect(dialog).toContainText("manual total takes precedence");
  await expect(dialog.locator(".rollheading")).not.toContainText("Includes");
  await dialog.getByLabel("Situational adjustment").fill("-1");
  await expect(total).toHaveValue("9");
  await dialog.getByLabel("Situational adjustment").fill("2");
  await capture("adjusted-roll");
  await review();
  await expect(dialog).toContainText("Towline");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await click("Copy roll");
  const shared = dialog.getByLabel("Roll summary");
  await expect(shared).toHaveValue(
    /4.*\+11 = 15.*Includes Aid \+2 circumstance \(net \+1\)/,
  );
  await expect(shared).not.toHaveValue(/Towline/);
  await confirm();
  await reload(page);
  await click("History");
  await expect(page.getByText(/Towline/).first()).toBeVisible();
});

test("Lantern Court can drop held gear from Inventory without selling it and pick it up again", async ({
  page,
}) => {
  const { click, dialog, confirm, capture, button } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Steel shield",
      category: "Shields",
      quantity: 1,
      equipped: true,
      bulk: 10,
    });
  });
  await click("Inventory");
  const entry = page.locator(".gear").filter({ hasText: "Steel shield × 1" });
  const wallet = page.locator(".balances").getByText(/Total ·/);
  const before = await wallet.innerText();
  const bulk = page.locator(".balances").getByText(/Bulk ·/);
  const carried = await bulk.innerText();
  await expect(button("Drop Steel shield")).toBeVisible();
  await click("Drop Steel shield");
  await expect(dialog).toContainText("On the ground");
  await confirm();
  await page.getByLabel("Item status").selectOption("On the ground");
  await expect(entry).toContainText("On the ground");
  await expect(bulk).not.toHaveText(carried);
  await expect(entry.getByRole("button", { name: "Equip" })).toHaveCount(0);
  await capture("dropped-gear");
  await click("Pick up Steel shield");
  await confirm();
  await expect(entry).toHaveCount(0);
  await page.getByLabel("Item status").selectOption("");
  await expect(bulk).toHaveText(carried);
  await expect(button("Drop Steel shield")).toBeVisible();
  await click("Undo");
  await expect(button("Pick up Steel shield")).toBeVisible();
  await click("Mark Steel shield lost");
  await expect(dialog).toContainText("Removed 1 × Steel shield");
  await confirm();
  await expect(entry).toHaveCount(0);
  await expect(wallet).toHaveText(before);
  await click("Undo");
  await expect(button("Pick up Steel shield")).toBeVisible();
});
