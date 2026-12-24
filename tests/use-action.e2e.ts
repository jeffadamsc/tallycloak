import { test, expect, reload, type Page } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
import { createHero } from "../packages/domain/builder.ts";
import { recommend } from "../packages/domain/planner.ts";
import type { State } from "../packages/domain/model.ts";

async function setup(page: Page, role: string, items: State["items"] = []) {
  await openSampleCopy(page, (state) => {
    Object.assign(state, createHero(recommend({ role, name: role })), {
      items,
    });
  });
  const ui = controls(page);
  const action = async (name: string) => {
    await page.getByLabel("Search actions").fill(name);
    await ui.click("Use " + name);
  };
  const check = async (face: string) => {
    await ui.dialog.locator("input[name=dc]").fill("15");
    await ui.dialog.getByLabel("d20 face").fill(face);
  };
  return { ...ui, action, check };
}

test("Aid shows Cooperative Nature in the picker and roll, and the result is copyable after reload", async ({
  page,
}) => {
  const { dialog, review, confirm, click, capture } = await setup(
    page,
    "Fighter",
  );
  await page.getByLabel("Search actions").fill("Aid");
  await click("React with Aid");
  const picker = dialog.getByLabel("Roll type");
  await expect(picker.locator('option[value="Diplomacy"]')).toHaveText(
    "Diplomacy +4",
  );
  await picker.selectOption("Diplomacy");
  await expect(dialog.locator(".rollheading")).toContainText(
    "Diplomacy +4 · DC 15",
  );
  await expect(
    dialog.getByText(/Cooperative Nature \+4 circumstance/).first(),
  ).toBeVisible();
  await dialog.getByLabel("d20 face").fill("11");
  await expect(dialog).toContainText("Ally gains +1 circumstance");
  await capture("cooperative-aid");
  await dialog.getByLabel("d20 face").fill("10");
  await review();
  await expect(dialog.locator(".diff")).toContainText("14 · Failure");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) =>
          sessionStorage.setItem("copied", text),
      },
    });
  });
  const expected = "Play test · Aid · Diplomacy · d20 (10) +4 = 14 · Failure";
  await click("Copy roll");
  await expect(dialog).toContainText("Roll copied");
  expect(await page.evaluate(() => sessionStorage.getItem("copied"))).toBe(
    expected,
  );
  await confirm();
  await reload(page);
  await click("History");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await click("Copy roll");
  await expect(page.getByLabel("Roll summary")).toHaveValue(expected);
});

test("Search inventory finds rope in the adventurer’s pack without creating a rope item", async ({
  page,
}) => {
  const { click, dialog, capture } = controls(page);
  await openSampleCopy(page);
  await click("Inventory");
  await page.getByLabel("Search inventory").fill("rope");
  await expect(page.locator(".gear")).toHaveCount(1);
  await click("Manage Adventurer’s pack");
  await expect(dialog).toContainText("50 feet of rope");
  await expect(dialog).toContainText("already included");
  await expect(dialog.getByLabel("Bulk per lot")).toHaveValue("1");
  await capture("pack-contents");
});

test("Hunted Shot reviews the combined damage and one reminder while retaining both strikes and arrows", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = controls(page);
  await openSampleCopy(page);
  await click("Use Hunted Shot");
  await dialog.getByRole("button", { name: /^Shortbow/ }).click();
  for (const [index, amount] of ["4", "2"].entries()) {
    await dialog.getByLabel("Target AC").nth(index).fill("18");
    await dialog.getByLabel("d20 face").nth(index).fill("10");
    await dialog
      .getByText("Enter a physical total or change dice")
      .nth(index)
      .click();
    await dialog.getByLabel("Damage dice").nth(index).fill(amount);
    await click("Roll");
  }
  await review();
  const diff = dialog.locator(".diff");
  await expect(diff.getByText("Shortbow Strike")).toHaveCount(2);
  await expect(diff.getByText("Shortbow damage")).toHaveCount(2);
  await expect(diff.getByText("Arrows")).toHaveCount(2);
  await expect(diff).toContainText("4 + 2 → 6");
  await expect(
    dialog.getByText("Check any additional item effects before confirming."),
  ).toHaveCount(1);
  await capture("hunted-shot-total");
  await confirm();
  await expect(page.locator(".strikes")).toContainText("38 arrows");
  await click("Undo");
  await expect(page.locator(".strikes")).toContainText("40 arrows");
});

