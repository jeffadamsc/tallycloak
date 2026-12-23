import { test, expect, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";

test("A GM-granted Eldritch Lance casts once, stays spent on reload and recovers without daily preparations", async ({
  page,
}) => {
  await openSampleCopy(page);
  const { click, dialog, review, confirm, capture } = controls(page);
  await click("Build");
  await click("Add GM grant");
  await dialog.getByLabel("Grant name").fill("Eldritch Lance");
  await dialog.getByLabel("Grant name").press("Tab");
  await expect(dialog.getByLabel("Uses per long rest")).toHaveValue("1");
  await expect(dialog.getByRole("link", { name: /Demiplane/ })).toHaveAttribute(
    "href",
    "https://app.demiplane.com/nexus/pathfinder2e/spells/eldritch-lance",
  );
  await capture("gm-grant");
  await review();
  await confirm();
  await click("Spells");
  const row = page.locator(".spellentry").filter({ hasText: "Eldritch Lance" });
  const cast = row.getByRole("button", {
    name: "Cast Eldritch Lance",
    exact: true,
  });
  await expect(row).toContainText("1/1");
  await cast.click();
  await dialog.getByLabel("Target AC").fill("50");
  await dialog.getByLabel("d20 face").fill("2");
  await review();
  await confirm();
  await expect(cast).toBeDisabled();
  await reload(page);
  await click("Spells");
  await expect(cast).toBeDisabled();
  await expect(row).toContainText("0/1");
  await capture("spent-lance");
  await click("Overview");
  await click("Long Rest");
  await expect(dialog).toContainText("Eldritch Lance");
  await expect(
    dialog.getByLabel("Include daily preparations"),
  ).not.toBeChecked();
  await review();
  await confirm();
  await click("Spells");
  await expect(cast).toBeEnabled();
  await click("Undo");
  await expect(cast).toBeDisabled();
  await click("Redo");
  await click("Overview");
  await click("Filter spells");
  await click("Cast Eldritch Lance");
  await dialog.getByLabel("Target AC").fill("15");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("4d6 × 2");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Damage dice").fill("11");
  await click("Roll");
  await review();
  await expect(dialog).toContainText("22");
  await confirm();
  await expect(
    page.getByRole("button", { name: "Cast Eldritch Lance" }),
  ).toContainText("0/1");
});

test("Custom grants can be used, edited, printed and removed", async ({
  page,
}) => {
  await openSampleCopy(page);
  const { click, dialog, review, confirm, capture } = controls(page);
  await click("Build");
  await click("Add GM grant");
  await dialog.getByLabel("Grant type").selectOption("Ability");
  await dialog.getByLabel("Grant name").fill("Wind step");
  await dialog.getByLabel("Limit uses").check();
  await dialog.getByLabel("Uses per long rest").fill("2");
  await dialog.getByText("Notes and source").click();
  await dialog.getByLabel("Grant notes").fill("Cross a gap.");
  await dialog.getByLabel("Source link").fill("https://example.org/wind");
  await review();
  await confirm();
  await click("Use Wind step");
  await confirm();
  await click("Edit Wind step");
  await expect(dialog.getByLabel("Source link")).toHaveValue(
    "https://example.org/wind",
  );
  await dialog.getByLabel("Grant notes").fill("Cross a 10-foot gap.");
  await review();
  await confirm();
  await click("Character sheet");
  await expect(dialog).toContainText("Cross a 10-foot gap.");
  await expect(dialog).toContainText("1/2");
  await page.keyboard.press("Escape");
  await capture("gm-granted-build");
  await click("Edit Wind step");
  await click("Remove grant");
  await confirm();
  await expect(page.getByRole("button", { name: "Use Wind step" })).toHaveCount(
    0,
  );
});

test("Granted Lore, traits and feats appear on the build and in play", async ({
  page,
}) => {
  await openSampleCopy(page);
  const { click, dialog, review, confirm } = controls(page);
  await click("Build");
  for (const [type, name] of [
    ["Skill", "Star Lore"],
    ["Trait", "Astral"],
    ["Feat", "Quick Jump"],
  ]) {
    await click("Add GM grant");
    await dialog.getByLabel("Grant type").selectOption(type);
    const input = dialog.getByLabel("Grant name");
    await input.fill(name);
    await input.press("Tab");
    if (type === "Skill")
      await dialog.getByLabel("Proficiency").selectOption("2");
    await review();
    await confirm();
  }
  await expect(
    page.locator(".checks button").filter({ hasText: "Star Lore" }),
  ).toContainText("Expert");
  await expect(page.locator(".profilegrid")).toContainText("Astral");
  await click("Overview");
  await click("Roll Star Lore");
  await expect(dialog).toContainText("Expert");
  await click("Close");
  await page.getByLabel("Search actions").fill("High Jump");
  await expect(
    page.getByRole("button", { name: "Use High Jump" }),
  ).toContainText("Quick Jump");
});
