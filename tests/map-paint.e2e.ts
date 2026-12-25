import { test, expect, type Page } from "./browser.ts";
import { propGroups, objectLabel } from "../packages/domain/map-props.ts";
import { controls } from "./character.ts";

async function openMap(page: Page, baseURL: string, name: string) {
  const info = test.info();
  test.setTimeout(90000);
  await page.context().clearCookies();
  const headers: Record<string, string> = { Origin: baseURL };
  async function post(path: string, data: object) {
    const r = await page.request.post("/v1/" + path, { headers, data });
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  const { user } = await post("register", {
    username: name + "-" + info.project.name,
    password: "isolated brush test",
  });
  headers["X-Tallycloak-Player"] = user.id;
  const {
    managed: [{ id }],
  } = await post("campaign", { action: "create", name: "Fort", level: 5 });
  // At laptop widths, the palette used to cover the Fit and Pan controls.
  if (info.project.name === "desktop")
    await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto("/#gm/maps/" + id);
  const { click } = controls(page);
  await click("New map");
  await click("Resize map");
  await page
    .getByRole("combobox", { name: "Map size", exact: true })
    .selectOption("Small");
  await click("Apply size");
  await click("Wall");
  await click("Fit map");
  const board = page.getByRole("application", { name: "Map board" });
  const touch =
    info.project.name === "phone"
      ? await page.context().newCDPSession(page)
      : null;
  type Position = { x: number; y: number };
  async function down(p: Position) {
    if (touch)
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [p],
      });
    else {
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
    }
  }
  async function move(p: Position) {
    if (touch)
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [p],
      });
    else await page.mouse.move(p.x, p.y, { steps: 3 });
  }
  async function up() {
    if (touch)
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    else await page.mouse.up();
  }
  async function point(x: number, y: number) {
    await board.scrollIntoViewIfNeeded();
    const rect = (await board.boundingBox())!;
    return {
      x: rect.x + (rect.width * (x + 0.5)) / 16,
      y: rect.y + (rect.height * (y + 0.5)) / 10,
    };
  }
  return { board, down, move, up, point, touch, post, id };
}

test("Wall and object drags work from tools, swatches and the board with one undo per stroke", async ({
  page,
  baseURL,
}) => {
  const { board, down, move, up, point, touch, post, id } = await openMap(
    page,
    baseURL!,
    "Brush",
  );
  const { click, button } = controls(page);
  await click("Pan map");
  await click("Wall");
  const preview = board.locator("[data-object-preview]");
  const objects = board.locator("g[data-map-row]");
  const left = await point(2, 4),
    right = await point(10, 4);
  const before = await board.boundingBox();
  await down(left);
  await move(right);
  await expect(preview.locator("use")).toHaveCount(9);
  expect(await board.boundingBox()).toEqual(before);
  await up();
  await expect(objects).toHaveCount(9);
  await click("Undo");
  await expect(objects).toHaveCount(0);

  // Start from Select so the palette is closed at the start of each drop.
  for (const [tool, kind] of [
    ["Object", "door"],
    ["Wall", "wall"],
  ]) {
    await click("Select");
    const drop = await point(5, 2);
    const icon = (await button(tool).boundingBox())!;
    await down({ x: icon.x + icon.width / 2, y: icon.y + icon.height / 2 });
    await move(drop);
    await expect(preview).toHaveAttribute("data-object-preview", kind);
    await up();
    await expect(objects).toHaveCount(1);
    await expect(objects).toHaveAttribute("transform", "translate(160 64)");
    await expect(button(tool)).toHaveAttribute("aria-pressed", "true");
    await click("Undo");
    await expect(objects).toHaveCount(0);
  }

  // A field losing focus while the SVG owns the pointer used to discard the
  // entire row. Releasing capture should still allow the pointer to finish.
  const start = await point(2, 3),
    end = await point(10, 3);
  await board.evaluate((el) =>
    el.addEventListener(
      "gotpointercapture",
      (e) => {
        el.releasePointerCapture((e as PointerEvent).pointerId);
      },
      { once: true },
    ),
  );
  await down(start);
  await expect(preview).toHaveAttribute("data-object-preview", "wall");
  await board.evaluate((el) => (el as SVGSVGElement).blur());
  await move(end);
  await expect(preview.locator("use")).toHaveCount(9);
  await up();
  await expect(preview).toHaveCount(0);
  await expect(objects).toHaveCount(9);
  await click("Undo");
  await expect(objects).toHaveCount(0);
  await click("Redo");
  await expect(objects).toHaveCount(9);
  await click("Object");
  await click("Pan map");
  await click("Paint crate");
  const begin = await point(8, 6),
    finish = await point(4, 6);
  await down(begin);
  await move(finish);
  await expect(preview.locator("use")).toHaveCount(5);
  if (touch)
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchCancel",
      touchPoints: [],
    });
  else {
    await page.keyboard.press("Escape");
    await up();
  }
  await expect(preview).toHaveCount(0);
  await expect(objects).toHaveCount(9);
  await down(begin);
  await move(finish);
  await up();
  await expect(objects.locator('use[href$="crate"]')).toHaveCount(5);

  // Drop a different swatch directly on the board, without first selecting it.
  const swatch = button("Paint wall");
  await swatch.scrollIntoViewIfNeeded();
  const pos = await point(6, 2);
  const icon = (await swatch.boundingBox())!;
  await down({ x: icon.x + icon.width / 2, y: icon.y + icon.height / 2 });
  await move(pos);
  await expect(preview).toHaveAttribute("data-object-preview", "wall");
  await up();
  await expect(objects).toHaveCount(15);
  await click("Save map");
  await expect(button("Edit map")).toBeVisible();
  const {
    maps: [map],
  } = await post("maps", { id, action: "library" });
  const { plan } = await post("maps", { action: "edit", id, map: map.id });
  const tiles = plan.layers[0].looks[0].tiles;
  expect(Object.keys(tiles)).toHaveLength(15);
  expect(tiles["6,2"].object.kind).toBe("wall");
  for (let x = 2; x <= 10; x++)
    expect(tiles[x + ",3"].object.kind).toBe("wall");
  for (let x = 4; x <= 8; x++)
    expect(tiles[x + ",6"].object.kind).toBe("crate");
});

