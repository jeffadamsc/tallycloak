import { test, expect, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";

test("A paused item can be inspected and abandoned independently of its known formula", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.crafts = [
      { id: "Steel shield", quantity: 1, grade: "Success", balance: 100 },
    ];
    s.formulas = [{ id: "Steel shield", rarity: 0 }];
  });
  const { click, dialog, confirm } = controls(page);
  await click("Filter actions");
  await page.getByLabel("Action type").selectOption("Downtime");
  await click("Use Craft");
  await click("Resume Steel shield · 100 cp");
  await click("All crafting projects");
  await click("Resume Steel shield · 100 cp");
  await dialog.getByText("Abandon this work").click();
  await click("Review abandoning project");
  await expect(dialog.locator(".diff")).not.toContainText("Wallet");
  await confirm();
  await click("Use Craft");
  await expect(dialog).not.toContainText("Resume Steel shield");
  await dialog.getByText("Known formulas · 1").click();
  await dialog
    .getByRole("button", { name: "Steel shield", exact: true })
    .click();
  await expect(dialog.getByLabel("I have the formula")).toBeChecked();
  await click("Forget Steel shield");
  await confirm();
  await click("Use Craft");
  await expect(dialog).not.toContainText("Known formulas");
  await click("Close");
  await click("Undo");
  await click("Use Craft");
  await expect(dialog).toContainText("Known formulas · 1");
});

test("Steel Your Resolve spends an action, keeps its cost after reload and blocks turning off the variant", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.stamina = { current: 0, resolve: 4, stabilize: false, unlimited: false };
    s.hp = 36;
    s.progress!.feats.push({
      label: "Steel Your Resolve",
      kind: "General",
      level: 3,
    });
  });
  const { click, dialog, confirm, review, button } = controls(page);
  await click("Start encounter");
  await confirm();
  await click("Stamina actions");
  await dialog
    .getByRole("combobox", { name: "Activity" })
    .selectOption("Steel Your Resolve");
  await expect(dialog).toContainText("Spend 1 Resolve");
  await review();
  await confirm();
  await reload(page);
  await expect(button("Stamina actions")).toContainText(
    "17 / 35 · Resolve 3 / 4",
  );
  await click("Build");
  await click("Stamina rules");
  await expect(dialog).toContainText("Restore Resolve before disabling");
  await expect(button("Review")).toBeDisabled();
});

test("Receiving Encouraging Words uses the ally tier, remembers immunity and releases it on a breather", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.stamina = { current: 5, resolve: 4, stabilize: false, unlimited: false };
    s.hp = 36;
  });
  const { click, dialog, confirm, review, button } = controls(page);
  const open = async () => {
    await click("Stamina actions");
    await dialog
      .getByLabel("Activity")
      .selectOption("Receive Encouraging Words");
  };
  await open();
  await dialog.getByLabel("Diplomacy DC").selectOption("2");
  await dialog.getByLabel("Ally’s result").selectOption("Critical success");
  await expect(dialog).toContainText("2d8+5");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Stamina restored").fill("15");
  await click("Roll");
  await review();
  await confirm();
  await expect(button("Stamina actions")).toContainText("20 / 35");
  await open();
  await expect(dialog).toContainText("Already immune");
  await dialog.getByLabel("Activity").selectOption("Take a Breather");
  await review();
  await confirm();
  await open();
  await expect(dialog).not.toContainText("Already immune");
});

test("Return from a critical Resurrect recovers full HP without the one-week physical penalties", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.hp = 0;
  });
  const { dialog, click, review, confirm } = controls(page);
  await click("Rituals");
  await dialog
    .getByRole("combobox", { name: "Ritual", exact: true })
    .selectOption("123");
  await dialog.getByLabel("Ritual outcome").selectOption("Critical success");
  await review();
  await expect(dialog).toContainText("Inspiration");
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "71");
  await expect(page.getByRole("main")).toContainText(
    "Divine inspiration after resurrection",
  );
});

test("A soul refusing to return removes the component cost after the two secondary results", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.build.level = 10;
    s.rituals = [123];
    s.progress!.skills.Religion = 4;
  });
  const { click, dialog, review, confirm } = controls(page);
  await click("Rituals");
  await dialog.getByLabel("Target level").fill("3");
  for (const check of ["Medicine", "Society"])
    await dialog.getByLabel(check + " result").selectOption("Success");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Pay 225 gp");
  await dialog.getByLabel("Return refused").check();
  await expect(dialog).not.toContainText("Pay 225 gp");
  await expect(dialog).toContainText("without consuming components");
  await review();
  await expect(dialog.locator(".diff")).not.toContainText("Wallet");
  await confirm();
});

