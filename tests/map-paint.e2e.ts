import { test, expect, type Page } from "./browser.ts";
import {
  propGroups,
  propViewSheets,
  objectLabel,
} from "../packages/domain/map-props.ts";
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
  await expect(layers).toHaveCount(3);
  await expect(button("Select")).toHaveAttribute("aria-pressed", "true");
  await click("Roof");
  await expect(board.locator('[data-floor="roof"]')).toHaveCount(1);
  await board.screenshot({ path: test.info().outputPath("roof.png") });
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
  await expect(layers).toHaveCount(3);
  await click("Select");
  await click("Ground floor");
  await expect(table).toHaveCount(1);
  await board.press("Control+z");
  await expect(layers).toHaveCount(1);
  await board.press("Control+Shift+z");
  await expect(layers).toHaveCount(3);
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
  expect(plan.layers).toHaveLength(3);
  expect(plan.layers[2].looks[0].tiles["2,0"].floor).toBe("roof");
  expect(plan.layers[0].looks[0].tiles["12,1"].object.destination).toEqual({
    layer: plan.layers[1].id,
    x: 12.5,
    y: 1.5,
  });
  await click("Edit map");
  await expect(table).toHaveCount(1);
  await expect(layers).toHaveCount(3);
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

test("Rotate a preset before and during placement, then save all floors in the previewed orientation", async ({
  page,
  baseURL,
}) => {
  const { board, down, up, point, post, id } = await openMap(
    page,
    baseURL!,
    "Rotate",
  );
  const { click, button } = controls(page);
  const controlsBar = page.getByRole("group", { name: "Rotate preset" });
  const levels = page.getByRole("group", { name: "Preview floors" });
  await click("Presets");
  await click("Rotate left");
  await expect(controlsBar).toContainText("270°");
  await expect(levels).toContainText("10 × 12 tiles");
  await board.press("Enter");
  await expect(page.locator(".map-editor-message")).toContainText("10 × 12");
  await click("Rotate right");
  await expect(page.locator(".map-editor-message")).toHaveCount(0);
  await expect(controlsBar).toContainText("0°");
  await page
    .getByRole("combobox", { name: "Variation" })
    .selectOption("The Stag and Star");
  await page.evaluate(async (sheets) => {
    for (const name of sheets) {
      const image = new Image();
      image.src = "/" + name + ".webp";
      await image.decode();
      if (image.naturalWidth !== 768 || image.naturalHeight !== 768)
        throw Error(name);
    }
  }, propViewSheets);
  const feast = page
    .locator('.map-preset-art g[data-map-row] use[href$="-feast-table"]')
    .first();
  await expect(feast).toHaveAttribute("transform", "scale(2 1)");
  await click("Rotate right");
  await expect(feast).toHaveAttribute("href", /-left-feast-table$/);
  await expect(feast).toHaveAttribute(
    "transform",
    /^scale\(1 2\).*scale\(1\.45 1\)/,
  );
  await click("Rotate right");
  await expect(feast).toHaveAttribute("href", /-back-feast-table$/);
  await expect(feast).toHaveAttribute("transform", "scale(2 1)");
  await click("Rotate right");
  await expect(feast).toHaveAttribute(
    "transform",
    /^scale\(1 2\).*scale\(-1\.45 1\)/,
  );
  await click("Rotate right");
  await levels.getByRole("button", { name: /Sleeping loft/ }).click();
  await board.press("Shift+r");
  await expect(controlsBar).toContainText("270°");
  await expect(
    levels.getByRole("button", { name: /Sleeping loft/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".map-preset-art > div > svg")).toHaveAttribute(
    "viewBox",
    "0 0 288 320",
  );
  await board.press("r");
  await page.locator(".map-layout").scrollIntoViewIfNeeded();
  const preview = board.locator("[data-preset-preview]");
  const at = await point(3, 0);
  await down(at);
  await expect(preview.locator(":scope > g > svg")).toHaveAttribute(
    "viewBox",
    "0 0 320 288",
  );
  await page.keyboard.press("r");
  await expect(controlsBar).toContainText("90°");
  await expect(preview.locator(":scope > g > svg")).toHaveAttribute(
    "viewBox",
    "0 0 288 320",
  );
  await expect(preview).toHaveAttribute("transform", "translate(96 0)");
  await expect(
    preview.locator(
      '[data-map-row="4"][transform="translate(160 128)"] use[href$="-bar-counter"]',
    ),
  ).toHaveCount(1);
  if (test.info().project.name === "desktop")
    await page
      .locator(".map-layout")
      .screenshot({ path: test.info().outputPath("rotation.png") });
  await up();
  const counter = board.locator(
    '[data-map-row="4"][transform="translate(256 128)"] use[href$="-bar-counter"]',
  );
  await expect(counter).toHaveAttribute("href", /-left-bar-counter$/);
  await expect(counter).toHaveAttribute("transform", /^scale\(1 3\)/);
  await expect(counter).not.toHaveAttribute("transform", /rotate/);
  await expect(button("Sleeping loft")).toBeVisible();
  await click("Undo");
  await expect(button("Sleeping loft")).toHaveCount(0);
  await expect(board.locator("g[data-map-row]")).toHaveCount(0);
  await click("Presets");
  await click("Rotate left");
  await expect(button("Redo")).toBeEnabled();
  await click("Redo");
  await click("Select");
  await expect(counter).toHaveCount(1);
  await click("Save map");
  await expect(button("Edit map")).toBeVisible();
  const {
    maps: [map],
  } = await post("maps", { id, action: "library" });
  const { plan } = await post("maps", { id, action: "edit", map: map.id });
  const [cellar, ground, loft] = plan.layers;
  const tiles = ground.looks[0].tiles;
  expect(tiles["8,4"].object).toMatchObject({
    kind: "bar-counter",
    height: 3,
    facing: "left",
  });
  expect(tiles["3,4"].object.kind).toBe("door");
  expect(tiles["6,3"].object.destination).toEqual({
    layer: cellar.id,
    x: 6.5,
    y: 3.5,
  });
  expect(tiles["6,8"].object.destination).toEqual({
    layer: loft.id,
    x: 6.5,
    y: 8.5,
  });
  expect(loft.looks[0].tiles["6,8"].object.destination).toEqual({
    layer: ground.id,
    x: 6.5,
    y: 8.5,
  });
  await click("Edit map");
  await expect(counter).toHaveAttribute("href", /-left-bar-counter$/);
  await click("Fit map");
  await click("Select");
  await down(await point(8, 5));
  await up();
  const view = page.getByLabel("Artwork view");
  await expect(view).toHaveValue("left");
  await view.selectOption("back");
  await expect(counter).toHaveAttribute("href", /-back-bar-counter$/);
  await view.selectOption("auto");
  await expect(counter).toHaveAttribute("href", /-left-bar-counter$/);
  await click("Wine cellar");
  await expect(board.locator('[data-exterior="wall"]')).toHaveCount(1);
  await expect(board.locator('[data-floor="stone"]')).toHaveCount(1);
  await board.screenshot({ path: test.info().outputPath("cellar.png") });
  await click("Sleeping loft");
  await expect(board.locator('[data-exterior="wall"]')).toHaveCount(0);
  await expect(board.locator('[data-floor="void"]')).toHaveCount(1);
  await expect(board.locator('[data-floor="wood"]')).toHaveCount(1);
  await board.screenshot({ path: test.info().outputPath("loft.png") });
  await click("Roof");
  await expect(board.locator('[data-floor="roof"]')).toHaveCount(1);
  await expect(board.locator('[data-floor="void"]')).toHaveCount(1);
});

test("Grow from visible map edges, follow the edge at high zoom and undo the entire extension", async ({
  page,
  baseURL,
}) => {
  const { board, down, up, point } = await openMap(page, baseURL!, "Edges");
  const { click, button } = controls(page);
  const size = page.locator(".map-size-tools");
  const viewport = page.locator(".map-scroll");
  await down(await point(0, 0));
  await up();
  await click("Add column on the left");
  await click("Add row above");
  await expect(size).toContainText("17 × 11");
  const wall = board.locator("g[data-map-row]");
  await expect(wall).toHaveAttribute("transform", "translate(32 32)");
  await click("Add row below");
  await button("Add column on the right").click({ modifiers: ["Shift"] });
  await expect(size).toContainText("22 × 12");
  await click("Undo");
  await expect(size).toContainText("17 × 12");
  await click("Redo");
  await click("Focus mode");
  await click("Fit map");
  for (const action of [
    "Add row above",
    "Add row below",
    "Add column on the left",
    "Add column on the right",
  ])
    await expect(button(action)).toBeInViewport({ ratio: 0.95 });
  for (let i = 0; i < 9 && (await button("Zoom in").isEnabled()); i++)
    await click("Zoom in");
  await viewport.evaluate((el) => el.scrollTo(el.scrollWidth, el.scrollHeight));
  const right = button("Add column on the right"),
    bottom = button("Add row below");
  const tile = (await board.boundingBox())!.width / 22;
  await expect(right).toBeInViewport({ ratio: 0.95 });
  await expect(bottom).toBeInViewport({ ratio: 0.95 });
  await right.click();
  await expect(size).toContainText("23 × 12");
  await expect(right).toBeInViewport({ ratio: 0.95 });
  expect((await board.boundingBox())!.width / 23).toBeCloseTo(tile, 1);
  await bottom.click();
  await expect(size).toContainText("23 × 13");
  await expect(bottom).toBeInViewport({ ratio: 0.95 });
  await click("Exit focus mode");
  await click("Save map");
  await click("Edit map");
  await expect(size).toContainText("23 × 13");
  await expect(wall).toHaveAttribute("transform", "translate(32 32)");
});

test("A sewer on a lower layer fills voids under the street without replacing the street", async ({
  page,
  baseURL,
}) => {
  const { board, down, up, point } = await openMap(page, baseURL!, "Drains");
  const { click } = controls(page);
  await click("Floor");
  await click("Paint void");
  await down(await point(2, 2));
  await up();
  await click("Paint grass");
  await down(await point(3, 2));
  await up();
  await click("Add below");
  await click("Presets");
  await page.getByLabel("Building or scene").selectOption("Sewer");
  await expect(page.getByLabel("Include solid ground above")).toBeChecked();
  await board.press("Enter");
  await click("Ground floor");
  await expect(board.locator('[data-floor="void"]')).toHaveCount(0);
  await expect(board.locator('[data-floor="stone"]')).toHaveCount(1);
  await expect(board.locator('[data-floor="grass"]')).toHaveCount(1);
  await click("Undo");
  await click("Ground floor");
  await expect(board.locator('[data-floor="void"]')).toHaveCount(1);
  await expect(board.locator('[data-floor="stone"]')).toHaveCount(0);
});