test("Fences join on shared edges as the GM paints, erases and undoes", async ({
  page,
  baseURL,
}, info) => {
  const { board, down, move, up, point } = await openMap(
    page,
    baseURL!,
    "Fence",
  );
  const { click } = controls(page);
  await click("Object");
  await click("Paint fence");
  const tile = (x: number, y: number) =>
    board.locator(
      `g[transform="translate(${32 * x} ${32 * y})"][data-map-row]`,
    );
  async function joins(x: number, y: number, ...sides: string[]) {
    const fence = tile(x, y);
    await expect(fence.locator('use[href$="-fence-post"]')).toBeVisible();
    for (const side of ["north", "east", "south", "west"])
      await expect(fence.locator(`use[href$="-fence-${side}"]`)).toHaveCount(
        sides.includes(side) ? 1 : 0,
      );
  }
  async function paint(x: number, y: number, toX = x, toY = y) {
    await down(await point(x, y));
    if (x !== toX || y !== toY) await move(await point(toX, toY));
    await up();
  }
  await down(await point(2, 4));
  await move(await point(11, 4));
  await joins(6, 4, "east", "west");
  await up();
  await joins(2, 4, "east");
  await paint(2, 5, 2, 7);
  await joins(2, 4, "east", "south");
  await joins(2, 6, "north", "south");
  await paint(6, 1, 6, 3);
  await joins(6, 4, "north", "east", "west");
  await down(await point(6, 5));
  await move(await point(6, 7));
  await joins(6, 4, "north", "east", "south", "west");
  await up();
  await paint(9, 5, 9, 7);
  await paint(12, 5);
  await joins(11, 4, "west");
  await expect(tile(12, 5).locator('use[href$="-fence"]')).toBeVisible();
  await board.screenshot({ path: info.outputPath("fences.png") });
  await click("Erase");
  await paint(6, 4);
  await joins(6, 3, "north");
  await joins(5, 4, "west");
  await click("Undo");
  await joins(6, 4, "north", "east", "south", "west");
  await click("Select");
  await down(await point(6, 4));
  await move(await point(11, 5));
  await joins(11, 5, "north", "east");
  await joins(11, 4, "south", "west");
  await up();
  await joins(6, 5, "south");
  await joins(11, 5, "north", "east");
  await click("Save map");
  await click("Edit map");
  await joins(11, 5, "north", "east");
});

