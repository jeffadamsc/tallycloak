import { test, expect, type Page } from "./browser.ts";
import { controls } from "./character.ts";
import { characterBackup } from "./roster-fixture.ts";

test("A GM builds linked floors while a second account explores and interacts", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(120000);
  const gm = await browser.newPage({ viewport: page.viewportSize() });
  try {
    await page.context().clearCookies();
    async function account(client: Page, name: string) {
      const headers: Record<string, string> = { Origin: baseURL! };
      async function post(path: string, data: object) {
        const result = await client.request.post("/v1/" + path, {
          headers,
          data,
        });
        expect(result.ok()).toBeTruthy();
        return result.json();
      }
      const { user } = await post("register", {
        username: name + info.project.name,
        password: "isolated map play",
      });
      headers["X-Tallycloak-Player"] = user.id;
      return post;
    }
    const host = await account(gm, "Cartographer"),
      guest = await account(page, "Rover");
    const {
      managed: [{ id, invite }],
    } = await host("campaign", { action: "create", name: "Orchard", level: 5 });
    await guest("campaign", { action: "join", invite });
    const {
      managed: [
        {
          members: [member],
        },
      ],
    } = await (await gm.request.get("/v1/campaigns")).json();
    await host("campaign", { id, action: "add", member: member.id });
    const { key } = await guest("validate", { raw: characterBackup() });
    const { id: actor } = await guest("restore", { key, confirm: true });
    await guest("campaign", { id, action: "choose", actor });
    await gm.goto(baseURL + "/#gm");
    await page.goto("/#campaigns");
    const guide = controls(gm);
    const { click, button } = controls(page);
    await click("View map");
    await expect(page.getByText(/No active map/)).toBeVisible();
    await guide.click("Maps");
    await guide.click("New map");
    await guide.click("Resize map");
    await gm
      .getByRole("combobox", { name: "Map size", exact: true })
      .selectOption("Small");
    await guide.click("Apply size");
    await guide.click("Wall");
    await guide.click("Fit map");
    const board = (p: Page) =>
      p.getByRole("application", { name: "Map board" });
    async function point(p: Page, x: number, y = 4.5) {
      const canvas = board(p);
      await canvas.scrollIntoViewIfNeeded();
      const rect = (await canvas.boundingBox())!;
      await canvas.click({
        position: { x: (rect.width * x) / 16, y: (rect.height * y) / 10 },
      });
    }
    await gm.getByLabel("Map name").fill("The orchard");
    await gm.getByLabel("Drag shape").selectOption("Outline");
    await board(gm).scrollIntoViewIfNeeded();
    const rect = (await board(gm).boundingBox())!;
    await gm.mouse.move(
      rect.x + (rect.width * 1.5) / 16,
      rect.y + rect.height * 0.15,
    );
    await gm.mouse.down();
    await gm.mouse.move(
      rect.x + (rect.width * 12.5) / 16,
      rect.y + rect.height * 0.85,
      { steps: 6 },
    );
    await gm.mouse.up();
    await guide.click("Select");
    await point(gm, 6.5, 1.5);
    await expect(gm.getByLabel("Object name")).toHaveValue("Wall");
    await guide.click("Spawn");
    await gm.getByLabel("Assign player").selectOption({ index: 1 });
    await point(gm, 2.5);
    await guide.click("Object");
    await gm.getByLabel("Object type").selectOption("dining-table");
    await gm.getByLabel("Width (tiles)").fill("3");
    await gm.getByLabel("Width (tiles)").blur();
    await point(gm, 4.5, 2.5);
    await gm.getByLabel("Object category").selectOption("Essentials");
    await guide.click("Paint pit");
    await point(gm, 3.5);
    await guide.click("Paint fence");
    await point(gm, 3.5, 6.5);
    await point(gm, 4.5, 6.5);
    await gm.getByLabel("Discovery").selectOption("Hidden");
    await point(gm, 5.5, 6.5);
    await guide.click("Add above");
    await guide.click("Paint chest");
    await gm.getByRole("checkbox", { name: "Locked" }).check();
    await point(gm, 7.5);
    await guide.click("Stairs & links");
    await guide.click("Paint ladder");
    await gm.getByLabel("Pick a different landing tile").check();
    await point(gm, 6.5);
    await expect(
      gm.getByText(/Choose a landing on Ground floor/),
    ).toBeVisible();
    await point(gm, 5.5);
    await guide.click("Stairs & links");
    await guide.click("Paint stairs");
    await point(gm, 5.5, 3.5);
    await expect(
      board(gm).locator('[data-direction="down"] use[href$="stairs-down"]'),
    ).toBeVisible();
    await guide.click("Save map");
    await guide.click("Start map");
    await expect(board(page)).toBeVisible({ timeout: 12000 });
    // A rail extending past the second post would reveal the hidden fence.
    const east = 'g[data-map-row="6"] use[href$="-fence-east"]';
    await expect(board(gm).locator(east)).toHaveCount(2);
    await expect(board(page).locator(east)).toHaveCount(1);
    // The GM gets one object. The player clips one slice per observed tile.
    const table = 'g[data-map-row="2"] use[href$="-dining-table"]';
    await expect(board(gm).locator(table)).toHaveCount(1);
    await expect(board(page).locator(table)).toHaveCount(3);
    await expect(
      board(page).locator('g[data-map-row="2"] svg[viewBox="64 0 32 32"]'),
    ).toBeVisible();
    await point(page, 6.5, 2.5);
    await expect(page.locator(".map-tile-info")).toContainText("Dining table");
    await point(page, 2.8);
    const feet = Number.parseFloat(
      await page.locator(".map-panel .map-tools output").innerText(),
    );
    expect(feet).toBeGreaterThan(1);
    expect(feet).toBeLessThan(2);
    await click("Move here");
    await expect(page.locator(".map-panel .map-tools output")).toHaveText(
      "0 ft",
    );
    await page.getByLabel("Center on tile").check();
    await point(page, 4.5);
    await click("Move here");
    await expect(page.getByRole("alert")).toContainText("clear path");
    await page.getByLabel("Movement").selectOption("leap");
    await click("Move here");
    await expect(page.locator(".map-panel .map-tools output")).toHaveText(
      "0 ft",
    );
    await point(page, 5.5);
    await click("Use Ladder");
    await expect(page.getByText(/The orchard · Upper floor/)).toBeVisible();
    await point(page, 7.5);
    await expect(button("Open Chest")).toBeDisabled();
    // The GM must see the new position before issuing a revision-checked order.
    const gmPosition = gm.locator(".map-panel");
    await expect(gmPosition).toContainText("player · Upper floor · Tile 7, 5", {
      timeout: 12000,
    });
    await gm.getByLabel("View layer").selectOption({ label: "Upper floor" });
    await point(gm, 7.5);
    await guide.click("Unlock Chest");
    await expect(button("Open Chest")).toBeEnabled({ timeout: 12000 });
    await click("Open Chest");
    await expect(guide.button("Close Chest")).toBeVisible({ timeout: 12000 });
    await point(page, 6.5);
    await click("Use Ladder");
    await expect(page.getByText(/The orchard · Ground floor/)).toBeVisible();
    await expect(gmPosition).toContainText(
      "player · Ground floor · Tile 6, 5",
      { timeout: 12000 },
    );
    await point(page, 5.5, 3.5);
    await expect(button("Use Stairs")).toHaveAccessibleDescription("Leads up");
    await expect(page.locator(".map-panel")).not.toContainText("Upper floor");
    await click("Use Stairs");
    await expect(page.getByText(/The orchard · Upper floor/)).toBeVisible();
    await expect(button("Use Stairs")).toHaveAccessibleDescription(
      "Leads down",
    );
    await expect(
      board(page).locator('[data-direction="down"] use[href$="stairs-down"]'),
    ).toBeVisible();
    await click("Use Stairs");
    await expect(page.getByText(/The orchard · Ground floor/)).toBeVisible();
    await expect(button("Use Stairs")).toHaveAccessibleDescription("Leads up");
    await expect(gmPosition).toContainText(
      "player · Ground floor · Tile 6, 4",
      { timeout: 12000 },
    );
    await guide.click("Pause map");
    await expect(page.getByText(/No active map/)).toBeVisible({
      timeout: 12000,
    });
  } finally {
    await gm.close();
  }
});
