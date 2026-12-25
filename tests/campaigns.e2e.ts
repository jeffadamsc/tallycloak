import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";

async function register(page: Page, name: string) {
  const { click } = controls(page);
  await click("Create account");
  await page.getByLabel("Username").fill(name);
  await page.getByLabel("Password").fill("campaign test password");
  await click("Create account");
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
}

async function createCampaign(page: Page, level: number) {
  const { click } = controls(page);
  await click("GM mode");
  await page.getByLabel("Campaign name").fill("Salt & Shadow");
  await page.getByLabel("Starting level").fill(String(level));
  await click("Create campaign");
  await expect(
    page.getByRole("heading", { name: "Salt & Shadow" }),
  ).toBeVisible();
}

async function createCharacter(page: Page, level: number) {
  const { click, dialog } = controls(page);
  await click("Build at level " + level);
  await expect(dialog.getByLabel("Starting level")).toHaveValue(String(level));
  await dialog.getByLabel("Character name").fill("Aster");
  await click("Review build");
  await click("Confirm & create");
  await expect(dialog).toBeHidden();
  const select = page.getByLabel("Campaign character");
  await select.selectOption({ index: 1 });
  await click("Save character");
  await expect(controls(page).button("Open character")).toBeVisible();
}

test("An optional solo campaign works with one account and leaves the sheet's own campaign tools available", async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { click, capture, button, dialog } = controls(page);
  await register(page, "Solo-" + info.project.name);
  await createCampaign(page, 0);
  await click("Play in this campaign");
  await createCharacter(page, 0);
  await reload(page);
  await expect(button("Open character")).toBeVisible();
  await capture("solo-campaign");
  await click("Open character");
  await expect(button("Aster")).toBeVisible();
  await click("Activities");
  await expect(
    dialog.getByRole("combobox", { name: "Activity", exact: true }),
  ).toBeVisible();
  await click("Close");
  await click("Campaigns");
  await click("GM mode");
  await click("Edit campaign");
  await page.getByLabel("Starting level").fill("4");
  await click("Save campaign");
  await expect(page.getByText("Starting level 4")).toBeVisible();
  await click("Player mode");
  await expect(button("Open character")).toBeVisible();
  await click("Build at level 4");
  await expect(dialog.getByLabel("Starting level")).toHaveValue("4");
  await click("Close");
  await click("Back to characters");
  await expect(button("Aster")).toBeVisible();
  await click("Settings");
  await click("GM mode");
  await click("New campaign");
  await page.getByLabel("Campaign name").fill("Second journey");
  await click("Create campaign");
  const switcher = page.getByLabel("Manage campaign");
  await expect(switcher).toBeVisible();
  await switcher.selectOption({ label: "Salt & Shadow" });
  await expect(page.getByText(/Aster.*Level 0/)).toBeVisible();
  await capture("multiple-campaigns");
});

test("A link survives registration, the GM approves a player and removal preserves the private sheet", async ({
  page,
  browser,
  baseURL,
}, info) => {
  const gm = await browser.newPage({ viewport: page.viewportSize() });
  try {
    await gm.goto(baseURL!);
    await register(gm, "Guide-" + info.project.name);
    await createCampaign(gm, 2);
    const host = controls(gm);
    const link = gm.getByLabel("Invite link");
    const url = await link.inputValue();
    expect(url).toContain(baseURL + "/#invite=");
    await page.context().clearCookies();
    await page.goto(url);
    await expect(page.getByText(/campaign invitation/i)).toBeVisible();
    const player = "Pilot-" + info.project.name;
    await register(page, player);
    const { click, button, capture } = controls(page);
    await expect(
      page.getByRole("heading", { name: "Salt & Shadow" }),
    ).toBeVisible();
    await capture("invite");
    await click("Request to join");
    await expect(page.getByText(/Waiting for GM approval/)).toBeVisible();
    await expect(host.button("Refresh players")).toBeVisible();
    await expect(gm.getByText(player)).toBeVisible({ timeout: 10000 });
    await host.click("Add player");
    await expect(host.button("Remove player")).toBeVisible();
    await click("Refresh");
    await createCharacter(page, 2);
    await host.click("Refresh players");
    await expect(gm.getByText(/Aster.*Level 2/)).toBeVisible();
    await host.capture("gm-campaign");
    await host.click("Remove player");
    await host.click("Confirm removal");
    await expect(gm.getByText(player)).toHaveCount(0);
    await click("Refresh");
    await expect(button("Open character")).toHaveCount(0);
    await click("Back to characters");
    await expect(button("Aster")).toBeVisible();
    await host.click("Replace link");
    await host.click("Confirm replacement");
    await expect(link).not.toHaveValue(url);
    await page.goto(url);
    await expect(page.getByRole("alert")).toContainText("invalid");
  } finally {
    await gm.close();
  }
});

