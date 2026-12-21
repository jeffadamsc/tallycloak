import { test, expect, reload, type Page } from "./browser.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";
async function setup(page: Page, barbarian: boolean | "Superstition" = false) {
  const state = barbarian
    ? assemble(
        recommend({
          name: "Rage test",
          role: "Barbarian",
          path: barbarian === "Superstition" ? "Superstition" : "Fury",
        }),
        [],
      )
    : rangerSample();
  state.sample = false;
  if (barbarian === "Superstition") state.hp = 1;
  if (!barbarian) {
    state.build.name = "Feat test";
    state.items[0] = {
      label: "Longsword",
      category: "Weapons",
      equipped: true,
      quantity: 1,
    };
    state.items[5].equipped = true;
    state.progress!.skills.Athletics = 2;
    for (const label of [
      "Assurance (Athletics)",
      "Bon Mot",
      "Intimidating Strike",
      "Tengu Feather Fan",
      "Read Disaster",
      "Natural Medicine",
      "Legendary Negotiation",
      "Cat’s Luck",
      "Double Slice",
      "Cat Nap",
      "Orc Ferocity",
      "Cringe",
      "Orc Superstition",
      "Kip Up",
      "To Battle!",
    ])
      state.progress!.feats.push({ label, level: 1, kind: "Skill" });
  }
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const starter = roster.findLast((x: { sample: number }) => x.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + starter.id)
  ).json();
  backup.events = [{ ...backup.events[0], state }];
  const dialog = page.getByRole("dialog");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = (name: string) => button(name).click();
  async function apply() {
    await click("Review");
    await click("Confirm");
    await expect(dialog).toBeHidden();
  }
  async function start() {
    await click("Start encounter");
    await click("Confirm");
    await expect(dialog).toBeHidden();
  }
  await page.goto("/");
  await click("Settings");
  await click("Restore backup as a copy");
  await dialog.locator("[type=file]").setInputFiles({
    name: "feat.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
  return { dialog, click, button, apply, start };
}
test("A passive feat leads to the fixed Assurance result and Bon Mot handles a critical failure", async ({
  page,
}) => {
  const { dialog, click, apply } = await setup(page);
  await click("Filter actions");
  await page
    .getByLabel("Action type", { exact: true })
    .selectOption("Benefits");
  await click("View Assurance (Athletics)");
  await expect(dialog).toContainText("No separate action cost");
  await click("Check Athletics");
  await dialog.getByLabel("Use Assurance").check();
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await dialog.getByLabel("DC (optional)").fill("19");
  await expect(dialog).toContainText("Success");
  await apply();
  await click("Filter all");
  await click("Use Bon Mot");
  await dialog.getByLabel("Target Will DC").fill("35");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("You take −2");
  await apply();
  await expect(page.locator(".conditions")).toContainText("Bon Mot");
  await click("Undo");
  await expect(page.locator(".conditions")).not.toContainText("Bon Mot");
});
test("Double Slice can change the attack order and review both attack rolls before spending actions", async ({
  page,
}) => {
  const { dialog, click, start, apply } = await setup(page);
  await start();
  await click("Use Double Slice");
  const rolls = dialog.getByLabel("d20 face");
  await expect(rolls).toHaveCount(2);
  await rolls.first().fill("15");
  await dialog.getByLabel("Attack order").selectOption("1");
  await expect(rolls.first()).toHaveValue("");
  await expect(dialog).toContainText("Activity -2");
  for (const pos of [0, 1]) {
    await dialog.getByLabel("Target AC").nth(pos).fill("35");
    await rolls.nth(pos).fill("1");
  }
  await expect(
    dialog.getByText("Miss · no damage", { exact: true }),
  ).toHaveCount(2);
  await apply();
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await click("Undo");
  await expect(page.locator(".turnbar")).toContainText("3 left");
});
test("Cat Nap advances time and Orc Ferocity is offered only for a knockout, with reload and undo", async ({
  page,
}) => {
  const { dialog, click, start, apply, button } = await setup(page);
  await click("Use Cat Nap");
  await expect(dialog).toContainText("Gain 5 temporary HP");
  await apply();
  await expect(button("Use Cat Nap")).toContainText("Ready in 50 min");
  await start();
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill("99");
  const amount = dialog.getByLabel("Damage before doubling");
  await amount.fill("36");
  await expect(dialog.getByLabel("Orc Ferocity")).toHaveCount(0);
  await amount.fill("40");
  await dialog.getByLabel("Orc Ferocity").check();
  await expect(dialog).toContainText("HP 71 → 1");
  await apply();
  await reload(page);
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "1");
  await expect(page.locator(".conditions")).toContainText("Wounded 1");
  await expect(button("React with Orc Ferocity")).toContainText(
    "daily preparations",
  );
  await click("Undo");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "71");
});
test("Quick-Tempered starts Rage without spending an action and encounter exit ends it", async ({
  page,
}) => {
  const { dialog, click, start, apply, button } = await setup(page, true);
  await start();
  await click("Use Quick-Tempered");
  await expect(dialog).toContainText("+3 melee damage");
  await apply();
  await expect(button("Use Rage")).toContainText("Already raging");
  await expect(page.locator(".turnbar")).toContainText("3 left");
  await click("End encounter");
  await click("Confirm");
  await expect(dialog).toBeHidden();
  await click("Use Rage");
  await expect(dialog).toContainText("Temporary HP cannot refresh yet");
});
test("Cat’s Luck retains the better Reflex die and records its daily use only on confirmation", async ({
  page,
}) => {
  const { dialog, click, apply, button } = await setup(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Fireball");
  await dialog.getByLabel("Save DC").fill("25");
  await dialog.getByLabel("d20 face").fill("7");
  await click("Cat’s Luck · reroll once per day");
  await dialog.getByLabel("d20 face").fill("2");
  await expect(dialog).toContainText("7 +13 = 20");
  await click("Cancel reroll");
  await expect(dialog.getByLabel("d20 face")).toHaveValue("7");
  await click("Cat’s Luck · reroll once per day");
  await dialog.getByLabel("d20 face").fill("17");
  await dialog.getByLabel("Damage before halving").fill("12");
  await expect(dialog).toContainText("6 damage · HP 71 → 65");
  await apply();
  await expect(button("Use Cat’s Luck")).toContainText("daily preparations");
});
test("A subordinate melee Strike presents frightened and spends the enclosing two actions only", async ({
  page,
}) => {
  const { click, start, dialog, apply } = await setup(page);
  await start();
  await click("Use Intimidating Strike");
  await dialog.getByRole("button", { name: /^Longsword ·/ }).click();
  await dialog.getByLabel("Target AC").fill("15");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("target is frightened 2");
  await apply();
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await expect(page.locator(".conditions")).not.toContainText("Frightened");
});
test("Granted activations have independent costs and durations and a spent fan returns on undo", async ({
  page,
}) => {
  const { click, button, dialog, apply } = await setup(page);
  await click("View Tengu Feather Fan");
  await expect(dialog).toContainText("Benefit");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await click("Use Wave Fan");
  await expect(dialog).toContainText("Once per day");
  await apply();
  await expect(button("Use Wave Fan")).toContainText("daily preparations");
  await click("Undo");
  await expect(button("Use Wave Fan")).not.toContainText("daily preparations");
  await click("Use Read Disaster");
  await expect(dialog.getByLabel("Minutes to advance")).toHaveValue("10");
  await click("Cancel");
  await click("Use Legendary Negotiation");
  await expect(dialog.getByLabel("Target Will DC")).toBeVisible();
  await expect(dialog).toContainText("−5 penalty");
});
test("Assurance works inside Climb without a random roll and an exploration check keeps its activity name", async ({
  page,
}) => {
  const { click, dialog, apply } = await setup(page);
  await click("Travel & hazards");
  await dialog.getByLabel("Activity group").selectOption("Movement");
  await dialog.getByLabel("Move action").selectOption("Climb");
  await dialog.getByLabel("Use Assurance").check();
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await expect(dialog).toContainText("Success");
  await apply();
  await expect(page.locator(".conditions")).toContainText("Climbing");
  await click("Undo");
  await expect(page.locator(".conditions")).not.toContainText("Climbing");
  await click("Travel & hazards");
  await dialog
    .getByLabel("Exploration activity")
    .selectOption("Follow the Expert");
  await dialog.getByLabel("Use Assurance").check();
  await click("Review");
  await expect(dialog).toContainText("Follow the Expert · Athletics");
  await click("Confirm");
  await expect(dialog).toBeHidden();
});
test("Magic and critical hit reactions show the adjustment before the roll or damage is committed", async ({
  page,
}) => {
  const { click, dialog, start, apply } = await setup(page);
  await start();
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Fireball");
  await expect(dialog).toContainText("Reflex save +13");
  await dialog.getByLabel("Orc Superstition").check();
  await expect(dialog).toContainText("Reflex save +14");
  await dialog.getByLabel("d20 face").fill("10");
  await click("Failure");
  await dialog.getByLabel("Damage from the GM").fill("16");
  await apply();
  await expect(page.locator(".turnbar")).toContainText("Reaction spent");
  await click("Undo");
  await click("Incoming effect");
  await click("Weapon attack");
  await dialog.getByLabel("Attacker’s total").fill("99");
  await dialog.getByLabel("Damage before doubling").fill("10");
  await expect(dialog).toContainText("20 damage · HP 71 → 51");
  await dialog.getByLabel("Cringe").check();
  await expect(dialog).toContainText("13 damage · HP 71 → 58");
  await apply();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "58");
  await expect(page.locator(".turnbar")).toContainText("Reaction spent");
});
test("Medicine immunities stay separate across patients, and an hour of successful treatment doubles healing", async ({
  page,
}) => {
  const { dialog, click, apply, button } = await setup(page);
  await click("Use Battle Medicine");
  await dialog.getByLabel("Patient name").fill("Marta");
  await dialog.getByLabel("DC", { exact: true }).fill("15");
  await dialog.getByLabel("d20 face").fill("2");
  await apply();
  await reload(page);
  await click("Use Battle Medicine");
  await dialog.getByLabel("Patient name").fill("marta");
  await expect(dialog).toContainText("immune to Battle Medicine");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("Patient name").fill("Lin");
  await expect(dialog).not.toContainText("immune to Battle Medicine");
  await click("Cancel");
  await click("Incoming effect");
  await click("Custom effect");
  await dialog.getByLabel("Spell or effect").fill("Bruise");
  await dialog.getByLabel("Damage from the GM").fill("30");
  await apply();
  await click("Use Treat Wounds");
  const skills = dialog.getByLabel("Roll type");
  await expect(skills.locator("option")).toHaveCount(2);
  await skills.selectOption("Nature");
  await dialog.getByLabel("Treat myself").check();
  await expect(dialog).toContainText("10 minutes from the start");
  await dialog.getByLabel("d20 face").fill("20");
  await dialog.getByLabel("Continue treatment").check();
  await expect(dialog.getByLabel("Minutes to advance")).toHaveValue("60");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Healing dice").fill("8");
  await click("Roll");
  await expect(dialog).toContainText("HP 41 → 57");
  await apply();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "57");
  await expect(page.locator(".conditions")).not.toContainText(
    "Treat Wounds immunity",
  );
  await expect(page.locator(".conditions")).toContainText(
    "Battle Medicine immunity · Marta",
  );
  await click("Undo");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "41");
});

