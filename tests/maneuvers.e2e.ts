import { expect, test, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";

test("Incoming Telekinetic Disarm and a repeat Disarm affect only the selected weapon", async ({
  page,
}) => {
  const { button, click, dialog, review, confirm, capture } = controls(page);
  const spell = dialog.getByLabel("Spell or effect");
  const total = dialog.getByLabel("Attacker’s total");
  const target = dialog.getByLabel("Held item");
  await openSampleCopy(page, (s) => {
    s.items[5].equipped = true;
  });
  await click("Start encounter");
  await confirm();
  await click("Incoming effect");
  await spell.fill("Telekinetic Maneuver");
  await dialog.getByLabel("Spell use").selectOption("Disarm");
  await expect(target).toBeVisible();
  await total.fill("23");
  await expect(dialog).toContainText("−2 circumstance");
  await review();
  await expect(dialog).toContainText("Shortbow");
  await click("Cancel");
  await expect(button("Shortbow attack 1 +14")).toBeVisible();
  await click("Incoming effect");
  await spell.fill("Telekinetic Maneuver");
  await dialog.getByLabel("Spell use").selectOption("Disarm");
  await click("Hit");
  await review();
  await confirm();
  await reload(page);
  await expect(button("Shortbow attack 1 +12")).toBeVisible();
  await expect(button("Dagger attack 1 +13")).toBeVisible();
  await expect(page.locator(".turnbar")).toContainText("3 left");
  await click("Regrip Shortbow");
  await confirm();
  await expect(button("Shortbow attack 1 +14")).toBeVisible();
  await expect(page.locator(".turnbar")).toContainText("2 left");
  await click("Undo");
  await click("Next turn");
  await confirm();
  await click("Incoming effect");
  await spell.fill("Disarm");
  await total.fill("31");
  await expect(dialog).toContainText("Critical hit");
  await expect(dialog).toContainText("falls");
  const included = dialog.getByLabel(
    "The applicable bonus is already included",
  );
  await included.check();
  await expect(dialog).not.toContainText("Critical hit");
  await included.uncheck();
  await expect(dialog).toContainText("Critical hit");
  await target.selectOption({ label: "Dagger" });
  await expect(dialog).not.toContainText("Critical hit");
  await target.selectOption({ label: "Shortbow" });
  await capture("repeat-disarm");
  await review();
  await confirm();
  await reload(page);
  await expect(button("Pick up Shortbow")).toBeVisible();
  await expect(button("Shortbow attack 1 +12")).toHaveCount(0);
  await expect(button("Dagger attack 1 +13")).toBeVisible();
  await click("Pick up Shortbow");
  await confirm();
  await expect(button("Shortbow attack 1 +14")).toBeVisible();
  await expect(page.locator(".turnbar")).toContainText("2 left");
  await click("Undo");
  await expect(button("Pick up Shortbow")).toBeVisible();
  await click("Undo");
  await expect(button("Shortbow attack 1 +12")).toBeVisible();
  await click("Filter actions");
  await page
    .getByLabel("Action type", { exact: true })
    .selectOption({ label: "Free actions" });
  await click("Use Release");
  await dialog.getByLabel("Item to drop").selectOption({ label: "Shortbow" });
  await review();
  await expect(dialog).toContainText("On the ground");
  await confirm();
  await expect(button("Pick up Shortbow")).toBeVisible();
  await expect(page.locator(".turnbar")).toContainText("3 left");
  await click("Undo");
  await expect(button("Regrip Shortbow")).toBeVisible();
});

test("Physical maneuvers and Telekinetic Maneuver share attack count and keep costs on the attacker", async ({
  page,
}) => {
  const { button, click, dialog, review, confirm } = controls(page);
  const face = dialog.getByLabel("d20 face");
  await openSampleCopy(page, (s) => {
    s.pools.push({ label: "Rank 2", current: 1, max: 1, recovery: "Daily" });
    s.spells.push({
      label: "Telekinetic Maneuver",
      rank: 2,
      source: "Test",
      cost: "Rank 2",
      prepared: true,
    });
  });
  await click("Start encounter");
  await confirm();
  await click("Filter actions");
  await click("Use Shove");
  await dialog.getByLabel("Target Fortitude DC").fill("18");
  await face.fill("10");
  await expect(dialog).toContainText("5 feet away");
  await expect(dialog).toContainText("same direction");
  await review();
  await confirm();
  await click("Filter spells");
  await click("Cast Telekinetic Maneuver");
  await dialog.getByLabel("Spell use").selectOption("Disarm");
  await expect(dialog.getByLabel("Attack number")).toHaveValue("1");
  await dialog.getByLabel("Target Reflex DC").fill("35");
  await face.fill("1");
  await expect(dialog).toContainText("off-guard until the start");
  await review();
  await click("Cancel");
  await expect(button("Cast Telekinetic Maneuver")).toContainText("1/1 left");
  await expect(page.locator(".turnbar")).toContainText("2 left");
  await click("Cast Telekinetic Maneuver");
  await dialog.getByLabel("Spell use").selectOption("Disarm");
  await face.fill("1");
  await click("Critical miss");
  await review();
  await expect(dialog).toContainText("Off-guard");
  await confirm();
  await reload(page);
  await expect(page.locator(".conditions")).toContainText("Off-guard");
  await expect(page.locator(".turnbar")).toContainText("0 left");
  await click("Filter spells");
  await expect(button("Cast Telekinetic Maneuver")).toContainText("0/1 left");
  await click("Undo");
  await expect(button("Cast Telekinetic Maneuver")).toContainText("1/1 left");
  await expect(page.locator(".conditions")).not.toContainText("Off-guard");
  await click("Filter actions");
  await expect(page.locator(".strikes")).toContainText("Second attack");
});

test("Incoming physical Trip resolves one die on a critical hit and never spends the defender's actions", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 48;
  });
  await click("Start encounter");
  await confirm();
  await click("Incoming effect");
  const field = dialog.getByLabel("Spell or effect");
  await field.fill("Reposition");
  await click("Critical miss");
  await expect(dialog).toContainText("You can move the attacker up to 5 feet");
  await field.fill("Shove");
  await click("Critical hit");
  await expect(dialog).toContainText("up to 10 feet away");
  await field.fill("Trip");
  await click("Miss");
  await expect(dialog).toContainText("You stay upright");
  await click("Hit");
  await expect(dialog).toContainText("Apply Prone");
  await expect(dialog.getByLabel("Damage from the GM")).toHaveCount(0);
  await click("Critical hit");
  await dialog.getByLabel("Damage from the GM").fill("5");
  await expect(dialog).toContainText("5 damage · HP 48 → 43");
  await review();
  await expect(dialog).not.toContainText("Rank 1");
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Prone");
  await expect(page.locator(".turnbar")).toContainText("3 left");
  await click("Undo");
  await expect(page.locator(".conditions")).not.toContainText("Prone");
});

