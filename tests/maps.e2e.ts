import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";
import { characterBackup } from "./roster-fixture.ts";

async function host(page: Page, baseURL: string, name: string) {
  await page.context().clearCookies();
  const headers: Record<string, string> = { Origin: baseURL! };
  const post = async (path: string, data: object) => {
    const response = await page.request.post("/v1/" + path, { data, headers });
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  const { user } = await post("register", {
    username: name,
    password: "isolated map testing",
  });
  headers["X-Tallycloak-Player"] = user.id;
  const { key } = await post("validate", { raw: characterBackup() });
  const { id: actor } = await post("restore", { key, confirm: true });
  const {
    managed: [{ id }],
  } = await post("campaign", { action: "create", name: "Salt Road", level: 5 });
  await post("campaign", { action: "play", id });
  await post("campaign", { action: "choose", id, actor });
}
test("Map creation and private play stay optional across campaign mode switches", async ({
  page,
  baseURL,
}, info) => {
  test.setTimeout(100000);
  await host(page, baseURL!, "Maps-" + info.project.name);
  await page.goto("/#gm");
  const { click, capture, button } = controls(page);
  const board = page.getByRole("application", { name: "Map board" });
  async function at(x: number, y: number) {
    await board.scrollIntoViewIfNeeded();
    const box = (await board.boundingBox())!;
    await board.click({
      position: { x: (x * box.width) / 16, y: (y * box.height) / 10 },
    });
  }
  await click("Maps");
  await click("New map");
  await click("Resize map");
  await page
    .getByRole("combobox", { name: "Map size", exact: true })
    .selectOption("Small");
  await click("Apply size");
  await click("Wall");
  await click("Fit map");
  await page
    .getByRole("combobox", { name: "Background", exact: true })
    .selectOption("Forest");
  await at(3.5, 3.5);
  await click("Undo");
  await click("Redo");
  // Switching tools or choosing a swatch must leave Pan, even when
  // the same brush was already selected before panning.
  await click("Pan map");
  await click("Floor");
  await expect(button("Pan map")).toHaveAttribute("aria-pressed", "false");
  await click("Pan map");
  await click("Paint water");
  await expect(button("Pan map")).toHaveAttribute("aria-pressed", "false");
  await board.scrollIntoViewIfNeeded();
  const rect = (await board.boundingBox())!;
  const x = rect.x + (rect.width * 5.5) / 16,
    y = rect.y + (rect.height * 5.5) / 10;
  if (info.project.name === "phone") await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  const water = board.locator('[data-floor="water"]');
  await expect(water).toHaveAttribute("d", "M160 160h32v32h-32Z");
  await click("Pan map");
  await click("Paint water");
  await at(6.5, 5.5);
  await expect(water).toHaveAttribute("d", /M192 160/);
  await click("Pan map");
  await page.getByLabel("Floor material").selectOption("wood");
  await expect(button("Pan map")).toHaveAttribute("aria-pressed", "false");
  await board.scrollIntoViewIfNeeded();
  const box = (await board.boundingBox())!;
  await page.mouse.move(
    box.x + (box.width * 5.5) / 16,
    box.y + (box.height * 5.5) / 10,
  );
  await page.mouse.down();
  const preview = board.locator('[data-floor-preview="wood"]');
  await expect(preview).toBeVisible();
  const endX = box.x + (box.width * 7.5) / 16;
  const endY = box.y + (box.height * 6.5) / 10;
  await page.mouse.move(endX, endY, { steps: 4 });
  await expect(preview).toHaveAttribute("d", /M224 192/);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(preview).toHaveCount(0);
  await expect(button("Floor")).toHaveAttribute("aria-pressed", "true");
  await expect(water).toHaveAttribute("d", /M192 160/);
  await expect(board.locator('[data-floor="wood"]')).toHaveCount(0);
  // One completed drag replaces water and one undo restores it.
  await page.mouse.down();
  await page.mouse.move(
    box.x + (box.width * 5.5) / 16,
    box.y + (box.height * 5.5) / 10,
    { steps: 4 },
  );
  await page.mouse.up();
  await expect(water).toHaveCount(0);
  await expect(board.locator('[data-floor="wood"]')).toHaveAttribute(
    "d",
    /M160 160/,
  );
  await click("Undo");
  await expect(water).toHaveAttribute("d", /M192 160/);
  await click("Add below");
  await click("Copy look");
  await click("Use example");
  await expect(page.getByLabel("Map name")).toHaveValue("The Sunken Archive");
  await capture("map-creator");
  await click("Save map");
  await click("Start map");
  await at(4.5, 3.5);
  await expect(page.getByText(/Blocked by Wall/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Place .+ here$/ }),
  ).toBeEnabled();
  await at(2.5, 4.5);
  await expect(page.getByText(/Blocked by Wall/)).toHaveCount(0);
  await page.getByRole("button", { name: /^Place .+ here$/ }).click();
  await expect(page.getByLabel("Assigned player")).not.toHaveValue("");
  await page.getByText("Request a map check", { exact: true }).click();
  await page.getByLabel("Secret check").uncheck();
  await click("Request check");
  await expect(button("Cancel check")).toBeVisible();
  await capture("map-gm");
  await click("Player mode");
  await click("View map");
  await expect(board).toBeVisible();
  const panel = page.getByRole("region", { name: "Player map" });
  await expect(panel).not.toContainText(
    /Silver inscription|Flooded vault|Vault sentinel|False wall/,
  );
  await capture("map-player");
  await expect(board.locator('[data-self="true"]')).toContainText("YOU");
  await expect(button("Roll Perception")).toBeEnabled();
  await page.getByLabel("Physical d20").fill("17");
  await click("Enter result");
  await expect(panel).toContainText(/Last roll · .+ · Perception · d20/);
  await expect(panel).toContainText("Awaiting a ruling");
  await expect(button("Roll Perception")).toHaveCount(0);
  await click("My miniature · Adventurer");
  await click("Use rogue miniature");
  await expect(board.locator('[data-self="true"]')).toHaveAttribute(
    "data-miniature",
    "rogue",
  );
  await click("GM mode");
  await click("Maps");
  await click("Reveal Silver inscription");
  await expect(button("Reveal Silver inscription")).toHaveCount(0);
  await page
    .getByLabel(/^Ruling for /)
    .fill("A silver glimmer catches your eye.");
  await capture("map-ruling");
  await click("Send ruling");
  await expect(
    page.getByText("Sent · A silver glimmer catches your eye."),
  ).toBeVisible();
  await page.getByLabel("View layer").selectOption({ label: "Hall of echoes" });
  await page.getByLabel("Room look").selectOption({ label: "Illusion broken" });
  await click("Change look");
  await expect(page.getByText("Active · Illusion broken")).toBeVisible();
  await page.getByLabel("Room look").selectOption({ label: "False wall" });
  await click("Change look");
  await expect(page.getByText("Active · False wall")).toBeVisible();
  await click("Player mode");
  await click("View map");
  await expect(panel).toContainText(
    "GM ruling · A silver glimmer catches your eye.",
  );
  await page.getByLabel("Center on tile").check();
  await at(3.5, 4.5);
  await expect(panel).toContainText("The center wall casts no shadow.");
  await click("Move here");
  await expect(button("Move here")).toBeDisabled();
  await at(4.5, 4.5);
  await expect(panel).toContainText("Blocked by Door");
  await click("Open Door");
  await expect(panel).not.toContainText("Blocked by Door");
  await expect(button("Close Door")).toBeEnabled();
  await click("Close Door");
  await expect(button("Open Door")).toBeEnabled();
  await reload(page);
  await click("View map");
  await expect(board).toBeVisible();
  await expect(board.locator('[data-self="true"]')).toHaveAttribute(
    "data-miniature",
    "rogue",
  );
  const offset = () =>
    board.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  const top = await offset();
  await at(7.5, 4.5);
  expect(Math.abs((await offset()) - top)).toBeLessThan(2);
  await expect(panel).toContainText("Last seen");
  await expect(panel).toContainText("Warden of the tide");
  await capture("map-shadow");
  await click("GM mode");
  await click("Maps");
  await click("Pause map");
  await expect(button("Resume map")).toBeVisible();
  await click("Resume map");
  await click("End map");
  await click("Confirm end");
  await expect(button("Start map")).toBeVisible();
  await click("Player mode");
  await click("View map");
  await expect(panel).toContainText("No active map");
  await click("Close map");
  await click("View encounter");
  await expect(page.getByText("No encounter running.")).toBeVisible();
});

