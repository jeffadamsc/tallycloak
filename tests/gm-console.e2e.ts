import { bank } from "./bank-fixture.ts";
import { selectEncounter } from "../packages/domain/encounter-book.ts";
import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";
async function host(page: Page, name: string) {
  await page.context().clearCookies();
  await page.goto("/");
  const { click } = controls(page);
  await click("Create account");
  await page.getByLabel("Username").fill("gm-console-" + name);
  await page.getByLabel("Password").fill("isolated GM account");
  await click("Create account");
  await click("GM mode");
  await page.getByLabel("Campaign name").fill("North Gate");
  await page.getByLabel("Starting level").fill("5");
  await click("Create campaign");
  await click("Encounters");
  await click("Party");
  await page.getByLabel("Guest name").fill("Ivy");
  await click("Add guest");
  await expect(
    page.getByText("Plan · 1 PC · Party level 5", { exact: false }),
  ).toBeVisible();
}

test("A solo GM can plan, adjust the opposition, undo and resume the saved plan", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Gate-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC level").selectOption("xp");
  await page.getByLabel("NPC name").fill("Sentry");
  await page.getByLabel("Quantity").fill("2");
  await click("Create 2 NPCs");
  await expect(
    page.getByText("40 XP · Extreme", { exact: true }),
  ).toBeVisible();
  await capture("npc-library");
  await click("Review encounter");
  await expect(page.getByText("Expected 40 XP · Extreme")).toBeVisible();
  await click("Exclude Sentry 2");
  await expect(page.getByText("Expected 20 XP · Moderate")).toBeVisible();
  await click("Undo · Update Sentry 2");
  await expect(page.getByText("Expected 40 XP · Extreme")).toBeVisible();
  await page.getByText("Deployment for Sentry 2").click();
  await page.getByLabel("Earliest round").last().fill("2");
  await page.getByLabel("Hold in reserve").last().check();
  await page.getByRole("button", { name: "Save deployment" }).click();
  await expect(page.getByText("Round 2 · 1 PC")).toBeVisible();
  await capture("solo-threat");
  await reload(page);
  await click("Encounters");
  await click("Deployment");
  await expect(page.getByText("Worst overlap 40 XP · Extreme")).toBeVisible();
  await expect(page.getByText("Expected 20 XP · Moderate")).toHaveCount(2);
});

test("Glass Foundry keeps an elite duplicate's breath and recharge separate from its numbered siblings", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Foundry-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC role").selectOption("Hunting animal");
  await page.getByLabel("NPC level").selectOption("1");
  await page.getByLabel("NPC name").fill("Glass Hound");
  const story = page.getByLabel("GM story notes");
  await story.fill("Follows the whistle.");
  await page.getByLabel("Quantity").fill("2");
  await click("Create 2 NPCs");
  await click("Duplicate");
  await page.getByLabel("NPC name").fill("Emberjaw");
  await expect(story).toHaveValue("Follows the whistle.");
  await story.fill("Remembers the kiln fire.\nTrusts Vey.");
  await page.getByText("Weak, Elite or rebuild").click();
  await click("Preview Elite");
  await click("Apply Elite to draft");
  await page.getByText("Opening turn, attacks and abilities").click();
  await click("Add Breath weapon");
  await click("Create NPC");
  await expect(page.getByText(/3 opponents/)).toBeVisible();
  await reload(page);
  await click("Encounters");
  await click("NPCs");
  const saved = page.getByLabel(/Saved NPCs/);
  await expect(saved.locator("option")).toHaveText([
    /Glass Hound 1 · Level 1/,
    /Glass Hound 2 · Level 1/,
    /Emberjaw · Level 2/,
  ]);
  const card = page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: "· Combat card" }) });
  await page.getByText("Emberjaw · Combat card").click();
  await expect(card).toContainText("Recharge 1d4 rounds");
  await expect(card).toContainText("Trusts Vey.");
  await capture("foundry-elite");
  for (const index of [0, 1]) {
    await saved.selectOption({ index });
    await expect(card).toContainText("Jaws");
    await expect(card).toContainText("Follows the whistle.");
    await expect(card).not.toContainText("Trusts Vey.");
    await expect(card).not.toContainText("Breath weapon");
  }
  await click("Review encounter");
  await click("Set initiative");
  for (const [name, total] of [
    ["Emberjaw", "27"],
    ["Glass Hound 1", "16"],
    ["Glass Hound 2", "15"],
    ["Ivy", "10"],
  ]) {
    await page.getByLabel("Initiative total for " + name).fill(total);
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await click("Take actions");
  await page.getByText("GM story notes · Emberjaw").click();
  await expect(page.getByText(/Trusts Vey/)).toBeVisible();
  const action = page.getByRole("combobox", {
    name: "Combat action",
    exact: true,
  });
  await action.selectOption({ label: "Breath weapon · 2 actions · 1 left" });
  await page.getByLabel("Area effect").check();
  for (const name of ["Glass Hound 1", "Glass Hound 2"])
    await page.getByRole("checkbox", { name, exact: true }).check();
  const saves = page.getByLabel("d20 (blank to roll)", { exact: true });
  await saves.nth(0).fill("2");
  await saves.nth(1).fill("10");
  await page.getByLabel(/Rounds to recharge/).fill("2");
  await page.getByLabel("Rolled amount (optional)").fill("12");
  await click("Declare action");
  await expect(page.getByText("Recharge in 2 rounds")).toBeVisible();
  await reload(page);
  await click("Encounters");
  await expect(page.getByText("Recharge in 2 rounds")).toBeVisible();
  await expect(page.getByText("Glass Hound 1 · Failure")).toBeVisible();
  await expect(page.getByText("Glass Hound 2 · Success")).toBeVisible();
  await capture("foundry-breath");
  await click("Resolve action");
  await expect(page.getByText(/Glass Hound 1 · 8\/20 HP/)).toBeVisible();
  await expect(page.getByText(/Glass Hound 2 · 14\/20 HP/)).toBeVisible();
  await expect(
    action.locator("option").filter({ hasText: /Breath weapon · round 3/ }),
  ).toBeDisabled();
});

test("The North Gate bell changes who can enter initiative and the forecast is saved", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Bell-" + info.project.name);
  await click("Groups");
  await click("Add North Gate example");
  await expect(page.getByText(/Round 3 .*With reserves 120 XP/)).toBeVisible();
  await capture("linked-response");
  await click("Silence Bell");
  await expect(page.getByText(/Round 1 .*With reserves 40 XP/)).toBeVisible();
  await expect(page.getByText(/Round 3 .*With reserves 120 XP/)).toHaveCount(0);
  await click("Restore Bell");
  await click("Raise Bell");
  await expect(page.getByText(/Round 2 .*80 XP/)).toBeVisible();
  await click("Apply participants");
  await expect(
    page.getByText("Expected 80 XP · Over Extreme (40 XP)").first(),
  ).toBeVisible();
  await click("Set initiative");
  await click("Pause encounter");
  await reload(page);
  await click("Encounters");
  await expect(
    page.getByText("Saved mid-turn.", { exact: false }),
  ).toBeVisible();
  await click("Resume encounter");
  await page.getByText("Detection by observer").click();
  await page.getByLabel("Mara relative to Ivy").selectOption("hidden");
  await click("Table");
  await page.getByLabel("Mara visibility").selectOption("anonymous");
  await page.getByLabel("Public announcement").fill("Alarm at the gate");
  await click("Announce to table");
  await expect(
    page.getByText("Alarm at the gate", { exact: true }),
  ).toBeVisible();
  await capture("table-display");
});