test("A marshal can select the Strike version of To Battle and spend two actions", async ({
  page,
}) => {
  const { click, dialog, start, apply, button } = await setup(page);
  await start();
  await expect(button("Use To Battle!")).toContainText("1 or 2 actions");
  await click("Use To Battle!");
  await dialog.getByLabel("Actions to spend").selectOption("2");
  await expect(dialog).toContainText("1 left after use");
  await apply();
  await expect(button("Use Double Slice")).toContainText("Not enough actions");
});

test("Superstition previews healing, starts Rage and recalculates damage for a witnessed spellcaster", async ({
  page,
}) => {
  const { dialog, click, start, apply } = await setup(page, "Superstition");
  await start();
  await click("Use Rage");
  await expect(dialog).toContainText("Also heal");
  await apply();
  await expect(page.getByRole("meter")).not.toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  await page
    .getByRole("button", { name: /attack 1 \+/ })
    .first()
    .click();
  const caster = dialog.getByLabel("I saw this target Cast a Spell");
  await caster.check();
  await expect(dialog).toContainText(/Rage · \+(4|2) damage/);
  await caster.uncheck();
  await expect(dialog).toContainText(/Rage · \+(3|1) damage/);
  await click("Cancel");
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Fireball");
  await expect(dialog).toContainText("Superstition");
});
