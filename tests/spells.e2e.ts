import { test, expect, reload, type Page } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";
import {
  assemble,
  recommend,
  secondClass,
  nextLevel,
  propose,
} from "../packages/domain/planner.ts";

test("Spell ranks show one shared count and spend only the chosen prepared copy", async ({
  page,
}) => {
  const { state } = readBuild(
    JSON.stringify({
      name: "Delta",
      class: "Bard",
      ancestry: "Human",
      level: 3,
      maxHP: 26,
      spellCasters: [
        {
          name: "Bard",
          spellcastingType: "spontaneous",
          perDay: [5, 3, 2],
          spells: [
            { spellLevel: 0, list: ["Light"] },
            { spellLevel: 1, list: ["Soothe", "Fear"] },
            { spellLevel: 2, list: ["Dispel Magic"] },
          ],
        },
        {
          name: "Wizard",
          spellcastingType: "prepared",
          perDay: [5, 2],
          spells: [{ spellLevel: 1, list: ["Force Barrage", "Grease"] }],
          prepared: [{ spellLevel: 1, list: ["Force Barrage", "Grease"] }],
        },
      ],
    }),
  );
  for (const pool of state.pools) pool.current = pool.max;
  await openSampleCopy(page, (s) => Object.assign(s, state));
  const { click, confirm, capture } = controls(page);
  await click("Spells");
  const group = (heading: string) =>
    page.getByRole("region", { name: heading, exact: true });
  const bard = group("Bard 1 · Rank 1"),
    wizard = group("Wizard 2 · Rank 1");
  const cast = (label: string) =>
    page
      .locator(".spell-rank .spellentry")
      .filter({ hasText: label })
      .getByRole("button", { name: "Cast", exact: true });
  await expect(group("Cantrips")).toContainText("At will");
  await expect(bard).toContainText("3 / 3 casts left");
  await expect(bard).toContainText("Shared slots");
  await expect(wizard).toContainText("2 / 2 casts left");
  await cast("Soothe").click();
  await confirm();
  await expect(bard).toContainText("2 / 3 casts left");
  await expect(bard.getByText(/casts left/)).toHaveCount(1);
  await expect(cast("Fear")).toBeEnabled();
  await expect(group("Bard 1 · Rank 2")).toContainText("2 / 2 casts left");
  await expect(wizard).toContainText("2 / 2 casts left");
  await cast("Grease").click();
  await confirm();
  await expect(wizard).toContainText("1 / 2 casts left");
  await expect(cast("Grease")).toBeDisabled();
  await expect(cast("Force Barrage")).toBeEnabled();
  await capture("spell-ranks");
  const search = page.getByLabel("Search Spells");
  await search.fill("Force Barrage");
  await expect(wizard).toContainText("1 / 2 casts left");
  await search.fill("");
  await cast("Force Barrage").click();
  await confirm();
  await expect(wizard).toContainText("0 / 2 casts left");
  await click("Undo");
  await expect(wizard).toContainText("1 / 2 casts left");
});

async function openCaster(page: Page, role: "Bard" | "Psychic") {
  let character = assemble(
    recommend({
      name: "Sky",
      role,
      dual: role === "Bard" ? secondClass("Wizard") : undefined,
    }),
    [],
  );
  while (character.build.level < 3)
    character = nextLevel(character, propose(character));
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const sample = roster.findLast((x: { sample: number }) => x.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + sample.id)
  ).json();
  backup.events = [{ ...backup.events[0], state: character }];
  const dialog = page.getByRole("dialog");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = (name: string) => button(name).click();
  const confirm = async () => {
    await click("Confirm");
    await expect(dialog).toBeHidden();
  };
  await page.goto("/");
  await click("Settings");
  await click("Restore backup as a copy");
  await dialog.locator("[type=file]").setInputFiles({
    name: "caster.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
  await click("Spells");
  return { button, click, confirm, dialog };
}

test("Dual-class daily preparation and signature casting keep separate pools through refresh and undo", async ({
  page,
}) => {
  const { click, confirm, button, dialog } = await openCaster(page, "Bard");
  await click("Choose spells");
  const bard = dialog
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /Repertoire/ }) })
    .last();
  const wizard = dialog
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /Daily spells/ }) })
    .last();
  for (const area of [bard, wizard]) {
    await area.getByRole("button", { name: "Clear spells" }).click();
    await expect(area).toContainText("No new selections");
    await area.getByRole("button", { name: "Suggest spells" }).click();
    const rank = area
      .locator("details.spellpick")
      .filter({ hasText: /^Rank 1/ })
      .first();
    await rank.locator("summary").click();
    const first = rank.locator("select").first();
    const prior = await first.inputValue();
    await first.selectOption("");
    await expect(first).toHaveValue("");
    await first.selectOption(prior);
  }
  await click("Review spells");
  await confirm();
  await click("Signature Soothe");
  await confirm();
  const picker = page.getByLabel("Cast rank for Soothe");
  await picker.selectOption("2");
  const bardTwo = button("Add spell to Bard · Rank 2");
  const wizardTwo = button("Add spell to Wizard · Rank 2").locator("small");
  const wizardBefore = await wizardTwo.innerText();
  expect(wizardBefore).toMatch(/2 \/ 2 left/);
  const before = Number((await bardTwo.innerText()).match(/(\d+) \/ /)![1]);
  await page
    .locator(".spellentry")
    .filter({ has: picker })
    .getByRole("button", { name: "Cast", exact: true })
    .click();
  await expect(dialog).toContainText("Bard · Rank 2");
  await confirm();
  await reload(page);
  await click("Spells");
  await expect(bardTwo).toContainText(before - 1 + " / ");
  await expect(wizardTwo).toHaveText(wizardBefore);
  await expect(button("Signature Soothe")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Undo");
  await expect(bardTwo).toContainText(before + " / ");
  await click("Signature Soothe");
  await confirm();
  await expect(picker).toHaveCount(0);
});