test("Two sentries roll together and one can Delay without moving its partner", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Order-" + info.project.name);
  await click("Groups");
  await click("Add North Gate example");
  await click("Silence Bell");
  await click("Apply participants");
  await click("Set initiative");
  await click("Roll NPCs");
  for (const [name, score] of [
    ["Mara", 28],
    ["Partner", 26],
    ["Ivy", 16],
  ] as const) {
    await page.getByLabel("Initiative total for " + name).fill(String(score));
    await click("Save initiative for " + name);
  }
  await capture("initiative");
  await click("Begin initiative");
  await click("Delay");
  await click("Take actions");
  await click("End turn");
  await click("Return Mara from Delay");
  await capture("delayed-turn");
  await click("End turn");
  await click("Next turn");
  await click("Take actions");
  await click("End turn");
  await click("Finish round");
  await expect(
    page.getByRole("button", { name: "Start round 2" }),
  ).toBeVisible();
  await reload(page);
  await click("Encounters");
  await click("Start round 2");
  await expect(page.getByText("Partner · Round 2 · 6s")).toBeVisible();
});

test("A GM shares initiative in one step and keeps the chosen challenge across tabs", async ({
  page,
}, info) => {
  const { click, button, capture } = controls(page);
  await host(page, "Group-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC name").fill("Warden");
  await page.getByLabel("Quantity").fill("2");
  await click("Create 2 NPCs");
  await click("Groups");
  await page.getByText("Create a group", { exact: true }).click();
  await page.getByLabel("Group name", { exact: true }).fill("Lens detail");
  for (const name of ["Warden 1", "Warden 2"])
    await page
      .getByRole("checkbox", { name: name + " · guard", exact: true })
      .check();
  await click("Create group");
  await click("Review encounter");
  await click("Share initiative · Lens detail");
  await expect(button("Sharing initiative · Lens detail")).toBeDisabled();
  await capture("shared-initiative");
  await click("Undo · Share initiative · Lens detail");
  await click("Share initiative · Lens detail");
  await click("Challenges");
  const active = page.getByLabel("Active challenge");
  for (const name of ["Picket", "Lift"]) {
    if (name === "Lift")
      await page.getByText("New challenge", { exact: true }).click();
    await page.getByLabel("NPC name").fill(name);
    await page.getByLabel("Goal in points").fill("4");
    await click("Start challenge");
    await expect(active).toHaveValue(name);
  }
  for (const name of ["Lift", "Picket"]) {
    await active.selectOption(name);
    await click("Table");
    await click("Challenges");
    await expect(active).toHaveValue(name);
  }
  await click("Deployment");
  await click("Set initiative");
  await expect(page.getByText(/Perception · Lens detail/)).toHaveCount(2);
  await click("Roll Warden 1");
  for (const name of ["Warden 1", "Warden 2"])
    await expect(
      page.getByLabel("Initiative total for " + name),
    ).not.toHaveValue("");
});

test("A declared Strike keeps its roll through pause and reload and can be undone", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Strike-" + info.project.name);
  await page.getByText("Deployment for Ivy").click();
  await page.getByLabel("Starting HP").fill("30");
  await page.getByLabel("Armor Class").fill("20");
  await click("Save deployment");
  await expect(
    page.getByRole("button", { name: "Undo · Update Ivy" }),
  ).toBeEnabled();
  await click("NPCs");
  await page.getByLabel("NPC level").selectOption("3");
  await page.getByLabel("NPC name").fill("Mara");
  await click("Create NPC");
  await expect(
    page.getByText("20 XP · Moderate", { exact: true }),
  ).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  for (const [name, score] of [
    ["Mara", 23],
    ["Ivy", 16],
  ] as const) {
    const total = page.getByLabel("Initiative total for " + name);
    if (name === "Ivy") {
      const form = page.locator("form").filter({ has: total });
      await form.locator("summary").click();
      await form.getByLabel("Allow reaction before first turn").check();
    }
    await total.fill(String(score));
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await click("Take actions");
  await page.getByLabel("d20 (blank to roll)", { exact: true }).fill("8");
  await page.getByLabel("Rolled amount (optional)").fill("10");
  await page.getByText("Extra damage and traits").click();
  await page.getByLabel("Extra type 1").fill("fire");
  await page.getByLabel("Extra formula or total 1").fill("3");
  await click("Declare action");
  await expect(
    page.getByRole("button", { name: "Resolve action" }),
  ).toBeEnabled();
  await capture("pending-strike");
  await click("Pause encounter");
  await expect(
    page.getByRole("button", { name: "Resume encounter" }),
  ).toBeEnabled();
  await reload(page);
  await click("Encounters");
  await click("Resume encounter");
  await page.getByLabel("Current shield HP").fill("20");
  await page.getByLabel("Shield Hardness", { exact: true }).fill("5");
  await page.getByLabel("Shield raised and usable").check();
  await click("Shield Block");
  await expect(page.getByText(/shield 20 → 12/)).toBeVisible();
  await capture("player-block");
  await reload(page);
  await click("Encounters");
  await expect(page.getByText(/shield 20 → 12/)).toBeVisible();
  await click("Resolve action");
  const order = page.locator(".gm-order");
  await expect(order).toContainText("22/30");
  await page.getByRole("button", { name: /Undo · Resolve/ }).click();
  await click("Undo · Shield Block");
  await click("Resolve action");
  await expect(order).toContainText("17/30");
  await page.getByRole("button", { name: /Undo · Resolve/ }).click();
  await expect(order).toContainText("30/30");
  await expect(
    page.getByRole("button", { name: "Resolve action" }),
  ).toBeEnabled();
});

test("An anonymous PC keeps their alias on the player display when reinforcements join", async ({
  page,
}, info) => {
  const { click, button } = controls(page);
  await host(page, "Alias-" + info.project.name);
  await click("Review encounter");
  await click("Set initiative");
  await page.getByLabel("Initiative total for Ivy").fill("21");
  await click("Save initiative for Ivy");
  await expect(button("Begin initiative")).toBeEnabled();
  await click("Table");
  await page.getByLabel("Ivy visibility").selectOption("anonymous");
  await page.getByLabel("Public alias").fill("Masked rider");
  await click("Update visibility");
  await expect(page.getByText("Masked rider", { exact: true })).toBeVisible();
  await click("NPCs");
  await page.getByLabel("NPC name").fill("Lookout");
  await click("Create NPC");
  await expect(page.getByText(/1 opponent\b/)).toBeVisible();
  await click("Review encounter");
  await expect(page.getByText("Joining combat")).toBeVisible();
  await expect(
    page.getByText("Lookout", { exact: true }).first(),
  ).toBeVisible();
  await click("Confirm reinforcements");
  await expect(page.getByLabel("Initiative total for Ivy")).toHaveValue("21");
  await click("Table");
  const opened = page.waitForEvent("popup");
  await page.getByRole("link", { name: /Open player display/ }).click();
  const display = await opened;
  try {
    await expect(
      display.getByText("Masked rider", { exact: true }),
    ).toBeVisible();
    await expect(display.locator("body")).not.toContainText(/Ivy|Lookout/);
  } finally {
    await display.close();
  }
});

