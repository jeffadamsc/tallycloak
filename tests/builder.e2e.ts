import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";
import { pages } from "../apps/web/navigation.ts";

async function startEmptyRoster(page: Page, origin: string, username: string) {
  await page.context().clearCookies();
  const registration = await page.request.post("/v1/register", {
    headers: { Origin: origin },
    data: {
      username,
      password: "isolated builder test",
    },
  });
  expect(registration.ok()).toBe(true);
  await page.goto("/");
}

test("Level 3 builder resumes through an invitation and account switch, and a discarded draft stays gone", async ({
  page,
  baseURL,
}, info) => {
  // Two fresh accounts, two session switches and three full page reloads.
  test.slow();
  const host = "HostDraft-" + info.project.name;
  const hero = "PlayerDraft-" + info.project.name;
  await startEmptyRoster(page, baseURL!, host);
  const { user } = await (await page.request.get("/v1/session")).json();
  const {
    managed: [campaign],
  } = await (
    await page.request.post("/v1/campaign", {
      headers: { Origin: baseURL!, "X-Tallycloak-Player": user.id },
      data: { action: "create", name: "Sundial", level: 3 },
    })
  ).json();
  const login = async (username: string) => {
    await page.context().clearCookies();
    const response = await page.request.post("/v1/login", {
      headers: { Origin: baseURL! },
      data: { username, password: "isolated builder test" },
    });
    expect(response.ok()).toBe(true);
    await reload(page);
  };
  await startEmptyRoster(page, baseURL!, hero);
  const { click, dialog, button, capture } = controls(page);
  const field = (name: string) => dialog.getByLabel(name, { exact: true });
  await click("Create character");
  await field("Starting level").selectOption("3");
  await field("Character name").fill("Pip");
  await field("Class").selectOption("Cleric");
  await field("Ancestry").selectOption("Halfling");
  await field("Deity").fill("Sarenrae");
  await expect(field("Domain").locator("option")).toHaveText([
    "Fire",
    "Healing",
    "Sun",
    "Truth",
  ]);
  await field("Domain").selectOption("Healing");
  await expect(dialog).toContainText("Healer's Blessing");
  await dialog
    .getByRole("textbox", { name: "Backstory for the GM", exact: true })
    .fill("I owe the ferry keeper.");
  await dialog
    .getByRole("textbox", { name: "Private backstory", exact: true })
    .fill("I fear deep water.");
  await dialog
    .getByRole("textbox", { name: "Languages", exact: true })
    .fill("Common, Halfling, Dock signs");
  await field("Background").selectOption("Emissary");
  await expect(
    dialog.getByRole("textbox", { name: "Languages", exact: true }),
  ).toHaveValue("Common, Halfling, Dock signs");
  await expect(dialog).toContainText("Emissary · Multilingual");
  await click("Choose spells");
  await expect(dialog).toContainText(
    "Healer's Blessing · Rank 2 · 1 Focus Point",
  );
  await expect(dialog).toContainText("Focus Points · 1 / 1");
  await click("Clear spells");
  await dialog
    .locator(".spellpick summary")
    .filter({ hasText: /^Rank 1/ })
    .click();
  await dialog
    .getByRole("combobox", { name: "Rank 1 · 1", exact: true })
    .selectOption("Fear");
  await page.evaluate((invite) => {
    location.hash = "invite=" + invite;
  }, campaign.invite);
  await click("Save & open invitation");
  await expect(button("Request to join")).toBeVisible();
  await click("Request to join");
  await click("Back to characters");
  await login(host);
  await click("Create character");
  await expect(field("Character name")).toHaveValue("");
  await expect(button("Resume draft")).toHaveCount(0);
  await expect(
    dialog.getByRole("textbox", { name: "Private backstory", exact: true }),
  ).toHaveValue("");
  await click("Close");
  await login(hero);
  await click("Create character");
  await click("Resume draft");
  await expect(field("Starting level")).toHaveValue("3");
  await expect(field("Character name")).toHaveValue("Pip");
  await expect(field("Domain")).toHaveValue("Healing");
  await expect(
    dialog.getByRole("textbox", { name: "Private backstory", exact: true }),
  ).toHaveValue("I fear deep water.");
  await click("Choose spells");
  await expect(
    dialog.locator(".spellpick summary").filter({ hasText: /^Rank 1/ }),
  ).toContainText("Fear");
  await click("Review build");
  await expect(dialog).toContainText("Use Backstory");
  expect((await (await page.request.get("/v1/roster")).json()).roster).toEqual(
    [],
  );
  await capture("cleric-review");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Backstory");
  await expect(
    dialog.getByRole("textbox", { name: "Backstory for the GM", exact: true }),
  ).toHaveValue("I owe the ferry keeper.");
  await expect(
    dialog.getByRole("textbox", { name: "Private backstory", exact: true }),
  ).toHaveValue("I fear deep water.");
  await click("Close");
  await click("Build");
  await click("Character sheet");
  await expect(dialog.locator(".printed")).not.toContainText(
    /owe the ferry|deep water/,
  );
  await click("Close");
  await click("Build character");
  await field("Character name").fill("Temp");
  await click("Close");
  await click("Build character");
  await click("Discard draft");
  await expect(field("Character name")).toHaveValue("");
  await click("Close");
  await click("Build character");
  await expect(field("Character name")).toHaveValue("");
});

