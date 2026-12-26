import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";
import { characterBackup } from "./roster-fixture.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
test("Two quick approvals and selections reach Party, chat, map and the saved sheet", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.slow();
  const gm = await browser.newPage({ baseURL });
  const other = await browser.newPage({ baseURL });
  async function account(p: Page, name: string) {
    await p.context().clearCookies();
    const login = await p.request.post("/v1/register", {
      data: {
        username: name + info.project.name,
        password: "private test account",
      },
      headers: { Origin: baseURL! },
    });
    const { user } = await login.json();
    const headers = { Origin: baseURL!, "X-Tallycloak-Player": user.id };
    return async (path: string, data: object) => {
      const response = await p.request.post("/v1/" + path, { data, headers });
      expect(response.ok()).toBeTruthy();
      return response.json();
    };
  }
  try {
    const host = await account(gm, "Stage");
    const a = await account(page, "Lead");
    const b = await account(other, "Second");
    const {
      managed: [{ id, invite }],
    } = await host("campaign", { action: "create", name: "Wake", level: 5 });
    const save = async (send: typeof a, name: string) => {
      const s = rangerSample();
      s.build.name = name;
      const { key } = await send("validate", { raw: characterBackup(s) });
      return (await send("restore", { key, confirm: true })).id;
    };
    const actor = await save(a, "Sky");
    await save(a, "Rain");
    const friend = await save(b, "Ember");
    await page.goto("/#invite=" + invite);
    const { click, button, capture } = controls(page);
    await click("Request to join");
    await expect(page.getByText(/Waiting for GM approval/)).toBeVisible();
    await b("campaign", { action: "join", invite });
    await gm.goto("/#gm/settings/" + id);
    const approve = gm.getByRole("button", { name: "Add player" });
    await expect(approve).toHaveCount(2);
    await approve.first().click();
    await expect(approve).toHaveCount(1);
    await approve.first().click();
    await expect(approve).toHaveCount(0);
    await expect(page.getByText(/Approved ·/)).toBeVisible({ timeout: 9000 });
    await expect(page.getByText(/Chat available · GM manual/)).toBeVisible();
    await controls(gm).click("Encounters");
    await controls(gm).click("Party");
    await page.getByLabel("Campaign character").selectOption(actor);
    await expect(page.getByText(/Unsaved · Sky/)).toBeVisible();
    await Promise.all([
      click("Save character"),
      b("campaign", { action: "choose", id, actor: friend }),
    ]);
    await expect(button("Open character")).toBeVisible();
    await controls(gm).click("Refresh party");
    await expect(gm.getByText("Ember", { exact: true }).first()).toBeVisible();
    await expect(gm.getByText("Sky", { exact: true }).first()).toBeVisible();
    await reload(page);
    await expect(page.getByText(/Saved for play · Sky/)).toBeVisible();
    await page.getByLabel("Campaign character").selectOption({ index: 1 });
    await expect(page.getByText(/Unsaved · Rain/)).toBeVisible();
    await click("Open chat");
    await expect(page).toHaveURL(baseURL + "/#campaigns/chat/" + id);
    await expect(
      page.getByRole("button", { name: "Ask GM to begin" }),
    ).toBeVisible();
    await gm.goto("/#gm/settings/" + id);
    await controls(gm).click("Open chat");
    await page
      .getByLabel("Invite a reply")
      .selectOption({ label: "Entire table" });
    await page.getByLabel("Speak as Sky").fill("Who needs help?");
    await expect(gm.getByText("Sky is typing…")).toBeVisible({ timeout: 8000 });
    await expect(gm.getByRole("log")).not.toContainText("Who needs help?");
    let lost = false;
    await page.route("**/v1/campaign-room", async (route) => {
      if (lost || route.request().postDataJSON().action !== "post")
        return route.continue();
      await route.fetch();
      lost = true;
      await route.fulfill({
        status: 502,
        body: "<html>Tunnel interrupted</html>",
        contentType: "text/html",
      });
    });
    await click("Send message");
    await expect(page.getByRole("alert")).toContainText(/HTTP 502/);
    await click("Retry delivery");
    const log = page.getByRole("log");
    await expect(log.getByText("Who needs help?")).toHaveCount(1);
    await expect(log).toContainText("Sky → Entire table");
    await expect(gm.getByText("Sky is typing…")).toHaveCount(0);
    await expect(gm.getByRole("log")).toContainText("Who needs help?");
    await host("campaign-room", {
      id,
      action: "status",
      as: "gm",
      status: "generating",
    });
    await expect(page.getByText("GM is typing…")).toBeVisible({
      timeout: 8000,
    });
    await host("campaign-room", {
      id,
      action: "status",
      as: "gm",
      status: "manual handoff",
    });
    await click("Retry GM reply");
    await expect(log.getByText("Who needs help?")).toHaveCount(1);
    await host("campaign-room", {
      id,
      action: "status",
      as: "gm",
      status: "ready",
    });
    await gm.getByText("Direct scene or request a check").click();
    await gm.getByLabel("Request a check").check();
    await gm.getByLabel("Who rolls").selectOption({ label: "Sky" });
    await gm.getByLabel("Requested skill").fill("Arcana");
    await gm.getByLabel("Intent").fill("Identify a mark");
    await gm.getByLabel("Stakes").fill("A witness may leave");
    await controls(gm).click("Update scene");
    await expect(page.getByText("Your roll is needed")).toBeVisible({
      timeout: 8000,
    });
    await click("Authorize secret roll");
    await expect(page.getByText("Sent · awaiting GM ruling")).toBeVisible();
    await expect(page.locator(".room-check")).not.toContainText("d20");
    await gm.getByLabel("Ruling for the player").fill("A trace of wax.");
    await controls(gm).click("Send ruling");
    await expect(page.getByText(/GM ruling · A trace/)).toBeVisible();
    await capture("chat-and-ruling");
    await click("Close chat");
    await click("View map");
    await expect(button("Close map")).toBeVisible();
    await click("Close map");
    await click("Open character");
    await expect(button("Sky")).toBeVisible();
    const ask = await host("campaign-room", { id, action: "read" });
    await host("campaign-room", {
      id,
      as: "gm",
      key: crypto.randomUUID(),
      revision: ask.revision,
      action: "post",
      direct: {
        request: {
          seat: ask.checks[0].seat,
          skill: "Arcana",
          secret: false,
          intent: "Recall the seal",
          stakes: "The ink fades",
        },
      },
    });
    const dialog = page.getByRole("dialog");
    await page.getByLabel("Search actions").fill("Recall Knowledge");
    await click("Use Recall Knowledge");
    await dialog.getByLabel("Roll type").selectOption("Arcana");
    await dialog.getByLabel("Secret check").uncheck();
    await dialog.getByLabel("d20 face").fill("17");
    await dialog.getByText("Roll details & adjustments").click();
    await dialog.locator("input[name=modifier]").fill("9");
    await click("Send original roll");
    await expect(dialog.locator(".room-check").first()).toContainText(
      "17 + 9 = 26",
    );
    await expect(gm.locator(".room-check").first()).toContainText(
      "17 + 9 = 26",
    );
    await click("Close");
    await click("Campaigns");
    await expect(button("Open chat")).toBeVisible();
    const beforeEnd = await host("campaign-room", { id, action: "read" });
    const ending = await host("campaign-room", {
      id,
      as: "gm",
      action: "post",
      key: crypto.randomUUID(),
      revision: beforeEnd.revision,
      message: "The seal is safe. The rest is optional.",
      direct: {
        phase: "epilogue",
        rule: { id: beforeEnd.checks[0].id, ruling: "The seal is authentic." },
      },
    });
    await click("Open chat");
    await click("Ask GM to wrap up");
    await expect(log).toContainText("Please wrap up the adventure.");
    await expect(button("Ask GM to wrap up")).toHaveCount(0);
    const requested = await host("campaign-room", { id, action: "read" });
    expect(requested.pending.message).toBe("Please wrap up the adventure.");
    expect(requested.phase).toBe("epilogue");
    await host("campaign-room", {
      id,
      as: "gm",
      action: "post",
      key: crypto.randomUUID(),
      revision: ending.revision,
      message: "The ink dries.",
      direct: { phase: "complete" },
    });
    await expect(page.getByText(/Adventure complete/)).toBeVisible({
      timeout: 8000,
    });
    await expect(page.getByLabel("Speak as Sky")).toHaveCount(0);
  } finally {
    await gm.close();
    await other.close();
  }
});