test("A named survivor keeps injuries and changed post into the next encounter", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Post-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC level").selectOption("3");
  await page.getByLabel("NPC name").fill("Sentry");
  await click("Create NPC");
  await expect(
    page.getByText("20 XP · Moderate", { exact: true }),
  ).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  for (const [name, total] of [
    ["Sentry", 20],
    ["Ivy", 10],
  ] as const) {
    await page.getByLabel("Initiative total for " + name).fill(String(total));
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await page.getByText("Combat cards and GM rulings").click();
  await page.getByLabel("Combat name").fill("Mara");
  await page.getByLabel("Current HP", { exact: true }).fill("9");
  await page
    .getByLabel("Reason for ruling")
    .fill("Named guard already wounded");
  await click("Apply ruling");
  await expect(page.locator(".gm-order")).toContainText("9/45");
  await click("Review outcome");
  await page
    .getByRole("combobox", { name: "Outcome", exact: true })
    .selectOption({ label: "Negotiation" });
  await page.getByLabel("Overcome · Mara").check();
  await page.getByLabel("Post · Mara").fill("Courtyard");
  await page.getByLabel("Consequences").fill("The party gained safe passage.");
  await click("Finish encounter");
  await expect(
    page.getByText("The party gained safe passage.", { exact: false }),
  ).toBeVisible();
  await capture("aftermath");
  await reload(page);
  await click("Encounters");
  await click("Deployment");
  await click("Include Mara");
  await click("Set initiative");
  await page.getByText("Combat cards and GM rulings").click();
  await page.getByLabel("Inspect participant").selectOption({ label: "Mara" });
  await expect(page.getByLabel("Current HP", { exact: true })).toHaveValue("9");
  await expect(page.getByLabel("Position", { exact: true })).toHaveValue(
    "Courtyard",
  );
});

test("A GM can resolve Influence privately without combat or a player sheet", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Discuss-" + info.project.name);
  await click("Challenges");
  await page.getByLabel("NPC name").fill("Gate captain");
  await page.getByLabel("Goal in points").fill("4");
  await click("Start challenge");
  await page.getByLabel("Check result").selectOption("Check");
  await page.getByLabel("Check modifier").fill("8");
  await page.getByLabel("Check DC").fill("19");
  await page.getByLabel("Physical d20 (blank to roll)").fill("12");
  await page
    .getByLabel("Private outcome or ruling")
    .fill("Knows the secret password");
  await click("Record result");
  await expect(page.getByText(/Total 20 vs DC 19/)).toBeVisible();
  await capture("gm-challenges");
  await reload(page);
  await click("Encounters");
  await click("Challenges");
  await expect(page.getByText(/Knows the secret password/)).toBeVisible();
  await click("Undo · Influence · Gate captain");
  await expect(page.getByText(/Knows the secret password/)).toHaveCount(0);
});

test("A companion shares the hero’s turn after a complex hazard is disabled", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Team-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC role").selectOption("Hunting animal");
  await page.getByLabel("NPC name").fill("Wolf");
  await click("Create NPC");
  await click("Review encounter");
  await page.getByText("Deployment for Wolf").click();
  await page.getByLabel("Minion controller").selectOption({ label: "Ivy" });
  await click("Save deployment");
  await expect(page.getByText(/Companion · with Ivy/)).toBeVisible();
  await page.getByText("Add a hazard").click();
  await page.getByLabel("Hazard name").fill("Runes");
  await page.getByLabel("Hazard type").selectOption("complex");
  await page.getByLabel("Actions per routine").fill("2");
  await page.getByLabel("Stealth modifier").fill("12");
  await click("Add hazard");
  await expect(page.getByRole("textbox", { name: "Hazard name" })).toHaveValue(
    "",
  );
  await expect(page.getByText("Deployment for Runes")).toBeVisible();
  await click("Set initiative");
  await expect(page.getByLabel("Initiative total for Wolf")).toHaveCount(0);
  await page.getByText("Detect, avoid or disable hazards").click();
  await click("Disabled · Runes");
  await page.getByLabel("Initiative total for Ivy").fill("19");
  await click("Save initiative for Ivy");
  await click("Begin initiative");
  await click("Take actions");
  await click("Command Wolf · 1 action");
  await expect(page.getByText(/Minions · Wolf acting/)).toBeVisible();
  await capture("companion-turn");
  await click("Return to controller");
  await click("Review outcome");
  await page.getByLabel("Overcome · Runes").check();
  await expect(page.getByLabel("Overcome · Wolf")).toHaveCount(0);
});

test("Class examples and quick groups account for the actual solo budget", async ({
  page,
}, info) => {
  const { click } = controls(page);
  await host(page, "Build-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC role").selectOption("Warpriest");
  await page.getByText("Preview combat card").click();
  await expect(page.getByText(/AC 22 ·/)).toBeVisible();
  await click("Review encounter");
  await page.getByText("Quick adventure groups").click();
  await click("Add Matched pair");
  await expect(
    page.getByText("Expected 80 XP · Over Extreme (40 XP)"),
  ).toBeVisible();
});

for (const [type, action] of [
  ["Victory", "Victory"],
  ["Chase", "Chase"],
  ["Infiltration", "Infiltrate"],
  ["Research", "Research"],
  ["Reputation", "Favor"],
  ["Leadership", "Followers"],
  ["Hexploration", "Travel"],
  ["Duel", "Duel initiative"],
  ["Vehicle", "Board"],
] as const)
  test(
    "GM challenge controls · " + type + " can be resolved and closed",
    async ({ page }, info) => {
      const { click } = controls(page);
      await host(page, type + "-" + info.project.name);
      await click("Challenges");
      await page
        .getByRole("combobox", { name: "Activity", exact: true })
        .selectOption(type);
      if (type === "Vehicle")
        await page.getByLabel("Vehicle model").selectOption("Airship");
      const setup = page
        .locator("form")
        .filter({ has: page.getByRole("button", { name: "Start challenge" }) });
      await setup.locator("[name=name]").fill("Bridge");
      if (["Chase", "Victory", "Research", "Infiltration"].includes(type))
        await setup.locator("[name=goal]").fill("2");
      await click("Start challenge");
      const actions = page.getByLabel("Challenge action");
      await actions.selectOption(action);
      if (type === "Leadership")
        await page.getByLabel("Change (positive or negative)").fill("5");
      if (type === "Research") {
        await page.getByLabel("Research source").fill("City atlas");
        await page.getByLabel("Point limit for this source").fill("1");
      }
      if (type === "Duel") await page.getByLabel("Trained in skill").check();
      await page.getByLabel("Participant or group").fill("Ivy");
      await click("Record result");
      await expect(
        page.getByText("Bridge · " + type + " · Ivy · " + action, {
          exact: false,
        }),
      ).toBeVisible();
      await actions.selectOption("Finish");
      await page.getByLabel("Reviewed XP per character").fill("30");
      await click("Finish challenge");
      await expect(
        page.getByText(/Finish · 30 XP per character/),
      ).toBeVisible();
      await expect(actions).toHaveCount(0);
    },
  );

