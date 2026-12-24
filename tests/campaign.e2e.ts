import { test, expect, reload, type Page } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";

async function open(
  page: Page,
  type: string,
  values: Record<string, string> = {},
) {
  await openSampleCopy(page);
  const actions = controls(page),
    { click, dialog, review, confirm } = actions;
  const pick = (x: string) =>
    dialog
      .getByRole("combobox", { name: "Activity", exact: true })
      .selectOption(x);
  await click("Activities");
  await pick(type);
  await dialog.locator("[name=name]").fill("Bridge");
  for (const [name, value] of Object.entries(values))
    await dialog.locator("[name=" + name + "]").fill(value);
  await review();
  await confirm();
  const resume = () => click("Continue Bridge");
  const apply = async () => {
    await review();
    await confirm();
  };
  await resume();
  return { ...actions, apply, pick, resume };
}
test("Infiltration turns a failed obstacle into a success with Edge and preserves the next alarm over reload", async ({
  page,
}) => {
  const { click, dialog, pick, apply, resume, capture } = await open(
    page,
    "Infiltration",
    { goal: "1", edge: "1" },
  );
  await dialog.getByLabel("DC (optional)").fill("30");
  await dialog.getByLabel("d20 face").fill("1");
  await dialog.getByLabel(/Spend 1 eligible Edge/).check();
  await capture("infiltration");
  await apply();
  await reload(page);
  await resume();
  await expect(dialog).toContainText("1 / 1 IP");
  await expect(dialog).toContainText("Edge 0");
  await dialog.getByLabel("Points for next obstacle").fill("2");
  await apply();
  await resume();
  await pick("Noise");
  await dialog.getByLabel("Amount").fill("5");
  await click("Review");
  await expect(dialog).toContainText("Complication at 5");
  await click("Confirm");
  await resume();
  await expect(dialog).toContainText("Awareness adds 1");
  await click("Close");
  await click("Undo");
  await resume();
  await expect(dialog).toContainText("Awareness 0");
});
test("Journal research caps the source even with a critical success and records the cap through Undo", async ({
  page,
}) => {
  const { click, dialog, apply, resume, button } = await open(
    page,
    "Research",
    { goal: "3" },
  );
  await dialog.getByLabel("Source or check").fill("Ledger");
  await dialog.getByLabel("Maximum points").fill("1");
  await dialog.getByLabel("Use a result").check();
  await click("Critical success");
  await apply();
  await resume();
  await expect(dialog).toContainText("1 / 3 points");
  await click("Ledger · 1/1");
  await expect(button("Review")).toBeDisabled();
  await click("Close");
  await click("Undo");
  await resume();
  await expect(dialog).toContainText("0 / 3 points");
});
test("Vehicle control uses a skill, three action Drive spends the turn and a broken hull reduces Speed", async ({
  page,
}) => {
  const { click, dialog, resume, pick, apply, capture } = await open(
    page,
    "Vehicle",
    {
      hp: "30",
      ac: "19",
      speed: "40",
      hardness: "5",
      dc: "16",
      collision: "17",
    },
  );
  await apply();
  await resume();
  await dialog
    .getByRole("combobox", { name: "Skill", exact: true })
    .selectOption("Athletics");
  await expect(dialog.getByLabel("DC (optional)")).toHaveValue("16");
  await dialog.getByLabel("d20 face").fill("20");
  await apply();
  await click("Start encounter");
  await click("Confirm");
  await resume();
  await dialog.getByLabel("Actions to spend").selectOption("3");
  await dialog
    .getByRole("combobox", { name: "Skill", exact: true })
    .selectOption("Athletics");
  await dialog.getByLabel("d20 face").fill("20");
  await capture("pilot");
  await apply();
  await expect(page.locator(".turnbar")).toContainText("0 left");
  await resume();
  await expect(dialog).toContainText("120 ft");
  await pick("Vehicle damage");
  await dialog.getByLabel("Damage before Hardness").fill("20");
  await apply();
  await resume();
  await expect(dialog).toContainText(
    "Speed 20 ft · AC 17 · Collision DC 15 · Piloting DC 21",
  );
});
test("A combat duel awards one trained reaction and releases it on the next turn", async ({
  page,
}) => {
  const { click, dialog, apply, resume } = await open(page, "Duel");
  await click("Close");
  await click("Start encounter");
  await click("Confirm");
  await resume();
  await dialog.getByLabel("d20 face").fill("13");
  await apply();
  await resume();
  await expect(dialog).toContainText("Sense Weakness");
  await dialog.getByLabel("Opponent’s initiative").selectOption("Deception");
  await expect(dialog).toContainText("until their next turn");
  await apply();
  await expect(page.locator(".turnbar")).toContainText("Reaction spent");
  await click("Next turn");
  await click("Confirm");
  await resume();
  await expect(dialog).toContainText("Roll initiative");
});
test("Hexploration, surveying and mapping use a shared budget across days", async ({
  page,
}) => {
  const { dialog, pick, resume, apply } = await open(page, "Hexploration", {
    speed: "30",
  });
  await pick("Reconnoiter");
  await dialog.getByLabel("Terrain").selectOption("3");
  await apply();
  await resume();
  await expect(dialog).toContainText("needs 1 more");
  await apply();
  await resume();
  await apply();
  await resume();
  await pick("Map the Area");
  await dialog.getByLabel("d20 face").fill("20");
  await dialog.getByLabel("DC (optional)").fill("15");
  await apply();
  await resume();
  await expect(dialog).toContainText("navigation DC −2");
});
test("Reputation uses standing, leadership updates its level and completed records can be removed", async ({
  page,
}) => {
  const { dialog, pick, resume, apply, click, button } = await open(
    page,
    "Reputation",
    { score: "14" },
  );
  await dialog.getByLabel("Importance").selectOption("2");
  await apply();
  await resume();
  await expect(dialog).toContainText("Admired · 16");
  await pick("Finish");
  await apply();
  await expect(button("Continue Bridge")).toHaveCount(0);
  await click("Activities");
  await pick("Leadership");
  await dialog.getByLabel("Name", { exact: true }).fill("Guild");
  await dialog.getByLabel("Followers").fill("13");
  await apply();
  await click("Continue Guild");
  await dialog.getByLabel("Change (negative").fill("1");
  await click("Review");
  await expect(dialog).toContainText("Level 6");
  await expect(dialog).toContainText("requires a base");
});