test("Google sign-in returns to a private invitation and clears the callback before reload", async ({
  page,
  baseURL,
}) => {
  await page.context().clearCookies();
  const { user } = await (
    await page.request.post("/v1/register", {
      headers: { Origin: baseURL! },
      data: {
        username: "Host-" + test.info().project.name,
        password: "isolated test host",
      },
    })
  ).json();
  const {
    managed: [campaign],
  } = await (
    await page.request.post("/v1/campaign", {
      headers: { Origin: baseURL!, "X-Tallycloak-Player": user.id },
      data: { action: "create", name: "Icefall", level: 1 },
    })
  ).json();
  await page.context().clearCookies();
  await page.route("**/v1/session", async (route) => {
    const session = await (await route.fetch()).json();
    await route.fulfill({ json: { ...session, google: true } });
  });
  await page.route("**/v1/google", async (route) => {
    const next = await page.request.post("/v1/register", {
      headers: { Origin: baseURL! },
      data: {
        username: "Return-" + test.info().project.name,
        password: "test account password",
      },
    });
    expect(next.ok()).toBe(true);
    await route.fulfill({
      status: 303,
      headers: { location: "/?auth=google" },
    });
  });
  const link = baseURL + "/#invite=" + campaign.invite;
  await page.goto(link);
  await page.getByRole("link", { name: "Continue with Google" }).click();
  await expect(controls(page).button("Request to join")).toBeVisible();
  await expect(page).toHaveURL(link);
  await reload(page);
  await expect(controls(page).button("Request to join")).toBeVisible();
  await controls(page).click("Cancel");
  await expect(controls(page).button("Create character")).toBeVisible();
  expect(
    (await (await page.request.get("/v1/campaigns")).json()).joined,
  ).toEqual([]);
});

test("A single account can use its own selected character in a shared turn order with opt-in defenses", async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { click, button } = controls(page);
  await register(page, "Lone-" + info.project.name);
  await createCampaign(page, 1);
  await click("Play in this campaign");
  await createCharacter(page, 1);
  await click("View encounter");
  await expect(
    page.getByText(/Wait for the GM to start initiative/),
  ).toBeVisible();
  await page.getByLabel("Physical initiative total").fill("18");
  await click("Send initiative");
  await expect(
    page.getByText(/Perception initiative · 18 .*sent before initiative/i),
  ).toBeVisible();
  await click("Share combat stats");
  await expect(button("Stop sharing combat stats")).toBeVisible();
  await click("GM mode");
  await click("Encounters");
  await click("Party");
  await expect(
    page.getByText("Sharing combat stats", { exact: true }),
  ).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  await page.getByLabel("Initiative total for Aster").fill("18");
  await click("Save initiative for Aster");
  await click("Begin initiative");
  await click("Take actions");
  await click("Table");
  await expect(
    page.getByText(/Sent before initiative.*enter this total manually/i),
  ).toBeVisible();
  await click("Mark reviewed");
  await page.getByLabel("Public announcement").fill("Aster can act");
  await click("Announce to table");
  await expect(page.getByText("Aster can act", { exact: true })).toBeVisible();
  await click("Player mode");
  // The inbox and displayed turn poll separately. A response for a different
  // revision must not let either form submit against an unseen turn.
  let staleInbox = true;
  await page.route("**/v1/table", async (route) => {
    if (!staleInbox || route.request().postDataJSON().action !== "playerRead")
      return route.continue();
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), stamp: "0".repeat(64) },
    });
  });
  await click("View encounter");
  await expect(
    page.getByText("Aster · Current turn", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Aster can act", { exact: true })).toBeVisible();
  await expect(button("Send initiative")).toBeDisabled();
  await expect(button("Send decision")).toBeDisabled();
  staleInbox = false;
  await click("Refresh inbox");
  await expect(button("Send initiative")).toBeEnabled();
  await expect(button("Send decision")).toBeEnabled();
  await click("Stop sharing combat stats");
  await expect(button("Share combat stats")).toBeVisible();
  await click("Open character");
  await expect(button("Aster")).toBeVisible();
});

