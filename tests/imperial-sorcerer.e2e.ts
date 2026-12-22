import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";
import { repertoire, sorcererExport } from "./imperial-sorcerer.ts";

async function preview(page: Page) {
  const { click, dialog } = controls(page);
  await page.goto("/");
  await click("Build");
  await click("Import JSON");
  await dialog.getByLabel("Pathbuilder JSON file").setInputFiles({
    name: "spellcaster.json",
    mimeType: "application/json",
    buffer: Buffer.from(sorcererExport),
  });
  await click("Review import");
  await expect(dialog.getByLabel("Current HP", { exact: true })).toHaveValue(
    "",
  );
  return controls(page);
}

async function imported(page: Page) {
  const ui = await preview(page);
  const { click, dialog, confirm } = ui;
  await dialog.getByLabel("Start with full HP").check();
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await click("Build");
  await click("Review current level");
  await dialog.getByLabel("I checked").check();
  await click("Review profile");
  await confirm();
  await reload(page);
  return ui;
}

function casting(page: Page) {
  const group = (name: string) =>
    page.getByRole("region", { name, exact: true });
  const cast = (label: string) =>
    page
      .locator(".spellentry")
      .filter({ has: page.getByText(label, { exact: true }) })
      .getByRole("button", { name: "Cast", exact: true });
  return {
    cast,
    cantrips: group("Cantrips"),
    one: group("Sorcerer 1 · Rank 1"),
    two: group("Sorcerer 1 · Rank 2"),
    focus: group("Focus spells"),
  };
}

test("Imperial S01 · wounded arrival retains independently entered pools, money and familiar HP", async ({
  page,
}) => {
  const { click, dialog } = await preview(page);
  for (const [label, value] of Object.entries({
    "Maximum HP": "30",
    "Current HP": "",
    "Focus Points / 1": "0",
    "Familiar HP": "0",
  }))
    await expect(dialog.getByLabel(label, { exact: true })).toHaveValue(value);
  await dialog.getByLabel("Current HP", { exact: true }).fill("19");
  await dialog.getByLabel("Familiar HP", { exact: true }).fill("11");
  await dialog.getByLabel("Sorcerer 1 · R1 / 4").fill("2");
  await dialog.getByLabel("Sorcerer 1 · R2 / 3").fill("1");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "19");
  await click("Companions");
  await expect(page.locator("main")).toContainText("11 / 15 HP");
  await expect(page.locator("main")).toContainText("Amphibious, Darkvision");
  await click("Inventory");
  await expect(page.locator("main")).toContainText("2 gp 4 sp");
  await expect(page.getByRole("button", { name: /^Torch × 5/ })).toContainText(
    "Backpack",
  );
  await expect(page.getByRole("button", { name: /^Chalk × 10/ })).toContainText(
    "Backpack",
  );
  await click("Spells");
  const { one, two, focus } = casting(page);
  await expect(one).toContainText("2 / 4");
  await expect(two).toContainText("1 / 3");
  await expect(focus).toContainText("0 / 1");
});

test("Imperial S02 · confirmed build keeps statistics, training, heritage and class features", async ({
  page,
}) => {
  const { click } = await imported(page);
  const main = page.locator("main");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "30");
  await click("Build");
  for (const expected of [
    "Level 3 · Sorcerer",
    "Tripkee · Snaptongue Tripkee",
    "Scholar (Occultism)",
    "Imperial",
    "Max HP 30",
    "AC 17",
    "Speed 25 ft",
    "Fortitude +6",
    "Reflex +7",
    "Will +7",
    "Perception +5",
    "Spell attack +9 · Spell DC 19",
    "Academia Lore",
  ])
    await expect(main).toContainText(expected);
  await expect(
    page.getByRole("button", { name: /^Arcana.*Expert \+9/ }),
  ).toBeVisible();
  await click("Overview");
  for (const label of [
    "Croak Talker",
    "Toughness",
    "Bon Mot",
    "Assurance (Occultism)",
    "Familiar",
  ]) {
    await page.getByLabel("Search actions").fill(label);
    await expect(
      page.locator(".actionresults").getByText(label, { exact: true }),
    ).toBeVisible();
  }
});

