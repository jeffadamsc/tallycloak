import { test, expect, type Page } from "./browser.ts";
import { classes } from "../packages/content/creation.ts";

async function build(page: Page, name: string) {
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  const click = (label: string) =>
    page.getByRole("button", { name: label, exact: true }).click();
  await click("Build");
  await click("Build character");
  await dialog.getByLabel("Character name").fill(name);
  return { dialog, click };
}
for (const role of Object.keys(classes)) {
  test(
    "Level 20 creation, reload and editing for " + role,
    async ({ page }, info) => {
      const name = role + " " + info.project.name;
      const { dialog, click } = await build(page, name);
      await dialog.getByLabel("Class", { exact: true }).selectOption(role);
      await dialog.getByLabel("Starting level").selectOption("20");
      await click("Select suggested gear");
      await dialog
        .getByRole("button", { name: "Level 20", exact: true })
        .click();
      await expect(dialog.getByRole("alert")).toHaveCount(0);
      await click("Review build");
      const review = dialog.locator(".summaryplan");
      await expect(review).toContainText("Level 20");
      await expect(review).toContainText(name);
      await click("Confirm & create");
      await expect(dialog).toBeHidden();
      const meter = page.getByRole("meter");
      await expect(meter).toBeVisible();
      const max = await meter.getAttribute("aria-valuemax");
      expect(Number(max)).toBeGreaterThan(100);
      await page.reload();
      await expect(meter).toHaveAttribute("aria-valuenow", max!);
      await click("Build");
      await click("Edit level 20");
      await expect(
        dialog.getByRole("button", { name: "Level 20", exact: true }),
      ).toHaveAttribute("aria-current", "step");
      await dialog
        .getByRole("button", { name: "Level 1", exact: true })
        .click();
      await expect(dialog.getByLabel("Class", { exact: true })).toHaveValue(
        role,
      );
      await expect(dialog.getByLabel("Character name")).toHaveValue(name);
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(2);
    },
  );
}
test("Optional advancement combines apex, mythic, archetype and gradual choices", async ({
  page,
}) => {
  const { click, dialog } = await build(page, "Marsh");
  for (const field of [
    "Ancestry Paragon",
    "Gradual Attribute Boosts",
    "Proficiency without Level",
    "Automatic Bonus Progression",
    "Free Archetype variant",
    "Mythic",
  ]) {
    const check = dialog.getByRole("checkbox", { name: field, exact: true });
    await check.check();
    await expect(check).toBeChecked();
  }
  await dialog.getByLabel("Starting level").selectOption("20");
  await click("Level 12");
  await expect(
    dialog.getByLabel("Mythic destiny", { exact: true }),
  ).toBeVisible();
  await click("Level 17");
  await dialog
    .getByLabel("Apex attribute", { exact: true })
    .selectOption("Dex");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await click("Build");
  await expect(page.locator("main")).toContainText("Apex Dex");
});
test("Saved advancement plans are applied, reverted, reapplied and cleared", async ({
  page,
}) => {
  const { dialog, click } = await build(page, "Sora");
  await dialog.getByLabel("Starting level").selectOption("5");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await click("Build");
  await click("Plan ahead");
  await dialog.getByLabel("Plan through").selectOption("8");
  await click("Review plan");
  await click("Confirm");
  await expect(button("Edit planned level 8")).toBeVisible();
  await click("Level up");
  await expect(dialog).toContainText("Using your saved");
  await click("Review level up");
  await click("Confirm");
  await expect(button("Edit planned level 6")).toHaveCount(0);
  await click("Undo");
  await expect(button("Edit planned level 6")).toBeVisible();
  await click("Redo");
  await expect(button("Edit planned level 6")).toHaveCount(0);
  await click("Edit planned level 8");
  await click("Clear plan");
  await click("Confirm");
  await expect(button("Edit planned level 8")).toHaveCount(0);
});
