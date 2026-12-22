import { expect, test, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
test("Incoming Grease weakens only the held item, persists and can be undone", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button, capture } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Grease");
  await dialog.getByLabel("Spell use").selectOption("Item");
  await expect(dialog.getByLabel("Grease target")).toHaveValue("0");
  await dialog.getByLabel("d20 face").fill("9");
  await click("Failure");
  await capture("grease");
  await review();
  await confirm();
  await reload(page);
  await expect(button("Shortbow attack 1 +12")).toBeVisible();
  await click("Undo");
  await expect(button("Shortbow attack 1 +14")).toBeVisible();
});
test("Revival requires confirmation and the shared roll before returning the dead", async ({
  page,
}) => {
  const { click, dialog, review, confirm, button, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 0;
  });
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Revival");
  await dialog.getByLabel("Spell use").selectOption("Dead target");
  await dialog
    .getByLabel("The GM confirms this character can return to life")
    .check();
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("Use a shared total").fill("82");
  await capture("revival");
  await review();
  await expect(dialog).toContainText("Clumsy");
  await expect(dialog).toContainText("82");
  await confirm();
  await reload(page);
  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Raise Dead");
  await expect(dialog).toContainText("Requires an eligible dead target");
});
test("Target checks use the selected rank, reset on switching spells and show damage to objects", async ({
  page,
}) => {
  const { click, dialog, button, review } = controls(page);
  await openSampleCopy(page);
  await click("Incoming effect");
  const field = dialog.getByLabel("Spell or effect");
  await field.fill("Resist Energy");
  await dialog.locator(".incomingsearch select").first().selectOption("7");
  await dialog.getByText(/up to 5 targets · Check limits/).click();
  await dialog.getByLabel("Number of targets").fill("6");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("Number of targets").fill("5");
  await expect(button("Review")).toBeEnabled();
  await field.fill("Shatter");
  await expect(dialog.getByLabel("Number of targets")).toHaveCount(0);
  await dialog.getByLabel("Object Hardness").fill("4");
  await dialog.getByLabel("Use a shared total").fill("14");
  await expect(dialog).toContainText("14 sonic damage after Hardness");
  await dialog.getByLabel("Object Hardness").fill("5");
  await expect(dialog).toContainText("9 sonic damage after Hardness");
  await review();
  await expect(dialog).toContainText("9 sonic damage after Hardness");
});

test("Cackle extends a caster clock without consuming another action", async ({
  page,
}) => {
  const { click, dialog, button, review, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.spells.push({
      label: "Cackle",
      source: "Witch · Focus",
      rank: 1,
      cost: "Focus Points",
    });
    s.effects.push({
      label: "Sustaining Calm",
      value: 1,
      until: s.time + 6,
      sustainLimit: s.time + 60,
    });
  });
  await click("Start encounter");
  await confirm();
  await click("Filter spells");
  await click("Cast Cackle");
  await dialog.getByLabel("Spell to Sustain").selectOption("Sustaining Calm");
  await review();
  await expect(dialog).toContainText("Sustaining Calm");
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("3 left");
  await expect(button("Cast Cackle")).toContainText("0/1 left");
});

test("Later spell events use the correct save, healing or ongoing damage without granting the source spell", async ({
  page,
}) => {
  const { dialog, click, review, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.hp = 12;
  });
  const spell = dialog.getByLabel("Spell or effect");
  const use = dialog.getByLabel("Spell use");
  await click("Incoming effect");
  await spell.fill("Vital Beacon");
  await use.selectOption("Third healing");
  await expect(dialog).toContainText("4d6");
  await dialog.getByLabel("Healing from the GM").fill("11");
  await review();
  await expect(dialog).toContainText("23");
  await confirm();
  await click("Incoming effect");
  await spell.fill("Corrosive Muck");
  await use.selectOption("Pool exposure");
  await expect(dialog).toContainText("Basic Reflex save");
  await dialog.getByLabel("d20 face").fill("1");
  await click("Critical failure");
  await expect(dialog).toContainText("1d6 persistent acid");
  await spell.fill("Incendiary Aura");
  await use.selectOption("Ignite");
  await expect(dialog).toContainText("2d4 persistent fire");
  await expect(dialog).not.toContainText("The initial damage was prevented");
  await capture("incendiary");
  await review();
  await expect(dialog).toContainText("2d4");
  await confirm();
});