test("Imperial S03 · all 13 spells spend exactly their own resources, including cantrips and focus", async ({
  page,
}) => {
  test.slow();
  const { click, confirm } = await imported(page);
  const { one, two, cantrips, focus, cast } = casting(page);
  await click("Spells");
  await expect(cantrips).toContainText("At will");
  await expect(page.locator(".spellentry")).toHaveCount(13);
  const left = [0, 4, 3, 1];
  for (const [rank, labels] of [
    ...repertoire,
    ["Ancestral Memories"],
  ].entries()) {
    for (const label of labels)
      await test.step(label, async () => {
        await cast(label).click();
        await confirm();
        if (rank) left[rank]--;
        await expect(one).toContainText(left[1] + " / 4");
        await expect(two).toContainText(left[2] + " / 3");
        await expect(focus).toContainText(left[3] + " / 1");
        await expect(cast("Electric Arc")).toBeEnabled();
      });
  }
  await reload(page);
  await click("Spells");
  for (const label of [
    ...repertoire[1],
    ...repertoire[2],
    "Ancestral Memories",
  ])
    await expect(cast(label)).toBeDisabled();
  await click("Undo");
  await expect(cast("Ancestral Memories")).toBeEnabled();
  await expect(cast("Force Barrage")).toBeDisabled();
  await click("Redo");
  await expect(cast("Ancestral Memories")).toBeDisabled();
});

test("Imperial S04 · Refocus and overnight preparations recover different resources", async ({
  page,
}) => {
  const { click, dialog, confirm, review } = await imported(page);
  const { cast, one, focus } = casting(page);
  await click("Spells");
  for (const label of ["Force Barrage", "Ancestral Memories"]) {
    await cast(label).click();
    await confirm();
  }
  await click("Overview");
  await click("Short Rest");
  await expect(dialog.getByLabel("Refocus")).toBeChecked();
  await review();
  await confirm();
  await click("Spells");
  await expect(focus).toContainText("1 / 1");
  await expect(one).toContainText("3 / 4");
  await click("Overview");
  await click("Long Rest");
  await expect(dialog).toContainText(/Daily uses stay spent.*3\/4/);
  await dialog.getByLabel("Include daily preparations").check();
  await review();
  await confirm();
  await reload(page);
  await click("Spells");
  await expect(one).toContainText("4 / 4");
  await click("Undo");
  await expect(one).toContainText("3 / 4");
});

test("Imperial S05 · Assurance and a critical Bon Mot failure use different skills and costs", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  const search = page.getByLabel("Search actions");
  await search.fill("Assurance");
  await click("View Assurance (Occultism)");
  await click("Check Occultism");
  await dialog.getByLabel("Use Assurance").check();
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await dialog.getByLabel("DC (optional)").fill("15");
  await expect(dialog).toContainText("Success");
  await review();
  await confirm();
  await click("Start encounter");
  await confirm();
  await search.fill("Bon Mot");
  await click("Use Bon Mot");
  await dialog.getByLabel("Target Will DC").fill("35");
  await dialog.getByLabel("d20 face").fill("1");
  await expect(dialog).toContainText("You take −2");
  await review();
  await confirm();
  await reload(page);
  await expect(page.locator(".conditions")).toContainText("Bon Mot");
  await expect(page.locator(".turnbar")).toContainText("2 left");
  await click("Undo");
  await expect(page.locator(".conditions")).not.toContainText("Bon Mot");
  await expect(page.locator(".turnbar")).toContainText("3 left");
});

test("Imperial S06 · damage, potion, cancellation, and undo keep HP and inventory together", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  await click("Damage");
  await dialog.getByLabel("Final damage after mitigation").fill("11");
  await click("Confirm damage");
  const hp = page.getByRole("meter");
  await expect(hp).toHaveAttribute("aria-valuenow", "19");
  await click("Filter equipment");
  const potion = page.getByRole("button", {
    name: /^Use Healing potion \(minor\)/i,
  });
  for (const commit of [false, true]) {
    await potion.click();
    await dialog.getByText("Enter a physical total or change dice").click();
    await dialog.getByLabel("Healing dice").fill("6");
    await click("Roll");
    await review();
    if (commit) await confirm();
    else await click("Cancel");
    await expect(hp).toHaveAttribute("aria-valuenow", commit ? "25" : "19");
  }
  await reload(page);
  await click("Filter equipment");
  await expect(potion).toHaveCount(0);
  await click("Undo");
  await expect(hp).toHaveAttribute("aria-valuenow", "19");
  await expect(potion).toBeVisible();
});