test("Psychic amps consume Focus Points until empty, undo restores the choice", async ({
  page,
}) => {
  const { click, confirm, dialog } = await openCaster(page, "Psychic");
  const amp = page.getByRole("button", { name: "Amp · 1 Focus" }).first();
  await expect(amp).toBeEnabled();
  for (let i = 0; i < 3 && (await amp.isEnabled()); i++) {
    await amp.click();
    await expect(dialog).toContainText("Focus Points");
    await confirm();
  }
  await expect(amp).toBeDisabled();
  await click("Undo");
  await expect(amp).toBeEnabled();
});

test("Encounter casting changes a signature spell rank and spends the selected class slot", async ({
  page,
}) => {
  const { click, button, confirm, dialog } = await openCaster(page, "Bard");
  await click("Build");
  await expect(page.locator("main")).toContainText(
    /Wizard · Class DC \d+ · Spell attack \+\d+ · Spell DC \d+/,
  );
  await click("Spells");
  await click("Signature Soothe");
  await confirm();
  await click("Overview");
  await click("Start encounter");
  await confirm();
  await click("Spells");
  const pick = page.getByLabel("Cast rank for Soothe");
  const slot = button("Add spell to Bard · Rank 2");
  const before = Number((await slot.innerText()).match(/(\d+) \/ /)![1]);
  await page
    .locator(".spellentry")
    .filter({ has: pick })
    .getByRole("button", { name: "Cast", exact: true })
    .click();
  const rank = dialog.getByRole("combobox", { name: "Cast rank", exact: true });
  await expect(rank).toHaveValue("1");
  await rank.selectOption("2");
  await expect(dialog).toContainText("Bard · Rank 2");
  await click("Review");
  await expect(dialog).toContainText("Bard · Rank 2");
  await confirm();
  await expect(slot).toContainText(before - 1 + " / ");
  await click("Undo");
  await expect(slot).toContainText(before + " / ");
});
test("Encounter amp selection previews the Focus Point cost and cancels without spending it", async ({
  page,
}) => {
  const { click, confirm, dialog } = await openCaster(page, "Psychic");
  await click("Overview");
  await click("Start encounter");
  await confirm();
  await click("Spells");
  const amp = page.getByRole("button", { name: "Amp · 1 Focus" }).first();
  await amp.click();
  const choice = dialog.getByLabel("Amp · spend 1 Focus Point");
  await expect(choice).toBeChecked();
  await choice.uncheck();
  await expect(choice).not.toBeChecked();
  await choice.check();
  await expect(dialog).toContainText("Focus Points");
  await click("Cancel");
  await expect(amp).toBeEnabled();
  await click("Overview");
  await expect(page.locator(".turnbar")).toContainText("3 left");
});

test("A Psychic can preview Telekinetic Rend as a single type or a paid two-type amp", async ({
  page,
}) => {
  const { click, dialog, confirm } = await openCaster(page, "Psychic");
  await click("Overview");
  await click("Start encounter");
  await confirm();
  await click("Spells");
  const row = page
    .locator(".spellentry")
    .filter({ hasText: "Telekinetic Rend" });
  await row.getByRole("button", { name: "Amp · 1 Focus" }).click();
  const choice = dialog.getByLabel("Amp · spend 1 Focus Point");
  await expect(dialog.getByLabel("Spell use")).toHaveValue("Amp");
  await expect(dialog).toContainText("Roll both damage types");
  await choice.uncheck();
  await expect(dialog.getByLabel("Spell use")).toHaveValue("Bludgeoning");
  await dialog.getByLabel("Spell use").selectOption("Slashing");
  await choice.check();
  await expect(dialog.getByLabel("Spell use")).toHaveValue("Amp");
  await click("Cancel");
});
