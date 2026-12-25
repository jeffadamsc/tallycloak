import { test, expect } from "./browser.ts";
import { controls } from "./character.ts";

test("A GM resizes a map and moves, edits, and deletes selected items", async ({
  page,
  baseURL,
}, info) => {
  test.setTimeout(90000);
  await page.context().clearCookies();
  const headers: Record<string, string> = { Origin: baseURL! };
  const post = async (path: string, data: object) => {
    const response = await page.request.post("/v1/" + path, { data, headers });
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  const { user } = await post("register", {
    username: "MapSelect-" + info.project.name,
    password: "isolated selection test",
  });
  headers["X-Tallycloak-Player"] = user.id;
  const {
    managed: [{ id }],
  } = await post("campaign", { action: "create", name: "Docks", level: 5 });
  await page.goto("/#gm/maps/" + id);
  const { click, button, capture } = controls(page);
  const cols = page.getByRole("spinbutton", { name: "Columns", exact: true });
  const rows = page.getByRole("spinbutton", { name: "Rows", exact: true });
  const board = page.getByRole("application", { name: "Map board" });
  const object = page.getByLabel("Object name");
  const token = page.getByRole("textbox", { name: "Token name", exact: true });
  const panel = page.locator(".map-editor .map-panel");
  await click("New map");
  await expect(button("Select")).toHaveAttribute("aria-pressed", "true");
  const dimensions = page.locator(".map-size-tools");
  await expect(dimensions).toContainText("32 × 24 tiles");
  const viewport = page.locator(".map-scroll");
  const width = async () => (await board.boundingBox())!.width;
  const initialWidth = await width();
  expect(initialWidth).toBeGreaterThanOrEqual(32 * 48);
  const initialHeight = (await viewport.boundingBox())!.height;
  await click("Focus mode");
  await expect(button("Exit focus mode")).toBeVisible();
  await page.screenshot({ path: info.outputPath("expanded.png") });
  await expect
    .poll(async () => (await viewport.boundingBox())!.height)
    .toBeGreaterThan(initialHeight + 80);
  await expect
    .poll(async () => (await viewport.boundingBox())!.width)
    .toBeGreaterThan(page.viewportSize()!.width * 0.9);
  await click("Zoom in");
  await expect.poll(width).toBeGreaterThan(initialWidth);
  await click("Zoom out");
  await expect.poll(width).toBeCloseTo(initialWidth, 0);
  await click("Show grid");
  await expect(button("Show grid")).toHaveAttribute("aria-pressed", "false");
  await click("Pan map");
  await viewport.scrollIntoViewIfNeeded();
  const area = (await viewport.boundingBox())!;
  const before = await viewport.evaluate((el) => el.scrollLeft);
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    area.x + area.width / 2 - 60,
    area.y + area.height / 2 - 40,
    { steps: 4 },
  );
  await page.mouse.up();
  await expect
    .poll(() => viewport.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(before + 45);
  await click("Pan map");
  await click("Tool options");
  await expect(panel).toBeVisible();
  await click("Tool options");
  await expect(panel).toBeHidden();
  await click("Exit focus mode");
  await expect(panel).toBeVisible();
  await click("Focus mode");
  await page.keyboard.press("Escape");
  await expect(button("Focus mode")).toBeVisible();
  await click("Show grid");
  await click("Resize map");
  await expect(cols).toHaveValue("32");
  await expect(rows).toHaveValue("24");
  await cols.fill("3");
  await expect(button("Apply size")).toBeDisabled();
  await expect(
    page.getByText(/Enter a whole number from 4 to 48/),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel" })
    .click();
  await click("Resize map");
  await expect(cols).toHaveValue("32");
  await click("Add column");
  await click("Remove row");
  await expect(cols).toHaveValue("33");
  await expect(rows).toHaveValue("23");
  await cols.fill("40");
  await rows.fill("28");
  await expect(page.getByRole("dialog")).toContainText("200 × 140 ft");
  await capture("map-resize");
  await click("Apply size");
  await expect(dimensions).toContainText("40 × 28 tiles");
  await expect
    .poll(width)
    .toBeLessThanOrEqual((await viewport.boundingBox())!.width + 1);
  await click("Undo");
  await expect(dimensions).toContainText("32 × 24 tiles");
  await click("Redo");
  await expect(dimensions).toContainText("40 × 28 tiles");
  await click("Resize map");
  await page.getByRole("combobox", { name: "Map size" }).selectOption("Small");
  await click("Apply size");
  await expect(dimensions).toContainText("16 × 10 tiles");

  async function tile(x: number, y: number, shift = false) {
    await board.scrollIntoViewIfNeeded();
    const box = (await board.boundingBox())!;
    await board.click({
      position: {
        x: (box.width * (x + 0.5)) / 16,
        y: (box.height * (y + 0.5)) / 10,
      },
      modifiers: shift ? ["Shift"] : [],
    });
  }
  async function drag(x: number, y: number, toX: number, toY: number) {
    await board.scrollIntoViewIfNeeded();
    const box = (await board.boundingBox())!;
    const move = (a: number, b: number) =>
      page.mouse.move(
        box.x + (box.width * (a + 0.5)) / 16,
        box.y + (box.height * (b + 0.5)) / 10,
        { steps: 5 },
      );
    await move(x, y);
    await page.mouse.down();
    await move(toX, toY);
    await page.mouse.up();
  }
  await click("Spawn");
  await click("Player token art · Adventurer");
  await page.getByLabel("Search miniatures").fill("wizard");
  await click("Use wizard miniature");
  await tile(2, 0);
  const wizard = board.locator('[data-miniature="wizard"] svg');
  await expect(wizard).toBeVisible();
  const top = async () =>
    (await wizard.boundingBox())!.y - (await board.boundingBox())!.y;
  expect(await top()).toBeGreaterThanOrEqual(-0.1);
  await click("Select");
  await drag(2, 0, 4, 2);
  await page.keyboard.press("Escape");
  // The wizard's hat rises above its tile. A drag from the hat should
  // move the figure exactly two columns without selecting the row above.
  await drag(4, 1.4, 6, 1.4);
  await expect(token).toHaveValue("Player start");
  await tile(6, 2);
  await expect(button("Player token art · Wizard")).toBeVisible();
  await page.keyboard.press("Delete");
  await expect(wizard).toHaveCount(0);
  await click("Object");
  await click("Paint chest");
  await tile(4, 3);
  await tile(10, 7);
  await click("Spawn");
  await tile(6, 3);
  await page.keyboard.press("v");
  await expect(button("Select")).toHaveAttribute("aria-pressed", "true");
  await drag(4, 3, 4, 4);
  await expect(object).toHaveValue("Chest");
  await object.fill("Coffers");
  await object.press("End");
  await object.press("Backspace");
  await expect(object).toHaveValue("Coffer");
  await tile(4, 4);
  await tile(6, 3, true);
  await expect(panel).toContainText("2 selected");
  await tile(6, 3, true);
  await expect(object).toHaveValue("Coffer");
  await page.keyboard.press("Escape");
  await expect(object).toHaveCount(0);
  await drag(3, 2, 7, 5);
  await expect(panel).toContainText("2 selected");
  await drag(4, 4, 6, 5);
  await expect(panel).toContainText("2 selected");
  await capture("map-selection");
  await tile(6, 5);
  await expect(object).toHaveValue("Coffer");
  await drag(8, 4, 8, 5);
  await expect(token).toHaveValue("Player start");
  await drag(8, 5, 10, 7);
  await expect(
    page.getByText(/Another object or token is in the way/),
  ).toBeVisible();
  await tile(8, 5);
  await page.keyboard.press("Delete");
  await expect(token).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await tile(8, 5);
  await expect(token).toHaveValue("Player start");
  await page.keyboard.press("Control+Shift+z");
  await tile(8, 5);
  await expect(token).toHaveCount(0);
  await click("Resize map");
  await cols.fill("6");
  await rows.fill("6");
  await expect(page.getByText(/Use at least 11 × 8/)).toBeVisible();
  await expect(button("Crop and resize")).toBeDisabled();
  await cols.press("Escape");
  await expect(dimensions).toContainText("16 × 10 tiles");
  await click("Resize map");
  await cols.fill("10");
  await expect(page.getByRole("dialog")).toContainText("1 object");
  const agree = page.getByRole("checkbox", {
    name: "Remove these items from the map",
  });
  await agree.check();
  await click("Remove row");
  await expect(agree).not.toBeChecked();
  await agree.check();
  await click("Crop and resize");
  await expect(dimensions).toContainText("10 × 9 tiles");
  await click("Undo");
  await expect(dimensions).toContainText("16 × 10 tiles");
  await click("Save map");
  await expect(button("Edit map")).toBeVisible();
  const {
    maps: [{ id: map }],
  } = await post("maps", { id, action: "library" });
  const { plan } = await post("maps", { id, action: "edit", map });
  expect(plan).toMatchObject({ width: 16, height: 10, tokens: [] });
  expect(plan.layers[0].looks[0].tiles).toEqual({
    "6,5": { object: expect.objectContaining({ name: "Coffer" }) },
    "10,7": { object: expect.objectContaining({ name: "Chest" }) },
  });
});
