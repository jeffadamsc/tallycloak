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
  await click("Run encounters");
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
  await click("Run encounters");
  await click("Encounter");
  await expect(page.getByText("Worst overlap 40 XP · Extreme")).toBeVisible();
  await expect(page.getByText("Expected 20 XP · Moderate")).toHaveCount(2);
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
  await click("Run encounters");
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
  await click("Run encounters");
  await click("Start round 2");
  await expect(page.getByText("Partner · Round 2 · 6s")).toBeVisible();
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
    await page.getByLabel("Initiative total for " + name).fill(String(score));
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
  await click("Run encounters");
  await click("Resume encounter");
  await click("Resolve action");
  const order = page.locator(".gm-order");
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
  await click("Run encounters");
  await click("Encounter");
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
  await click("Run encounters");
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
  await click("Run encounters");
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
      await click("Run encounters");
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
  await click("Run encounters");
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
  await click("Run encounters");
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
  await click("Run encounters");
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
  await click("Run encounters");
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
  await click("Run encounters");
  await click("Encounter");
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
