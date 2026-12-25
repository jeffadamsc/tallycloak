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
      if (
        await dialog
          .getByRole("button", { name: "Choose spells", exact: true })
          .count()
      )
        await click("Choose spells");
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
  await click("Choose spells");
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
  await expect(dialog).toContainText("No matching classes.");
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

test("Creation UX keeps equipment visible and finds classes by description", async ({
  page,
}, info) => {
  const { dialog, click } = await build(page, "Pip " + info.project.name);
  const section = dialog.getByRole("navigation", { name: "Creation sections" });
  expect(
    await section.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await expect(dialog).toContainText("No gear selected");
  await expect(
    section.getByRole("button", { name: "Equipment" }),
  ).toBeInViewport({ ratio: 1 });
  await dialog.screenshot({ path: info.outputPath("creation-sections.png") });
  await dialog.locator('summary[aria-label="Browse Class"]').click();
  await dialog.getByLabel("Find Class", { exact: true }).fill("sneak");
  await click("Rogue");
  await expect(dialog.getByLabel("Class", { exact: true })).toHaveValue(
    "Rogue",
  );
  await dialog
    .getByLabel("Skill feat", { exact: true })
    .selectOption("Quick Jump");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await page.getByRole("searchbox", { name: "Search actions" }).fill("jump");
  for (const name of ["High Jump", "Long Jump"]) {
    const action = page.getByRole("button", {
      name: "Use " + name,
      exact: true,
    });
    await expect(action).toContainText("Quick Jump");
    await expect(action).toContainText("1 action");
    await expect(action).not.toContainText(/Stride (and|at least)/i);
  }
});

test("Creation UX changing class keeps optional skills and paid equipment through reload", async ({
  page,
}, info) => {
  const { dialog, click } = await build(page, "Willow " + info.project.name);
  const pick = (label: string) => dialog.getByLabel(label, { exact: true });
  await pick("Ancestry").selectOption("Elf");
  await click("Skills");
  await click("Society");
  await click("Diplomacy");
  await click("Equipment");
  await dialog.getByRole("checkbox", { name: /Longsword/ }).check();
  await dialog.getByRole("checkbox", { name: /Breastplate/ }).check();
  await click("Review build");
  await expect(dialog).toContainText("6 gp");
  await click("Edit");
  await pick("Class").selectOption("Ranger");
  await click("Review build");
  await expect(dialog).toContainText("Diplomacy");
  await expect(dialog).toContainText("Breastplate (equipped)");
  await expect(dialog).toContainText("6 gp");
  await expect(dialog).toContainText("Hunted Shot needs");
  await dialog.screenshot({ path: info.outputPath("class-change.png") });
  await click("Edit");
  await pick("Key attribute").selectOption("Dex");
  await click("Equipment");
  await dialog.getByRole("checkbox", { name: /Shortbow/ }).check();
  await click("Review build");
  await expect(dialog).toContainText("Hunted Shot needs enough ammunition");
  await click("Edit");
  await dialog.getByRole("checkbox", { name: /Arrows/ }).check();
  await click("Review build");
  await expect(dialog).not.toContainText("Hunted Shot needs");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Build");
  await expect(
    page.getByRole("button", { name: /^Diplomacy.*Trained / }),
  ).toBeVisible();
  await click("Inventory");
  await expect(
    page.getByRole("button", { name: /^Breastplate ×/ }),
  ).toContainText("Equipped");
  await expect(
    page.getByRole("button", { name: /^Longsword ×/ }),
  ).toContainText("Equipped");
});

test("Creation UX incompatible armor is explained and refunded when a heritage gives natural armor", async ({
  page,
}) => {
  const { dialog, click } = await build(page, "Brook");
  await dialog.getByRole("checkbox", { name: /Breastplate/ }).check();
  await click("Review build");
  await expect(dialog).toContainText("7 gp");
  await click("Edit");
  await dialog.getByLabel("Ancestry", { exact: true }).selectOption("Surki");
  await dialog
    .getByLabel("Heritage", { exact: true })
    .selectOption("Hardshell Surki");
  await expect(dialog).toContainText(
    "Gear removed · Breastplate · Refunded 8 gp",
  );
  await click("Review build");
  await expect(dialog).toContainText("15 gp");
  await expect(dialog).not.toContainText("Breastplate (equipped)");
});

test("Creation UX arrows identify their equipped weapon and stop doing so in storage", async ({
  page,
}, info) => {
  const { dialog, click } = await build(page, "Ash " + info.project.name);
  await dialog.getByLabel("Class", { exact: true }).selectOption("Ranger");
  await dialog.getByLabel("Key attribute", { exact: true }).selectOption("Dex");
  await click("Select suggested gear");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Inventory");
  const arrows = page.getByRole("button", { name: /^Arrows × 10/ });
  await expect(arrows).toContainText("Carried");
  await expect(arrows).toContainText("Available for Shortbow");
  await arrows.click();
  await dialog.getByLabel("Container or location").fill("Storage");
  await click("Review item");
  await click("Confirm");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Inventory");
  await expect(arrows).toContainText("Storage");
  await expect(arrows).not.toContainText("Available for");
});

test("Creation UX keeps the Skilled Human upgrade deliberate when swapping training", async ({
  page,
}, info) => {
  const { dialog, click } = await build(page, "Tamsin " + info.project.name);
  await click("Skills");
  const skill = (name: string) =>
    dialog.getByRole("button", { name, exact: true });
  const upgrade = dialog.getByLabel("Skilled Human · expert at level 5", {
    exact: true,
  });
  await expect(upgrade).toHaveValue("Medicine");
  await skill("Medicine").press("Space");
  await skill("Nature").press("Space");
  await expect(dialog).toContainText("Medicine is no longer trained");
  await skill("Nature").press("Space");
  await skill("Medicine").press("Space");
  await expect(upgrade).toHaveValue("Medicine");
  await click("Review build");
  await expect(dialog).toContainText("Medicine becomes expert at level 5");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Build");
  await expect(page.locator("main")).toContainText(
    "Medicine becomes expert at level 5",
  );
});

test("Creation UX explains missing Medic prerequisites and omits empty Dedication rows", async ({
  page,
}, info) => {
  const { dialog, click } = await build(page, "Fern " + info.project.name);
  const field = (label: string) => dialog.getByLabel(label, { exact: true });
  await field("Starting level").selectOption("4");
  await field("Free Archetype variant").check();
  await click("Level 2");
  await dialog.locator('summary[aria-label="Browse Archetype feat"]').click();
  await field("Find Archetype feat").fill("Medic");
  const result = dialog
    .locator(".findchoice[open] p")
    .filter({ hasText: "Medic Dedication" });
  await expect(result).toContainText("Battle Medicine");
  await expect(result).toContainText("Trained in Medicine");
  await result.scrollIntoViewIfNeeded();
  await dialog.screenshot({ path: info.outputPath("medic-prerequisites.png") });
  await result.getByRole("button", { name: "Review level 1" }).click();
  await field("Background").selectOption("Field Medic");
  await click("Level 2");
  await field("Archetype feat").selectOption("Medic Dedication");
  await click("Review build");
  await expect(dialog).toContainText("Medic Dedication");
  await expect(dialog).toContainText("Doctor’s Visitation");
  await expect(dialog.getByText("Dedication", { exact: true })).toHaveCount(0);
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Build");
  await expect(page.locator("main")).toContainText("Medic Dedication");
  await expect(page.getByText("Dedication", { exact: true })).toHaveCount(0);
});

test("Creation UX a name edit preserves wizard preparations, curriculum, spellbook and open choices", async ({
  page,
}, info) => {
  const { dialog, click } = await build(page, "Quill");
  const field = (name: string) =>
    dialog.getByRole("combobox", { name, exact: true });
  await field("Class").selectOption("Wizard");
  await click("Choose spells");
  const row = (name: RegExp) =>
    dialog.locator(".spellpick summary").filter({ hasText: name });
  await row(/^Rank 1/).click();
  await field("Rank 1 · 1").selectOption("Fear");
  await field("Rank 1 · 2").selectOption("Grease");
  await row(/^Curriculum · Rank 1/).click();
  await field("Curriculum · Rank 1 · 1").selectOption("Force Barrage");
  await row(/^Spellbook · Rank 1/).click();
  await field("Spellbook · Rank 1 · 1").selectOption("Breathe Fire");
  await field("Spellbook · Rank 1 · 2").selectOption("");
  await click("Edit");
  await dialog
    .getByLabel("Character name")
    .fill("Quill Ash " + info.project.name);
  await click("Choose spells");
  await expect(row(/^Rank 1/)).toContainText("Fear · Grease");
  await expect(row(/^Curriculum · Rank 1/)).toContainText("Force Barrage");
  await expect(row(/^Spellbook · Rank 1/)).toContainText("3/4");
  await expect(row(/^Spellbook · Rank 1/)).toContainText("Breathe Fire");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Spells");
  for (const name of ["Fear", "Grease", "Force Barrage"])
    await expect(
      page.getByRole("button", { name: "Remove " + name, exact: true }),
    ).toHaveCount(1);
  await page
    .locator("summary")
    .filter({ hasText: /^Spellbook ·/ })
    .click();
  await expect(
    page.getByRole("button", { name: "Prepare Breathe Fire" }),
  ).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Prepare Alarm" })).toHaveCount(
    0,
  );
});