test("A stale initiative draft survives a manual GM entry and the public order follows GM visibility", async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { click, button, capture } = controls(page);
  await register(page, "Order-" + info.project.name);
  await createCampaign(page, 1);
  await click("Play in this campaign");
  await createCharacter(page, 1);
  const gm = await page.context().newPage();
  try {
    await gm.goto("/#gm");
    const host = controls(gm);
    await host.click("Encounters");
    await host.click("NPCs");
    await gm.getByLabel("NPC name").fill("Harbor crab");
    await host.click("Create NPC");
    await expect(gm.getByText(/1 opponent\b/)).toBeVisible();
    await host.click("Review encounter");
    await host.click("Set initiative");
    await gm.getByLabel("Initiative total for Harbor crab").fill("10");
    await host.click("Save initiative for Harbor crab");
    await expect(
      host.button("Undo · Save initiative for Harbor crab"),
    ).toBeEnabled();
    await click("View encounter");
    await expect(
      page.getByText("Collecting initiative", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Round 1", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Harbor crab")).toHaveCount(0);
    const total = page.getByLabel("Physical initiative total");
    await total.fill("16");
    // Save via the GM screen after Submit leaves the player screen. This
    // exercises a real stale revision, independent of polling intervals.
    let race = true;
    await page.route("**/v1/table", async (route) => {
      if (race && route.request().postDataJSON().action === "decide") {
        race = false;
        await gm.getByLabel("Initiative total for Aster").fill("16");
        await host.click("Save initiative for Aster");
        await expect(host.button("Begin initiative")).toBeEnabled();
      }
      await route.continue();
    });
    const conflict = page.waitForResponse(
      (response) =>
        response.url().endsWith("/v1/table") && response.status() === 409,
    );
    await click("Send initiative");
    await conflict;
    await expect(button("Use updated table")).toBeVisible();
    await expect(button("Send initiative")).toBeDisabled();
    await expect(
      page.getByText(/GM recorded your initiative privately/),
    ).toBeVisible();
    await click("Use updated table");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(total).toHaveValue("16");
    await click("Send initiative");
    await expect(
      page.getByText(/You submitted Perception initiative · 16/),
    ).toBeVisible();
    await host.click("Table");
    await expect(
      gm.getByText(/Recorded initiative · Perception 16/),
    ).toBeVisible();
    await expect(host.button("Accept initiative")).toHaveCount(0);
    await host.click("Keep recorded initiative");
    await expect(host.button("Keep recorded initiative")).toHaveCount(0);
    await click("Refresh inbox");
    await expect(
      page.getByText(/Perception initiative · 16 .*reviewed/),
    ).toBeVisible();
    const visibility = gm.getByLabel("Harbor crab visibility");
    await visibility.selectOption("named");
    await visibility
      .locator("xpath=ancestor::form")
      .getByRole("button", { name: "Update visibility" })
      .click();
    await expect(
      host.button("Undo · Update visibility for Harbor crab"),
    ).toBeEnabled();
    await gm.getByRole("button", { name: /^Combat/ }).click();
    await host.click("Begin initiative");
    await expect(page.getByText("Round 1", { exact: true })).toBeVisible({
      timeout: 10000,
    });
    const rows = page
      .getByRole("list", { name: "Public initiative order" })
      .getByRole("listitem");
    await expect(rows).toHaveText(["Aster · Current turn", "Harbor crab"]);
    await capture("player-turn-order");
  } finally {
    await gm.close();
  }
});