test("Imperial S07 · milestone preview, confirmation and undo protect the imported baseline", async ({
  page,
}) => {
  const { click, dialog, confirm } = await imported(page);
  await click("Build");
  await click("Level up");
  await click("Review level up");
  await expect(dialog).toContainText("Sorcerer 1 · R2 capacity");
  await expect(dialog).toContainText("Familiar maximum HP");
  await confirm();
  await reload(page);
  await click("Build");
  await expect(page.locator("main")).toContainText("Level 4 · Sorcerer");
  await click("Undo");
  await expect(page.locator("main")).toContainText("Level 3 · Sorcerer");
  await click("Spells");
  await expect(page.locator(".spellentry")).toHaveCount(13);
});

test("Imperial S08 · self Invisibility wears off over a break without refunding the slot", async ({
  page,
}) => {
  const { click, dialog, confirm, review } = await imported(page);
  await page.getByLabel("Search actions").fill("Invisibility");
  await click("Cast Invisibility");
  await dialog.getByLabel(/Apply to me/).check();
  await review();
  await confirm();
  const effects = page.locator(".conditions");
  await expect(effects).toContainText("Invisible");
  await click("Short Rest");
  await expect(dialog).toContainText(/Invisible.*stays active/);
  await dialog.getByLabel(/Advance game clock by/).check();
  await review();
  await confirm();
  await reload(page);
  await expect(effects).not.toContainText("Invisible");
  await click("Undo");
  await expect(effects).toContainText("Invisible");
  await click("Spells");
  await expect(casting(page).two).toContainText("2 / 3");
  await click("Undo");
  await expect(casting(page).two).toContainText("3 / 3");
});

test("Imperial S09 · two sources of distress recover on separate schedules", async ({
  page,
}) => {
  const { click, dialog, confirm, review } = await imported(page);
  for (const label of ["Frightened", "Blinded"]) {
    await click("Add condition");
    await dialog.getByLabel("Condition or effect").fill(label);
    if (label === "Frightened")
      await dialog.getByLabel("Frightened value").fill("2");
    else await dialog.getByLabel("Duration").selectOption("6");
    await review();
    await confirm();
  }
  await click("Track rounds");
  await confirm();
  const effects = page.locator(".conditions");
  await click("Next round");
  await click("Cancel");
  await expect(effects).toContainText("Frightened 2");
  await expect(effects).toContainText("Blinded");
  await click("Next round");
  await confirm();
  await reload(page);
  await expect(effects).toContainText("Frightened 1");
  await expect(effects).not.toContainText("Blinded");
  await click("Next round");
  await confirm();
  await expect(effects).not.toContainText("Frightened");
  await click("Undo");
  await expect(effects).toContainText("Frightened 1");
});

test("Imperial S10 · Ancestral Memories and a cantrip fit one turn, then the benefit expires", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  await click("Start encounter");
  await confirm();
  const query = page.getByLabel("Search actions");
  await query.fill("Ancestral Memories");
  await click("Cast Ancestral Memories");
  await dialog.getByLabel("Spell use").selectOption("Enemy save");
  await expect(dialog).toContainText("save");
  await dialog.getByLabel("Spell use").selectOption("Spell attack");
  await dialog.getByLabel(/Apply to me/).check();
  await review();
  await confirm();
  const effects = page.locator(".conditions");
  await expect(effects).toContainText("Ancestral Memories");
  await expect(page.locator(".turnbar")).toContainText("2 left");
  await query.fill("Electric Arc");
  await click("Cast Electric Arc");
  await expect(dialog).toContainText("Reflex save");
  await expect(dialog).toContainText("DC 19");
  await expect(dialog).toContainText("3d4");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("0 left");
  await click("Next turn");
  await confirm();
  await expect(effects).not.toContainText("Ancestral Memories");
  await click("Spells");
  await expect(casting(page).focus).toContainText("0 / 1");
  await expect(casting(page).one).toContainText("4 / 4");
});

