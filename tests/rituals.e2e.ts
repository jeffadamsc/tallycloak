import { test, expect, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
test("Learn and cast Animate Object using a secondary result, pay exactly once and undo after reload", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.progress!.skills.Arcana = 2;
  });
  await click("Spells");
  await click("Rituals");
  await click("Review learning");
  await confirm();
  await click("Overview");
  await click("Rituals");
  await dialog.getByLabel("Target level").fill("0");
  await dialog.getByLabel("Crafting result").selectOption("Critical success");
  await dialog.getByLabel("d20 face").fill("16");
  await expect(dialog).toContainText("Circumstance +2");
  await dialog.getByLabel("Pay 15 gp").check();
  await dialog.getByLabel("Advance 8 casting hours").check();
  await capture("ritual");
  await review();
  await expect(dialog).toContainText("Wallet");
  await confirm();
  await reload(page);
  await expect(page.locator(".clock")).toContainText("16:00");
  await click("Undo");
  await expect(page.locator(".clock")).toContainText("08:00");
  await click("Rituals");
  await dialog.getByLabel("Your role").selectOption("Forget");
  await click("Review removal");
  await confirm();
  await click("Rituals");
  await expect(dialog.getByLabel("Your role")).toHaveValue("Learn");
});
test("Assist a high rank ritual at a low level without spending a spell or material components", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = controls(page);
  await openSampleCopy(page);
  await click("Rituals");
  await dialog
    .getByRole("combobox", { name: "Ritual", exact: true })
    .selectOption("125");
  await dialog.getByLabel("Your role").selectOption("Secondary");
  await dialog.getByLabel("Your check").selectOption("Diplomacy");
  await click("Roll d20");
  await expect(dialog).toContainText("DC 40");
  await expect(dialog.getByLabel(/Pay .*gp/)).toHaveCount(0);
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("lower the primary result");
  await review();
  await confirm();
});
test("Receiving Resurrect protects the one-week conditions and Undo restores zero HP", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 0;
    s.effects.push({ label: "Unconscious", value: 1, until: null });
  });
  await click("Rituals");
  await dialog
    .getByRole("combobox", { name: "Ritual", exact: true })
    .selectOption("123");
  await expect(dialog).toContainText("Return at 1 HP");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "1");
  await expect(page.locator(".conditions")).toContainText("Cannot end early");
  await expect(button("Remove Drained from Resurrect")).toHaveCount(0);
  await click("Undo");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "0");
});