test("GM challenge controls · a dragon uses its own Fly allowance and saves altitude", async ({
  page,
}, info) => {
  const { click } = controls(page);
  await host(page, "Wing-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC role").selectOption("Flying dragon");
  await click("Create NPC");
  await expect(page.getByText(/1 opponent\b/)).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  for (const [name, total] of [
    ["Ivy", "14"],
    ["Flying dragon", "21"],
  ]) {
    await page.getByLabel("Initiative total for " + name).fill(total);
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await click("Take actions");
  await page
    .getByRole("combobox", { name: "Combat action", exact: true })
    .selectOption({ label: "Fly" });
  await expect(page.getByLabel("Fly allowance (ft)")).toHaveValue("40");
  await page.getByLabel("Move distance (ft)").fill("40");
  await page
    .getByLabel("Destination", { exact: true })
    .fill("Ridge · 20 ft up");
  await click("Declare action");
  await click("Resolve action");
  await expect(
    page.getByText(/Ridge · 20 ft up · 0 prior attacks/),
  ).toBeVisible();
});

test("GM automation · PC-style Wizard can be created without a player roster and deployed", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Class-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("Build with PC rules").check();
  await page
    .getByRole("combobox", { name: "NPC class", exact: true })
    .selectOption("Wizard");
  await page.getByLabel("NPC name").fill("Elara");
  await page.getByText("Preview combat card").click();
  await expect(page.getByText(/Cantrip [23]/).first()).toBeVisible();
  await capture("gm-pc-npc");
  await click("Create NPC");
  await expect(page.getByText(/1 opponent\b/)).toBeVisible();
  await click("Review encounter");
  await expect(page.getByText("Deployment for Elara")).toBeVisible();
  await click("Set initiative");
  await page.getByText("Combat cards and GM rulings").click();
  await page.getByLabel("Inspect participant").selectOption({ label: "Elara" });
  await expect(page.getByLabel("Spell DC", { exact: true })).toHaveValue(/\d+/);
});

test("GM automation · Fear can be saved before resolution and applies its rolled condition", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Fear-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC name").fill("Nyx");
  await click("Create NPC");
  await expect(page.getByText(/1 opponent\b/)).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  for (const [name, total] of [
    ["Ivy", "21"],
    ["Nyx", "9"],
  ]) {
    await page.getByLabel("Initiative total for " + name).fill(total);
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await click("Take actions");
  await page.getByText("Spell helper", { exact: true }).click();
  await page.getByLabel("Unlisted spell").selectOption("Fear");
  await page.getByLabel("Casting rank").selectOption("1");
  await page.getByLabel("Check DC", { exact: true }).fill("25");
  await page.getByLabel("d20 (blank to roll)", { exact: true }).fill("1");
  await click("Declare action");
  await expect(page.getByText(/After · Frightened 3/)).toBeVisible();
  await capture("gm-fear");
  await reload(page);
  await click("Encounters");
  await click("Resolve action");
  await expect(
    page.getByRole("button", { name: "Undo · Resolve action" }),
  ).toBeEnabled();
  await page.getByText("HP, actions and conditions").click();
  await page.getByLabel("Update participant").selectOption({ label: "Nyx" });
  await expect(page.getByText(/Frightened 3/).first()).toBeVisible();
});

test("GM automation · heroic recovery can stabilize a linked companion on the controller's turn", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Heroics-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC role").selectOption("Hunting animal");
  await page.getByLabel("NPC name").fill("Fox");
  await click("Create NPC");
  await expect(page.getByText(/1 opponent\b/)).toBeVisible();
  await click("Review encounter");
  await page.getByText("Deployment for Fox").click();
  await page.getByLabel("Minion controller").selectOption({ label: "Ivy" });
  await click("Save deployment");
  await expect(page.getByText(/Companion · with Ivy/)).toBeVisible();
  await click("Set initiative");
  await page.getByText("Combat cards and GM rulings").click();
  await page.getByLabel("Hero Points", { exact: true }).fill("2");
  await page.getByLabel("Reason for ruling").fill("Start session");
  await click("Apply ruling");
  await expect(
    page.getByRole("button", { name: "Undo · GM ruling for Ivy" }),
  ).toBeEnabled();
  await page.getByLabel("Inspect participant").selectOption({ label: "Fox" });
  await page.getByLabel("Current HP", { exact: true }).fill("0");
  await page.getByLabel("Toughness", { exact: true }).check();
  await page.getByLabel("Reason for ruling").fill("Already down");
  await click("Apply ruling");
  await expect(
    page.getByRole("button", { name: "Undo · GM ruling for Fox" }),
  ).toBeEnabled();
  await page.getByLabel("Initiative total for Ivy").fill("20");
  await click("Save initiative for Ivy");
  await click("Begin initiative");
  await page.getByText("HP, actions and conditions").click();
  await page.getByLabel("Update participant").selectOption({ label: "Fox" });
  await page.getByLabel("Condition or effect").fill("Dying");
  await click("Add effect");
  await expect(page.getByLabel("Recovery DC for Fox")).toHaveValue("10");
  await page.getByLabel("Recovery d20 for Fox (blank to roll)").fill("1");
  await click("Resolve recovery for Fox");
  await expect(page.getByText(/Would reach Dying 3/)).toBeVisible();
  await capture("linked-recovery");
  await click("Confirm Heroic Recovery for Fox");
  await expect(page.getByLabel("Recovery DC for Fox")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Take actions" }),
  ).toBeEnabled();
});

