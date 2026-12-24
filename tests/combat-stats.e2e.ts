import { test, expect, reload } from "./browser.ts";
import { controls } from "./character.ts";

test("A GM can spot provisional defenses at the table and review late sharing without replacing a ruling", async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { click, button, dialog, capture } = controls(page);
  await click("Create account");
  await page.getByLabel("Username").fill("Driftbell-" + info.project.name);
  await page.getByLabel("Password").fill("isolated campaign pswd");
  await click("Create account");
  await click("GM mode");
  await page.getByLabel("Campaign name").fill("Driftbell");
  await page.getByLabel("Starting level").fill("1");
  await click("Create campaign");
  await click("Play in this campaign");
  await click("Build at level 1");
  await dialog.getByLabel("Character name").fill("Cedar");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await page.getByLabel("Campaign character").selectOption({ index: 1 });
  await click("Save character");
  await expect(button("Open character")).toBeVisible();
  await click("GM mode");
  await click("Run encounters");
  await click("NPCs");
  await page.getByLabel("NPC name").fill("Sentry");
  await click("Create NPC");
  await expect(page.getByText(/1 opponent\b/)).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  await expect(
    page
      .getByText(/Unverified.*AC/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  for (const [name, total] of [
    ["Cedar", "18"],
    ["Sentry", "22"],
  ]) {
    await page.getByLabel("Initiative total for " + name).fill(total);
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await click("Take actions");
  const order = page.locator(".gm-order");
  await expect(order).toContainText("HP unverified");
  await expect(order).toContainText(/Unverified.*AC/);
  const action = button("Declare action").locator("xpath=ancestor::form");
  await expect(action).toContainText(/Unverified.*AC/);
  await page.getByText("Combat cards and GM rulings").click();
  await page.getByLabel("Inspect participant").selectOption({ label: "Cedar" });
  await page.getByLabel("Armor Class", { exact: true }).fill("23");
  await page.getByLabel("Reason for ruling").fill("Cover at the gate");
  await click("Apply ruling");
  await expect(button("Undo · GM ruling for Cedar")).toBeEnabled();
  const owner = await page.context().newPage();
  const player = controls(owner);
  await owner.goto("/#campaigns");
  await player.click("View encounter");
  await player.click("Share combat stats");
  await expect(player.button("Stop sharing combat stats")).toBeVisible();
  await expect(owner.getByText(/Unverified/)).toHaveCount(0);
  await expect(page.getByText(/Review shared stats for Cedar/)).toHaveCount(0);
  await click("Refresh shared stats");
  await page.getByText(/Review shared stats for Cedar/).click();
  await expect(page.getByLabel("Import Armor Class")).not.toBeChecked();
  await expect(page.getByLabel("Import Current HP")).toBeChecked();
  await expect(page.getByLabel("Import Reflex")).toBeChecked();
  await page.getByLabel("Import Maximum HP").uncheck();
  await expect(button("Import selected stats for Cedar")).toBeDisabled();
  await page.getByLabel("Import Maximum HP").check();
  await capture("late-combat-stats");
  await player.click("Stop sharing combat stats");
  await expect(player.button("Share combat stats")).toBeVisible();
  await click("Import selected stats for Cedar");
  await expect(page.getByRole("alert")).toContainText("Shared stats changed");
  await expect(order).toContainText("HP unverified");
  await expect(page.getByText(/Review shared stats for Cedar/)).toHaveCount(0);
  await player.click("Share combat stats");
  await expect(player.button("Stop sharing combat stats")).toBeVisible();
  await click("Refresh shared stats");
  await page.getByText(/Review shared stats for Cedar/).click();
  await click("Import selected stats for Cedar");
  await expect(button("Undo · Import combat stats for Cedar")).toBeEnabled();
  await expect(order).not.toContainText("Unverified");
  await expect(action).toContainText("AC 23");
  await expect(action).not.toContainText("HP 1/1");
  await reload(page);
  await click("Run encounters");
  await expect(order).not.toContainText("Unverified");
  await expect(action).toContainText("AC 23");
  await player.click("Stop sharing combat stats");
  await expect(player.button("Share combat stats")).toBeVisible();
  await owner.close();
  await click("Refresh shared stats");
  await expect(page.getByText(/No combat stats shared/)).toBeVisible();
  await expect(action).toContainText("AC 23");
  await expect(page.getByText(/Review shared stats for Cedar/)).toHaveCount(0);
});