test("A manual sheet supplies sustained ritual training, a modifier and a private outcome without using spell slots", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    delete s.progress;
    s.rituals = [107];
  });
  const { dialog, click, review, confirm } = controls(page);
  await click("Rituals");
  await dialog.getByLabel("Proficiency").selectOption("2");
  await dialog.getByLabel("Modifier before ritual bonuses").fill("12");
  await dialog.getByLabel("Crafting result").selectOption("Success");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await expect(dialog).toContainText("Supplied separately");
  await confirm();
});
test("An exhausted character can still receive help and cannot Rally without a trained skill", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.stamina = { current: 5, resolve: 0, unlimited: false, stabilize: false };
    s.hp = 36;
    for (const k of ["Diplomacy", "Intimidation", "Performance"])
      delete s.progress!.skills[k];
  });
  const { dialog, click, button, review, confirm } = controls(page);
  await click("Stamina actions");
  const select = dialog.getByLabel("Activity");
  await expect(dialog).toContainText("No Resolve Points left");
  await select.selectOption("Rally");
  await expect(dialog).toContainText("Requires a trained skill");
  await select.selectOption("Receive Rally");
  await dialog.getByLabel("Ally’s result").selectOption("Failure");
  await expect(dialog).toContainText("No recovery");
  await dialog.getByLabel("Ally’s result").selectOption("Critical failure");
  await expect(dialog).toContainText("Mental damage reduces Stamina only.");
  await dialog.getByText("Enter a physical total or change dice").click();
  await dialog.getByLabel("Mental damage").fill("8");
  await click("Roll");
  await review();
  await confirm();
  await expect(button("Stamina actions")).toContainText("0 / 35");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "36");
});
test("Rally can use another trained skill and record exactly one minute on a critical success", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.stamina = { current: 35, resolve: 4, unlimited: false, stabilize: false };
    s.hp = 36;
    s.progress!.skills.Diplomacy = 1;
    s.progress!.skills.Performance = 2;
  });
  const { dialog, click, review, confirm } = controls(page);
  await click("Stamina actions");
  await dialog.getByLabel("Activity").selectOption("Rally");
  await dialog.getByLabel("Trained skill").selectOption("Performance");
  await dialog.getByLabel("d20 face").fill("20");
  await dialog.getByLabel("Advance game clock").check();
  await review();
  await confirm();
  await expect(page.locator(".clock")).toContainText("08:01");
});
test("Campaign setup rejects blank names and large adjustments with an actionable message", async ({
  page,
}) => {
  await openSampleCopy(page);
  const { click, dialog, confirm, review } = controls(page);
  await click("Activities");
  const pick = dialog.getByRole("combobox", { name: "Activity", exact: true });
  await pick.selectOption("Victory");
  await dialog.locator("[name=goal]").fill("5");
  await dialog.locator("[name=name]").fill("   ");
  await click("Review");
  await expect(dialog).toContainText("Enter a name");
  await dialog.locator("[name=name]").fill("Tower");
  await review();
  await confirm();
  await click("Continue Tower");
  await pick.selectOption("Adjust points");
  await dialog.locator("[name=amount]").fill("10000");
  await click("Review");
  await expect(dialog).toContainText("Check the value for amount");
});
test("A manual combat duel accepts trained Perception and consumes Scouting on initiative", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    delete s.progress;
    s.projects = [{ name: "Contest", data: { type: "Duel", magic: false } }];
    s.effects.push({ label: "Scouting", value: 1, until: null });
  });
  const { click, dialog, confirm, review } = controls(page);
  await click("Start encounter");
  await confirm();
  await click("Continue Contest");
  await dialog.getByLabel("At least trained").check();
  await dialog.getByLabel("d20 face").fill("14");
  await review();
  await expect(dialog).toContainText("Scouting");
  await confirm();
  await click("Continue Contest");
  await expect(dialog).toContainText("Sense Weakness");
});
test("A spontaneous duelist can select a rank for the counter and retain higher slots", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.projects = [
      {
        name: "Contest",
        data: { type: "Duel", magic: true, skill: "Occultism", trained: true },
      },
    ];
    s.progress!.skills.Occultism = 2;
    for (const rank of [1, 2, 3]) {
      const cost = "Bard · Rank " + rank;
      s.pools.push({ label: cost, recovery: "Daily", max: 2, current: 2 });
      s.spells.push({ label: "Fear", rank, source: "Bard", cost });
    }
  });
  const { click, dialog, confirm, review } = controls(page);
  await click("Start encounter");
  await confirm();
  await click("Continue Contest");
  await dialog.getByLabel("Expend").selectOption("1");
  await dialog.getByLabel("Opposing spell rank").fill("2");
  await dialog.getByLabel("Opponent’s spell DC").fill("10");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await expect(dialog.locator(".diff")).toContainText("Bard · Rank 2");
  await expect(dialog.locator(".diff")).not.toContainText("Bard · Rank 3");
});

test("Manual influence requests the modifier when the proficiency profile is missing", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    delete s.progress;
    s.projects = [
      { name: "Envoy", data: { type: "Influence", goal: 4, points: 0 } },
    ];
  });
  const { dialog, click, review, confirm } = controls(page);
  await click("Continue Envoy");
  await expect(dialog.getByLabel("Total modifier")).toHaveValue("");
  await dialog.getByLabel("Total modifier").fill("8");
  await dialog.getByLabel("DC (optional)").fill("20");
  await dialog.getByLabel("d20 face").fill("13");
  await review();
  await confirm();
  await click("Continue Envoy");
  await expect(dialog).toContainText("1 / 4 points");
});
test("Campaign schema rejects illegal goals if browser validation is unavailable", async ({
  page,
}) => {
  await openSampleCopy(page);
  const { dialog, click, confirm, review } = controls(page);
  await click("Activities");
  await dialog.locator("[name=name]").fill("Harbor");
  const goal = dialog.locator("[name=goal]");
  await goal.fill("0");
  await dialog.locator("form").evaluate((form) => {
    (form as HTMLFormElement).noValidate = true;
  });
  await click("Review");
  await expect(dialog).toContainText("Check the value for goal");
  await goal.fill("2");
  await review();
  await confirm();
  await expect(
    page.getByRole("button", { name: "Continue Harbor" }),
  ).toBeVisible();
});
test("Ninth-rank Resurrect restores one HP without clumsy, drained or enfeebled", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.hp = 0;
  });
  const { dialog, click, review, confirm } = controls(page);
  await click("Rituals");
  await dialog
    .getByRole("combobox", { name: "Ritual", exact: true })
    .selectOption("123");
  await expect(dialog).toContainText("Clumsy, drained and enfeebled");
  await dialog.getByLabel("Ritual rank").selectOption("9");
  await expect(dialog).not.toContainText("Clumsy, drained and enfeebled");
  await review();
  await confirm();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "1");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuemax", "71");
});