test("Browse scenery and save a multi-tile feast table as a single movable object", async ({
  page,
  baseURL,
}, info) => {
  const { board, down, move, up, point, post, id } = await openMap(
    page,
    baseURL!,
    "Furnish",
  );
  const { click, button } = controls(page);
  await click("Object");
  const categories = page.getByLabel("Object category");
  const swatches = page.getByRole("group", { name: "Brush previews" });
  for (const { name, sheet, props } of propGroups.slice(1)) {
    await categories.selectOption({ label: name });
    await expect(swatches.getByRole("button")).toHaveCount(16);
    const cells = swatches.locator('image[href="/' + sheet + '.webp"]');
    await expect(cells).toHaveCount(16);
    expect(
      await cells.evaluateAll(
        (images) =>
          new Set(images.map((i) => i.parentElement!.getAttribute("viewBox")))
            .size,
      ),
    ).toBe(16);
    expect(
      await swatches
        .getByRole("button")
        .evaluateAll((buttons) =>
          buttons.map((b) => b.getAttribute("aria-label")),
        ),
    ).toEqual(props.map(([k]) => "Paint " + objectLabel(k)));
    if (info.project.name === "desktop")
      await page.evaluate(
        async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          if (img.naturalWidth !== img.naturalHeight || img.naturalWidth < 768)
            throw Error(src);
        },
        "/" + sheet + ".webp",
      );
  }
  const search = page.getByLabel("Search objects");
  await search.fill("missing item");
  await expect(page.getByText("No matching objects.")).toBeVisible();
  await search.fill("a");
  await click("Next");
  await click("Previous");
  await search.fill("TAVERN table");
  await expect(button("Paint feast table")).toBeVisible();
  await categories.selectOption("Tavern");
  await click("Paint feast table");
  await expect(page.getByLabel("Object name")).toHaveValue("Feast table");
  const width = page.getByLabel("Width (tiles)"),
    height = page.getByLabel("Height (tiles)");
  await width.fill("3");
  await height.fill("2");
  await height.blur();
  await down(await point(1, 1));
  await move(await point(4, 3));
  await expect(
    board.locator('[data-object-preview="feast-table"] use'),
  ).toHaveAttribute("transform", "scale(3 2)");
  await up();
  const table = board.locator('g[data-map-row] use[href$="-feast-table"]');
  await expect(table).toHaveCount(1);
  await expect(table).toHaveAttribute("transform", "scale(3 2)");
  await click("Paint chair");
  for (const [x, y] of [
    [3, 3],
    [7, 3],
    [5, 2],
    [5, 5],
  ]) {
    await down(await point(x, y));
    await up();
  }
  await expect(
    board.locator('g[data-map-row] use[href$="-chair"]'),
  ).toHaveCount(4);
  await board.screenshot({ path: info.outputPath("tavern.png") });
  await page
    .locator(".map-object-picker")
    .screenshot({ path: info.outputPath("picker.png") });
  await click("Select");
  await down(await point(6, 4));
  await up();
  await expect(width).toHaveValue("3");
  await expect(height).toHaveValue("2");
  await width.fill("4");
  await width.blur();
  await expect(page.getByText(/Choose clear tiles/)).toBeVisible();
  await expect(width).toHaveValue("3");
  await down(await point(6, 4));
  await move(await point(11, 6));
  await up();
  await expect(
    board.locator(
      'g[data-map-row="5"][transform="translate(288 160)"] use[href$="-feast-table"]',
    ),
  ).toBeVisible();
  await width.fill("4");
  await width.blur();
  await expect(table).toHaveAttribute("transform", "scale(4 2)");
  await click("Erase");
  await down(await point(12, 6));
  await up();
  await expect(table).toHaveCount(0);
  await click("Undo");
  await expect(table).toHaveCount(1);
  await click("Save map");
  await expect(button("Edit map")).toBeVisible();
  const {
    maps: [map],
  } = await post("maps", { id, action: "library" });
  const { plan } = await post("maps", { action: "edit", id, map: map.id });
  const tiles = plan.layers[0].looks[0].tiles;
  expect(Object.keys(tiles)).toHaveLength(5);
  expect(tiles["9,5"].object).toMatchObject({
    kind: "feast-table",
    width: 4,
    height: 2,
  });
  await click("Edit map");
  await expect(table).toHaveAttribute("transform", "scale(4 2)");
});

