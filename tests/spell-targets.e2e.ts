import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";
import { sorcererExport } from "./imperial-sorcerer.ts";

async function ready(page: Page, raw = sorcererExport) {
  const ui = controls(page);
  const { click, dialog, confirm } = ui;
  await page.goto("/");
  await click("Build");
  await click("Import JSON");
  await dialog.getByLabel("Pathbuilder JSON file").setInputFiles({
    name: "reed.json",
    mimeType: "application/json",
    buffer: Buffer.from(raw),
  });
  await click("Review import");
  await dialog.getByLabel("Start with full HP").check();
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await click("Build");
  await click("Review current level");
  await dialog.getByLabel("I checked").check();
  await click("Review profile");
  await confirm();
  await reload(page);
  const cast = async (name: string) => {
    await page.getByLabel("Search actions").fill(name);
    await click("Cast " + name);
  };
  const start = async () => {
    await click("Start encounter");
    await confirm();
  };
  return {
    ...ui,
    cast,
    start,
    effects: page.locator(".conditions"),
    mode: dialog.getByLabel("Spell use"),
  };
}

test("P01 P13 · two Reflex saves use one roll and spend a named enemy penalty once", async ({
  page,
}) => {
  const { cast, start, effects, dialog, mode, click, review, confirm, button } =
    await ready(page);
  await start();
  await cast("Ancestral Memories");
  await mode.selectOption("Enemy save");
  await dialog.getByLabel("Track enemy save").check();
  await dialog.getByLabel("Enemy name").fill("Guard");
  await review();
  await confirm();
  await reload(page);
  await expect(effects).toContainText("Guard");
  await cast("Electric Arc");
  await expect(dialog).toContainText("DC 19");
  await dialog.getByLabel(/Use Ancestral Memories.*Guard/).check();
  await dialog.getByText(/Check limits/).click();
  const count = dialog.getByLabel("Number of targets");
  await count.fill("3");
  await expect(button("Review")).toBeDisabled();
  await count.fill("2");
  await dialog.getByLabel(/Ask the target/).selectOption("Critical success");
  const second = dialog.getByLabel(/Target 2.*Reflex/);
  await second.selectOption("Critical failure");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Damage dice").fill("8");
  await click("Roll");
  await expect(dialog).toContainText("Target 2 · Critical failure · 16");
  await count.fill("1");
  await expect(second).toHaveCount(0);
  await count.fill("2");
  await second.selectOption("Success");
  await review();
  await expect(dialog).toContainText("Target 1 · Critical success · 0");
  await expect(dialog).toContainText("Target 2 · Success · 4");
  await confirm();
  await reload(page);
  await expect(effects).not.toContainText("Guard");
  await expect(page.locator(".turnbar")).toContainText("0 left");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "30");
  await click("Undo");
  await expect(effects).toContainText("Guard");
  await click("Next turn");
  await confirm();
  await expect(effects).not.toContainText("Guard");
  await cast("Electric Arc");
  await expect(dialog).not.toContainText("Ancestral Memories");
});

test("P09 S21 · split shards by target, use one slot and choose Imperial defense", async ({
  page,
}) => {
  const { cast, start, effects, dialog, click, review, confirm } =
    await ready(page);
  await start();
  await cast("Force Barrage");
  await expect(dialog).toContainText("Sorcerous Potency");
  await dialog.getByLabel("Blood Magic").selectOption("AC");
  await dialog.getByLabel("Actions to spend").selectOption("3");
  await dialog.getByText(/Check limits/).click();
  await dialog.getByLabel("Number of targets").fill("2");
  await expect(dialog).not.toContainText("shards to one target");
  await dialog.getByLabel("Shards for target 1").selectOption("1");
  await click("Roll per target");
  await review();
  await expect(dialog).toContainText("Target 1 · 1 shard");
  await expect(dialog).toContainText("Target 2 · 2 shards");
  await confirm();
  await reload(page);
  await expect(effects).toContainText("Imperious Defense");
  await click("Next turn");
  await confirm();
  await expect(effects).not.toContainText("Imperious Defense");
  await click("Spells");
  await expect(
    page.getByRole("region", { name: "Sorcerer 1 · Rank 1" }),
  ).toContainText("3 / 4");
});