test("Imperial S11 · checking every spell from Overview leaves all choices unspent", async ({
  page,
}) => {
  test.slow();
  const { click, dialog, confirm } = await imported(page);
  await click("Start encounter");
  await confirm();
  const details = [
    [
      "Reflex save",
      "light Bulk",
      "wordless sound",
      "10 feet",
      "30-foot emanation",
    ],
    ["stationary image", "sonic", "Surface", "shards"],
    ["reactions", "Invisible", "counteract"],
    ["Spell attack"],
  ];
  for (const [i, group] of [...repertoire, ["Ancestral Memories"]].entries()) {
    for (const [j, label] of group.entries())
      await test.step(label, async () => {
        await page.getByLabel("Search actions").fill(label);
        await click("Cast " + label);
        await expect(dialog).toContainText(details[i][j]);
        await expect(dialog).toContainText(
          ["No tracked cost", "4/4 left", "3/3 left", "1/1 left"][i],
        );
        await expect(dialog).toContainText(i === 1 ? "Rank 1" : "Rank 2");
        await click("Close");
      });
  }
  await reload(page);
  await expect(page.locator(".turnbar")).toContainText("3 left");
  await click("Spells");
  const { one, two, focus } = casting(page);
  await expect(one).toContainText("4 / 4");
  await expect(two).toContainText("3 / 3");
  await expect(focus).toContainText("1 / 1");
});

test("Imperial S12 · command the familiar once and track its actions separately", async ({
  page,
}) => {
  const { click, confirm } = await imported(page);
  await click("Start encounter");
  await confirm();
  await click("Companions");
  const pets = page.locator(".petgrid");
  await pets.getByRole("button", { name: /^Command .*1 action/ }).click();
  await confirm();
  await expect(pets).toContainText("2 actions left");
  await click("Other action");
  await confirm();
  await reload(page);
  await click("Companions");
  await expect(pets).toContainText(/1 actions? left/);
  await click("Other action");
  await confirm();
  await expect(pets).toContainText("0 actions left");
  await click("Overview");
  await expect(page.locator(".turnbar")).toContainText("2 left");
});

test("Imperial S13 · a timed climbing potion and an instant memory dose have independent histories", async ({
  page,
}) => {
  const { click, confirm, review, dialog, button } = await imported(page);
  await click("Filter equipment");
  const effects = page.locator(".conditions");
  await click("Use Gecko Potion");
  await expect(dialog).toContainText("Climb");
  await review();
  await confirm();
  await expect(effects).toContainText("Gecko Potion");
  await expect(effects).toContainText("5 min");
  await click("Use Potion of Shared Memories");
  await expect(dialog).toContainText("memory");
  await review();
  await confirm();
  await reload(page);
  await click("Filter equipment");
  await expect(effects).toContainText("Gecko Potion");
  await expect(effects).not.toContainText("Shared Memories");
  await expect(button("Use Potion of Shared Memories")).toHaveCount(0);
  await click("Undo");
  await expect(button("Use Potion of Shared Memories")).toBeVisible();
  await expect(button("Use Gecko Potion")).toHaveCount(0);
  await click("Undo");
  await expect(button("Use Gecko Potion")).toBeVisible();
  await expect(effects).not.toContainText("Gecko Potion");
});

test("Imperial S15 · one to three actions change Force Barrage damage while one slot pays for each cast", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  await click("Start encounter");
  await confirm();
  const bar = page.locator(".turnbar");
  for (const n of [1, 2, 3]) {
    await page.getByLabel("Search actions").fill("Force Barrage");
    await click("Cast Force Barrage");
    await dialog.getByLabel("Actions to spend").selectOption(String(n));
    await expect(dialog).toContainText(n + "d4+" + n);
    await review();
    await confirm();
    await expect(bar).toContainText(3 - n + " left");
    await click("Spells");
    await expect(casting(page).one).toContainText(4 - n + " / 4");
    await click("Overview");
    if (n < 3) {
      await click("Next turn");
      await confirm();
    }
  }
  await click("Undo");
  await expect(bar).toContainText("3 left");
  await click("Spells");
  await expect(casting(page).one).toContainText("2 / 4");
});