test("Review blockers focus a missing name, an earlier feat and an overdrawn budget independently", async ({
  page,
}) => {
  await page.goto("/");
  const { click, button, dialog } = controls(page);
  const field = (name: string) => dialog.getByLabel(name, { exact: true });
  await click("Build");
  await click("Build character");
  await expect(button("Review build")).toBeDisabled();
  await click("Enter a character name.");
  await expect(field("Character name")).toBeFocused();
  await field("Character name").fill("Alder");
  await field("Starting level").selectOption("3");
  const step = (n: number) =>
    dialog.getByRole("button", { name: "Level " + n, exact: true }).click();
  await step(2);
  await field("Class feat").selectOption("!");
  await step(1);
  await expect(button("Review build")).toBeDisabled();
  await click("Level 2 · Choose a class feat.");
  await expect(field("Class feat")).toBeFocused();
  await field("Class feat").selectOption("Lunge");
  await step(1);
  await expect(button("Review build")).toBeEnabled();
  await click("Equipment");
  await dialog
    .getByRole("combobox", { name: "Starting wealth", exact: true })
    .selectOption("lump");
  await dialog
    .locator("summary")
    .filter({ hasText: "Buy additional equipment" })
    .click();
  await field("Search starting gear").fill("Weapon potency +1");
  await dialog.locator(".startinglist button").first().click();
  await dialog
    .getByRole("combobox", { name: "Starting wealth", exact: true })
    .selectOption("base");
  await expect(button("Review build")).toBeDisabled();
  await dialog.getByRole("button", { name: /Over budget by/ }).click();
  await expect(
    dialog.getByRole("heading", { name: /Starting equipment/ }),
  ).toBeFocused();
});

test("Spell choices explain cantrips and ranked spells before selection and survive going back", async ({
  page,
}, info) => {
  await page.goto("/");
  const { click, dialog, button } = controls(page);
  await click("Build");
  await click("Build character");
  await dialog.getByLabel("Character name").fill("Wren");
  await dialog.getByLabel("Class", { exact: true }).selectOption("Wizard");
  await expect(button("Review build")).toHaveCount(0);
  await click("Choose spells");
  await expect(button("Confirm & create")).toHaveCount(0);
  await click("Clear spells");
  const menu = dialog.getByRole("listbox");
  for (const [rank, name, detail] of [
    [
      "Cantrips",
      "Electric Arc",
      /Cantrip · at will.*2 actions.*30 feet.*2 targets.*Basic Reflex save.*damage/,
    ],
    [
      "Rank 1",
      "Fear",
      /1 rank 1 slot.*2 actions.*30 feet.*1 target.*Will save.*frightened/,
    ],
  ] as const) {
    await dialog
      .locator(".spellpick summary")
      .filter({ hasText: new RegExp("^" + rank) })
      .click();
    const picker = dialog.getByRole("combobox", {
      name: rank + " · 1",
      exact: true,
    });
    if (info.project.use.hasTouch) await picker.tap();
    else await picker.press("Enter");
    const option = menu.getByRole("option", { name, exact: true });
    await expect(option).toContainText(detail);
    await option.click();
  }
  await click("Review build");
  await click("Choose spells");
  await expect(dialog.locator(".spellpick summary").first()).toContainText(
    "Electric Arc",
  );
  await expect(
    dialog.locator(".spellpick summary").filter({ hasText: /^Rank 1/ }),
  ).toContainText("Fear");
});

