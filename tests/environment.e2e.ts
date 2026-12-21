import { test, expect, type Page } from "./browser.ts";
async function openJourney(page: Page) {
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const starter = roster.findLast((x: { sample: number }) => x.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + starter.id)
  ).json();
  const s = backup.events[0].state;
  s.sample = false;
  s.build.name = "Expedition";
  s.mode = "Exploration";
  delete s.turn;
  s.effects = [];
  s.build.Speed = 30;
  const dialog = page.getByRole("dialog");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = (name: string) => button(name).click();
  await page.goto("/");
  await click("Settings");
  await click("Restore backup as a copy");
  await dialog.locator("[type=file]").setInputFiles({
    name: "journey.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
  const open = async (section: string) => {
    await click("Travel & hazards");
    await dialog.getByLabel("Activity group").selectOption(section);
  };
  const review = async () => {
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(2);
    await click("Review");
    await expect(dialog).toContainText("Confirm changes");
  };
  const confirm = async () => {
    await click("Confirm");
    await expect(dialog).toBeHidden();
  };
  return { open, dialog, click, button, review, confirm };
}
test("Overland pace, fatigue, scouting and exposure can be reviewed and undone", async ({
  page,
}) => {
  const { open, dialog, review, confirm, click } = await openJourney(page);
  await open("Travel");
  await dialog.getByLabel("Exploration activity").selectOption("Scout");
  await dialog.getByLabel("Terrain").selectOption("1");
  await dialog.getByLabel("Minutes").fill("240");
  await dialog.getByText("Weather and exposure").click();
  await dialog.getByLabel("Temperature").selectOption("1");
  await expect(dialog).toContainText("3 miles");
  await review();
  await expect(dialog).toContainText("Scouting");
  await expect(dialog).toContainText("Fatigued");
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Scouting");
  await click("Undo");
  await open("Exposure");
  await dialog.getByLabel("Temperature").selectOption("-3");
  await dialog.getByLabel("Minutes").fill("10");
  await expect(dialog).toContainText("1 cold damage roll");
  await click("Roll");
  await review();
  await expect(dialog).toContainText("Extreme cold");
  await confirm();
});
test("Swimming uses land Speed, drains air on a critical failure and supports suffocation recovery", async ({
  page,
}) => {
  const { open, dialog, review, confirm, button } = await openJourney(page);
  await open("Breath");
  await dialog.getByLabel("Rounds of air").fill("1");
  await review();
  await confirm();
  await open("Movement");
  await dialog.getByLabel("Move action").selectOption("Swim");
  await dialog.getByLabel("Swim DC").fill("50");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("Lose 1 round of air");
  await review();
  await expect(dialog).toContainText("Unconscious");
  await confirm();
  await expect(button("Suffocating · DC 20")).toBeVisible();
  await open("Breath");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(button("Suffocating · DC 25")).toBeVisible();
  await open("Breath");
  await dialog.getByLabel("Breathing event").selectOption("Restore");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Unconscious");
});
test("Difficult terrain, diagonal paths and flight limits stay separate when changing movement types", async ({
  page,
}) => {
  const { open, dialog, button, review, confirm, click } =
    await openJourney(page);
  await open("Movement");
  const action = dialog.getByLabel("Move action");
  const terrain = dialog.getByLabel("Terrain on this path");
  await action.selectOption("Step");
  await terrain.selectOption("1");
  await expect(dialog).toContainText("cannot Step");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("Ability ignores").check();
  await expect(button("Review")).toBeEnabled();
  await action.selectOption("Crawl");
  await expect(dialog).toContainText("requires being prone");
  await action.selectOption("Burrow");
  await dialog.getByLabel("Burrow Speed").fill("10");
  await expect(dialog).toContainText("10 ft moved");
  await action.selectOption("Fly");
  await dialog.getByLabel("Fly Speed").fill("30");
  const air = dialog.getByLabel("Flight conditions");
  await air.selectOption("With");
  await expect(dialog).toContainText("60 ft moved");
  await air.selectOption("Against");
  await expect(dialog).toContainText("15 ft moved");
  await dialog.getByLabel("Flying upward").check();
  await expect(dialog).toContainText("10 ft moved");
  await air.selectOption("Down");
  await expect(dialog.getByLabel("Flying upward")).toHaveCount(0);
  await air.selectOption("Against");
  await expect(dialog.getByLabel("Flying upward")).not.toBeChecked();
  await action.selectOption("Stride");
  const squares = dialog.getByLabel("Squares moved");
  await squares.fill("6");
  await dialog.getByLabel("Of those, diagonal").fill("2");
  await expect(button("Review")).toBeDisabled();
  await squares.fill("4");
  await terrain.selectOption("1");
  await dialog.getByLabel("Of those, in difficult terrain").fill("1");
  await expect(dialog).toContainText("20 ft moved · 30 of 30");
  await review();
  await confirm();
  await click("Undo");
});
test("Climbing checks, a swim Speed and leaving water update movement defenses", async ({
  page,
}) => {
  const { open, dialog, review, confirm, click } = await openJourney(page);
  await open("Movement");
  await dialog.getByLabel("Move action").selectOption("Climb");
  await dialog.getByLabel("Climbing surface").selectOption("4");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("Fall prone");
  await dialog.getByLabel("Start on solid ground").uncheck();
  await expect(dialog).toContainText("Grab an Edge");
  await dialog.getByLabel("Climbing surface").selectOption("auto");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await dialog.getByLabel("Reach stable ground").check();
  await review();
  await confirm();
  await open("Aquatic combat");
  await expect(dialog).toContainText("Off-guard in water");
  await dialog.getByLabel("I have a swim Speed").check();
  await expect(dialog).toContainText("No off-guard penalty");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Aquatic combat");
  await open("Aquatic combat");
  await expect(dialog).toContainText("Leave the water");
  await review();
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Aquatic combat");
  await click("Undo");
  await expect(page.locator(".conditions")).toContainText("Aquatic combat");
});
test("Exploration checks retain party speed limits, flag fatigue and limit travel after failed tracking", async ({
  page,
}) => {
  const { open, dialog, click, review, confirm, button } =
    await openJourney(page);
  await open("Travel");
  const activity = dialog.getByLabel("Exploration activity");
  await activity.selectOption("Search");
  await dialog.getByLabel("Detection pace").selectOption("300");
  await dialog.getByLabel("Party cap in ft/min").fill("90");
  await expect(dialog).toContainText("Seek");
  await activity.selectOption("Defend");
  await expect(dialog).toContainText("Equip an intact shield");
  await activity.selectOption("Hustle");
  await dialog.getByLabel("Lowest Constitution").fill("2");
  await dialog.getByLabel("Minutes").fill("30");
  await expect(button("Review")).toBeDisabled();
  await activity.selectOption("Follow the Expert");
  await dialog.getByLabel("Willing leader").selectOption("4");
  await dialog.getByLabel("Their tactic").check();
  await dialog.getByLabel("d20 face").fill("15");
  await review();
  await confirm();
  await click("Undo");
  await open("Travel");
  await activity.selectOption("Sense Direction");
  await dialog.getByLabel("Compass available").check();
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Identify directions precisely");
  await activity.selectOption("Track");
  await dialog.getByLabel("Minutes").fill("61");
  await expect(dialog).toContainText("Track for up to 60 minutes");
  await dialog.getByLabel("Minutes").fill("15");
  await dialog.getByLabel("DC (optional)").fill("24");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await confirm();
  await open("Travel");
  await activity.selectOption("Repeat a Spell");
  await dialog.getByLabel("Spell to repeat").fill("Light");
  await dialog.getByLabel("GM applies fatigue").check();
  await review();
  await confirm();
  await expect(page.locator(".conditions")).toContainText("Fatigued");
});
