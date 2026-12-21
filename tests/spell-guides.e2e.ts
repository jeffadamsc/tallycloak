import { test, expect, reload } from "./browser.ts";

test.beforeEach(async ({ page }) => {
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const starter = roster.findLast((x: { sample: number }) => x.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + starter.id)
  ).json();
  const s = backup.events[0].state;
  s.sample = false;
  s.build.name = "Spell guide test";
  s.hp = 48;
  s.spells.push(
    { label: "Tangle Vine", rank: 0, source: "Test", cost: null },
    { label: "Moon Frenzy", rank: 5, source: "Test", cost: null },
  );
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await page.goto("/");
  await click("Settings");
  await click("Restore backup as a copy");
  await dialog.locator("[type=file]").setInputFiles({
    name: "spell-test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
});

test("Incoming spell changes discard stale rolls and switch between healing, damage and timed effects", async ({
  page,
}, info) => {
  await page
    .getByRole("button", { name: "Incoming effect", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const spell = dialog.getByLabel("Spell or effect");
  const variant = dialog.getByLabel("Spell use");
  const rank = dialog.locator(".incomingsearch select").first();
  const heal = dialog.getByLabel("Healing from the GM");
  const damage = dialog.getByLabel("Damage from the GM");
  await spell.fill("Field of Life");
  await expect(heal).toBeVisible();
  await heal.fill("7");
  await rank.selectOption("9");
  await expect(heal).toHaveValue("");
  await expect(dialog.getByRole("button", { name: "Roll 1d12" })).toBeVisible();
  await variant.selectOption("Undead target");
  await expect(heal).toHaveCount(0);
  await expect(damage).toHaveValue("");
  await expect(dialog).toContainText("1d12 vitality damage");
  await damage.fill("7");
  await spell.fill("Disintegrate");
  await expect(variant).toHaveValue("Attack");
  await expect(dialog.getByLabel("Attacker’s total")).toBeVisible();
  await variant.selectOption("Save after critical hit");
  await expect(dialog.getByLabel("Attacker’s total")).toHaveCount(0);
  await expect(dialog).toContainText("12d10 untyped damage");
  await dialog.getByLabel("d20 face").fill("10");
  await dialog.getByRole("button", { name: "Failure", exact: true }).click();
  await expect(dialog.getByLabel("Damage before doubling")).toHaveValue("");
  await spell.fill("Invisibility");
  await expect(variant).toHaveCount(0);
  await expect(dialog).toContainText("Apply Invisible · 10 min");
  await rank.selectOption("4");
  await expect(dialog).toContainText("Apply Invisible · 1 min");
  await dialog.screenshot({
    path: info.outputPath("heightened-invisibility.png"),
  });
  await dialog.getByRole("button", { name: "Review", exact: true }).click();
  await expect(dialog).toContainText("Invisible");
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.locator(".conditions")).toContainText("Invisible");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".conditions")).not.toContainText("Invisible");
});

test("Outgoing attack effects belong to the target, and the Moon Frenzy escape save cannot grant a new buff", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await click("Filter spells");
  await click("Cast Tangle Vine");
  await dialog.getByLabel("Target AC").fill("12");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Target gains Tangle Vine");
  await expect(dialog).toContainText("Target gains Immobilized");
  await click("Review");
  await expect(dialog).toContainText("Immobilized");
  await click("Confirm");
  await expect(dialog).toBeHidden();
  await expect(page.locator(".conditions")).not.toContainText("Immobilized");
  await click("Cast Moon Frenzy");
  await expect(dialog.getByLabel(/Apply to me/)).toBeVisible();
  await dialog.getByLabel("Spell use").selectOption("End frenzy");
  await expect(
    dialog.getByLabel(/Ask the target for a Will save/),
  ).toBeVisible();
  await expect(dialog.getByLabel(/Apply to me/)).toHaveCount(0);
});

test("Incoming resistances are scoped to the chosen energy and applied to a later spell", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Incoming effect");
  const dialog = page.getByRole("dialog");
  const spell = dialog.getByLabel("Spell or effect");
  await spell.fill("Resist Energy");
  await dialog.locator(".incomingsearch select").first().selectOption("4");
  await dialog.getByLabel("Spell use").selectOption("Fire");
  await expect(dialog).toContainText("Resist Energy · Fire");
  await click("Review");
  await click("Confirm");
  await expect(page.locator(".conditions")).toContainText(
    "Resist Energy · Fire",
  );
  await click("Incoming effect");
  await spell.fill("Fireball");
  await dialog.getByLabel("d20 face").fill("10");
  await click("Failure");
  await dialog.getByLabel("Damage from the GM").fill("16");
  await expect(dialog).toContainText("6 damage · HP 48 → 42");
});