test("Build manages the active character, JSON imports and independent backup copies", async ({
  page,
  baseURL,
}, info) => {
  await startEmptyRoster(page, baseURL!, "Build-" + info.project.name);
  const { button, click, dialog } = controls(page);
  const original = "Moonrise";
  await click("Create character");
  await dialog.getByLabel("Character name").fill(original);
  await click("Review build");
  await click("Confirm & create");
  await expect(button(original)).toBeVisible();
  for (const tab of pages) {
    await click(tab);
    await expect(button("Import character")).toHaveCount(0);
    await expect(page.locator(".end")).toContainText("Saved to your account");
  }
  await click("Build");
  const actions = page.getByRole("group", { name: "Character management" });
  await expect(actions).toBeVisible();
  await expect(
    actions.getByRole("button", { name: "Select character" }),
  ).toBeVisible();
  await click("Build character");
  await expect(dialog.getByLabel("Character name")).toBeVisible();
  await click("Close");
  await click("Import JSON");
  const name = "Sunrise " + info.project.name;
  await dialog.getByLabel("Pathbuilder JSON file").setInputFiles({
    name: "pathbuilder.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        build: {
          name,
          level: 3,
          class: "Wizard",
          ancestry: "Dwarf",
          maxHP: 30,
        },
      }),
    ),
  });
  await click("Review import");
  await dialog.getByLabel("Use maximum HP").check();
  await click("Confirm & create");
  await expect(button(name)).toBeVisible();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "30");
  await click("Build");
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    page.viewportSize()!.width,
  );
  await page.screenshot({ path: info.outputPath("character-management.png") });
  const link = actions.getByRole("link", { name: "Download backup" });
  const imported = await link.getAttribute("href");
  const download = page.waitForEvent("download");
  await link.click();
  const backup = await download;
  expect(backup.suggestedFilename()).toMatch(/^tallycloak-.*\.json$/);
  await click("Select character");
  await dialog.locator(".choice").filter({ hasText: original }).click();
  await expect(button(original)).toBeVisible();
  await expect(button("Build")).toHaveAttribute("aria-current", "page");
  await expect(link).not.toHaveAttribute("href", imported!);
  await click("Restore from backup");
  await dialog
    .getByLabel("Tallycloak backup")
    .setInputFiles(await backup.path());
  await click("Review backup");
  await expect(dialog).toContainText(name);
  await click("Restore copy");
  await expect(button(name)).toBeVisible();
  await click("Build");
  await expect(link).not.toHaveAttribute("href", imported!);
  await click("Select character");
  await expect(dialog.locator(".choice").filter({ hasText: name })).toHaveCount(
    2,
  );
});

test("build, shop, make change, sell and advance with XP", async ({
  page,
}, info) => {
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const modal = page.getByRole("dialog");
  const capture = async (name: string) => {
    await expect(page.locator("body")).toHaveJSProperty(
      "scrollWidth",
      page.viewportSize()!.width,
    );
    if (await modal.count())
      expect(
        await modal.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(2);
    await page.screenshot({ path: info.outputPath(name + ".png") });
  };
  await page.goto("/");
  await click("Switch character");
  await click("New character");
  await modal
    .getByRole("button", { name: "Build character", exact: true })
    .click();
  await modal.getByLabel("Character name").fill("Rowan " + info.project.name);
  await modal
    .getByLabel("Heritage", { exact: true })
    .selectOption({ label: "Skilled Human" });
  await modal.getByLabel("Starting level").selectOption("5");
  await expect(modal.getByLabel("Starting wealth")).toContainText("270 gp");
  await click("Select suggested gear");
  await expect(modal).toContainText("37 gp 5 sp left");
  await click("Clear gear");
  await modal.getByRole("button", { name: "Level 3", exact: true }).click();
  await expect(modal.getByLabel("General feat", { exact: true })).toHaveValue(
    "Toughness",
  );
  await modal.getByRole("button", { name: "Level 1", exact: true }).click();
  await modal.getByLabel("Starting level").selectOption("1");
  await click("Free Wisdom");
  await click("Free Charisma");
  await capture("boosts");
  await modal
    .getByRole("button", { name: "Review build", exact: true })
    .click();
  await expect(modal).toContainText("20 HP");
  await expect(modal).toContainText("Charisma");
  await click("Confirm & create");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "20");
  await click("Inventory");
  await click("Shop");
  await modal.getByLabel("Search shop").fill("longsword");
  await modal.locator(".shelfitem").first().click();
  await modal.getByLabel("Search shop").fill("torch");
  await modal.locator(".shelfitem").first().click();
  await capture("shop");
  await expect(modal).toContainText("13 gp 9 sp 9 cp left");
  await click("Review cart");
  await page
    .getByRole("dialog", { name: "Confirm changes" })
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await expect(page.locator(".balances")).toContainText("Total · 15 gp");
  await click("Shop");
  await modal.getByLabel("Search shop").fill("longsword");
  await modal.locator(".shelfitem").first().click();
  await click("Review cart");
  await click("Confirm");
  await expect(page.locator(".balances")).toContainText("14 gp");
  await capture("inventory");
  await click("Sell");
  await click("Review sale");
  await click("Confirm");
  await expect(page.locator(".balances")).toContainText("14 gp 5 sp");
  await click("Undo");
  await expect(page.locator(".gear")).toContainText("Longsword");
  await click("Build");
  await click("XP");
  await modal.getByLabel("XP gained or correction").fill("1125");
  await click("Review XP");
  await click("Confirm");
  await expect(page.locator(".xpbar")).toContainText("1125");
  await click("Level up");
  await modal.getByLabel("Class feat", { exact: true }).selectOption("Lunge");
  await modal
    .getByLabel("Skill feat", { exact: true })
    .selectOption("Battle Medicine");
  await expect(modal).toContainText("Fighter");
  await capture("level");
  await click("Review level up");
  await expect(modal).toContainText("20 → 32");
  await click("Confirm");
  await expect(page.locator(".xpbar")).toContainText("125 / 1,000");
  await reload(page);
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuemax", "32");
  await click("Undo");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuemax", "20");
  await click("Redo");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuemax", "32");
});

