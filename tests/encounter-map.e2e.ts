import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";
import { characterBackup } from "./roster-fixture.ts";
import { bank } from "./bank-fixture.ts";
import { selectEncounter } from "../packages/domain/encounter-book.ts";
test("Business hours to midnight", async ({ page, browser, baseURL }, info) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(6500);
  const customer = await browser.newPage();
  async function account(tab: Page, label: string) {
    await tab.context().clearCookies();
    const headers: Record<string, string> = { Origin: baseURL! };
    const post = async (path: string, data: object) => {
      const res = await tab.request.post("/v1/" + path, { headers, data });
      expect(res.ok(), await res.text()).toBeTruthy();
      return res.json();
    };
    headers["X-Tallycloak-Player"] = (
      await post("register", {
        username: label + info.project.name,
        password: "isolated scene test",
      })
    ).user.id;
    return post;
  }
  const gm = await account(page, "Shift"),
    player = await account(customer, "Banker");
  const {
    managed: [{ id, invite }],
  } = await gm("campaign", { action: "create", name: "Bank", level: 5 });
  const { key } = await player("validate", { raw: characterBackup() });
  const { id: actor } = await player("restore", { key, confirm: true });
  await player("campaign", { action: "join", invite });
  const member = (await (await page.request.get("/v1/campaigns")).json())
    .managed[0].members[0].id;
  await gm("campaign", { action: "add", id, member });
  await player("campaign", { action: "choose", id, actor });
  const b = bank();
  const maps = (action: string, op: object = {}) =>
    gm("maps", { id, action, ...op });
  const {
    maps: [design],
    party,
  } = await maps("save", { plan: b.location.run.plan, revision: 0 });
  const { id: instance } = await maps("createInstance", {
    map: design.id,
    revision: 1,
    name: "First National",
  });
  await maps("showInstance", { instance, revision: 1, visit: 0 });
  const session = (action: string, op: object) =>
    gm("gm-session", { id, action, ...op });
  let saved = await session("save", {
    state: b.state,
    revision: 0,
    reason: "Prepare shifts",
  });
  for (const index of [2, 1, 0]) {
    if (index !== 2)
      saved = await session("save", {
        state: selectEncounter(saved.state, b.shifts[index]),
        revision: saved.revision,
        reason: "Choose plan",
      });
    if (!index) break;
    const setup = b.setup(index);
    setup.instance = instance;
    setup.placements = setup.placements.filter((p) => p.kind !== "seat");
    saved = await session("saveSetup", {
      plan: b.shifts[index],
      revision: saved.revision,
      setup,
    });
  }
  await page.goto("/#gm");
  const { click, capture } = controls(page);
  await click("Encounters");
  await expect(page.getByText("No map", { exact: true })).toBeVisible();
  await click("Attach map");
  await page.getByLabel("Existing instance").selectOption(instance);
  const board = page.getByRole("application", { name: "Map board" });
  const select = async (name: string, x: number) => {
    const card = page.getByRole("button", {
      name: "Place " + name,
      exact: true,
    });
    await board.scrollIntoViewIfNeeded();
    const box = (await board.boundingBox())!;
    const position = { x: (box.width * x) / 32, y: (box.height * 4.5) / 24 };
    if (info.project.name === "desktop" && name === "guard")
      await card.dragTo(board, { targetPosition: position });
    else {
      await card.click();
      await board.click({ position });
    }
  };
  await select(party[0].name, 4.5);
  await select("guard", 3.5);
  await page.getByLabel("Public name").fill("Day guard");
  await capture("bank-setup");
  await click("Save map setup");
  const confirm = async () => {
    await click("Preview changes");
    await click("Confirm changes");
    await expect(
      page.getByText("Changes applied", { exact: true }),
    ).toBeVisible();
  };
  await expect(page.getByRole("region", { name: "Encounter map" })).toHaveCount(
    1,
  );
  await click("Activate");
  // A second GM tab can edit the plan while activation is open.
  const stale = await session("read", {});
  await session("save", {
    state: stale.state,
    revision: stale.revision,
    reason: "Concurrent roster review",
  });
  await click("Preview changes");
  await expect(page.getByText(/Scene changed. Review/)).toBeVisible();
  await confirm();
  const view = async () => player("maps", { id, actor, action: "view" });
  expect(
    (await view()).view.tokens.map((t: { name: string }) => t.name),
  ).toContain("Day guard");
  await customer.goto("/#campaigns");
  await customer.getByRole("button", { name: "View map" }).click();
  const playerMap = customer.getByRole("region", { name: "Player map" });
  await expect(playerMap).toBeVisible();
  const playerBoard = playerMap.getByRole("application", { name: "Map board" });
  const size = (await playerBoard.boundingBox())!;
  await playerBoard.click({
    position: { x: (size.width * 3.5) / 32, y: (size.height * 4.5) / 24 },
  });
  await expect(playerMap).toContainText("Occupied by Day guard");
  await expect(
    playerMap.getByRole("button", { name: "Move here" }),
  ).toBeEnabled();
  await click("Open Night");
  await click("Map setup");
  await click("Activate");
  await page.getByLabel("Replace Day").check();
  await confirm();
  expect(
    (await view()).view.tokens.map((t: { name: string }) => t.name),
  ).toContain("Porter");
  await click("Open Heist");
  await click("Map setup");
  await click("Activate");
  await confirm();
  await expect(playerMap.getByText("Thief 3")).toHaveCount(0);
  expect(JSON.stringify(await view())).not.toContain('"three"');
  await click("Deploy one");
  await confirm();
  expect(
    (await view()).view.tokens.map((t: { name: string }) => t.name),
  ).toContain("one");
  await click("Maps");
  await click("Manage Heist");
  await click("Deploy two");
  await board.click();
  await click("Use selected point");
  await confirm();
  await expect
    .poll(
      async () =>
        (await maps("library")).occurrences.find(
          (o: { name: string }) => o.name === "Heist",
        ).reserves,
    )
    .toEqual(["three"]);
  await click("Encounters");
  await reload(page);
  const live = await maps("library");
  expect(
    live.occurrences.filter((o: { status: string }) => o.status === "active"),
  ).toHaveLength(2);
  const beforeFight = await view();
  await click("Add guard to combat");
  await click("Add one to combat");
  await click("Start initiative");
  await expect(
    page.getByRole("button", { name: "Review outcome" }),
  ).toBeVisible();
  const { state: started } = await session("read", {});
  expect(started.battle.fighters).toHaveLength(2);
  expect(
    started.battle.fighters.find((f: { id: string }) => f.id === "guard"),
  ).toMatchObject({ alias: "Porter", visibility: "hidden" });
  await expect(page.getByText(/Agree who will move tokens/)).toBeVisible();
  await click("Roll NPCs");
  await click("Begin initiative");
  await click("Take actions");
  await expect(
    page.getByText(/Before ending the turn, confirm who moved the token/),
  ).toBeVisible();
  await click("Undo · Take actions");
  await click("Undo · Begin initiative");
  await click("Table");
  const visibility = page.getByRole("combobox", {
    name: "guard visibility",
    exact: true,
  });
  await visibility.selectOption("anonymous");
  await visibility
    .locator("xpath=ancestor::form")
    .getByRole("button", { name: "Update visibility" })
    .click();
  await expect(page.getByText("Porter", { exact: true }).first()).toBeVisible();
  expect(await view()).toEqual(beforeFight);
  await click("History");
  await click("Finish without initiative");
  await page.getByLabel("XP per character", { exact: true }).fill("0");
  await click("Finish encounter");
  await expect
    .poll(
      async () => (await session("read", {})).state.aftermath.history.length,
    )
    .toBe(1);
  await reload(page);
  const ended = await session("read", {});
  expect(ended.state.battleSource).toBeUndefined();
  expect(ended.state.aftermath.history).toHaveLength(1);
  expect(await view()).toEqual(beforeFight);
  await maps("order", {
    revision: live.revision,
    order: { action: "unlock", layer: b.at(1).layer, x: 8, y: 4 },
  });
  await click("Open Day");
  await click("Map setup");
  await click("Start again");
  await page.getByLabel("Replace Night").check();
  await page.getByLabel("Replace Heist").check();
  await confirm();
  expect(
    (await maps("library")).run.plan.layers[0].looks[0].tiles["8,4"].object
      .locked,
  ).toBe(false);
  await customer.close();
});
