import { test, expect, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";

test("E07 · a one-round custom poison save comes before persistent fire without a double advance", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.effects = [];
    s.mode = "Exploration";
    delete s.turn;
  });
  const { click, dialog, review, confirm } = controls(page);
  await click("Start encounter");
  await confirm();
  await click("Add condition");
  await dialog.getByLabel("Condition or effect").fill("Persistent Damage");
  await dialog.getByLabel("Damage type").fill("fire");
  await dialog.getByLabel("Damage each turn").fill("3");
  await review();
  await confirm();
  await click("Incoming effect");
  await click("Poison, disease or curse");
  await dialog.getByLabel("Affliction name").fill("Tide venom");
  await dialog.getByLabel("Highest stage").fill("3");
  await dialog.getByLabel("Save interval").selectOption("6");
  await dialog.getByLabel("Save DC").fill("22");
  await dialog.getByLabel("d20 face").fill("2");
  await review();
  await confirm();
  await reload(page);
  await click("Next turn");
  await expect(dialog).toContainText("Tide venom");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("Turn 1");
  await click("Next turn");
  await dialog.getByLabel("fire flat check").fill("20");
  await click("Review next turn");
  await expect(dialog).toContainText("3 damage");
  await confirm();
  await reload(page);
  await expect(page.locator(".turnbar")).toContainText("Turn 2");
  await expect(page.locator(".conditions")).not.toContainText("Tide venom");
  await click("Undo");
  await expect(page.locator(".turnbar")).toContainText("Turn 1");
});

test("A20 · Merfolk can Swim at their listed Speed or roll in rough water and track hydration ashore", async ({
  page,
}) => {
  await openSampleCopy(page, (s) =>
    Object.assign(
      s,
      assemble(
        recommend({
          name: "River",
          role: "Fighter",
          ancestry: "Merfolk",
          heritage: "Reef Merfolk",
        }),
        [],
      ),
    ),
  );
  const { click, dialog, confirm, review } = controls(page);
  await expect(page.locator(".senses")).toContainText("Swim 25 ft");
  await click("Start encounter");
  await confirm();
  await page.getByLabel("Search actions").fill("Swim");
  await click("Use Swim");
  await expect(dialog.getByLabel("Swim Speed")).toHaveValue("25");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  const manual = dialog.getByLabel(/Roll despite/);
  await manual.check();
  await expect(dialog.getByLabel("Swim DC")).toBeVisible();
  await manual.uncheck();
  await review();
  await expect(dialog).toContainText("25 ft");
  await confirm();
  await click("Leave water");
  await confirm();
  await reload(page);
  await expect(page.locator(".turnbar")).toContainText("2 left");
  await expect(page.locator(".senses")).toContainText("24 hours");
  await click("Return to water");
  await confirm();
  await expect(page.getByRole("button", { name: "Leave water" })).toBeVisible();
});

test("A02 · Forge Dwarf sees how to adjust heat in armor before rolling damage", async ({
  page,
}) => {
  const dwarf = assemble(
    recommend({
      name: "Coal",
      role: "Fighter",
      ancestry: "Dwarf",
      heritage: "Forge Dwarf",
    }),
    [],
  );
  const equipped = act(dwarf, [
    { kind: "shop", lines: [{ id: "Breastplate", quantity: 1, mode: "free" }] },
    { kind: "equip", index: 0 },
  ]).state;
  await openSampleCopy(page, (s) => Object.assign(s, equipped));
  const { click, dialog } = controls(page);
  await click("Travel & hazards");
  await dialog.getByLabel("Activity group").selectOption("Exposure");
  await dialog.getByLabel("Temperature").selectOption("2");
  await expect(dialog).toContainText(/Forge Dwarf.*one step/i);
  await expect(dialog).toContainText("Breastplate");
  await expect(dialog).toContainText(/fire resistance/i);
});