test("Imperial S16 · correct a Dispel Magic target before committing the counteract result", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  await page.getByLabel("Search actions").fill("Dispel Magic");
  await click("Cast Dispel Magic");
  await expect(dialog).toContainText("Counteract +9");
  await dialog.getByLabel("Target effect DC").fill("15");
  await dialog.getByLabel("d20 face").fill("20");
  const rank = dialog.getByLabel("Target counteract rank");
  await rank.fill("6");
  await expect(dialog).toContainText("Too strong");
  await rank.fill("4");
  await expect(dialog).toContainText("Counteracted");
  await review();
  await expect(dialog).toContainText("Counteracted");
  await confirm();
  await reload(page);
  await click("Spells");
  await expect(casting(page).two).toContainText("2 / 3");
  await click("Undo");
  await expect(casting(page).two).toContainText("3 / 3");
});

test("Imperial S17 · one Laughing Fit Sustain buys another round without paying twice", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  await click("Start encounter");
  await confirm();
  await page.getByLabel("Search actions").fill("Laughing Fit");
  await click("Cast Laughing Fit");
  await dialog.getByLabel(/Track Sustain/).check();
  await dialog
    .getByRole("combobox", { name: /Ask the target/ })
    .selectOption("Failure");
  await review();
  await confirm();
  const effects = page.locator(".conditions");
  await expect(effects).toContainText("Laughing Fit");
  await click("Next turn");
  await confirm();
  await reload(page);
  await click("Filter actions");
  const sustain = page.getByRole("button", {
    name: "Use Sustain · Laughing Fit",
  });
  await sustain.click();
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("2 left");
  await expect(sustain).toHaveCount(0);
  await click("Next turn");
  await confirm();
  await expect(effects).toContainText("Laughing Fit");
  await click("Next turn");
  await confirm();
  await expect(effects).not.toContainText("Laughing Fit");
  await click("Spells");
  await expect(casting(page).two).toContainText("2 / 3");
});

test("Imperial S18 · switching Grease modes and canceling an illusion cannot leak into Thunderstrike", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  const query = page.getByLabel("Search actions");
  const mode = dialog.getByLabel("Spell use");
  await query.fill("Figment");
  await click("Cast Figment");
  await mode.selectOption("Sound");
  await click("Close");
  await query.fill("Grease");
  await click("Cast Grease");
  await expect(mode).toHaveValue("Surface");
  await mode.selectOption("Item");
  await expect(dialog).toContainText("held item");
  await mode.selectOption("Surface");
  await expect(dialog).not.toContainText("held item");
  await dialog
    .getByRole("combobox", { name: /Ask the target/ })
    .selectOption("Failure");
  await review();
  await click("Cancel");
  await query.fill("Thunderstrike");
  await click("Cast Thunderstrike");
  await expect(mode).toHaveCount(0);
  await expect(dialog).toContainText(/electricity\s*1d12/);
  await expect(dialog).toContainText(/sonic\s*1d4/);
  await expect(dialog).toContainText("Metal armor");
  await dialog
    .getByRole("combobox", { name: /Ask the target/ })
    .selectOption("Success");
  await review();
  await confirm();
  await click("Spells");
  await expect(casting(page).one).toContainText("3 / 4");
  await expect(casting(page).two).toContainText("3 / 3");
});

test("Imperial S23 · move one packed torch to a belt without disturbing coins or investments", async ({
  page,
}) => {
  const { click, dialog, confirm } = await imported(page);
  await click("Inventory");
  const active = JSON.parse(sorcererExport).build.equipment.filter(
    (x: unknown[]) => x[2] === "Invested",
  ).length;
  const balance = page.locator(".balances");
  const investments = "Invested · " + active + " active";
  await expect(balance).toContainText(investments);
  const torches = (amount: number) =>
    page.getByRole("button", {
      name: new RegExp("^Torch × " + amount + "\\b"),
    });
  await torches(5).click();
  await dialog.getByLabel("Split off").fill("1");
  await dialog.getByLabel("Container or location").fill("Belt");
  await click("Review item");
  await confirm();
  await reload(page);
  await click("Inventory");
  await expect(torches(4)).toContainText("Backpack");
  await expect(torches(1)).toContainText("Belt");
  await expect(balance).toContainText("2 gp 4 sp");
  await expect(balance).toContainText(investments);
  await expect(
    page.getByRole("button", { name: /^Staff of Air × 1/ }),
  ).toBeVisible();
  await click("Undo");
  await expect(torches(5)).toContainText("Backpack");
  await expect(torches(1)).toHaveCount(0);
});

