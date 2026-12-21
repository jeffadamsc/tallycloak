import { test, expect, type Page } from "@playwright/test";

async function openSampleCopy(page: Page) {
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const original = roster.findLast((x: { sample: number }) => x.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + original.id)
  ).json();
  backup.events[0].state.sample = false;
  backup.events[0].state.build.name = "Play test";
  await page.goto("/");
  const { click, dialog } = controls(page);
  await click("Settings");
  await click("Restore backup as a copy");
  await dialog.locator("[type=file]").setInputFiles({
    name: "copy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
}
function controls(page: Page) {
  const dialog = page.getByRole("dialog");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = async (name: string) => button(name).click();
  const review = async () => {
    await click("Review");
    await expect(dialog).toContainText("Confirm changes");
  };
  const confirm = async () => {
    await click("Confirm");
    await expect(dialog).toBeHidden();
  };
  async function capture(name: string) {
    expect(
      await page
        .locator("body")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(2);
    const path = test.info().outputPath(name + ".png");
    if (await dialog.count()) {
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(2);
      await dialog.screenshot({ path });
    } else await page.screenshot({ path, fullPage: true });
  }
  return { dialog, button, click, review, confirm, capture };
}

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
  await expect(dialog).toContainText("Miss · No damage");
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
  await page.reload();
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
  await page.reload();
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
