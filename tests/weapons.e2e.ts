import { test, expect, reload, type Page } from "./browser.ts";

async function openWeapon(page: Page, weapon: string) {
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const sample = roster.findLast((x: { sample: number }) => x.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + sample.id)
  ).json();
  const s = backup.events[0].state;
  s.sample = false;
  s.build.name = "Weapon test";
  s.items[0] = {
    label: weapon,
    category: "Weapons",
    quantity: 1,
    equipped: true,
  };
  s.items[2] = {
    label: "Firearm rounds",
    category: "Ammunition",
    quantity: 6,
    equipped: false,
  };
  const dialog = page.getByRole("dialog");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Settings");
  await click("Restore backup as a copy");
  await dialog.locator("[type=file]").setInputFiles({
    name: "weapon.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
  const attack = page.getByRole("button", {
    name: new RegExp("^" + weapon + " attack 1"),
  });
  await attack.click();
  return { dialog, click, attack };
}
test("A double-barrel critical hit upgrades the die, spends two rounds and allows one-barrel reload", async ({
  page,
}) => {
  const { dialog, click, attack } = await openWeapon(
    page,
    "Double-barreled pistol",
  );
  await dialog.getByLabel("Fire both barrels").check();
  await expect(dialog).toContainText("Spend 2 firearm rounds");
  await dialog.getByLabel("Target AC").fill("12");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("1d10 × 2 + 1d10 fatal");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Damage dice").fill("8");
  await dialog.getByLabel("Fatal dice or total").fill("5");
  await click("Roll");
  await expect(dialog).toContainText("21 damage");
  await click("Review");
  await expect(dialog).toContainText("Double-barreled pistol · Fatal");
  await click("Confirm");
  await expect(dialog).toBeHidden();
  await expect(page.locator(".strikes")).toContainText("4 firearm rounds");
  await reload(page);
  await click("Reload Double-barreled pistol");
  await click("Review");
  await click("Confirm");
  await expect(dialog).toBeHidden();
  await attack.click();
  await expect(dialog).toContainText("1 of 2 loaded");
  await expect(dialog.getByLabel("Fire both barrels")).toHaveCount(0);
});
test("Thrown distance enforces six increments, and a miss unequips the weapon until Undo", async ({
  page,
}) => {
  const { dialog, click, attack } = await openWeapon(page, "Spear");
  await dialog.getByLabel("Throw weapon").check();
  await dialog.getByLabel("Target distance").fill("121");
  await dialog.getByLabel("Target AC").fill("22");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog.getByRole("button", { name: "Review" })).toBeDisabled();
  await dialog.getByLabel("Target distance").fill("120");
  await expect(dialog).toContainText("Increment 6");
  await click("Review");
  await expect(dialog).toContainText("Thrown");
  await click("Confirm");
  await expect(dialog).toBeHidden();
  await expect(attack).toHaveCount(0);
  await click("Undo");
  await expect(attack).toBeVisible();
});