test("Airship starts from its printed stats and switches between piloting DCs", async ({
  page,
}) => {
  await openSampleCopy(page);
  const { click, dialog, review, confirm } = controls(page);
  await click("Activities");
  await dialog
    .getByRole("combobox", { name: "Activity", exact: true })
    .selectOption("Vehicle");
  await dialog.getByLabel("Vehicle model").selectOption("Airship");
  await expect(dialog.getByLabel("Piloting DC")).toHaveValue("32");
  await expect(dialog.getByLabel("Full HP")).toHaveValue("210");
  await dialog.getByLabel("Piloting skill").selectOption("Piloting Lore");
  await expect(dialog.getByLabel("Piloting DC")).toHaveValue("30");
  await review();
  await confirm();
  await click("Continue Airship");
  await review();
  await confirm();
  await click("Continue Airship");
  await expect(dialog.getByLabel("DC (optional)")).toHaveValue("30");
  await dialog
    .getByRole("combobox", { name: "Skill", exact: true })
    .selectOption("Crafting");
  await expect(dialog.getByLabel("DC (optional)")).toHaveValue("32");
  await expect(dialog).toContainText("9d10");
});
test("A named hazard supplies the save, DC and damage, then clears them for other effects", async ({
  page,
}) => {
  await openSampleCopy(page);
  const { click, dialog } = controls(page);
  await click("Incoming effect");
  const field = dialog.getByLabel("Spell or effect");
  await field.fill("Fireball Rune");
  await expect(dialog.getByLabel("Save DC", { exact: true })).toHaveValue("22");
  await expect(dialog).toContainText("Basic Reflex save");
  await expect(dialog).toContainText("6d6 fire");
  await field.fill("Ghostly Choir");
  await expect(dialog.getByLabel("Save DC", { exact: true })).toHaveValue("24");
  await expect(dialog).toContainText("Will save");
  await field.fill("Spear Launcher");
  await expect(dialog.getByLabel("Attacker’s total")).toBeVisible();
  await expect(dialog).toContainText("2d6+6 piercing");
  await field.fill("Fireball");
  await expect(dialog.getByLabel("Save DC", { exact: true })).toHaveValue("");
});

test("Core rules · pilot and pulling speeds stay separate from the vehicle’s printed checks", async ({
  page,
}) => {
  await openSampleCopy(page);
  const { click, dialog, review, confirm } = controls(page);
  await click("Activities");
  await dialog
    .getByRole("combobox", { name: "Activity", exact: true })
    .selectOption("Vehicle");
  const model = dialog.getByLabel("Vehicle model");
  await model.selectOption("Velocipede");
  await expect(dialog).toContainText("pilot’s Speed");
  await dialog.getByLabel("Speed", { exact: true }).fill("25");
  await model.selectOption("Cart");
  await expect(dialog).toContainText("slowest pulling creature");
  await expect(dialog.getByLabel("Speed", { exact: true })).toHaveValue("");
  await dialog.getByLabel("Piloting skill").selectOption("Nature");
  await expect(dialog).toContainText("Adjust Nature DC up to 24");
  await expect(dialog.getByLabel("Piloting DC")).toHaveValue("16");
  await dialog.getByLabel("Speed", { exact: true }).fill("40");
  await dialog.getByLabel("Piloting DC").fill("20");
  await review();
  await confirm();
  await click("Continue Cart");
  await review();
  await confirm();
  await click("Continue Cart");
  await expect(dialog.getByLabel("DC (optional)")).toHaveValue("20");
});