test("A connected player sends initiative, reviews an offer and receives an undo correction", async ({
  page,
  browser,
  baseURL,
}, info) => {
  const gm = await browser.newPage({ viewport: page.viewportSize() });
  try {
    await gm.goto(baseURL!);
    await register(gm, "Rolls-" + info.project.name);
    await createCampaign(gm, 2);
    const host = controls(gm);
    const link = await gm.getByLabel("Invite link").inputValue();
    await page.context().clearCookies();
    await page.goto(link);
    await register(page, "Dice-" + info.project.name);
    const { click, capture } = controls(page);
    await click("Request to join");
    await expect(page.getByText(/Waiting for GM approval/)).toBeVisible();
    await host.click("Refresh");
    await host.click("Add player");
    await expect(host.button("Remove player")).toBeVisible();
    await click("Refresh");
    await createCharacter(page, 2);
    await host.click("Encounters");
    await host.click("NPCs");
    await gm.getByLabel("NPC name").fill("Secret sentry");
    await host.click("Create NPC");
    await expect(gm.getByText(/1 opponent\b/)).toBeVisible();
    await host.click("Review encounter");
    await host.click("Set initiative");
    await host.click("Roll NPCs");
    await expect(host.button("Undo · Roll NPCs")).toBeEnabled();
    await host.click("Table");
    await click("View encounter");
    await page.getByLabel("Physical initiative total").fill("22");
    await click("Send initiative");
    await host.click("Accept initiative");
    await expect(
      host.button("Undo · Accept initiative for Aster"),
    ).toBeEnabled();
    await expect(host.button("Accept initiative")).toHaveCount(0);
    await click("Refresh inbox");
    await expect(
      page.getByText(/GM accepted your Perception initiative · 22/),
    ).toBeVisible();
    await gm.getByLabel("Offer type").selectOption("xp");
    await gm.getByLabel("Amount", { exact: true }).fill("40");
    await host.click("Send offer");
    await click("Preview offer");
    await capture("player-offer");
    await click("Confirm offer");
    await expect(page.getByText(/40 XP · confirmed/)).toBeVisible();
    const linkToDisplay = gm.getByRole("link", { name: /Open player display/ });
    const projector = gm.waitForEvent("popup");
    await linkToDisplay.click();
    const screen = await projector;
    try {
      await expect(screen.getByText("Aster", { exact: true })).toBeVisible();
      await expect(screen.getByText("Secret sentry")).toHaveCount(0);
      await expect(screen.getByRole("button")).toHaveCount(0);
    } finally {
      await screen.close();
    }
    await expect(page.getByText("Secret sentry")).toHaveCount(0);
    await host.click("Undo · Accept initiative for Aster");
    await expect(
      gm.getByText("Correction needed", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/The GM undid this decision/)).toBeVisible();
    await expect(page.getByText(/GM accepted your Perception/)).toHaveCount(0);
    await host.click("Mark resolved");
  } finally {
    await gm.close();
  }
});

