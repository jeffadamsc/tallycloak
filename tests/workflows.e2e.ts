import { test, expect, reload } from "./browser.ts";
import { openSampleCopy } from "./character.ts";
test("Find a class, choose a mixed heritage, review magical treasure and plan an additional level", async ({
  page,
}, info) => {
  const modal = page.getByRole("dialog");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const name = "Robin " + info.project.name;
  await page.goto("/");
  await click("Build");
  await click("Build character");
  await modal.getByLabel("Character name").fill(name);
  await modal.locator('summary[aria-label="Browse Class"]').click();
  await modal.getByLabel("Find Class", { exact: true }).fill("Wiz");
  await modal.getByRole("button", { name: "Wizard", exact: true }).click();
  await modal.getByLabel("Heritage", { exact: true }).selectOption("Aiuvarin");
  await modal
    .getByLabel("Ancestry feat", { exact: true })
    .selectOption("Nimble Elf");
  await modal.getByLabel("Starting level").selectOption("5");
  await click("Equipment");
  await modal
    .locator("summary")
    .filter({ hasText: "Choose permanent items" })
    .click();
  await modal
    .getByLabel("Permanent item 1", { exact: true })
    .selectOption("Magic wand · rank 1");
  await modal.getByLabel("Item 1 spell").fill("Fear");
  await click("Choose spells");
  await expect(modal).toContainText("Curriculum");
  await expect(modal).toContainText("Spellbook");
  await click("Review build");
  await click("Confirm & create");
  await click("Inventory");
  await expect(page.locator(".gear").filter({ hasText: "Fear" })).toBeVisible();
  await click("Use wand");
  await click("Confirm");
  const wand = page.locator(".gear").filter({ hasText: "Fear" });
  await expect(wand.getByRole("button", { name: "Use wand" })).toHaveCount(0);
  await expect(wand.locator("summary")).toHaveText("Expended · Overcharge");
  await click("Undo");
  await expect(page.getByRole("button", { name: "Use wand" })).toBeEnabled();
  await click("Build");
  await click("Plan ahead");
  await modal.getByLabel("Plan through").selectOption("7");
  await click("Review plan");
  await click("Confirm");
  await expect(
    page.getByRole("button", { name: "Edit planned level 7" }),
  ).toBeVisible();
  await reload(page);
  await click("Build");
  await expect(
    page.getByRole("button", { name: "Edit planned level 7" }),
  ).toBeVisible();
  await click("Character sheet");
  await expect(modal.locator(".printed")).toContainText("Nimble Elf");
  await expect(modal.locator(".printed")).toContainText(name);
  expect(
    await modal.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(2);
});
test("Search an effect, preview the change and reverse it", async ({
  page,
}) => {
  await openSampleCopy(page);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Reference");
  await page.getByLabel("Filter by kind").selectOption("Condition");
  await page.getByLabel("Search Reference").fill("Fascinated");
  await click("Apply Fascinated");
  await click("Review");
  await click("Confirm");
  await click("Overview");
  await expect(page.locator(".conditions")).toContainText("Fascinated");
  await click("Undo");
  await expect(page.locator(".conditions")).not.toContainText("Fascinated");
  await click("Redo");
  await expect(page.locator(".conditions")).toContainText("Fascinated");
});