test("search all reference pages and prepare an archetype spell", async ({
  page,
}) => {
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Reference");
  await page.getByLabel("Filter by kind").selectOption("Spell");
  await expect(page.getByText(/1–20 of \d+/)).toBeVisible();
  await click("Next");
  await expect(page.getByText(/21–40 of \d+/)).toBeVisible();
  await page.getByLabel("Level or rank").selectOption("3");
  await page.getByLabel("Search Reference").fill("Fireball");
  await expect(page.getByText("Fireball", { exact: true })).toBeVisible();
  await click("Build");
  await click("Build character");
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Character name").fill("Sage");
  await modal.getByLabel("Class", { exact: true }).selectOption("Witch");
  await modal.getByLabel("Free Archetype variant").check();
  await modal.getByLabel("Starting level").selectOption("4");
  await modal.getByRole("button", { name: "Level 2", exact: true }).click();
  await modal
    .getByLabel("Archetype feat", { exact: true })
    .selectOption("Wizard Dedication");
  await modal.getByRole("button", { name: "Level 4", exact: true }).click();
  await modal
    .getByLabel("Archetype feat", { exact: true })
    .selectOption("Basic Wizard Spellcasting");
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  await click("Spells");
  await click("Add spell to Wizard · Rank 1");
  await expect(modal.locator("[name=rank]")).toHaveValue("1");
  await expect(modal.locator("[name=prepared]")).toBeChecked();
  await modal.locator("input[name=label]").fill("Force Barrage");
  await click("Review");
  await click("Confirm");
  // The Witch can also know Force Barrage via the occult tradition.
  const wizard = page
    .getByRole("heading", { name: "Wizard · Rank 1", exact: true })
    .locator("..");
  const prepared = wizard.getByText("Force Barrage", { exact: true });
  await expect(prepared).toBeVisible();
  await expect(wizard).toContainText("Prepared · Wizard · Rank 1");
  await click("Undo");
  await expect(prepared).toHaveCount(0);
  await click("Redo");
  await expect(prepared).toBeVisible();
});
test("spellbook, resource expansion, character details and reversals", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Build");
  await click("Build character");
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Character name").fill("Vela");
  await modal.getByLabel("Class", { exact: true }).selectOption("Wizard");
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  const control = page.locator('[aria-controls="all-resources"]');
  await control.click();
  await expect(control).toHaveAttribute("aria-expanded", "true");
  await click("Roll initiative");
  await modal.getByLabel("Initiative check").selectOption("Stealth");
  await expect(modal.locator('[name="label"]')).toHaveValue(
    "Initiative · Stealth",
  );
  await modal.getByText("Roll details & adjustments").click();
  await modal.getByLabel("Total modifier").fill("10");
  await modal.getByLabel("d20 face").fill("8");
  await expect(modal).toContainText("Total +10");
  await expect(modal).toContainText("8 +10 = 18");
  await click("Cancel");
  await click("Spells");
  await click("Remove Force Barrage");
  await click("Confirm");
  await page.getByText(/Spellbook · \d+/).click();
  await click("Prepare Force Barrage");
  await expect(modal.locator('[name="cost"]')).toHaveValue("Wizard · Rank 1");
  await click("Review");
  await click("Confirm");
  await click("Build");
  await click("Edit details");
  await modal.getByLabel("Languages").fill("Common, Fey");
  await click("Review");
  await click("Confirm");
  const details = page.locator(".profilegrid");
  await expect(details).toContainText("Common, Fey");
  await click("Undo");
  await expect(details).not.toContainText("Common, Fey");
  await click("Redo");
  await expect(details).toContainText("Common, Fey");
});