test("Use a weakened agile weapon for Disarm or drop it instead of becoming off-guard", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Main-gauche",
      stockId: "Main-gauche",
      equipped: true,
      quantity: 1,
      category: "Weapons",
      runes: ["Weapon potency +1"],
    });
  });
  await click("Start encounter");
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Disarm");
  await dialog.getByLabel("Held item").selectOption({ label: "Main-gauche" });
  await click("Hit");
  await review();
  await confirm();
  await click("Roll check");
  await dialog.getByLabel("Roll type").selectOption("Athletics");
  await dialog
    .getByLabel("Requires a firm grip")
    .selectOption({ label: "Main-gauche" });
  await expect(dialog).toContainText("Athletics +7");
  await click("Cancel");
  await click("Filter actions");
  await click("Use Disarm");
  await dialog
    .getByLabel("Maneuver weapon")
    .selectOption({ label: "Main-gauche" });
  await expect(dialog).toContainText("Athletics +8");
  await dialog.getByLabel(/Target.*weakened grip/).check();
  await expect(dialog).toContainText("Athletics +10");
  await dialog.getByText("Roll details & adjustments").click();
  await dialog.getByLabel("Attack number").selectOption("1");
  await expect(dialog).toContainText("Athletics +6");
  await dialog.getByLabel("d20 face").fill("1");
  await click("Critical failure");
  await dialog.getByLabel(/Drop Main-gauche/).check();
  await review();
  await expect(dialog).toContainText("On the ground");
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Off-guard");
  await expect(
    page.getByRole("button", { name: "Pick up Main-gauche" }),
  ).toBeVisible();
  await expect(page.locator(".turnbar")).toContainText("2 left");
});