test("X63 · standalone Defend raises the shield through encounter entry", async ({
  page,
}) => {
  const { action, dialog, click, review, confirm } = await setup(
    page,
    "Fighter",
    [
      {
        label: "Steel shield",
        category: "Shields",
        quantity: 1,
        equipped: true,
      },
    ],
  );
  const armor = page
    .getByRole("button", { name: /Armor Class/ })
    .locator("strong");
  const ac = Number(await armor.innerText());
  await action("Defend");
  await expect(dialog).toContainText("before the first turn");
  await dialog.getByLabel("Minutes").fill("1");
  await review();
  await expect(dialog).toContainText("Raised shield");
  await confirm();
  await reload(page);
  await expect(page.locator(".conditions")).toContainText("Raised shield");
  await expect(armor).toHaveText(String(ac + 2));
  await click("Start encounter");
  await expect(dialog).toContainText("First turn begins");
  await confirm();
  await expect(page.locator(".conditions")).not.toContainText("Raised shield");
  await expect(armor).toHaveText(String(ac));
  await click("Undo");
  await expect(page.locator(".conditions")).toContainText("Raised shield");
});

test("X60 · Learn a Spell records a success once without preparing a copy", async ({
  page,
}) => {
  const { action, dialog, check, click, review, confirm, button, capture } =
    await setup(page, "Wizard");
  await action("Learn a Spell");
  await dialog.getByLabel("Minutes to advance").fill("60");
  await expect(dialog).toContainText("GM difficulty guide");
  await check("1");
  await expect(dialog.getByLabel("Spell to record")).toHaveCount(0);
  await check("13");
  await dialog.getByLabel("Spell to record").fill("Bridge Echo");
  await capture("learn-spell");
  await review();
  await expect(dialog).toContainText("Bridge Echo · Wizard · Rank 1");
  await confirm();
  await reload(page);
  await action("Learn a Spell");
  await check("20");
  await dialog.getByLabel("Spell to record").fill(" bridge echo ");
  await expect(dialog).toContainText("Already in the spellbook");
  await expect(button("Review")).toBeDisabled();
  await click("Cancel");
  await click("Spells");
  await page.getByText(/^Spellbook ·/).click();
  await expect(button("Prepare Bridge Echo")).toHaveCount(1);
  await expect(
    page.locator(".spellentry").filter({ hasText: "Bridge Echo" }),
  ).toHaveCount(1);
  await click("Undo");
  await expect(button("Prepare Bridge Echo")).toHaveCount(0);
});

test("X39 · Steal adds only the named item on success with no private DC", async ({
  page,
}) => {
  const { action, dialog, check, click, review, confirm } = await setup(
    page,
    "Rogue",
  );
  await action("Steal");
  await check("1");
  await expect(dialog.getByLabel("Item to take")).toHaveCount(0);
  await dialog.locator("input[name=dc]").fill("");
  await dialog.getByLabel("d20 face").fill("12");
  await click("Success");
  await dialog.getByLabel("Item to take").fill("Merchant key");
  await review();
  await expect(dialog).toContainText("Merchant key");
  await confirm();
  await reload(page);
  await click("Inventory");
  const key = page.getByRole("button", { name: /^Merchant key/ });
  await expect(key).toBeVisible();
  await click("Undo");
  await expect(key).toHaveCount(0);
});

test("X57 · lock progress survives a broken pick and a replacement costs one spare", async ({
  page,
}) => {
  const { action, dialog, check, click, review, confirm, capture } =
    await setup(page, "Rogue", [
      {
        label: "Thieves’ toolkit",
        category: "Tools",
        quantity: 1,
        equipped: false,
      },
      {
        label: "Replacement picks",
        category: "Tools",
        quantity: 2,
        equipped: false,
      },
    ]);
  await action("Pick a Lock");
  await expect(dialog).toContainText("Thieves’ toolkit");
  await dialog.getByLabel("Lock name").fill("Vault");
  await dialog.getByLabel("Successes needed").fill("2");
  await check("12");
  await review();
  await expect(dialog).toContainText("Lock · Vault");
  await confirm();
  await reload(page);
  await action("Pick a Lock");
  await dialog.getByLabel("Lock name").fill("Vault");
  await expect(dialog).toContainText("1 / 2 successes");
  await check("1");
  await dialog.getByLabel("Use 1 Replacement picks").check();
  await capture("lock-progress");
  await review();
  await expect(dialog).toContainText("Replacement picks");
  await confirm();
  await reload(page);
  await action("Pick a Lock");
  await dialog.getByLabel("Lock name").fill("Vault");
  await check("13");
  await expect(dialog).toContainText("2 / 2 successes · Open");
  await review();
  await confirm();
  await click("Inventory");
  await expect(
    page.getByRole("button", { name: /^Replacement picks × 1/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Thieves’ toolkit × 1/ }),
  ).toBeVisible();
});