test("P02 P03 P04 P06 · named objects and distinct utility timers", async ({
  page,
}) => {
  const { cast, effects, dialog, mode, click, review, confirm, button } =
    await ready(page);
  await cast("Telekinetic Hand");
  await dialog.getByLabel("Object Bulk").selectOption("1");
  await expect(button("Review")).toBeDisabled();
  await dialog.getByLabel("Object Bulk").selectOption("L");
  await expect(button("Review")).toBeEnabled();
  await click("Close");
  await cast("Figment");
  await mode.selectOption("Sound");
  await dialog.getByLabel("Track Sustain").check();
  await dialog.getByLabel("Sound description").fill("Footsteps");
  await review();
  await confirm();
  for (const variant of ["Cook", "Make"]) {
    await cast("Prestidigitation");
    await mode.selectOption(variant);
    await dialog.getByLabel("Track Sustain").check();
    await review();
    await confirm();
  }
  await cast("Illusory Object");
  await expect(dialog.getByLabel(/Apply to me/)).toHaveCount(0);
  await dialog.getByLabel("Track image").check();
  await dialog.getByLabel("Image description").fill("Door");
  await review();
  await confirm();
  await reload(page);
  for (const text of ["Footsteps", "Cook", "Make", "Door"])
    await expect(effects).toContainText(text);
});

test("P10 P11 P12 · save-specific upkeep, ally visibility and temporary suppression", async ({
  page,
}) => {
  const { cast, effects, dialog, mode, click, review, confirm } =
    await ready(page);
  await cast("Laughing Fit");
  const save = dialog.getByLabel(/Ask the target/);
  await save.selectOption("Critical success");
  await expect(dialog.getByLabel(/Track Sustain/)).toHaveCount(0);
  await save.selectOption("Success");
  await expect(dialog).toContainText("No reactions");
  await save.selectOption("Critical failure");
  await expect(dialog).toContainText("No actions or reactions");
  await click("Close");
  await cast("Invisibility");
  await dialog.getByLabel("Track ally").check();
  await dialog.getByLabel("Ally name").fill("Moss");
  await review();
  await confirm();
  await expect(effects).toContainText("Moss");
  await expect(effects).not.toContainText("Invisible");
  await page.getByRole("button", { name: /Remove .*Moss/ }).click();
  await confirm();
  await cast("Dispel Magic");
  await mode.selectOption("Unattended item");
  await dialog.getByLabel("Target effect DC").fill("15");
  await dialog.getByLabel("d20 face").fill("20");
  const rank = dialog.getByLabel("Target counteract rank");
  await rank.fill("6");
  await expect(dialog.getByLabel(/Track suppression/)).toHaveCount(0);
  await rank.fill("2");
  await dialog.getByLabel("Track suppression").check();
  await dialog.getByLabel("Item name").fill("Lantern");
  await review();
  await confirm();
  await reload(page);
  await expect(effects).toContainText("Lantern");
  await expect(effects).toContainText("10 min");
  await click("Undo");
  await expect(effects).not.toContainText("Lantern");
});

test("P09 · fifteen high-rank shards fit one confirmed cast", async ({
  page,
}) => {
  const data = JSON.parse(sorcererExport);
  data.build.level = 17;
  data.build.spellCasters[0].perDay = [5, 4, 4, 4, 4, 4, 4, 4, 4, 3];
  data.build.spellCasters[0].spells = [
    { spellLevel: 9, list: ["Force Barrage"] },
  ];
  const { cast, click, dialog, review, confirm } = await ready(
    page,
    JSON.stringify(data),
  );
  await cast("Force Barrage");
  await dialog.getByLabel("Actions to spend").selectOption("3");
  await dialog.getByText(/Check limits/).click();
  await dialog.getByLabel("Number of targets").fill("15");
  await click("Roll per target");
  await expect(dialog).toContainText("Target 15 · 1 shard · 1d4+1+9");
  await review();
  await expect(dialog).toContainText("T15 ×1");
  await confirm();
  await reload(page);
  await click("Spells");
  await expect(
    page.getByRole("region", { name: "Sorcerer 1 · Rank 9" }),
  ).toContainText("2 / 3");
});