test("Presets preview each floor and undo or redo the entire building as one edit", async ({
  page,
  baseURL,
}) => {
  const { board, down, move, up, point, post, id } = await openMap(
    page,
    baseURL!,
    "Presets",
  );
  const { click, button } = controls(page);
  const layers = page
    .getByRole("group", { name: "Map layers" })
    .getByRole("button");
  const levels = page.getByRole("group", { name: "Preview floors" });
  const type = page.getByRole("combobox", { name: "Building or scene" });
  const variation = page.getByRole("combobox", { name: "Variation" });
  const table = board.locator('g[data-map-row] use[href$="-feast-table"]');
  await click("Presets");
  await type.selectOption("Tavern");
  await expect(levels).toContainText("1 floor");
  await type.selectOption("Inn");
  await variation.selectOption("The Stag and Star");
  await expect(levels).toContainText("Wine cellar");
  await expect(levels).toContainText("3 floors");
  await variation.selectOption("The Copper Kettle");
  await levels.getByRole("button", { name: /Guest rooms/ }).click();
  await expect(
    page.locator('.map-preset-art g[data-map-row] use[href$="-bed"]').first(),
  ).toBeVisible();
  await expect(layers).toHaveCount(1);
  // Keep the screenshot from scrolling the board halfway through a drag.
  await page.locator(".map-layout").scrollIntoViewIfNeeded();
  const preview = board.locator("[data-preset-preview]");
  const from = await point(1, 0),
    to = await point(2, 0);
  await down(from);
  await move(to);
  await expect(preview).toHaveAttribute("transform", "translate(64 0)");
  await expect(preview).toHaveAttribute(
    "data-preset-preview",
    "The Copper Kettle",
  );
  await expect(layers).toHaveCount(1);
  await expect(table).toHaveCount(1);
  await page
    .locator(".map-layout")
    .screenshot({ path: test.info().outputPath("presets.png") });
  await up();
  await expect(preview).toHaveCount(0);
  await expect(table).toHaveCount(1);
  await expect(layers).toHaveCount(2);
  await expect(button("Select")).toHaveAttribute("aria-pressed", "true");
  await click("Guest rooms");
  await expect(
    board.locator('g[data-map-row] use[href$="-bed"]').first(),
  ).toBeVisible();
  await click("Undo");
  await expect(layers).toHaveCount(1);
  await expect(board.locator("g[data-map-row]")).toHaveCount(0);
  await click("Erase");
  await board.press("Enter");
  await expect(button("Redo")).toBeEnabled();
  await click("Presets");
  await down(await point(9, 4));
  await up();
  await expect(page.locator(".map-editor-message")).toContainText(
    "Move inward",
  );
  await expect(layers).toHaveCount(1);
  await click("Redo");
  await expect(layers).toHaveCount(2);
  await click("Select");
  await click("Ground floor");
  await expect(table).toHaveCount(1);
  await board.press("Control+z");
  await expect(layers).toHaveCount(1);
  await board.press("Control+Shift+z");
  await expect(layers).toHaveCount(2);
  await down(await point(5, 7));
  await up();
  await click("Remove object");
  await expect(table).toHaveCount(0);
  await click("Undo");
  await expect(table).toHaveCount(1);
  await click("Wall");
  await down(await point(0, 0));
  await up();
  await expect(button("Redo")).toBeDisabled();
  await click("Save map");
  await expect(button("Edit map")).toBeVisible();
  const {
    maps: [map],
  } = await post("maps", { id, action: "library" });
  const { plan } = await post("maps", { id, action: "edit", map: map.id });
  expect(plan.layers).toHaveLength(2);
  expect(plan.layers[0].looks[0].tiles["12,1"].object.destination).toEqual({
    layer: plan.layers[1].id,
    x: 12.5,
    y: 1.5,
  });
  await click("Edit map");
  await expect(table).toHaveCount(1);
  await expect(layers).toHaveCount(2);
});

test("A three-story inn can start upstairs and reuse the ground floor for its cellar", async ({
  page,
  baseURL,
}) => {
  const { board } = await openMap(page, baseURL!, "Loft");
  const { click, button } = controls(page);
  await click("Floor");
  await click("Paint grass");
  await board.press("Enter");
  const grass = board.locator('[data-floor="grass"]');
  await expect(grass).toHaveCount(1);
  await click("Add above");
  await click("Presets");
  await page
    .getByRole("combobox", { name: "Variation" })
    .selectOption("The Stag and Star");
  const preview = page.getByRole("group", { name: "Preview floors" });
  await expect(
    preview.getByRole("button", { name: /Wine cellar/ }),
  ).toContainText("Ground floor");
  await expect(
    preview.getByRole("button", { name: /Common room/ }),
  ).toContainText("Upper floor");
  await board.press("Enter");
  await expect(page.locator(".map-editor-message")).toContainText(
    "Ground floor",
  );
  await expect(button("Sleeping loft")).toHaveCount(0);
  await page.getByLabel("Replace painted floors").check();
  await board.press("Enter");
  await expect(button("Sleeping loft")).toBeVisible();
  await expect(button("Upper floor")).toHaveAttribute("aria-pressed", "true");
  await expect(board.locator('[data-floor="wood"]')).toHaveCount(1);
  await click("Ground floor");
  await expect(grass).toHaveCount(0);
  await expect(board.locator('[data-floor="stone"]')).toHaveCount(1);
  await click("Undo");
  await expect(button("Sleeping loft")).toHaveCount(0);
  await click("Ground floor");
  await expect(grass).toHaveCount(1);
  await board.press("Control+y");
  await expect(grass).toHaveCount(0);
  await expect(button("Sleeping loft")).toBeVisible();
});