test("GM automation · the GM can track air, preview Cat Fall and resolve a landing", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Air-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC name").fill("Scout");
  await click("Create NPC");
  await expect(page.getByText(/1 opponent\b/)).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  for (const [name, total] of [
    ["Ivy", "10"],
    ["Scout", "21"],
  ]) {
    await page.getByLabel("Initiative total for " + name).fill(total);
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await page.getByText("Breath and falls", { exact: true }).click();
  await page.getByLabel("Rounds of air").fill("4");
  await click("Hold breath");
  await expect(
    page.getByText("4 rounds of air", { exact: true }),
  ).toBeVisible();
  await click("Lose 1 round of air");
  await expect(
    page.getByText("3 rounds of air", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Distance fallen in feet").fill("20");
  await page
    .getByLabel("Cat Fall · Acrobatics")
    .selectOption({ label: "Trained" });
  await expect(
    page.getByText(/Effective distance 10 ft · 5 bludgeoning/),
  ).toBeVisible();
  await capture("gm-fall");
  await click("Resolve fall");
  await expect(
    page.getByRole("button", { name: "Undo · Resolve fall · Scout" }),
  ).toBeEnabled();
  await click("Restore access to air");
  await expect(
    page.getByRole("button", { name: "Hold breath", exact: true }),
  ).toBeEnabled();
});

for (const role of ["Wizard", "Fighter"])
  test(
    role + " preserves split damage or lethal intent across reload",
    async ({ page }, info) => {
      const { click } = controls(page);
      await host(page, "Observe-" + role + "-" + info.project.name);
      if (role === "Wizard") {
        await page.getByLabel("Guest name").fill("Lex");
        await click("Add guest");
        await expect(page.getByText(/Plan · 2 PCs/)).toBeVisible();
      }
      for (const name of role === "Wizard" ? ["Ivy", "Lex"] : ["Ivy"]) {
        await page.getByText("Deployment for " + name).click();
        const deployment = page
          .locator("details")
          .filter({
            has: page.getByText("Deployment for " + name, { exact: true }),
          })
          .last();
        await deployment.getByLabel("Starting HP").fill("50");
        await deployment.getByLabel("Armor Class").fill("20");
        await deployment
          .getByRole("button", { name: "Save deployment" })
          .click();
        await expect(
          page.getByRole("button", { name: "Undo · Update " + name }),
        ).toBeEnabled();
      }
      await click("NPCs");
      await page.getByLabel("Build with PC rules").check();
      await page
        .getByRole("combobox", { name: "NPC class", exact: true })
        .selectOption(role);
      await click("Create NPC");
      await expect(page.getByText(/1 opponent\b/)).toBeVisible();
      await click("Review encounter");
      await click("Set initiative");
      for (const [name, total] of [
        [role, "21"],
        ["Ivy", "12"],
        ...(role === "Wizard" ? [["Lex", "11"]] : []),
      ]) {
        await page.getByLabel("Initiative total for " + name).fill(total);
        await click("Save initiative for " + name);
      }
      await click("Begin initiative");
      await click("Take actions");
      const actions = page.getByRole("combobox", {
        name: "Combat action",
        exact: true,
      });
      await expect(actions).toBeVisible();
      await expect(actions).toContainText(
        role === "Wizard" ? "Force Barrage" : "Fist",
      );
      const index = (
        await actions.locator("option").allTextContents()
      ).findIndex((text) =>
        text.startsWith(role === "Wizard" ? "Force Barrage" : "Fist"),
      );
      expect(index).toBeGreaterThan(0);
      await actions.selectOption({ index });
      if (role === "Wizard") {
        for (const name of ["Ivy", "Lex"])
          await page.getByRole("checkbox", { name, exact: true }).check();
        await expect(page.getByLabel("Shards for Ivy")).toHaveValue("1");
        await expect(page.getByLabel("Shards for Lex")).toHaveValue("1");
      } else {
        await page
          .getByRole("checkbox", { name: "Nonlethal", exact: true })
          .uncheck();
        await page
          .getByLabel("d20 (blank to roll)", { exact: true })
          .fill("10");
      }
      await page.getByLabel("Rolled amount (optional)").fill("6");
      await click("Declare action");
      await expect(
        page.getByRole("button", { name: "Resolve action", exact: true }),
      ).toBeEnabled();
      await reload(page);
      await click("Encounters");
      await expect(
        page.getByRole("button", { name: "Resolve action", exact: true }),
      ).toBeEnabled();
      const results = page
        .locator(".gm-entry:visible")
        .filter({ hasText: /HP 50 →/ });
      if (role === "Wizard") {
        await expect(results.filter({ hasText: "HP 50 → 47" })).toHaveCount(2);
      } else {
        await expect(results).toHaveCount(1);
        await expect(results).not.toContainText("· nonlethal");
      }
      await click("Resolve action");
      await expect(
        page.getByRole("button", { name: "Undo · Resolve action" }),
      ).toBeEnabled();
      await click("Undo · Resolve action");
      await expect(
        page.getByRole("button", { name: "Resolve action", exact: true }),
      ).toBeEnabled();
    },
  );
test("GM-only NPC alignment follows the saved card into initiative", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "alignment-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC name").fill("Lockkeeper");
  await page.getByText(/NPC alignment · Unassigned/).click();
  await click("Lawful Neutral");
  await capture("alignment-gm");
  await click("Create NPC");
  await expect(page.getByLabel("Saved NPCs")).toContainText("Lawful Neutral");
  await reload(page);
  await click("Encounters");
  await click("NPCs");
  await page.getByText("Lockkeeper · Combat card").click();
  await expect(page.getByText(/Apply the same standard/)).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  await page.getByText("Combat cards and GM rulings").click();
  await page
    .getByLabel("Inspect participant")
    .selectOption({ label: "Lockkeeper" });
  await expect(page.getByLabel("Private tactics")).toHaveValue(
    /Lawful Neutral/,
  );
});

test("A GM can add an editable creature ability, deploy an NPC companion and undo removal", async ({
  page,
}, info) => {
  const { click } = controls(page);
  await host(page, "abilities-" + info.project.name);
  await click("NPCs");
  await page.getByLabel("NPC name").fill("Keeper");
  await click("Customize card");
  await page.getByText("Opening turn, attacks and abilities").click();
  await click("Add Grab");
  await page.getByText("4. Grab", { exact: true }).click();
  await expect(page.getByLabel("Applied condition").last()).toHaveValue(
    "Grabbed",
  );
  await click("Create NPC");
  await expect(page.getByText(/1 opponent\b/)).toBeVisible();
  await page.getByLabel("NPC name").fill("Wolf");
  await click("Create NPC");
  await expect(page.getByText(/2 opponents/)).toBeVisible();
  await click("Review encounter");
  await page.getByText("Deployment for Wolf").click();
  const wolf = page
    .locator("details")
    .filter({ has: page.getByText("Deployment for Wolf", { exact: true }) })
    .last();
  await wolf
    .getByLabel("Minion controller")
    .selectOption({ label: "Keeper · NPC" });
  await wolf.getByRole("button", { name: "Save deployment" }).click();
  await expect(
    page.getByRole("button", { name: "Undo · Update Wolf" }),
  ).toBeEnabled();
  await click("NPCs");
  await click("Remove NPC");
  await click("Confirm removal of Wolf");
  await expect(page.getByLabel("Saved NPCs")).not.toContainText("Wolf");
  await click("Undo · Remove Wolf");
  await expect(page.getByLabel("Saved NPCs")).toContainText("Wolf");
});