test("Backstory stays editable on the sheet and only the shared hook appears in GM views", async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { click, dialog, review, confirm, capture } = controls(page);
  await register(page, "Story-" + info.project.name);
  await createCampaign(page, 1);
  await click("Play in this campaign");
  await createCharacter(page, 1);
  await expect(
    page.getByRole("button", { name: "Share combat stats" }),
  ).toBeVisible();
  await click("Open character");
  const hook = "Find <Lena>.\nAsk the ferryman about her dog.";
  const secret = "Pretend to be afraid of water.";
  await click("Backstory");
  const shared = dialog.getByLabel("Backstory for the GM");
  const owner = dialog.getByLabel("Private backstory");
  await shared.fill(hook);
  await owner.fill(secret);
  await capture("character-backstory");
  await review();
  await confirm();
  await reload(page);
  await click("Backstory");
  await expect(shared).toHaveValue(hook);
  await expect(owner).toHaveValue(secret);
  await click("Cancel");
  await click("Campaigns");
  await click("GM mode");
  const notes = page.getByText("Backstory from Aster");
  await notes.click();
  await expect(page.getByText(hook)).toBeVisible();
  await expect(page.locator("body")).not.toContainText(secret);
  await click("Encounters");
  await click("Party");
  await notes.click();
  await expect(page.getByText(hook)).toBeVisible();
  await expect(page.locator("body")).not.toContainText(secret);
  await capture("gm-backstory");
});

test("Table offers appear oldest first and magical healing can follow damage", async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { click, button, capture } = controls(page);
  await register(page, "Heal-" + info.project.name);
  await createCampaign(page, 1);
  await click("Play in this campaign");
  await createCharacter(page, 1);
  await click("GM mode");
  await click("Encounters");
  await click("Table");
  const amount = page.getByLabel("Amount", { exact: true });
  await amount.fill("6");
  await click("Send offer");
  await expect(
    page.locator(".gm-entry").filter({ hasText: "6 damage" }),
  ).toBeVisible();
  await page.getByLabel("Offer type").selectOption("heal");
  await amount.fill("24");
  await page.getByLabel("Magical healing").check();
  await click("Send offer");
  await expect(
    page.locator(".gm-entry").filter({ hasText: "24 healing · magical" }),
  ).toBeVisible();
  await click("Player mode");
  await click("View encounter");
  const offers = page
    .locator(".notice")
    .filter({ has: button("Preview offer") });
  await expect(offers).toHaveText([/6 damage/, /24 healing · magical/]);
  await capture("ordered-offers");
  for (const label of ["6 damage", "24 healing · magical"]) {
    await offers
      .filter({ hasText: label })
      .getByRole("button", { name: "Preview offer" })
      .click();
    await click("Confirm offer");
    await expect(offers.filter({ hasText: label })).toHaveCount(0);
  }
  const adjustment = page.getByLabel(/Initiative adjustment/);
  await adjustment.fill("1");
  const total = page.getByLabel("Physical initiative total");
  await total.fill("18");
  await expect(button("Send initiative")).toBeDisabled();
  await total.clear();
  await click("Send initiative");
  await expect(adjustment).toHaveValue("");
  await expect(
    page.getByText(/Perception initiative .*rolled/).first(),
  ).toBeVisible();
});

