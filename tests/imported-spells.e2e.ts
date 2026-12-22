import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";
import { sorcererExport } from "./imperial-sorcerer.ts";

async function loadReed(page: Page) {
  const ui = controls(page);
  const { click, dialog } = ui;
  await page.goto("/");
  await click("Build");
  await click("Import JSON");
  await dialog.getByLabel("Pathbuilder JSON file").setInputFiles({
    name: "reed.json",
    mimeType: "application/json",
    buffer: Buffer.from(sorcererExport),
  });
  await click("Review import");
  await expect(dialog).toContainText("Review current level");
  await dialog.getByLabel("Current HP", { exact: true }).fill("19");
  await dialog.getByLabel("Familiar HP", { exact: true }).fill("11");
  await dialog.getByLabel("Sorcerer 1 · R1 / 4").fill("2");
  await dialog.getByLabel("Sorcerer 1 · R2 / 3").fill("1");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  return ui;
}

test("S02/S19 · defer profile review or turn on skill and spell calculations and heighten a signature", async ({
  page,
}) => {
  const { click, dialog, button, confirm, capture } = await loadReed(page);
  await expect(page.locator(".actionlibrary")).toContainText("spell DCs");
  await click("Build");
  await expect(page.locator("main")).toContainText("Provisional");
  await click("Spells");
  await expect(page.locator("main")).toContainText("spell DCs");
  await click("Review current level");
  await expect(dialog).toContainText("Pathbuilder");
  await click("Cancel");
  await click("Overview");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "19");
  await click("Spells");
  await click("Review current level");
  await dialog.getByLabel("I checked").check();
  await click("Review profile");
  await confirm();
  await expect(page.locator("main")).toContainText("Spell DC 19");
  await click("Signature Force Barrage");
  await confirm();
  const rank = page.getByLabel("Cast rank for Force Barrage");
  await rank.selectOption("2");
  await capture("imported-signature");
  await page
    .locator(".spellentry")
    .filter({ has: rank })
    .getByRole("button", { name: "Cast", exact: true })
    .click();
  await expect(dialog).toContainText("Sorcerer 1 · R2");
  await confirm();
  await reload(page);
  await click("Spells");
  const first = button("Add spell to Sorcerer 1 · R1");
  const second = button("Add spell to Sorcerer 1 · R2");
  await expect(first).toContainText("2 / 4");
  await expect(second).toContainText("0 / 3");
  await expect(button("Signature Force Barrage")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Undo");
  await expect(second).toContainText("1 / 3");
  await click("Undo");
  await expect(rank).toHaveCount(0);
  await click("Undo");
  await expect(button("Review current level")).toBeVisible();
  await expect(first).toContainText("2 / 4");
  await click("Companions");
  await expect(page.locator("main")).toContainText("11 / 15 HP");
});

test("S24 · manual advancement keeps ranked spell cost explicit even before review", async ({
  page,
}) => {
  const { click, dialog, confirm, review, capture } = await loadReed(page);
  await click("Spells");
  await click("Add spell");
  await dialog.locator("[name=rank]").selectOption("3");
  await dialog.locator("[name=label]").fill("Fireball");
  await click("Review");
  const atWill = dialog.getByRole("checkbox", { name: /at will/i });
  await expect(atWill).toBeVisible();
  await expect(atWill).not.toBeChecked();
  await capture("ranked-spell-without-pool");
  await atWill.check();
  await review();
  await expect(dialog).toContainText("At will");
  await expect(dialog).toContainText("Spell rank");
  await click("Cancel");
  await click("Add spell");
  await dialog.locator("[name=rank]").selectOption("2");
  await dialog.locator("[name=label]").fill("Mirror Image");
  await expect(dialog.locator("[name=cost]")).toHaveValue("Sorcerer 1 · R2");
  await review();
  await expect(dialog).toContainText("Cost per cast");
  await expect(dialog).toContainText("Sorcerer 1 · R2");
  await confirm();
  await expect(
    page.getByRole("region", { name: "Sorcerer 1 · Rank 2" }),
  ).toContainText("Mirror Image");
});

test("S24 · leave a level pick open, then add a spell to its new daily pool and undo", async ({
  page,
}) => {
  const { click, dialog, confirm, review, button } = await loadReed(page);
  await click("Build");
  await click("Review current level");
  await dialog.getByLabel("I checked").check();
  await click("Review profile");
  await confirm();
  for (const level of [4, 5]) {
    await click("Level up");
    if (level === 5) await click("Clear spells");
    await click("Review level up");
    await confirm();
  }
  await reload(page);
  await click("Companions");
  await expect(page.locator("main")).toContainText("21 / 25 HP");
  await click("Spells");
  await expect(button("Add spell to Sorcerer 1 · R2")).toContainText("2 / 4");
  await click("Add spell");
  await dialog.locator("[name=label]").fill("Fireball");
  await expect(dialog.locator("[name=rank]")).toHaveValue("3");
  await expect(dialog.locator("[name=cost]")).toHaveValue("Sorcerer 1 · R3");
  await review();
  await expect(dialog).toContainText("Sorcerer 1 · R3");
  await confirm();
  await reload(page);
  await click("Spells");
  await expect(
    page.getByRole("region", { name: "Sorcerer 1 · Rank 3" }),
  ).toContainText("Fireball");
  await click("Undo");
  await expect(button("Add spell to Sorcerer 1 · R3")).toContainText("3 / 3");
  await click("Undo");
  await expect(button("Add spell to Sorcerer 1 · R3")).toHaveCount(0);
  await click("Companions");
  await expect(page.locator("main")).toContainText("16 / 20 HP");
});