async function casterTurn(
  page: Page,
  project: string,
  role: "Magus" | "Oracle",
) {
  const { click } = controls(page);
  await host(page, role + "-" + project);
  await click("NPCs");
  await page.getByLabel("Build with PC rules").check();
  await page
    .getByRole("combobox", { name: "NPC class", exact: true })
    .selectOption(role);
  if (role === "Oracle")
    await page.getByLabel("NPC path").selectOption("Tempest");
  await click("Create NPC");
  await expect(page.getByText(/1 opponent\b/)).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  for (const [name, score] of [
    [role, "18"],
    ["Ivy", "14"],
  ]) {
    await page.getByLabel("Initiative total for " + name).fill(score);
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await click("Take actions");
  const actions = page.getByRole("combobox", {
    name: "Combat action",
    exact: true,
  });
  return { actions, click };
}
test("A Tempest Oracle can enter the sonic roll for Thunderstrike and keep it after reload", async ({
  page,
}, info) => {
  const { actions, click } = await casterTurn(
    page,
    info.project.name,
    "Oracle",
  );
  await actions.selectOption({
    label: "Thunderstrike · Rank 1 · 2 actions · 4 left",
  });
  const part = page.getByLabel("Additional sonic formula or total");
  await expect(part).toHaveValue("1d4");
  await part.fill("3");
  await page.getByLabel("d20 (blank to roll)", { exact: true }).fill("1");
  await page.getByLabel("Rolled amount (optional)").fill("6");
  await click("Declare action");
  const sonic = page.getByText(/^3 = 3 sonic\s*$/);
  await expect(sonic).toBeVisible();
  await reload(page);
  await click("Encounters");
  await expect(sonic).toBeVisible();
  await click("Resolve action");
});
test("A Magus can link a cantrip and keep the Spellstrike rolls after reload", async ({
  page,
}, info) => {
  const { actions, click } = await casterTurn(page, info.project.name, "Magus");
  await actions.selectOption({ label: "Spellstrike · 2 actions" });
  await page.getByLabel("Activity weapon").selectOption({ label: "Longsword" });
  await page
    .getByLabel("Spell to expend")
    .selectOption({ label: "Telekinetic Projectile · Cantrip 3" });
  await page.getByLabel("d20 (blank to roll)", { exact: true }).fill("10");
  await page.getByLabel("Rolled amount (optional)").fill("4");
  await click("Declare action");
  await expect(
    page.getByRole("button", { name: "Resolve action", exact: true }),
  ).toBeEnabled();
  const roll = page.getByText(/^4d6 = \d+ bludgeoning\s*$/);
  const saved = await roll.innerText();
  await reload(page);
  await click("Encounters");
  await expect(roll).toHaveText(saved);
  await click("Resolve action");
  await expect(page.getByText(/2 prior attacks/)).toBeVisible();
});

test("Driftbell distinguishes two-player budgets and stores a corrected XP ruling", async ({
  page,
}, info) => {
  const { click } = controls(page);
  await host(page, "Drift-" + info.project.name);
  await page.getByLabel("Guest name").fill("Tamsin");
  await click("Add guest");
  await click("NPCs");
  await page.getByLabel("NPC role").selectOption("Simple creature");
  await page.getByLabel("NPC level").selectOption("3");
  await page.getByLabel("NPC name").fill("Salt crab");
  await click("Create NPC");
  await click("Review encounter");
  await click("Set initiative");
  for (const name of ["Ivy", "Tamsin", "Salt crab"]) {
    await page
      .getByLabel("Initiative total for " + name)
      .fill(name === "Tamsin" ? "16" : "10");
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await click("Review outcome");
  await page.getByLabel("Overcome · Salt crab").check();
  await expect(page.getByText(/share the same budget/)).toBeVisible();
  await click("Trivial · 0 XP");
  await expect(
    page.getByLabel("XP per character", { exact: true }),
  ).toHaveValue("0");
  await page.getByLabel("XP per character", { exact: true }).fill("40");
  await click("Finish encounter");
  await page.getByText("Correct award", { exact: true }).click();
  await page.getByLabel("Revised base XP").fill("30");
  await page.getByLabel("Reason for correction").fill("Ferry rescue");
  await click("Save correction");
  await expect(page.getByText(/40 XP · Ferry rescue/)).toBeVisible();
  await reload(page);
  await click("Encounters");
  await click("History");
  await expect(page.getByText(/Victory · 30 XP per character/)).toBeVisible();
  await expect(page.getByText(/Ivy · 30 XP/)).toBeVisible();
});

test("Salt Ledger keeps a long routine and omits absent hazard defenses", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Winch-" + info.project.name);
  for (const [index, name] of ["Edda", "Tavi"].entries()) {
    await page.getByLabel("Guest name").fill(name);
    await click("Add guest");
    await expect(
      page.getByText("Plan · " + (index + 2) + " PCs"),
    ).toBeVisible();
  }
  await click("Review encounter");
  await page.getByText("Add a hazard", { exact: true }).click();
  await page.getByLabel("Hazard name").fill("Winch");
  await page.getByLabel("Hazard level").fill("4");
  await page.getByLabel("Hazard type").selectOption("complex");
  const routine =
    "Lower deck entry releases brake. Stealth +5. Sweep marked lane on trigger and each turn, basic Reflex 16 vs 1d6 bludgeoning. Drop one mark per turn. At third mark book washes out.";
  const field = page.getByLabel("Trigger or routine");
  await field.fill(routine);
  await expect(field).toHaveValue(routine);
  await expect(page.getByText("321 characters left")).toBeVisible();
  await capture("hazard-routine");
  await click("Add hazard");
  await expect(page.getByText("Edit hazard · Winch")).toBeVisible();
  await reload(page);
  await click("Encounters");
  await click("Deployment");
  await page.getByText("Edit hazard · Winch").click();
  await expect(page.getByLabel("Trigger or routine").first()).toHaveValue(
    routine,
  );
  await click("Set initiative");
  for (const [name, total] of [
    ["Ivy", "10"],
    ["Edda", "18"],
    ["Tavi", "15"],
    ["Winch", "20"],
  ]) {
    await page.getByLabel("Initiative total for " + name).fill(total);
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await expect(
    page.getByText(/Hazard routine.*book washes out/).first(),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Winch · 1/1 HP");
  await expect(page.locator("body")).toContainText("AC not listed");
  await capture("winch-defenses");
  await click("Review outcome");
  await page.getByLabel("Overcome · Winch").check();
  const xp = page.getByLabel("XP per character", { exact: true });
  await expect(xp).toHaveValue("0");
  await click("Use 30 XP from the hazard table");
  await expect(xp).toHaveValue("30");
  await capture("hazard-award");
});

test("Salt Ledger distinguishes initiative from play and preserves unknown HP through History", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Private-" + info.project.name);
  await click("Review encounter");
  await click("Set initiative");
  await expect(
    page.getByText("Collecting initiative", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("No PCs present");
  await expect(page.locator("body")).not.toContainText("Combat · R1");
  await capture("initiative-collection");
  await page.getByLabel("Initiative total for Ivy").fill("18");
  await click("Save initiative for Ivy");
  await click("Begin initiative");
  await click("Table");
  await page.getByText("Shared story items", { exact: true }).click();
  await page.getByLabel("Items and holders").fill("Edda holds the key");
  await click("Save shared items");
  await expect(
    page.locator("p").filter({ hasText: "Edda holds the key" }),
  ).toBeVisible();
  await page.getByLabel("Public announcement").fill("Two drops left");
  await expect(page.getByLabel("Only this encounter")).toBeChecked();
  await click("Announce to table");
  await expect(page.getByText("Two drops left")).toBeVisible();
  await capture("shared-items");
  await click("History");
  await expect(page.getByText("HP unverified", { exact: true })).toBeVisible();
  await click("Finish encounter");
  await expect(page.getByText(/Ivy .*HP unverified/)).toBeVisible();
  await capture("private-hp-history");
  await click("Table");
  await expect(page.getByText("Two drops left")).toHaveCount(0);
  await expect(
    page.locator("p").filter({ hasText: "Edda holds the key" }),
  ).toBeVisible();
});

test("Salt Ledger flags duplicate guest names with seat labels", async ({
  page,
}, info) => {
  const { click, capture } = controls(page);
  await host(page, "Names-" + info.project.name);
  await page.getByLabel("Guest name").fill("ivy");
  await click("Add guest");
  await expect(page.getByText(/Duplicate character name/)).toContainText(
    /Seat 1.*Seat 2/,
  );
  await capture("duplicate-name");
});

test("A GM ruling is private, reversible and works before initiative", async ({
  page,
}, info) => {
  const { click, dialog, capture } = controls(page);
  await host(page, "Ruling-" + info.project.name);
  await click("GM ruling");
  await dialog
    .getByLabel("Private ruling")
    .fill("The ferryman owes them a crossing");
  await click("Save ruling");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Encounters");
  await click("GM ruling");
  await expect(dialog.getByText(/ferryman owes/)).toBeVisible();
  await click("Close ruling");
  await click("Undo · GM ruling");
  await click("Deployment");
  await click("Set initiative");
  await click("Review outcome");
  await click("Finish without initiative");
  await capture("before-initiative");
  await click("Finish encounter");
  await expect(page.getByText(/Before initiative/).first()).toBeVisible();
});

test("The GM can spare a target in the pending preview or replace the whole action", async ({
  page,
}, info) => {
  const { click, dialog, capture } = controls(page);
  await host(page, "Mercy-" + info.project.name);
  await click("NPCs");
  await click("Create NPC");
  await click("Review encounter");
  await click("Set initiative");
  for (const [name, total] of [
    ["Ivy", "21"],
    ["Guard", "9"],
  ]) {
    await page.getByLabel("Initiative total for " + name).fill(total);
    await click("Save initiative for " + name);
  }
  await click("Begin initiative");
  await click("Take actions");
  await page.getByLabel("Attack modifier", { exact: true }).fill("30");
  await page.getByLabel("d20 (blank to roll)", { exact: true }).fill("19");
  await page.getByLabel("Damage formula", { exact: true }).fill("200");
  const distance = page.getByLabel("Target distance (ft)", { exact: true });
  await distance.fill("50");
  await click("Declare action");
  await expect(page.getByRole("alert")).toContainText("Beyond reach");
  await click("Make a GM ruling");
  await dialog.getByLabel("Move to").fill("Across the gap");
  await dialog.getByLabel("Actions left").fill("4");
  await capture("gm-ruling");
  const visibleSave = () =>
    dialog.getByRole("button", { name: "Save ruling" }).evaluate((el) => {
      const bounds = el.getBoundingClientRect();
      return (
        bounds.bottom <= el.closest("dialog")!.getBoundingClientRect().bottom
      );
    });
  expect(await visibleSave()).toBeTruthy();
  await click("Save ruling");
  await expect(page.getByText(/4 actions · 0 attacks/)).toBeVisible();
  await expect(
    page.getByText(/Across the gap · 0 prior attacks/),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(distance).toHaveValue("50");
  await distance.fill("5");
  await click("Declare action");
  await click("No effect");
  await expect(
    page.getByText("GM ruling · No effect", { exact: true }),
  ).toBeVisible();
  await click("Restore result");
  await click("Leave at 1 HP");
  await expect(page.getByText(/HP [0-9]+ → 1$/)).toBeVisible();
  await reload(page);
  await click("Encounters");
  await expect(page.getByText(/HP [0-9]+ → 1$/)).toBeVisible();
  await capture("gm-mercy");
  await click("Make a GM ruling");
  await expect(
    dialog.getByRole("button", { name: "Save ruling" }),
  ).toBeDisabled();
  await dialog.getByLabel(/Replace .* entirely/).check();
  await dialog.getByLabel(/Set HP/).fill("5");
  await click("Save ruling");
  await expect(page.getByText(/Guard · 5\//).first()).toBeVisible();
  await click("Undo · GM ruling");
  await click("Resolve action");
  await expect(page.getByText(/Guard · 1\//).first()).toBeVisible();
});

test("A failed chase can advance at a cost in one GM ruling", async ({
  page,
}, info) => {
  const { click, dialog, capture } = controls(page);
  await host(page, "Bridge-" + info.project.name);
  await click("Challenges");
  await page
    .getByRole("combobox", { name: "Activity", exact: true })
    .selectOption("Chase");
  const setup = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Start challenge" }) });
  await setup.locator("[name=name]").fill("Rope bridge");
  await setup.locator("[name=goal]").fill("4");
  await click("Start challenge");
  await click("Make a GM ruling");
  await dialog.getByLabel("Private ruling").fill("The party abandons its gear");
  await dialog.getByLabel(/Pass obstacle/).check();
  await capture("gm-chase");
  await click("Save ruling");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText("Rope bridge · Obstacle 2 · 0 / 4 CP", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Passed obstacle 1 at 0\/4.*abandons its gear/),
  ).toBeVisible();
  await click("Undo · GM ruling");
  await expect(
    page.getByText("Rope bridge · Obstacle 1 · 0 / 4 CP", { exact: true }),
  ).toBeVisible();
});

test("Lantern Court preserves a swap through reload, initiative and the first turn", async ({
  page,
}, info) => {
  const { click, dialog, capture } = controls(page);
  await host(page, "Swap-" + info.project.name);
  await page.getByLabel("Guest name").fill("Finch");
  await click("Add guest");
  await click("NPCs");
  await click("Create NPC");
  await click("Review encounter");
  await click("Set initiative");
  for (const [name, total] of [
    ["Ivy", "10"],
    ["Guard", "20"],
    ["Finch", "26"],
  ]) {
    await page.getByLabel("Initiative total for " + name).fill(total);
    await click("Save initiative for " + name);
  }
  await click("GM ruling");
  await dialog
    .getByRole("combobox", { name: "Participant", exact: true })
    .selectOption({ label: "Ivy" });
  await dialog
    .getByLabel("Initiative order")
    .selectOption({ label: "Swap with Finch" }, { timeout: 2500 });
  await capture("swap-initiative");
  await click("Save ruling");
  await expect(dialog).toBeHidden();
  await reload(page);
  await click("Encounters");
  await expect(page.getByLabel("Initiative total for Ivy")).toHaveValue("10");
  await expect(page.getByLabel("Initiative total for Finch")).toHaveValue("26");
  await click("Begin initiative");
  await expect(page.getByText(/Ivy · Round 1/)).toBeVisible();
  await expect(page.getByText("Next · Guard")).toBeVisible();
  await capture("ruling-first-turn");
});
test("Named encounters keep independent lineups and let the GM group, check and drag combatants into initiative", async ({
  page,
}, info) => {
  const { click, button, capture } = controls(page);
  await page.context().clearCookies();
  await page.goto("/#gm/encounters");
  await click("Create account");
  await page.getByLabel("Username").fill("Roster-" + info.project.name);
  await page.getByLabel("Password").fill("isolated GM account");
  await click("Create account");
  await page.getByLabel("Campaign name").fill("The pass");
  await click("Create campaign");
  const book = page.getByRole("region", { name: "Campaign encounters" });
  const roster = page.getByRole("region", { name: "NPCs and creatures" });
  const combatants = page.getByRole("region", {
    name: "Combatants",
    exact: true,
  });
  const name = page.getByLabel("Encounter name", { exact: true });
  const save = async (value: string) => {
    await name.fill(value);
    await click("Save encounter");
    await expect(name).toBeHidden();
  };
  await expect(book).toContainText("0 encounters");
  await click("Create encounter");
  await save("West bridge");
  await click("Create or edit NPCs");
  await page.getByLabel("NPC name").fill("Guard");
  await page.getByLabel("Quantity").fill("2");
  await click("Create 2 NPCs");
  await expect(page.getByText(/Plan · .*2 opponents/)).toBeVisible();
  await click("Encounter list");
  const guard = roster.getByRole("article", { name: "Guard 1" });
  await expect(guard).toContainText("AC ");
  await expect(guard).toContainText("HP ");
  await click("Roll Guard 1 · Perception");
  await expect(roster.getByRole("status")).toContainText(
    /Guard 1.*Perception.*d20/,
  );
  await page.getByLabel("Select Guard 1").check();
  await page.getByLabel("Select Guard 2").check();
  await page.getByLabel("Group name").fill("Watch");
  await click("Group selected");
  await expect(button("Ungroup Watch")).toBeVisible();
  await click("Create encounter");
  await save("East bridge");
  await expect(roster.getByRole("status")).toHaveCount(0);
  await expect(book).toContainText("2 encounters");
  await expect(guard).toHaveCount(0);
  await page.getByLabel("From NPC library").selectOption({ index: 0 });
  await click("Add to encounter");
  await expect(roster.getByRole("article")).toHaveCount(1);
  await click("Duplicate encounter");
  await save("Night watch");
  await expect(book).toContainText("3 encounters");
  await click("Rename encounter");
  await save("Third watch");
  await expect(book).toContainText("Third watch");
  await click("Delete encounter");
  await click("Confirm deletion");
  await expect(book).toContainText("2 encounters");
  await click("Open West bridge");
  await expect(button("Ungroup Watch")).toBeVisible();
  await reload(page);
  await expect(roster.getByRole("status")).toContainText(
    /Guard 1.*Perception.*d20/,
  );
  await expect(
    book.getByRole("listitem").filter({ hasText: "West bridge" }),
  ).toContainText(/Guard 1.*Guard 2/);
  await capture("encounter-list");
  await click("Combat");
  await click("Add Watch group to combat");
  await expect(combatants).toContainText("Combatants · 2");
  await click("Encounter list");
  await expect(combatants).toContainText("Combatants · 2");
  await click("Clear");
  if (info.project.name === "desktop") {
    await button("Add Guard 1 to combat").dragTo(combatants);
  } else {
    await click("Add Guard 1 to combat");
  }
  await expect(combatants).toContainText("Combatants · 1");
  await expect(combatants).not.toContainText("Guard 2");
  await click("Start initiative");
  await click("Roll NPCs");
  await expect(page.getByLabel("Initiative total for Guard 1")).not.toHaveValue(
    "",
  );
  await expect(page.getByLabel("Initiative total for Guard 2")).toHaveCount(0);
  await click("Begin initiative");
  await expect(button("Take actions")).toBeVisible();
  await click("Encounter list");
  await expect(button("Open East bridge")).toBeDisabled();
  await click("Resume combat");
  await expect(button("Take actions")).toBeVisible();
});

test("Changing location keeps the same fight", async ({
  page,
  baseURL,
}, info) => {
  page.setDefaultTimeout(6500);
  await page.context().clearCookies();
  const headers: Record<string, string> = { Origin: baseURL! };
  const post = async (path: string, data: object) => {
    const res = await page.request.post("/v1/" + path, { headers, data });
    expect(res.ok(), await res.text()).toBeTruthy();
    return res.json();
  };
  headers["X-Tallycloak-Player"] = (
    await post("register", {
      username: "BankCombat" + info.project.name,
      password: "isolated fight account",
    })
  ).user.id;
  const {
    managed: [{ id }],
  } = await post("campaign", { action: "create", name: "Shifts", level: 5 });
  const maps = (action: string, op: object = {}) =>
    post("maps", { action, id, ...op });
  const session = (action: string, op: object = {}) =>
    post("gm-session", { action, id, ...op });
  const b = bank();
  b.state.slots[0].reserve = false;
  const {
    maps: [map],
  } = await maps("save", { revision: 0, plan: b.location.run.plan });
  let revision = 0;
  let currentPlan = b.state;
  const locations: { id: string }[] = [];
  for (const i of [0, 2]) {
    const location = await maps("createInstance", {
      map: map.id,
      revision: 1,
      name: i ? "West" : "East",
    });
    locations.push(location);
    const plan = b.shifts[i];
    const state = selectEncounter(currentPlan, plan);
    revision = (
      await session("save", { state, revision, reason: "Open shift" })
    ).revision;
    const setup = b.setup(i);
    setup.instance = location.id;
    setup.placements = setup.placements.filter((p) => p.kind !== "seat");
    const saved = await session("saveSetup", { setup, revision, plan });
    currentPlan = saved.state;
    revision = saved.revision;
    const request = {
      requestId: crypto.randomUUID(),
      instance: location.id,
      instanceRevision: 1,
      visit: 0,
      gmRevision: revision,
      command: { plan, action: "start" },
    };
    const { review } = await maps("previewTransition", request);
    await maps("confirmTransition", { ...request, review });
  }
  const show = async (i: number) => {
    const data = await maps("library"),
      instance = locations[i].id;
    await maps("showInstance", {
      instance,
      visit: data.visit,
      revision: data.locations.find((l: { id: string }) => l.id === instance)
        .revision,
    });
  };
  await show(1);
  await page.goto("/#gm");
  const { click, button } = controls(page);
  await click("Encounters");
  await click("Add one to combat");
  await click("Start initiative");
  await click("Roll NPCs");
  await click("Begin initiative");
  await expect(button("Take actions")).toBeVisible();
  const before = (await session("read")).state.battle;
  await show(0);
  await click("Encounter list");
  await expect(
    page.getByRole("button", { name: "Resume combat" }),
  ).toBeVisible();
  await click("Deployment");
  await expect(button("Add two to combat")).toBeVisible();
  await expect(button("Add guard to combat")).toHaveCount(0);
  await click("Add two to combat");
  await click("Confirm reinforcements");
  await expect(button("Take actions")).toBeVisible();
  const { state } = await session("read");
  expect(state.battle.order).toEqual(before.order);
  expect(state.battleSource.instance).toBe(locations[1].id);
  expect(state.battle.fighters.map((f: { id: string }) => f.id)).toEqual([
    "one",
    "two",
  ]);
});
