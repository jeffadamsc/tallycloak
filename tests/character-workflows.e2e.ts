import { test, expect, reload } from "./browser.ts";
import { controls } from "./character.ts";
import { ancestries, classes } from "../packages/content/creation.ts";

// One level 1, unencumbered introduction per class. Values are fixed
// observations for these builds, independent of the running calculator.
const party: [string, string, string, number, number][] = [
  ["Fighter", "Human", "Reactive Strike", 20, 25],
  ["Ranger", "Dwarf", "Hunted Shot", 22, 20],
  ["Rogue", "Elf", "Nimble Dodge", 16, 35],
  ["Wizard", "Gnome", "Force Bolt", 16, 25],
  ["Cleric", "Goblin", "Heal", 16, 25],
  ["Druid", "Halfling", "Heal Animal", 16, 25],
  ["Bard", "Leshy", "Courageous Anthem", 18, 25],
  ["Witch", "Orc", "Evil Eye", 18, 25],
  ["Alchemist", "Catfolk", "Quick Bomber", 17, 25],
  ["Barbarian", "Hobgoblin", "Rage", 22, 25],
  ["Champion", "Kholo", "Shields of the Spirit", 20, 25],
  ["Investigator", "Kobold", "Devise a Stratagem", 14, 25],
  ["Monk", "Lizardfolk", "Flurry of Blows", 20, 25],
  ["Oracle", "Ratfolk", "Ancestral Touch", 15, 25],
  ["Sorcerer", "Tengu", "Angelic Halo", 13, 25],
  ["Swashbuckler", "Tripkee", "Extravagant Parry", 19, 25],
  ["Animist", "Athamaru", "Garden of Healing", 18, 20],
  ["Exemplar", "Awakened Animal", "Vow of Mortal Defiance", 20, 30],
  ["Commander", "Centaur", "Combat Assessment", 17, 35],
  ["Guardian", "Merfolk", "Bodyguard", 20, 5],
  ["Gunslinger", "Minotaur", "Cover Fire", 21, 25],
  ["Inventor", "Surki", "Explosive Leap", 18, 25],
  ["Kineticist", "Human", "Four Winds", 20, 25],
  ["Magus", "Dwarf", "Spellstrike", 20, 20],
  ["Necromancer", "Elf", "Create Thrall", 15, 35],
  ["Psychic", "Gnome", "Telekinetic Rend", 16, 25],
  ["Runesmith", "Goblin", "Engraving Strike", 15, 25],
  ["Summoner", "Halfling", "Boost Eidolon", 17, 25],
  ["Thaumaturge", "Leshy", "Diverse Lore", 18, 25],
];
test("First sessions include every built-in class and ancestry", () => {
  expect(party.map((x) => x[0]).sort()).toEqual(Object.keys(classes).sort());
  expect([...new Set(party.map((x) => x[1]))].sort()).toEqual(
    Object.keys(ancestries).sort(),
  );
});
for (const [role, ancestry, feature, hp, speed] of party) {
  test(
    "First session · " + ancestry + " " + role + " finds " + feature,
    async ({ page }, info) => {
      const { dialog, click } = controls(page);
      await page.goto("/");
      await click("Build");
      await click("Build character");
      const name = role + " introduction " + info.project.name;
      await dialog.getByLabel("Character name").fill(name);
      await dialog.getByLabel("Class", { exact: true }).selectOption(role);
      await dialog
        .getByLabel("Ancestry", { exact: true })
        .selectOption(ancestry);
      const heritage = await dialog
        .getByLabel("Heritage", { exact: true })
        .inputValue();
      if (
        await dialog
          .getByRole("button", { name: "Choose spells", exact: true })
          .count()
      )
        await click("Choose spells");
      await click("Review build");
      const review = dialog.locator(".summaryplan");
      await expect(review).toContainText(heritage);
      await expect(review).toContainText(hp + " HP");
      await expect(review).toContainText(speed + " ft");
      await click("Confirm & create");
      await expect(dialog).toBeHidden();
      await reload(page);
      await expect(
        page.getByRole("button", { name, exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("meter")).toHaveAttribute(
        "aria-valuenow",
        String(hp),
      );
      await page
        .getByRole("searchbox", { name: "Search actions" })
        .fill(feature);
      const entry = page
        .locator(".actionresults .playentry")
        .filter({ has: page.getByText(feature, { exact: true }) });
      await expect(entry.first()).toBeVisible();
      await entry.first().click();
      await expect(dialog).toContainText(feature);
      await click("Close");
      await click("Build");
      const main = page.locator("main");
      await expect(main).toContainText("Level 1 · " + role);
      await expect(main).toContainText(ancestry + " · " + heritage);
      await expect(main).toContainText("Speed " + speed + " ft");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(2);
    },
  );
}

test("Imperial S14 · a guided sorcerer can heighten a signature using only the higher slot", async ({
  page,
}) => {
  const { click, dialog, confirm, button } = controls(page);
  await page.goto("/");
  await click("Build");
  await click("Build character");
  await dialog.getByLabel("Character name").fill("Reed the second");
  await dialog.getByLabel("Class", { exact: true }).selectOption("Sorcerer");
  await dialog
    .getByLabel("Bloodline", { exact: true })
    .selectOption("Imperial");
  await dialog.getByLabel("Ancestry", { exact: true }).selectOption("Tripkee");
  await dialog
    .getByLabel("Heritage", { exact: true })
    .selectOption("Snaptongue Tripkee");
  await dialog.getByLabel("Starting level").selectOption("3");
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await click("Spells");
  await click("Signature Force Barrage");
  await confirm();
  const rank = page.getByLabel("Cast rank for Force Barrage");
  await rank.selectOption("2");
  await page
    .locator(".spellentry")
    .filter({ has: rank })
    .getByRole("button", { name: "Cast", exact: true })
    .click();
  await expect(dialog).toContainText("Sorcerer · Rank 2");
  await confirm();
  await reload(page);
  await click("Spells");
  const pool = (i: number) => button("Add spell to Sorcerer · Rank " + i);
  await expect(pool(1)).toContainText("4 / 4");
  await expect(pool(2)).toContainText("2 / 3");
  await expect(button("Signature Force Barrage")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Undo");
  await expect(pool(2)).toContainText("3 / 3");
});

// Try every ancestry-specific heritage in the picker, then change one after
// review. Keep class and background constant to isolate the ancestry edit.
for (const [ancestry, { heritages }] of Object.entries(ancestries)) {
  test(
    "Heritage change · " +
      ancestry +
      " keeps the revised choice after review and reload",
    async ({ page }) => {
      const { click, dialog } = controls(page);
      await page.goto("/");
      await click("Build");
      await click("Build character");
      await dialog.getByLabel("Character name").fill(ancestry + " traveler");
      await dialog.getByLabel("Class", { exact: true }).selectOption("Fighter");
      await dialog
        .getByLabel("Ancestry", { exact: true })
        .selectOption(ancestry);
      const picker = dialog.getByLabel("Heritage", { exact: true });
      for (const name of heritages) {
        await picker.selectOption(name);
        await expect(picker).toHaveValue(name);
      }
      const original = heritages.at(-1)!;
      const changed = heritages[0];
      await click("Review build");
      const review = dialog.locator(".summaryplan");
      await expect(review).toContainText(original);
      await click("Edit");
      await expect(picker).toHaveValue(original);
      await picker.selectOption(changed);
      await click("Review build");
      await expect(review).toContainText(changed);
      await expect(review).not.toContainText(original);
      await click("Confirm & create");
      await expect(dialog).toBeHidden();
      await reload(page);
      await click("Build");
      await expect(page.locator("main")).toContainText(
        ancestry + " · " + changed,
      );
      await expect(page.locator("main")).not.toContainText(original);
    },
  );
}
