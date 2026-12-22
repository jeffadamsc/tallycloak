import { expect, test } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
import { createHero } from "../packages/domain/builder.ts";
import { recommend } from "../packages/domain/planner.ts";
test("Kineticist channels a blast, then spends two actions on a second blast", async ({
  page,
}) => {
  const s = createHero(
    recommend({ role: "Kineticist", path: "Fire", name: "Wren" }),
  );
  await openSampleCopy(page, (state) => {
    Object.assign(state, s);
  });
  const { click, confirm, capture } = controls(page);
  await click("Start encounter");
  await confirm();
  const card = page.locator(".resolution").filter({ hasText: "Kinetic aura" });
  await expect(card).toContainText("Inactive");
  await card
    .locator("select[name=impulse]")
    .selectOption("Elemental Blast", { force: true });
  await click("Channel Elements · 1 action");
  await confirm();
  await expect(card).toContainText("10 ft");
  await expect(card).toContainText("MAP -5");
  await card.getByLabel("Use two actions").check();
  await expect(card).toContainText("1d8+4 fire");
  await capture("kinetic-blast");
  await click("Use Elemental Blast · 2 actions");
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("0 left");
});