test("A lower-level PC can receive a reviewed catch-up XP offer from encounter history", async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { click, capture } = controls(page);
  await register(page, "XP-catchup-" + info.project.name);
  await createCampaign(page, 1);
  await click("Play in this campaign");
  await createCharacter(page, 1);
  await click("GM mode");
  await click("Encounters");
  await click("Party");
  await page.getByLabel("Party level override").fill("2");
  await click("Set party level");
  await expect(page.getByText(/Plan · 1 PC · Party level 2/)).toBeVisible();
  await click("Review encounter");
  await click("Set initiative");
  await page.getByLabel("Initiative total for Aster").fill("18");
  await click("Save initiative for Aster");
  await click("Begin initiative");
  await click("Review outcome");
  await page.getByLabel("XP per character", { exact: true }).fill("40");
  await expect(page.getByText(/Double XP/).locator("..")).toContainText(
    "80 XP",
  );
  await click("Finish encounter");
  await expect(page.getByText(/Aster · 80 XP/)).toBeVisible();
  await click("Table");
  await page.getByLabel("Offer type").selectOption("xp");
  await page.getByLabel("Amount", { exact: true }).fill("40");
  await expect(page.getByText(/differs from the recorded award/)).toBeVisible();
  await page.getByRole("button", { name: /Use 80 XP from/ }).click();
  await expect(page.getByText(/differs from the recorded award/)).toHaveCount(
    0,
  );
  await expect(page.getByLabel("Amount", { exact: true })).toHaveValue("80");
  await capture("gm-catchup");
  await click("Send offer");
  await click("Player mode");
  await click("View encounter");
  await expect(page.getByText(/80 XP/).first()).toBeVisible();
});

test("Salt Ledger keeps stale reaction drafts beside Send until acknowledged", async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { click, button, capture } = controls(page);
  await register(page, "Draft-" + info.project.name);
  await createCampaign(page, 1);
  await click("Play in this campaign");
  await createCharacter(page, 1);
  const gm = await page.context().newPage();
  try {
    await gm.goto("/#gm");
    const host = controls(gm);
    await host.click("Encounters");
    await host.click("Table");
    await click("View encounter");
    await expect(button("Send decision")).toBeEnabled();
    await page.getByLabel("Decision type").selectOption("reaction");
    const details = page.getByLabel("Decision details");
    await details.fill("Aid at the winch");
    await gm.getByLabel("Public announcement").fill("One drop left");
    await host.click("Announce to table");
    const form = details.locator("xpath=ancestor::form");
    await expect(form.getByRole("alert")).toContainText("table changed", {
      timeout: 10000,
    });
    await expect(button("Send decision")).toBeDisabled();
    await click("Use updated table");
    await expect(details).toHaveValue("Aid at the winch");
    await expect(form).toContainText("Unsent");
    await capture("decision-retry");
    await click("Review and send again");
    await expect(form.getByRole("status")).toContainText("Sent to the GM");
    await expect(details).toHaveValue("");
    await host.click("Refresh inbox");
    await expect(gm.getByText(/Reaction · Aid at the winch/)).toHaveCount(1);
  } finally {
    await gm.close();
  }
});

test("Salt Ledger combines private challenges and attendance awards into one explained offer", async ({
  page,
}, info) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { click, capture } = controls(page);
  await register(page, "Awards-" + info.project.name);
  await createCampaign(page, 1);
  await click("Play in this campaign");
  await createCharacter(page, 1);
  await click("GM mode");
  await click("Encounters");
  await click("Challenges");
  await page.getByLabel("NPC name").fill("Secret clerk");
  await page.getByLabel("Goal in points").fill("2");
  await click("Start challenge");
  await page.getByLabel("Challenge action").selectOption("Finish");
  await page.getByLabel("Reviewed XP per character").fill("10");
  await click("Finish challenge");
  await expect(page.getByText(/Finish · 10 XP/)).toBeVisible();
  await click("Deployment");
  await click("Set initiative");
  await page.getByLabel("Initiative total for Aster").fill("18");
  await click("Save initiative for Aster");
  await click("Begin initiative");
  await click("Review outcome");
  await page.getByLabel("XP per character", { exact: true }).fill("60");
  await click("Finish encounter");
  await expect(page.getByText(/Aster · 60 XP/)).toBeVisible();
  await click("Table");
  await page.getByLabel("Offer type").selectOption("xp");
  await page.getByText("Combine XP awards").click();
  await page.getByLabel(/Secret clerk.*10 XP/).check();
  await page.getByLabel(/Encounter.*60 XP/).check();
  await page.getByLabel("XP already accounted for").fill("10");
  await page.getByLabel("XP already accounted for").fill("-1");
  await expect(
    page.getByRole("button", { name: /Use remaining/ }),
  ).toBeDisabled();
  await page.getByLabel("XP already accounted for").fill("0");
  await click("Use remaining 70 XP");
  await page.getByLabel("XP already accounted for").fill("10");
  await expect(page.getByLabel("Amount", { exact: true })).toHaveValue("");
  await click("Use remaining 60 XP");
  await expect(page.getByLabel("Amount", { exact: true })).toHaveValue("60");
  await page.getByLabel("Reason visible to player").fill("Safe passage");
  await capture("combined-awards");
  await click("Send offer");
  await expect(page.getByText(/60 XP · Safe passage/).first()).toBeVisible();
  await click("Player mode");
  await click("View encounter");
  await expect(page.getByText(/60 XP · Safe passage/)).toBeVisible();
  await expect(page.getByText(/Secret clerk/)).toHaveCount(0);
  await click("Preview offer");
  await click("Confirm offer");
  await expect(page.getByText(/Safe passage · confirmed/)).toBeVisible();
  await click("GM mode");
  await click("Encounters");
  await click("Table");
  await page.getByLabel("Offer type").selectOption("xp");
  await expect(page.getByText(/Confirmed 60 XP/)).toBeVisible();
});