test("Creation UX changing schools identifies lost curriculum choices and keeps regular slots", async ({
  page,
}) => {
  const { dialog, click } = await build(page, "Quill");
  const field = (name: string) =>
    dialog.getByRole("combobox", { name, exact: true });
  await field("Class").selectOption("Wizard");
  await click("Choose spells");
  const row = (name: RegExp) =>
    dialog.locator(".spellpick summary").filter({ hasText: name });
  await row(/^Rank 1/).click();
  await field("Rank 1 · 1").selectOption("Grease");
  await row(/^Curriculum · Rank 1/).click();
  await field("Curriculum · Rank 1 · 1").selectOption("Breathe Fire");
  await click("Edit");
  await field("Arcane school").selectOption("School of Mentalism");
  await click("Choose spells");
  await expect(
    dialog
      .getByRole("status")
      .filter({ hasText: "Review changed spell choices" }),
  ).toContainText("Breathe Fire");
  await expect(row(/^Rank 1/)).toContainText("Grease · Fear");
  await expect(row(/^Curriculum · Rank 1/)).toContainText("0/1");
});

test("Creation UX labels individual copies of prepared spells on Overview", async ({
  page,
}, info) => {
  const { dialog, click } = await build(page, "Echo " + info.project.name);
  await dialog.getByLabel("Class", { exact: true }).selectOption("Wizard");
  await expect(dialog).toContainText("Choose spells");
  await click("Choose spells");
  await dialog
    .locator(".spellpick summary")
    .filter({ hasText: /^Rank 1/ })
    .click();
  await dialog
    .getByRole("combobox", { name: "Rank 1 · 1", exact: true })
    .selectOption("Fear");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await page.getByRole("searchbox", { name: "Search actions" }).fill("Fear");
  const copies = page.getByRole("button", { name: "Cast Fear", exact: true });
  await expect(copies).toHaveCount(2);
  await expect(copies.first()).toContainText("Copy 1 of 2");
  await expect(copies.last()).toContainText("Copy 2 of 2");
});