test("A critical Telekinetic Trip can knock out the target without duplicating Prone", async ({
  page,
}) => {
  const { click, dialog, button, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 3;
    s.temp = 0;
  });
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Telekinetic Maneuver");
  await click("Critical hit");
  await dialog.getByLabel("Damage from the GM").fill("4");
  await review();
  await expect(dialog).toContainText("On the ground");
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Prone");
  await expect(page.locator(".conditions")).toContainText("Dying 2");
  await expect(button("Pick up Shortbow")).toBeDisabled();
  await click("Undo");
  await expect(button("Shortbow attack 1 +14")).toBeVisible();
});

test("Knockout drops gear unless the GM allows retention, and waking leaves dropped gear on the ground", async ({
  page,
}) => {
  const { click, dialog, button } = controls(page);
  await openSampleCopy(page);
  await click("Damage");
  await dialog.getByLabel("Final damage after mitigation").fill("71");
  await dialog.getByLabel("Knockout").selectOption("nonlethal");
  await expect(dialog.getByRole("status")).toContainText("On the ground");
  await dialog.getByLabel("Keep Shortbow").check();
  await expect(dialog.getByRole("status")).not.toContainText("On the ground");
  await expect(button("Confirm damage")).toBeEnabled();
  await click("Confirm damage");
  await expect(button("Pick up Shortbow")).toHaveCount(0);
  await click("Undo");
  await click("Damage");
  await dialog.getByLabel("Final damage after mitigation").fill("71");
  await dialog.getByLabel("Knockout").selectOption("nonlethal");
  await click("Confirm damage");
  await expect(button("Pick up Shortbow")).toBeDisabled();
  await click("Heal");
  await dialog.getByLabel("Healing amount").fill("3");
  await click("Confirm heal");
  await expect(button("Pick up Shortbow")).toBeEnabled();
});

test("Heightened Sleep releases the weapon and later allows a private noise check", async ({
  page,
}) => {
  const { click, dialog, button, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Start encounter");
  await confirm();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Sleep");
  await dialog.locator(".incomingsearch select").first().selectOption("4");
  await dialog.getByLabel("d20 face").fill("9");
  await click("Failure");
  await review();
  await expect(dialog).toContainText("On the ground");
  await confirm();
  await expect(button("Wake to noise")).toHaveCount(0);
  await click("Next turn");
  await confirm();
  await reload(page);
  await expect(page.locator(".conditions")).toContainText("Unconscious");
  await click("Wake to noise");
  await dialog.getByLabel("d20 face").fill("16");
  await click("Success");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Unconscious");
  await expect(page.locator(".conditions")).toContainText("Prone");
  await expect(button("Pick up Shortbow")).toBeEnabled();
  await expect(page.locator(".turnbar")).toContainText("3 left");
});

test("Grabbed disrupts the first Interact to fix a weakened grip and allows the second", async ({
  page,
}) => {
  const { click, dialog, button, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items[0].grip = "loose";
    s.effects.push({ label: "Grabbed", value: 1, until: null });
  });
  await click("Start encounter");
  await confirm();
  await click("Regrip Shortbow");
  await click("Roll d20");
  await dialog.getByLabel(/Grabbed · DC 5/).fill("4");
  await expect(dialog).toContainText("Disrupted");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("2 left");
  await click("Regrip Shortbow");
  await dialog.getByLabel(/Grabbed · DC 5/).fill("5");
  await review();
  await confirm();
  await expect(button("Regrip Shortbow")).toHaveCount(0);
  await expect(page.locator(".turnbar")).toContainText("1 left");
});