test("Imperial S24 · change a level 5 boost and reverse two milestones without refilling a spent slot", async ({
  page,
}) => {
  const { click, dialog, confirm } = await imported(page);
  const { cast, one } = casting(page);
  await click("Spells");
  await cast("Force Barrage").click();
  await confirm();
  await click("Build");
  const main = page.locator("main");
  for (const level of [4, 5]) {
    await click("Level up");
    await expect(dialog).toContainText("New spells at level " + level);
    if (level === 4) {
      await dialog
        .locator(".spellpick summary")
        .filter({ hasText: "Rank 2" })
        .click();
      await dialog.getByLabel("Rank 2 · 1").selectOption("Mirror Image");
    }
    if (level === 5) {
      const choice = (name: string) =>
        dialog.locator(".growth button").filter({ hasText: name });
      await expect(choice("Charisma")).toContainText("Partial boost");
      await choice("Wisdom").click();
      await choice("Strength").click();
      await expect(choice("Wisdom")).toHaveAttribute("aria-pressed", "false");
      await expect(choice("Strength")).toHaveAttribute("aria-pressed", "true");
    }
    await click("Review level up");
    await expect(dialog).toContainText(
      level === 4 ? "Mirror Image" : "Fireball",
    );
    await expect(dialog).toContainText(
      level === 4 ? "Sorcerer 1 · R2 capacity" : "Sorcerer 1 · R3",
    );
    await confirm();
    await expect(main).toContainText("Level " + level + " · Sorcerer");
    await expect(main).toContainText("Max HP " + (level === 4 ? 38 : 51));
  }
  await reload(page);
  await click("Build");
  await expect(main).toContainText("Level 5 · Sorcerer");
  await click("Companions");
  await expect(main).toContainText("25 / 25 HP");
  await click("Spells");
  await expect(one).toContainText("3 / 4");
  await expect(casting(page).two).toContainText("4 / 4");
  const three = page.getByRole("region", { name: "Sorcerer 1 · Rank 3" });
  await expect(three).toContainText("3 / 3");
  await cast("Fireball").click();
  await expect(dialog).toContainText("Sorcerer 1 · R3");
  await confirm();
  await expect(three).toContainText("2 / 3");
  await click("Undo");
  await expect(three).toContainText("3 / 3");
  await click("Build");
  await click("Undo");
  await expect(main).toContainText("Level 4 · Sorcerer");
  await click("Undo");
  await expect(main).toContainText("Level 3 · Sorcerer");
  await expect(main).toContainText("Max HP 30");
  await click("Spells");
  await expect(three).toHaveCount(0);
  await expect(casting(page).two).toContainText("3 / 3");
  await expect(one).toContainText("3 / 4");
  await click("Undo");
  await expect(one).toContainText("4 / 4");
});

test("Imperial P02 P04 P05 P06 · utility spells enforce their own distances and can be canceled", async ({
  page,
}) => {
  const { click, dialog, button, review } = await imported(page);
  const search = page.getByLabel("Search actions");
  for (const [label, limit, hint] of [
    ["Telekinetic Hand", 30, "Sustain to move again"],
    ["Prestidigitation", 10, "Harmless only"],
    ["Illusory Object", 500, "Visual only"],
  ] as const) {
    await search.fill(label);
    await click("Cast " + label);
    await expect(dialog).toContainText(hint);
    await dialog.getByText(/Check limits/).click();
    const feet = dialog.getByLabel(/Distance .*feet/);
    await feet.fill(String(limit + 5));
    await expect(button("Review")).toBeDisabled();
    await expect(dialog.getByLabel(/GM confirmed/)).not.toBeChecked();
    await feet.fill(String(limit));
    await review();
    await expect(dialog).toContainText(limit + " ft");
    await click("Cancel");
  }
  await search.fill("Detect Magic");
  await click("Cast Detect Magic");
  await expect(dialog).toContainText("Ignore known effects");
  await expect(dialog).toContainText("30-foot emanation");
  await expect(dialog.getByLabel(/Distance .*feet/)).toHaveCount(0);
  await click("Close");
  await click("Spells");
  await expect(casting(page).one).toContainText("4 / 4");
});

