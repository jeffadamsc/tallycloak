import { test, expect, reload } from "./browser.ts";
import { controls } from "./character.ts";

test("Browse starting gear and reload the reviewed loadout, then spend a loose rune once", async ({
  page,
}, info) => {
  test.setTimeout(75000);
  const { click, dialog, confirm, capture } = controls(page);
  await page.goto("/");
  await click("Build");
  await click("Build character");
  await dialog
    .getByLabel("Character name")
    .fill("Loadout " + info.project.name);
  await dialog.getByLabel("Starting level").selectOption("3");
  await click("Equipment");
  await dialog
    .locator("summary")
    .filter({ hasText: "Buy additional equipment" })
    .click();
  const category = dialog.getByLabel("Starting gear category");
  const search = dialog.getByLabel("Search starting gear");
  const result = dialog.locator(".startinglist button");
  await dialog
    .getByRole("button", { name: "Magic & spell gear", exact: true })
    .click();
  await expect(result.filter({ hasText: "Wayfinder" }).first()).toBeVisible();
  await expect(
    result.filter({ hasText: "Loose rune · Potency +1" }),
  ).toHaveCount(1);
  await dialog.getByLabel("Starting gear potency").selectOption("1");
  await expect(result.filter({ hasText: "Requires investment" })).toHaveCount(
    1,
  );
  await expect(result.filter({ hasText: "Wayfinder" })).toHaveCount(0);
  await click("Reset filters");
  await search.fill("Longsword");
  await expect(result.first()).toContainText("Potency 0");
  await click("Reset filters");
  await category.selectOption("Tools");
  await dialog.getByLabel("Maximum item level").selectOption("0");
  await search.fill("kit");
  await dialog.getByLabel("Affordable only").check();
  await expect(result.filter({ hasText: "Healer’s toolkit" })).toHaveCount(1);
  await expect(
    dialog
      .locator(".startingfilters")
      .filter({ has: page.getByLabel("Search starting gear") }),
  ).toContainText("Tools · Up to level 0 · Affordable only");
  await click("Reset filters");
  await expect(search).toHaveValue("");
  await expect(result).toHaveCount(330);
  await category.selectOption("Magic");
  await expect(result).toHaveCount(19);
  await category.selectOption("Wands");
  await expect(result).toHaveCount(0);
  await expect(
    dialog.getByText(/Item level 3 exceeds the starting limit/).first(),
  ).toBeVisible();
  await category.selectOption("Runes");
  await expect(result).toHaveCount(1);
  await expect(result).toContainText("Loose rune");
  await expect(result).toContainText("Available as permanent item 1");
  await result.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await capture("gear-filter");
  await click("Reset filters");
  await dialog
    .locator("summary")
    .filter({ hasText: "Choose permanent items" })
    .click();
  await dialog.getByLabel("Permanent item category").selectOption("Runes");
  await dialog.getByLabel("Search permanent items").fill("potency");
  await expect(
    dialog.getByLabel("Permanent item 1", { exact: true }).locator("option"),
  ).toHaveCount(2);
  await dialog
    .getByLabel("Permanent item 1", { exact: true })
    .selectOption("Weapon potency +1");
  await dialog.getByLabel("Permanent item category").selectOption("Armor");
  await expect(
    dialog.getByLabel("Permanent item 1", { exact: true }),
  ).toHaveValue("Weapon potency +1");
  await dialog.getByRole("checkbox", { name: /Adventurer’s pack/ }).check();
  for (const id of [
    "Splint mail",
    "Longsword",
    "Healer’s toolkit",
    "Steel shield",
    "Battle axe",
    "Battle axe",
  ]) {
    await search.fill(id);
    await result.first().click();
  }
  const gear = dialog.locator(".gearsummary");
  await expect(gear).toContainText("AC 16");
  await expect(gear).toContainText("Encumbered");
  const location = (item: string) =>
    dialog.getByLabel("Location for " + item, { exact: true });
  await location("Splint mail").selectOption("Equipped");
  await expect(gear).toContainText("AC 21");
  await expect(gear).not.toContainText("Encumbered");
  await location("Longsword").selectOption("Equipped");
  await location("Adventurer’s pack").selectOption("Equipped");
  await location("Healer’s toolkit").selectOption("Adventurer’s pack");
  await location("Splint mail").selectOption("Adventurer’s pack");
  await expect(dialog.getByRole("alert")).toContainText("exceeds its capacity");
  await expect(location("Splint mail")).toHaveValue("Equipped");
  await location("Longsword").selectOption("Carried");
  await location("Longsword").selectOption("Equipped");
  await location("Healer’s toolkit").evaluate((el) =>
    el.scrollIntoView({ block: "center" }),
  );
  await capture("gear-locations");
  await click("Review build");
  await expect(gear).toContainText("Level 3 · AC 21 · Speed 20 ft");
  await expect(gear).toContainText("Bulk · 8 / 9");
  await expect(gear).toContainText("Longsword +11");
  await expect(gear).toContainText("Healer’s toolkit (Adventurer’s pack)");
  await click("Edit");
  await expect(location("Splint mail")).toHaveValue("Equipped");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await expect(
    page.locator(".defensegrid button").filter({ hasText: "Armor Class" }),
  ).toContainText("21");
  await expect(
    page.locator(".defensegrid button").filter({ hasText: "Speed" }),
  ).toContainText("20 ft");
  await expect(
    page.getByRole("button", { name: "Longsword attack 1 +11" }),
  ).toBeVisible();
  await click("Inventory");
  await expect(page.locator(".balances")).toContainText("Bulk · 8 / 9");
  await expect(page.locator(".balances")).toContainText("Total · 5 sp");
  await expect(
    page.locator(".gear").filter({ hasText: "Healer’s toolkit" }),
  ).toContainText("Adventurer’s pack");
  await expect(
    page.locator(".gear").filter({ hasText: "Longsword" }),
  ).toContainText("Mundane");
  const loose = page.locator(".gear").filter({ hasText: "Loose rune" });
  await expect(loose).toContainText("Weapon potency +1 × 1");
  await click("Manage Longsword");
  await click("Use owned rune · Weapon potency +1");
  await expect(dialog.getByLabel("Source")).toHaveValue("owned");
  const rune = dialog.getByRole("combobox", { name: "Rune", exact: true });
  await expect(rune).toHaveValue("Weapon potency +1");
  await rune.selectOption("Striking");
  await expect(dialog.getByLabel("Source")).toHaveValue("buy");
  await rune.selectOption("Weapon potency +1");
  await expect(dialog.getByLabel("Source")).toHaveValue("owned");
  await click("Review rune");
  await confirm();
  await reload(page);
  await expect(
    page.getByRole("button", { name: "Longsword attack 1 +12" }),
  ).toBeVisible();
  await click("Inventory");
  await expect(page.locator(".balances")).toContainText("Total · 5 sp");
  await expect(loose).toHaveCount(0);
  await expect(
    page.locator(".gear").filter({ hasText: "Longsword" }),
  ).toContainText("Item level 2 · Etched potency +1");
  await page.getByLabel("Inventory potency").selectOption("1");
  await expect(
    page.locator(".gear").filter({ hasText: "Splint mail" }),
  ).toHaveCount(0);
  await expect(
    page.locator(".gear").filter({ hasText: "Longsword" }),
  ).toHaveCount(1);
  await click("Shop");
  await dialog
    .getByRole("button", { name: "Magic & spell gear", exact: true })
    .click();
  await dialog.getByLabel("Shop potency").selectOption("3");
  await expect(
    dialog.locator(".shelfitem").filter({ hasText: "Loose rune · Potency +3" }),
  ).toHaveCount(2);
  await expect(
    dialog.locator(".shelfitem").filter({ hasText: "Weapon potency +1" }),
  ).toHaveCount(0);
});