test("Alignment is optional, editable as text and reversible on the active character", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await page.goto("/");
  await click("Set alignment");
  const grid = dialog.getByRole("group", { name: "Alignment matrix" });
  const field = dialog.getByRole("textbox", { name: "Alignment" });
  await expect(grid.getByRole("button")).toHaveCount(9);
  await click("Chaotic Good");
  await expect(field).toHaveValue("Chaotic Good");
  await expect(grid.getByRole("button", { pressed: true })).toHaveText(
    "Chaotic Good",
  );
  await capture("alignment-player");
  await review();
  await confirm();
  await reload(page);
  const tag = page.getByTitle("Edit alignment");
  await expect(tag).toHaveText("Chaotic Good");
  await tag.click();
  await grid.getByRole("button", { pressed: true }).click();
  await expect(field).toHaveValue("");
  await field.fill("Sworn to the river");
  await review();
  await confirm();
  await expect(tag).toHaveText("Sworn to the river");
  await tag.click();
  await expect(field).toHaveValue("Sworn to the river");
  await expect(grid.getByRole("button", { pressed: true })).toHaveCount(0);
  await field.fill("");
  await review();
  await confirm();
  await expect(tag).toHaveCount(0);
  await click("Undo");
  await expect(tag).toHaveText("Sworn to the river");
  await click("Redo");
});

test("Reference finds player choices, vehicle checks, hazard saves and GM effects", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reference", exact: true }).click();
  const query = page.getByLabel("Search Reference");
  const filter = page.getByLabel("Filter by kind");
  for (const [kind, name, detail] of [
    ["Trait", "Construct", "Arcana or Crafting"],
    ["Trait", "Incapacitation", "twice the spell rank"],
    ["Skill", "Arcana", "Intelligence"],
    ["Class kit", "Fighter", "Scale mail"],
    ["Companion specialization", "Wrecker", "Hardness"],
    ["Animal rental", "Warpony", "24 gp"],
    ["Arcane thesis", "Spell Substitution", "10 minutes"],
    ["Spell", "Fireball", "6d6 fire"],
    ["Skill feat", "Bon Mot", "Target Will DC"],
    ["Equipment", "Thunderstone (lesser)", "1d4 sonic"],
    ["Hazard", "Fireball Rune", "Reflex DC 22"],
    ["Vehicle", "Airship", "Piloting Lore 30"],
    ["Deity", "Desna", "starknife"],
    ["Domain", "Secrecy", "Whispering Quiet"],
    ["Witch lesson", "Lesson of Life", "spirit link"],
    ["Item curse", "Bloodbiter", "persistent bleed"],
    ["Relic gift", "Form of Fury", "twice per day"],
    ["Animal companion", "Scorpion", "persistent poison"],
    ["Specific familiar", "Pipefox", "Scholarly Linguist"],
  ]) {
    await filter.selectOption(kind);
    await query.fill(name);
    await expect(
      page.locator("article").filter({ hasText: name }).first(),
    ).toContainText(detail);
    if (name === "Fireball")
      await page.screenshot({ path: info.outputPath("rules-reference.png") });
  }
});

test("Creation UX imports distinguish missing HP, full health, and an intentional zero", async ({
  page,
  baseURL,
}, info) => {
  await startEmptyRoster(page, baseURL!, "Import-" + info.project.name);
  const { click, dialog } = controls(page);
  await click("Import Pathbuilder 2e JSON");
  await dialog.getByLabel("Or paste JSON").fill(
    JSON.stringify({
      build: {
        name: "Mira " + info.project.name,
        level: 3,
        class: "Bard",
        ancestry: "Human",
        maxHP: 29,
        focusPoints: 1,
        money: { gp: 3 },
        equipment: [["Torch", 2]],
      },
    }),
  );
  await click("Review import");
  const hp = dialog.getByLabel("Current HP", { exact: true });
  await expect(hp).toHaveValue("");
  await expect(dialog).toContainText("1 stack");
  await expect(dialog).toContainText("2 items");
  await click("Confirm & create");
  await expect(hp).toBeFocused();
  await dialog.screenshot({ path: info.outputPath("missing-hp.png") });
  await hp.fill("0");
  await dialog.getByLabel("Use maximum HP").check();
  await expect(dialog.getByLabel("Focus Points / 1")).toHaveValue("0");
  await dialog.getByLabel("Use maximum HP").uncheck();
  await expect(hp).toHaveValue("0");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  await reload(page);
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "0");
});