test("Lantern Court makes sharing visible and lets a GM review an action directly during combat", async ({
  page,
}, info) => {
  const { click, button, capture } = controls(page);
  await page.context().clearCookies();
  await page.goto("/");
  await register(page, "Ruling-" + info.project.name);
  await createCampaign(page, 1);
  await click("Play in this campaign");
  await createCharacter(page, 1);
  await expect(button("Share combat stats")).toBeVisible();
  await click("Share combat stats");
  await expect(button("Stop sharing combat stats")).toBeVisible();
  await click("GM mode");
  await click("Encounters");
  await click("Review encounter");
  await click("Set initiative");
  await page.getByLabel("Initiative total for Aster").fill("19");
  await click("Save initiative for Aster");
  await click("Begin initiative");
  await click("Take actions");
  await click("Player mode");
  await click("View encounter");
  await page.getByLabel("Decision details").fill("Hold the towline");
  await click("Send decision");
  await expect(
    page.getByText(/Hold the towline · Awaiting GM inbox review/),
  ).toBeVisible();
  await page.getByLabel("Decision type").selectOption("reaction");
  await page.getByLabel("Decision details").fill("Catch the lantern");
  await click("Send decision");
  await expect(
    page.getByText(/Catch the lantern · Awaiting GM inbox review/),
  ).toBeVisible();
  await click("GM mode");
  await click("Encounters");
  await expect(button("Mark reviewed")).toHaveCount(2);
  await capture("inline-review");
  await page
    .locator(".gm-entry")
    .filter({ hasText: "Hold the towline" })
    .getByRole("button", { name: "Mark reviewed" })
    .click();
  await expect(button("Mark reviewed")).toHaveCount(1);
  await expect(page.getByText(/3 actions · 0 attacks/)).toBeVisible();
  await click("Player mode");
  await click("View encounter");
  await expect(page.getByText(/Hold the towline · reviewed/)).toBeVisible();
  await expect(
    page.getByText(/Catch the lantern · Awaiting GM inbox review/),
  ).toBeVisible();
  await click("GM mode");
  await click("Encounters");
  await click("History");
  await expect(
    page.locator(".gm-entry").filter({ hasText: "Catch the lantern" }),
  ).toBeVisible();
  await click("Mark reviewed");
  await expect(button("Mark reviewed")).toHaveCount(0);
  await click("Player mode");
  await click("View encounter");
  await expect(page.getByText(/Catch the lantern · reviewed/)).toBeVisible();
});
test("GM shortcuts keep the selected campaign through maps, encounters, settings and browser history", async ({
  page,
}, info) => {
  const { click, button, capture } = controls(page);
  await page.context().clearCookies();
  await page.goto("/");
  await register(page, "Routes-" + info.project.name);
  await click("Maps");
  await expect(page.getByText(/Only the creator can edit/)).toBeVisible();
  await page.getByLabel("Campaign name").fill("Salt Road");
  await click("Create campaign");
  await expect(button("New map")).toBeVisible();
  await click("New campaign");
  await page.getByLabel("Campaign name").fill("Second game");
  await click("Create campaign");
  const switcher = page.getByLabel("Manage campaign");
  await expect(switcher.locator("option:checked")).toHaveText("Second game");
  await switcher.selectOption({ label: "Salt Road" });
  await expect(switcher.locator("option:checked")).toHaveText("Salt Road");
  await click("Encounters");
  await expect(button("Create encounter")).toBeVisible();
  await expect(page).toHaveURL(/#gm\/encounters\//);
  await reload(page);
  await expect(switcher.locator("option:checked")).toHaveText("Salt Road");
  await click("Campaign settings");
  await expect(page.getByLabel("Invite link")).toBeVisible();
  await page.goBack();
  await expect(button("Create encounter")).toBeVisible();
  await click("Edit campaign");
  await page.getByLabel("Campaign name").fill("Salt Flats");
  await click("Save campaign");
  await expect(switcher.locator("option:checked")).toHaveText("Salt Flats");
  await click("Player mode");
  await expect(page.getByText("No campaigns yet")).toHaveCount(0);
  await capture("managed-campaigns");
  await page.getByRole("link", { name: "Maps for Salt Flats" }).click();
  await expect(button("New map")).toBeVisible();
  await click("Back to characters");
  await click("Encounters");
  await expect(switcher.locator("option:checked")).toHaveText("Salt Flats");
  await page.goto("/#gm/maps/not-owned");
  await expect(
    page.getByRole("heading", { name: "Campaign unavailable" }),
  ).toBeVisible();
  await expect(button("New map")).toHaveCount(0);
  await page.getByRole("link", { name: "My GM campaigns" }).click();
  await expect(switcher.locator("option:checked")).toHaveText("Salt Flats");
});

test("Character sheet shortcuts open each campaign destination in one step", async ({
  page,
}) => {
  const { click, button, capture } = controls(page);
  await page.goto("/");
  await expect(button("Activities")).toBeVisible();
  const main = page.getByRole("navigation", { name: "Main" });
  await expect(main.getByRole("button")).toHaveCount(7);
  for (const destination of await main.getByRole("button").all())
    await expect(destination).toBeInViewport({ ratio: 1 });
  await capture("sheet-navigation");
  for (const [label, hash] of [
    ["Campaigns", "#campaigns"],
    ["GM mode", "#gm"],
    ["Maps", "#gm/maps"],
    ["Encounters", "#gm/encounters"],
  ]) {
    await expect(button(label)).toBeInViewport();
    await click(label);
    await expect(page).toHaveURL(new RegExp(hash + "$"));
    await click("Back to characters");
  }
});

test("Google sign-in restores a direct GM destination on this tab", async ({
  page,
  baseURL,
}, info) => {
  await page.context().clearCookies();
  await page.route("**/v1/session", async (route) => {
    const session = await (await route.fetch()).json();
    await route.fulfill({ json: { ...session, google: true } });
  });
  await page.route("**/v1/google", async (route) => {
    const next = await page.request.post("/v1/register", {
      headers: { Origin: baseURL! },
      data: {
        username: "RouteAuth-" + info.project.name,
        password: "isolated user account",
      },
    });
    expect(next.ok()).toBe(true);
    await route.fulfill({
      status: 303,
      headers: { location: "/?auth=google" },
    });
  });
  await page.goto("/#gm/maps");
  await page.getByRole("link", { name: "Continue with Google" }).click();
  await expect(controls(page).button("Maps")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page).toHaveURL(baseURL + "/#gm/maps");
});