test("Place a player without an encounter", async ({ page, baseURL }, info) => {
  const { click } = controls(page);
  await host(page, baseURL!, "East-" + info.project.name);
  await page.goto("/#gm");
  await click("Maps");
  await click("New map");
  await click("Save map");
  await click("New location");
  await page.getByLabel("Location name").fill("East branch");
  await click("Create location");
  const show = page.getByRole("button", { name: "Show location" });
  await expect(show).toBeVisible();
  await show.click();
  await expect(
    page.getByText("East branch", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("application", { name: "Map board" }).click();
  let lost = false;
  let allowRead = false;
  let placements = 0;
  await page.route("**/v1/maps", async (route) => {
    const body = route.request().postDataJSON();
    if (body.order?.action === "placePlayer") {
      placements++;
      expect((await route.fetch()).ok()).toBeTruthy();
      lost = true;
    } else if (!lost || allowRead) return route.continue();
    await route.fulfill({
      status: 502,
      contentType: "text/html",
      body: "<h1>Bad Gateway</h1>",
    });
  });
  await page.getByRole("button", { name: /^Place .+ here$/ }).click();
  await expect(page.getByRole("alert")).toContainText("502");
  await expect(
    page.getByRole("application", { name: "Map board" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Place .+ here$/ }),
  ).toBeDisabled();
  allowRead = true;
  await click("Refresh map");
  await expect(
    page.getByText(/Map refreshed after an interrupted save/),
  ).toBeVisible();
  await expect(page.getByLabel("Assigned player")).not.toHaveValue("");
  await expect(page.locator("[data-miniature]")).toHaveCount(1);
  expect(placements).toBe(1);
  await page.getByText("Add a visible NPC", { exact: true }).click();
  await page.getByLabel("Public name").fill("Stranger");
  await click("Add NPC here");
  await expect(page.locator("[data-miniature]")).toHaveCount(2);
  await page.getByLabel("Map token").selectOption({ index: 1 });
  await click("Withdraw");
  await expect(
    page.getByRole("button", { name: "Spawn", exact: true }),
  ).toBeVisible();
  await click("Player mode");
  await click("View map");
  await expect(page.locator("[data-miniature]")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Roll Perception" }),
  ).toHaveCount(0);
});