test("Imperial P09 · reducing the action count rechecks how many targets can receive shards", async ({
  page,
}) => {
  const { click, dialog, button, review, confirm } = await imported(page);
  await click("Start encounter");
  await confirm();
  await page.getByLabel("Search actions").fill("Force Barrage");
  await click("Cast Force Barrage");
  const actions = dialog.getByLabel("Actions to spend");
  await actions.selectOption("3");
  await dialog.getByText(/Check limits/).click();
  const count = dialog.getByLabel("Number of targets");
  await count.fill("4");
  await expect(button("Review")).toBeDisabled();
  await count.fill("3");
  await expect(button("Review")).toBeEnabled();
  await actions.selectOption("2");
  await expect(button("Review")).toBeDisabled();
  await count.fill("2");
  await review();
  await confirm();
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await click("Spells");
  await expect(casting(page).one).toContainText("3 / 4");
});

test("Imperial P11 P13 · reminders for an enemy save and ally Invisibility keep the caster separate", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  const query = page.getByLabel("Search actions");
  await query.fill("Ancestral Memories");
  await click("Cast Ancestral Memories");
  await dialog.getByLabel("Spell use").selectOption("Enemy save");
  await expect(dialog).toContainText("penalty of 1 to its next save");
  await expect(dialog).toContainText("before your turn ends");
  await click("Close");
  await query.fill("Invisibility");
  await click("Cast Invisibility");
  await dialog.getByLabel(/Apply to me/).uncheck();
  await expect(dialog).toContainText("hostile action");
  await review();
  await confirm();
  await reload(page);
  await expect(page.locator(".conditions")).not.toContainText("Invisible");
  await click("Spells");
  await expect(casting(page).two).toContainText("2 / 3");
  await expect(casting(page).focus).toContainText("1 / 1");
});

test("Imperial S20 · prepare and cast from Overview without consuming the staff or a slot", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  async function staff() {
    await page.getByLabel("Search actions").fill("Staff of Air");
    await click("Use Staff of Air");
    await expect(dialog).not.toContainText("Consumes 1");
  }
  await staff();
  await dialog.getByText("Daily preparation", { exact: true }).click();
  await click("Prepare staff");
  await confirm();
  await staff();
  const spell = dialog.getByLabel("Staff spell");
  await spell.selectOption({ label: "Gust of Wind · Rank 1" });
  await review();
  await expect(dialog).toContainText("Staff of Air charges");
  await confirm();
  await reload(page);
  await staff();
  await expect(dialog).toContainText(/1 charge/);
  await click("Cancel");
  await click("Spells");
  await expect(casting(page).one).toContainText("4 / 4");
  await click("Undo");
  await click("Overview");
  await staff();
  await expect(dialog).toContainText("2 charges");
});

test("Imperial K18 · a custom fear marker stays optional and the suggested condition decays", async ({
  page,
}) => {
  const { click, dialog, review, confirm } = await imported(page);
  await click("Add condition");
  const label = dialog.getByLabel("Condition or effect");
  await label.fill("Lantern ward");
  await expect(dialog).toContainText(/manual tracking/i);
  await review();
  await confirm();
  await click("Add condition");
  await label.fill("frightened");
  await expect(dialog.getByLabel("Frightened value")).toBeVisible();
  await label.fill("fear");
  await dialog.getByLabel("Value", { exact: true }).fill("2");
  await click("Use Frightened");
  await expect(dialog.getByLabel("Frightened value")).toHaveValue("2");
  await review();
  await confirm();
  await click("Track rounds");
  await confirm();
  await click("Next round");
  await confirm();
  await reload(page);
  await expect(page.locator(".conditions")).toContainText("Frightened 1");
  await expect(page.locator(".conditions")).toContainText("Lantern ward");
});

test("Imperial S21 S22 · search explains both sorcerer benefits and the heritage before any cost", async ({
  page,
}) => {
  const { click, dialog } = await imported(page);
  for (const [name, description] of [
    ["Blood Magic", /granted spell/i],
    ["Sorcerous Potency", /status bonus/i],
    ["Snaptongue Tripkee", /Interact/],
  ] as const) {
    await page.getByLabel("Search actions").fill(name);
    await click("View " + name);
    await expect(dialog).toContainText(description);
    await expect(dialog).not.toContainText("Recorded feat");
    await click("Close");
  }
});
