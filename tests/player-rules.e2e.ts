import { test, expect } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
import { createHero } from "../packages/domain/builder.ts";
import { recommend } from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";
test("Stunned consumes remaining actions now or on the next turn as chosen", async ({
  page,
}) => {
  const { click, confirm, review, dialog } = controls(page);
  await openSampleCopy(page);
  await click("Start encounter");
  await confirm();
  for (const off of [false, true]) {
    await click("Add condition");
    await dialog.getByLabel("Condition or effect").fill("Stunned");
    await dialog.getByLabel("Stunned for").selectOption("0");
    await dialog.locator('[name="value"]').fill("1");
    await dialog.locator('[name="offTurn"]').setChecked(off);
    await review();
    await confirm();
    await expect(page.locator(".turnbar")).toContainText(
      off ? "3 left" : "2 left",
    );
    await click("Next turn");
    await confirm();
    await expect(page.locator(".turnbar")).toContainText(
      off ? "2 left" : "3 left",
    );
  }
});
test("A full focus pool still allows reducing a curse and undo restores it", async ({
  page,
}) => {
  const { click, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    const hero = createHero(
      recommend({ role: "Oracle", path: "Bones", name: "Oracle" }),
    );
    Object.assign(
      s,
      act(hero, [{ kind: "activity", label: "Nudge the Scales", cost: 1 }])
        .state,
    );
  });
  const resources = page.locator(".resources");
  await expect(resources).toContainText("Cursebound 1 / 2");
  await click("Refocus · 10 minutes");
  await confirm();
  await expect(resources).toContainText("Cursebound 0 / 2");
  await click("Undo");
  await expect(resources).toContainText("Cursebound 1 / 2");
  await capture("oracle-curse");
});
test("Infused inventory uses the daily allowance and separate quick resources", async ({
  page,
}) => {
  const { click, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    Object.assign(
      s,
      createHero(recommend({ role: "Alchemist", path: "Bomber", name: "Al" })),
    );
  });
  await page.locator("summary").filter({ hasText: "Alchemy ·" }).click();
  await page.getByLabel("Daily batch").fill("2");
  await click("Advanced Alchemy");
  await confirm();
  await expect(page.locator(".resources")).toContainText("6 remaining");
  await page.getByLabel("Toolkit worn").check();
  await click("Quick Alchemy · 1 action and 1 vial");
  await confirm();
  await click("Inventory");
  await expect(page.getByText(/Infused ·/)).toHaveCount(2);
  await capture("infused-items");
});
test("Trace and invoke a known rune through the Resources card", async ({
  page,
}) => {
  const { click, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    Object.assign(
      s,
      act(createHero(recommend({ role: "Runesmith", name: "Tei" })), [
        { kind: "runicBook", ids: [1, 2, 3, 4] },
        { kind: "mode", mode: "Encounter" },
      ]).state,
    );
  });
  await page.locator("summary").filter({ hasText: "Runes ·" }).click();
  await page.getByLabel("Rune bearer").fill("Target");
  await click("Trace Rune · 1 action");
  await confirm();
  await expect(page.locator(".resources")).toContainText("Through turn 2");
  await capture("trace-rune");
  await click("Invoke Atryl · 1 action");
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("1 left");
});
test("A finisher spends panache and changes damage dice", async ({ page }) => {
  const { click, dialog, confirm, review, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    Object.assign(
      s,
      act(createHero(recommend({ role: "Swashbuckler", name: "Tia" })), [
        { kind: "mode", mode: "Encounter" },
      ]).state,
    );
  });
  await click("Success · gain panache");
  await confirm();
  await page
    .getByRole("button", { name: /Fist attack 1/i })
    .first()
    .click();
  await dialog.getByLabel(/Confident Finisher/).check();
  await dialog.getByLabel("Target AC").fill("16");
  await dialog.getByLabel("d20 face").fill("8");
  await expect(dialog).toContainText(/2d6/);
  await capture("finisher");
  await review();
  await confirm();
  await expect(page.locator(".resources")).toContainText("No further attacks");
});

test("Transferring potency makes an excess property dormant and Undo restores the item", async ({
  page,
}) => {
  const { click, confirm, dialog, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.items = [
      {
        label: "Longsword",
        stockId: "Longsword",
        quantity: 1,
        equipped: true,
        category: "Weapons",
        runes: ["Weapon potency +1", "Flaming"],
      },
      {
        label: "Dagger",
        stockId: "Dagger",
        quantity: 1,
        equipped: false,
        category: "Weapons",
      },
    ];
  });
  await click("Inventory");
  await click("Manage Longsword");
  await dialog.getByText("Transfer or swap runes").click();
  await dialog.getByLabel("An eligible crafter").check();
  await expect(dialog).toContainText("DC 16");
  await capture("transfer-rune");
  await click("Review transfer");
  await confirm();
  await expect(page.getByText(/Flaming \(dormant\)/)).toHaveCount(1);
  await click("Undo");
  await expect(page.getByText(/Flaming \(dormant\)/)).toHaveCount(0);
});