test("One incoming attack can resolve the follow-up save, then switching spells discards both rolls", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Incoming effect");
  const dialog = page.getByRole("dialog");
  const spell = dialog.getByLabel("Spell or effect");
  await spell.fill("Disintegrate");
  await dialog.getByLabel("Attacker’s total").fill("34");
  await expect(dialog).toContainText("Disintegrate · Fortitude save");
  await dialog.getByLabel("d20 face").fill("10");
  await click("Failure");
  await dialog.getByLabel("Damage before doubling").fill("7");
  await expect(dialog).toContainText("14 damage · HP 48 → 34");
  await spell.fill("Telekinetic Maneuver");
  await expect(dialog).toContainText("Your Reflex DC 23");
  await dialog.getByLabel("Spell use").selectOption("Reposition");
  await expect(dialog).toContainText("Your Fortitude DC 21");
  await expect(dialog.getByLabel("Attacker’s total")).toHaveValue("");
  await spell.fill("Cataclysm");
  await dialog.getByLabel("Spell use").selectOption("Swimming");
  await dialog.getByLabel("d20 face").fill("10");
  await click("Success");
  for (const type of ["acid", "electricity", "fire", "cold", "bludgeoning"])
    await dialog
      .getByLabel(type + " rolled damage", { exact: true })
      .fill("10");
  await expect(dialog).toContainText("30 damage · HP 48 → 18");
  await click("Review");
  await expect(dialog).toContainText("Cataclysm");
});

test("Mirror Image diverts a missed Strike and preserves the image count on a critical miss", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const conditions = page.locator(".conditions");
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Mirror Image");
  await click("Review");
  await click("Confirm");
  await expect(conditions).toContainText("Mirror Image");
  await click("Incoming effect");
  await click("Weapon attack");
  const total = dialog.getByLabel("Attacker’s total");
  await total.fill("1");
  await expect(dialog).not.toContainText("Remove one image");
  await total.fill("25");
  await expect(dialog).toContainText("Roll Mirror Image · d4");
  await dialog.getByLabel("Attacker ignores Mirror Image").check();
  await expect(dialog).not.toContainText("Roll Mirror Image · d4");
  await dialog.getByLabel("Attacker ignores Mirror Image").uncheck();
  await total.fill("20");
  await expect(dialog).toContainText(
    "Remove one image. No other attack effects.",
  );
  await click("Review");
  await expect(dialog).toContainText("lost one image");
  await click("Confirm");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Incoming effect");
  await click("Weapon attack");
  await total.fill("25");
  await expect(dialog).toContainText("Roll Mirror Image · d6");
  await click("Roll Mirror Image · d6");
  await expect(dialog).toContainText(/Rolled [1-6] · (Image|Target) hit/);
  await click("Cancel");
  await click("Undo");
  await expect(conditions).toContainText("Mirror Image 3");
  await click("Incoming effect");
  await click("Weapon attack");
  await total.fill("25");
  await expect(dialog).toContainText("Roll Mirror Image · d4");
});
test("Runic Weapon targets one equipped weapon and Sure Strike consumes only on the confirmed roll", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const conditions = page.locator(".conditions");
  await click("Incoming effect");
  const spell = dialog.getByLabel("Spell or effect");
  await spell.fill("Runic Weapon");
  await dialog.locator(".incomingsearch select").first().selectOption("6");
  await dialog
    .getByLabel("Spell target on this sheet")
    .selectOption({ index: 1 });
  await expect(dialog).toContainText("Runic Weapon · Shortbow");
  await click("Review");
  await click("Confirm");
  await expect(conditions).toContainText("Runic Weapon · Shortbow");
  await click("Incoming effect");
  await spell.fill("Sure Strike");
  await click("Review");
  await click("Confirm");
  await expect(conditions).toContainText("Sure Strike");
  const attack = page.getByRole("button", { name: /^Shortbow attack 1/ });
  await attack.click();
  await expect(dialog).toContainText("Sure Strike · keep the higher die");
  await click("Roll twice");
  await expect(dialog.getByLabel("Second d20")).not.toHaveValue("");
  await click("Cancel");
  await expect(conditions).not.toContainText("Sure Strike immunity");
  await attack.click();
  await dialog.getByLabel("Target AC").fill("50");
  await dialog.getByLabel("d20 face").fill("4");
  await dialog.getByLabel("Second d20").fill("11");
  await expect(dialog.locator(".rollresult").first()).toContainText("11 +");
  await click("Review");
  await click("Confirm");
  await expect(conditions).toContainText("Sure Strike immunity");
  await attack.click();
  await expect(dialog.getByLabel("Second d20")).toHaveCount(0);
});
test("A replacement battle form removes only the preceding form and keeps the temporary HP decision in review", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const spell = dialog.getByLabel("Spell or effect");
  const conditions = page.locator(".conditions");
  await click("Incoming effect");
  await spell.fill("Animal Form");
  await expect(dialog).toContainText(/Grant \d+ temporary HP/);
  await click("Review");
  await click("Confirm");
  await expect(conditions).toContainText("Animal Form");
  await click("Incoming effect");
  await spell.fill("Insect Form");
  await expect(dialog).toContainText(
    "Confirm that this polymorph replaces the current form.",
  );
  await click("Review");
  await expect(dialog).toContainText("Animal Form");
  await click("Confirm");
  await expect(conditions).toContainText("Insect Form");
  await expect(conditions).not.toContainText("Animal Form");
  await click("Undo");
  await expect(conditions).toContainText("Animal Form");
  await expect(conditions).not.toContainText("Insect Form");
});
