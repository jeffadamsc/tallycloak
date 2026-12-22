import { test, expect, reload, type Page } from "./browser.ts";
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
      await reload(page);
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

test("Dual class setup distinguishes shared boosts and separate training and prepares the second caster", async ({
  page,
}) => {
  const { dialog, click } = await build(page, "Kestrel");
  const choice = (name: string) => dialog.getByLabel(name, { exact: true });
  await choice("Class").selectOption("Fighter");
  await choice("Ancestry").selectOption("Elf");
  await choice("Background").selectOption("Scout");
  const dual = dialog.getByRole("checkbox", {
    name: "Dual Class",
    exact: true,
  });
  await dual.check();
  await expect(choice("Second class")).toHaveValue("Wizard");
  await choice("Second class").selectOption("Ranger");
  const path = dialog.locator('select[aria-label^="Second · "]');
  await path.selectOption({ index: 1 });
  await choice("Second key attribute").selectOption("Str");
  await expect(dialog).toContainText("Shared key attribute gets one boost");
  const extra = dialog.getByLabel("Apply a second key attribute boost");
  await expect(extra).toBeDisabled();
  await choice("Second key attribute").selectOption("Dex");
  await extra.uncheck();
  await expect(extra).not.toBeChecked();
  await extra.check();
  await expect(extra).toBeChecked();
  await dual.uncheck();
  await expect(choice("Second class")).toHaveCount(0);
  await dual.check();
  await choice("Starting level").selectOption("3");
  await click("Review build");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await click("Build");
  await expect(page.locator("main")).toContainText(/Wizard · Class DC \d+/);
  await click("Spells");
  await expect(page.locator("main")).toContainText("Wizard · Rank 1");
});
test("Ancestry boost alternatives and voluntary flaws reset when suggestions are requested", async ({
  page,
}) => {
  const { dialog, click } = await build(page, "Lark");
  await dialog.getByLabel("Ancestry", { exact: true }).selectOption("Elf");
  const alternate = dialog.getByLabel("Use two free ancestry boosts");
  await alternate.check();
  const ancestry = dialog.locator(
    'button[aria-label^="Ancestry "][aria-pressed=true]',
  );
  await expect(ancestry).toHaveCount(2);
  await ancestry.first().click();
  await expect(ancestry).toHaveCount(1);
  await dialog.getByText("Voluntary flaws").click();
  const flaw = dialog.getByRole("checkbox", { name: "Charisma", exact: true });
  await flaw.check();
  await expect(dialog).toContainText("Voluntary flaws Cha");
  await click("Suggest boosts");
  await expect(flaw).not.toBeChecked();
  await expect(ancestry).toHaveCount(2);
  await alternate.uncheck();
  await expect(alternate).not.toBeChecked();
  await dialog.locator('summary[aria-label="Browse Class"]').click();
  await dialog.getByLabel("Find Class", { exact: true }).fill("no such class");
  await expect(dialog).toContainText("No matches for this level.");
});

test("A monk chooses a qi tradition once and learns a different spell at level two", async ({
  page,
}, info) => {
  const { dialog, click } = await build(page, "Jun " + info.project.name);
  const pick = (label: string) => dialog.getByLabel(label, { exact: true });
  await pick("Class").selectOption("Monk");
  await pick("Class feat").selectOption("Qi Spells");
  await pick("Qi tradition").selectOption("Occult");
  await pick("Qi spell").selectOption("Qi Rush");
  await dialog.getByLabel("Starting level").selectOption("2");
  await dialog.getByRole("button", { name: "Level 2", exact: true }).click();
  await pick("Class feat").selectOption("Qi Spells");
  await expect(pick("Qi spell")).toHaveValue("Inner Upheaval");
  await expect(pick("Qi tradition")).toHaveCount(0);
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Build");
  await click("Edit level 1");
  await expect(pick("Qi tradition")).toHaveValue("Occult");
  await expect(pick("Qi spell")).toHaveValue("Qi Rush");
});

test("A commoner can take a first class, then undo the promotion", async ({
  page,
}, info) => {
  const { click, dialog } = await build(page, "Lo " + info.project.name);
  await dialog.getByLabel("Starting level").selectOption("0");
  const training = dialog.getByLabel("Apprentice class", { exact: true });
  await expect(training).toHaveValue("None");
  await training.selectOption("Fighter");
  await dialog
    .getByLabel("Trained martial weapon", { exact: true })
    .selectOption("Rapier");
  await training.selectOption("Monk");
  await expect(dialog).toContainText("Powerful Fist");
  await training.selectOption("Alchemist");
  await expect(dialog).toContainText("two daily items");
  await training.selectOption("Wizard");
  await dialog
    .getByLabel("Apprentice cantrip 1", { exact: true })
    .selectOption("Light");
  await expect(
    dialog.getByLabel("Apprentice cantrip 2", { exact: true }),
  ).toBeVisible();
  await training.selectOption("None");
  await dialog
    .getByLabel("Trained simple weapon", { exact: true })
    .selectOption("Mace");
  await expect(dialog.getByLabel("Class feat", { exact: true })).toHaveCount(0);
  await click("Review build");
  await expect(dialog.locator(".summaryplan")).toContainText("Level 0");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Build");
  await expect(page.locator("main")).toContainText("Trained weapon · Mace");
  await click("Level up");
  await dialog.getByLabel("Class", { exact: true }).selectOption("Wizard");
  await click("Review level up");
  await click("Confirm");
  await expect(page.locator("main")).toContainText("Level 1 · Wizard");
  await click("Undo");
  await expect(page.locator("main")).toContainText("Level 0 · Commoner");
});

test("Stamina starts at creation and Mythic Trials wait for the first completed trial", async ({
  page,
}, info) => {
  const { click, dialog } = await build(page, "Sky " + info.project.name);
  await dialog.getByLabel("Start with Stamina").check();
  await dialog
    .getByLabel("Resolve rules", { exact: true })
    .selectOption("Stabilize");
  await dialog
    .getByRole("checkbox", { name: "Mythic Trials", exact: true })
    .check();
  await click("Review build");
  await expect(dialog.locator(".summaryplan")).toContainText("Stamina");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await click("Build");
  await page
    .getByRole("combobox", { name: "Mythic Calling", exact: true })
    .selectOption("Hunter’s Calling");
  await click("Record mythic trial");
  await click("Confirm");
  await expect(page.locator("main")).toContainText("Tier 0 · Hunter’s Calling");
});