test("C29 · Diverse Lore adjusts both the secret check and the public roll only outside the specialty", async ({
  page,
}) => {
  const { action, dialog, review, confirm, capture } = await setup(
    page,
    "Thaumaturge",
  );
  await action("Recall Knowledge");
  await dialog.getByLabel("Roll type").selectOption("Esoteric Lore");
  await expect(dialog).toContainText("GM rolls Esoteric Lore +7");
  await dialog.getByLabel("Diverse Lore").check();
  await expect(dialog).toContainText("GM rolls Esoteric Lore +5");
  await expect(dialog.locator("option:checked").first()).toHaveText(
    "Esoteric Lore +5",
  );
  await dialog.getByLabel("Secret check").uncheck();
  await expect(dialog.locator(".rollheading")).toContainText(
    "Esoteric Lore +5",
  );
  await dialog.getByLabel("Secret check").check();
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await capture("diverse-lore");
  await review();
  await expect(dialog).toContainText("GM rolls Esoteric Lore +5 in secret");
  await confirm();
});

test("C28 · an eidolon spends shared actions, counts attacks and loses its damage boost next turn", async ({
  page,
}) => {
  const { click, dialog, review, confirm, capture } = await setup(
    page,
    "Summoner",
  );
  await click("Start encounter");
  await confirm();
  await page.getByLabel("Search actions").fill("Boost Eidolon");
  await page
    .locator(".actionresults")
    .getByText("Boost Eidolon", { exact: true })
    .click();
  await expect(dialog.getByLabel("Track on eidolon")).toBeChecked();
  await review();
  await confirm();
  await click("Companions");
  await click("Eidolon Strike");
  await dialog.getByLabel("Attack modifier before penalties").fill("7");
  await expect(dialog).not.toContainText("From your sheet");
  await dialog.getByLabel("Target AC").fill("15");
  await dialog.getByLabel("d20 face").fill("12");
  await expect(dialog).toContainText("Boost Eidolon · +2");
  await dialog.getByLabel("Weapon damage dice").selectOption("2");
  await expect(dialog).toContainText("Boost Eidolon · +4");
  await dialog.getByLabel("Weapon damage dice").selectOption("1");
  await dialog.getByLabel("Base damage").fill("6");
  await click("Roll");
  await expect(dialog.locator(".rollresult").last().locator("b")).toHaveText(
    "8",
  );
  await capture("eidolon-strike");
  await review();
  await expect(dialog).toContainText("Eidolon damage");
  await confirm();
  await reload(page);
  await expect(page.locator(".turnbar")).toContainText("1 left");
  await click("Companions");
  await click("Eidolon Strike");
  await expect(dialog).toContainText("Multiple attack penalty −5");
  await dialog.getByLabel("Unarmed attack").selectOption("Secondary");
  await expect(dialog).toContainText("Multiple attack penalty −4");
  await click("Cancel");
  await click("Overview");
  await click("Next turn");
  await confirm();
  await click("Companions");
  await click("Eidolon Strike");
  await expect(dialog).not.toContainText("Boost Eidolon");
  await expect(dialog).not.toContainText("Multiple attack penalty −5");
});

test("Salt Ledger protects an unconfirmed d20 from a repeated click", async ({
  page,
}) => {
  const { dialog, click, button, capture } = await setup(page, "Fighter");
  await click("Roll check");
  await click("Roll d20");
  const field = dialog.getByLabel("d20 face");
  const first = await field.inputValue();
  expect(Number(first)).toBeGreaterThan(0);
  await expect(button("Roll d20")).toHaveCount(0);
  const checkWidths = async () => {
    for (const input of [dialog.locator('[name="dc"]'), field]) {
      await expect
        .poll(async () => (await input.boundingBox())?.width)
        .toBeGreaterThanOrEqual(76);
    }
  };
  await checkWidths();
  await capture("pending-face");
  await click("Replace die");
  await checkWidths();
  await expect(field).toHaveValue(first);
  await capture("pending-die");
  await click("Keep roll");
  await expect(field).toHaveValue(first);
  await click("Replace die");
  await click("Clear pending roll");
  await expect(field).toHaveValue("");
  await expect(button("Roll d20")).toBeEnabled();
});
