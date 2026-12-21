import { test, expect, type Page } from "./browser.ts";

async function openDowntime(page: Page, damaged = false) {
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const starter = roster.findLast((x: { sample: number }) => x.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + starter.id)
  ).json();
  const s = backup.events[0].state;
  s.sample = false;
  if (damaged)
    s.items.push({
      label: "Steel shield",
      category: "Shields",
      quantity: 1,
      equipped: true,
      hpLost: 12,
    });
  s.build.name = "Downtime test";
  const dialog = page.getByRole("dialog");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = (name: string) => button(name).click();
  await page.goto("/");
  await click("Settings");
  await click("Restore backup as a copy");
  await dialog.locator("[type=file]").setInputFiles({
    name: "downtime.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
  await click("Filter actions");
  await page.getByLabel("Action type").selectOption("Downtime");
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
  return {
    dialog,
    click,
    button,
    review,
    confirm,
    clock: page.locator(".clock"),
  };
}

test("Earn Income accepts a private task DC, pays one result across days and undoes money and time", async ({
  page,
}) => {
  const { dialog, click, button, review, confirm, clock } =
    await openDowntime(page);
  await click("Use Earn Income");
  await dialog.getByLabel("Work skill").selectOption("Crafting");
  await dialog.getByLabel("Task level").fill("5");
  await dialog.getByLabel("Workdays").fill("4");
  await dialog.getByLabel("d20 face").fill("10");
  await expect(button("Review")).toBeDisabled();
  await click("Success");
  await expect(dialog).toContainText("9 sp × 4 = 3 gp 6 sp");
  await review();
  await expect(dialog).toContainText("Wallet");
  await expect(dialog).toContainText("1 pp 17 gp 13 sp 5 cp");
  await confirm();
  await expect(clock).toContainText("Day 5");
  await click("Undo");
  await expect(clock).toContainText("Day 1");
});

test("Craft pauses with a balance and finishes without charging setup or rolling twice", async ({
  page,
}) => {
  const { dialog, click, review, confirm, clock } = await openDowntime(page);
  await click("Use Craft");
  await dialog.getByLabel("Item to craft").fill("Steel shield");
  await dialog.getByLabel("I have the formula").check();
  await dialog.getByLabel("d20 face").fill("20");
  await dialog.getByLabel("Finish now").uncheck();
  await expect(dialog).toContainText("100 cp remaining");
  await review();
  await confirm();
  await expect(clock).toContainText("Day 2");
  await click("Use Craft");
  await dialog.getByLabel("Item to craft").fill("Steel shield");
  await dialog.getByLabel("Resume a project").check();
  await dialog.getByLabel("Remaining balance").fill("100");
  await dialog.getByLabel("Original result").selectOption("Critical success");
  await dialog.getByLabel("Extra days").fill("1");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await review();
  await expect(dialog).toContainText("Steel shield");
  await expect(dialog.locator(".diff")).not.toContainText("Wallet");
  await confirm();
  await expect(clock).toContainText("Day 3");
  await click("Inventory");
  await expect(dialog).toBeHidden();
  await expect(
    page.locator(".gear").filter({ hasText: "Steel shield" }),
  ).toBeVisible();
  await click("Undo");
  await expect(
    page.locator(".gear").filter({ hasText: "Steel shield" }),
  ).toHaveCount(0);
});

test("Repair records physical 2d6 damage after Hardness and spends exploration time", async ({
  page,
}) => {
  const { dialog, click, button, review, confirm, clock } =
    await openDowntime(page);
  await page.getByLabel("Action type").selectOption("Exploration");
  await click("Use Repair");
  await dialog.getByLabel("Item name").fill("Oak door");
  await dialog.getByLabel("Current item HP").fill("15");
  await dialog.getByLabel("Maximum item HP").fill("20");
  await dialog.getByLabel("Hardness").fill("5");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Repair damage").fill("9");
  await click("Roll");
  await expect(dialog).toContainText("HP 15 → 11");
  await review();
  await expect(dialog).toContainText("Oak door");
  await confirm();
  await expect(clock).toContainText("08:10");
  await click("Undo");
  await expect(clock).toContainText("08:00");
});

test("Subsist after exploration records only the remaining day and a scoped one-week penalty", async ({
  page,
}) => {
  const { click, dialog, confirm, review, clock } = await openDowntime(page);
  await click("Use Subsist");
  await dialog.getByLabel("Exploration hours").fill("6");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("Critical failure");
  await review();
  await confirm();
  await expect(clock).toContainText("Day 2");
  await expect(clock).toContainText("02:00");
  await click("Use Subsist");
  await expect(dialog.getByLabel("Total modifier")).toHaveValue("8");
  await click("Cancel");
  await click("Undo");
  await expect(clock).toContainText("Day 1");
});
test("Treat Disease carries the modifier into a single tracked save, then consumes the reminder with undo", async ({
  page,
}) => {
  const { click, dialog, confirm, review } = await openDowntime(page);
  await click("Track an affliction");
  await dialog.getByLabel("Affliction name").fill("Marsh fever");
  await dialog
    .getByRole("combobox", { name: "Type", exact: true })
    .selectOption("Disease");
  await dialog.getByLabel("Highest stage").fill("4");
  await dialog.getByLabel("Save DC").fill("22");
  await dialog.getByLabel("d20 face").fill("1");
  await review();
  await confirm();
  await click("Use Treat Disease");
  await dialog
    .getByRole("combobox", { name: "Patient", exact: true })
    .selectOption("Marsh fever");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("+4 circumstance");
  await review();
  await confirm();
  const tracker = page.locator(".conditions");
  await tracker.getByText("Marsh fever · Stage 2").click();
  await expect(dialog).toContainText("Treatment · +4");
  await dialog.getByLabel("d20 face").fill("10");
  await review();
  await confirm();
  await expect(tracker).not.toContainText("Treat Disease");
  await click("Undo");
  await expect(tracker).toContainText("Treat Disease");
});

test("Broken equipment opens a tracked repair and restores only the HP actually rolled", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await openDowntime(page, true);
  await click("Filter equipment");
  await click("Use Steel shield");
  await expect(dialog).toContainText("8/20 HP · Broken");
  await click("Repair with Crafting");
  await dialog.getByLabel("d20 face").fill("10");
  await expect(dialog).toContainText("HP 8 → 18");
  await review();
  await confirm();
  await expect(
    page.getByRole("button", { name: "Use Steel shield" }),
  ).toContainText("18/20 HP");
  await click("Undo");
  await expect(
    page.getByRole("button", { name: "Use Steel shield" }),
  ).toContainText("8/20 HP · Broken");
});

test("Create Forgery leaves a secret check with the GM and records its inspection DC", async ({
  page,
}) => {
  const { click, dialog, review, confirm, clock } = await openDowntime(page);
  await click("Use Create Forgery");
  await dialog.getByLabel("Circumstance bonus").fill("4");
  await dialog.getByLabel("Workdays").fill("7");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await expect(dialog).toContainText("inspection DC 22");
  await review();
  await expect(dialog).toContainText("Society +12");
  await confirm();
  await expect(clock).toContainText("Day 8");
  await click("Undo");
  await expect(clock).toContainText("Day 1");
});
