import { test, expect, reload, type Page } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
async function variant(page: Page, unlimited = false) {
  await openSampleCopy(page, (s) => {
    s.progress!.skills.Diplomacy = 2;
  });
  const tools = controls(page),
    { click, dialog, review, confirm } = tools;
  await click("Build");
  await click("Stamina rules");
  await expect(dialog).toContainText("71 base HP = 36 HP + 35 Stamina");
  await dialog
    .getByLabel(unlimited ? "No-limit Stamina" : "Allow stabilization")
    .check();
  await review();
  await confirm();
  await click("Overview");
  const hurt = async (n: number) => {
    await click("Damage");
    await dialog.getByLabel("Final damage after mitigation").fill(String(n));
    await click("Confirm damage");
  };
  const apply = async () => {
    await review();
    await confirm();
  };
  return {
    ...tools,
    apply,
    hurt,
    hp: page.getByRole("meter"),
    sp: tools.button("Stamina actions"),
  };
}
test("Stamina absorbs hits before HP, Take a Breather spends Resolve, Long Rest restores the pool through reload", async ({
  page,
}) => {
  const { click, dialog, apply, hurt, hp, sp, capture } = await variant(page);
  await expect(hp).toHaveAttribute("aria-valuemax", "36");
  await hurt(39);
  await expect(hp).toHaveAttribute("aria-valuenow", "32");
  await expect(sp).toContainText("Stamina 0 / 35");
  await sp.click();
  await expect(dialog).toContainText("Spend 1 Resolve");
  await capture("breather");
  await apply();
  await expect(sp).toContainText("Stamina 35 / 35 · Resolve 3 / 4");
  await expect(hp).toHaveAttribute("aria-valuenow", "32");
  await click("Long Rest");
  await expect(dialog).toContainText("Restore all Stamina and Resolve");
  await apply();
  await reload(page);
  await expect(sp).toContainText("Resolve 4 / 4");
  await expect(hp).toHaveAttribute("aria-valuenow", "36");
  await click("Undo");
  await expect(sp).toContainText("Resolve 3 / 4");
});
test("Stabilize uses Resolve and delays waking for a turn, separate from Heroic Recovery", async ({
  page,
}) => {
  const { click, dialog, confirm, apply, hp, sp, hurt } = await variant(page);
  await click("Start encounter");
  await confirm();
  await hurt(71);
  await sp.click();
  await expect(dialog).toContainText("At turn start");
  await apply();
  await expect(sp).toContainText("Wake next turn");
  await expect(hp).toHaveAttribute("aria-valuenow", "0");
  await click("Next turn");
  await confirm();
  await expect(hp).toHaveAttribute("aria-valuenow", "1");
  await expect(page.locator(".conditions")).toContainText("Wounded 1");
});
test("Rally uses a trained skill and no-limit recovery can advance time or leave the clock alone", async ({
  page,
}) => {
  const { click, dialog, sp, apply, hurt } = await variant(page, true);
  await hurt(20);
  await sp.click();
  await dialog.getByLabel("Activity").selectOption("Rally");
  await expect(dialog.getByLabel("Trained skill")).toHaveValue("Diplomacy");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Restore all Stamina after 1 minute");
  await apply();
  await expect(sp).toContainText("Stamina 15 / 35");
  await sp.click();
  await dialog.getByLabel("Activity").selectOption("Receive Rally");
  await dialog.getByLabel("Advance game clock").check();
  await apply();
  await expect(sp).toContainText("Stamina 35 / 35");
  await expect(page.locator(".clock")).toContainText("08:10");
  await click("Build");
  await click("Stamina rules");
  await apply();
  await click("Overview");
  await expect(sp).toHaveCount(0);
});

test("Level-up adds Encouraging Words and the new activity guides a Diplomacy roll", async ({
  page,
}) => {
  const { click, dialog, confirm, sp } = await variant(page);
  await click("Build");
  await click("Level up");
  await dialog
    .getByLabel("Skill feat", { exact: true })
    .selectOption("Encouraging Words");
  await click("Review level up");
  await confirm();
  await click("Overview");
  await sp.click();
  await dialog
    .getByRole("combobox", { name: "Activity", exact: true })
    .selectOption("Encouraging Words");
  await dialog.getByLabel("Diplomacy DC").selectOption("2");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("2d8+5");
});
