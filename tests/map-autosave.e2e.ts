import { test, expect, reload, type Page } from "./browser.ts";
import { controls } from "./character.ts";
import { blankMap, objectPreset } from "../apps/web/map-editor-tools.ts";

async function workshop(page: Page, baseURL: string, name: string) {
  await page.context().clearCookies();
  const headers: Record<string, string> = { Origin: baseURL };
  async function post(path: string, data: object) {
    const r = await page.request.post("/v1/" + path, { headers, data });
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  const { user } = await post("register", {
    username: name + test.info().project.name,
    password: "isolated map autosave",
  });
  headers["X-Tallycloak-Player"] = user.id;
  const {
    managed: [{ id }],
  } = await post("campaign", { action: "create", name: "Workshop", level: 5 });
  const maps = (action: string, options: object = {}) =>
    post("maps", { id, action, ...options });
  const list = async () => (await maps("library")).maps;
  const read = async () =>
    (await maps("edit", { map: (await list())[0].id })).plan;
  const { click, button, capture } = controls(page);
  await page.goto("/#gm/maps/" + id);
  await click("New map");
  return {
    maps,
    list,
    read,
    click,
    button,
    capture,
    title: page.getByLabel("Map name", { exact: true }),
  };
}

test("Map edits and undo survive reload without leaving the editor to save", async ({
  page,
  baseURL,
}) => {
  const { list, read, click, button, title } = await workshop(
    page,
    baseURL!,
    "Drawing",
  );
  await click("Select");
  expect(await list()).toHaveLength(0);
  await title.fill("Lantern Hall");
  await click("Wall");
  const board = page.getByRole("application", { name: "Map board" });
  await board.focus();
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await list()).map((m: { name: string }) => m.name))
    .toEqual(["Lantern Hall"]);
  await expect
    .poll(
      async () => (await read()).layers[0].looks[0].tiles["0,0"]?.object?.kind,
    )
    .toBe("wall");
  await expect(button("Wall")).toHaveAttribute("aria-pressed", "true");
  await click("Undo");
  await expect
    .poll(async () => (await read()).layers[0].looks[0].tiles)
    .toEqual({});
  await click("Redo");
  await click("Add below");
  await expect.poll(async () => (await read()).layers.length).toBe(2);
  await expect(page.getByText("Autosaved", { exact: true })).toBeVisible();
  await reload(page);
  await click("Edit map");
  await expect(title).toHaveValue("Lantern Hall");
  await expect(board.locator("g[data-map-row]")).toHaveCount(1);
  await title.fill("Lantern Keep");
  await click("Save map");
  await expect(button("Edit map")).toBeVisible();
  expect(await list()).toMatchObject([{ name: "Lantern Keep" }]);
  await click("Duplicate");
  await title.fill("Second hall");
  await expect
    .poll(async () => (await list()).map((m: { name: string }) => m.name))
    .toEqual(["Second hall", "Lantern Keep"]);
});

test("Losing the first response and editing during a save preserves the latest map exactly once", async ({
  page,
  baseURL,
}) => {
  const { click, button, list, read, title } = await workshop(
    page,
    baseURL!,
    "Delayed",
  );
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  let first = true;
  await page.route("**/v1/maps", async (route) => {
    if (!first || route.request().postDataJSON().action !== "autosave")
      return route.continue();
    first = false;
    await route.fetch();
    await wait;
    await route.abort();
  });
  await title.fill("Before response");
  try {
    await expect.poll(async () => (await list()).length).toBe(1);
    await title.fill("After response");
    await click("Add above");
    await expect(button("Undo")).toBeEnabled();
  } finally {
    release();
  }
  await expect
    .poll(async () => (await read()).layers.length, { timeout: 12000 })
    .toBe(2);
  expect(await list()).toMatchObject([{ name: "After response", revision: 2 }]);
  await expect(title).toHaveValue("After response");
});

test("A failed save can be recovered in this tab after a reload", async ({
  page,
  baseURL,
}) => {
  const { click, list, read, title } = await workshop(
    page,
    baseURL!,
    "Recovery",
  );
  await page.route("**/v1/maps", (route) =>
    route.request().postDataJSON().action === "autosave"
      ? route.abort()
      : route.continue(),
  );
  await title.fill("Survives a reload");
  await click("Add below");
  const board = page.getByRole("application", { name: "Map board" });
  const before = await board.boundingBox();
  await expect(
    page.getByRole("alert").filter({ hasText: /save/i }),
  ).toBeVisible();
  expect(await board.boundingBox()).toEqual(before);
  expect(await list()).toHaveLength(0);
  await reload(page);
  await page.unroute("**/v1/maps");
  await click("Resume draft");
  await expect(title).toHaveValue("Survives a reload");
  await expect.poll(async () => (await list()).length).toBe(1);
  expect((await read()).layers).toHaveLength(2);
});

test("Conflicting edits can be saved as a copy without replacing the newer library version", async ({
  page,
  baseURL,
}) => {
  const { maps, list, click, title, capture } = await workshop(
    page,
    baseURL!,
    "Conflict",
  );
  await title.fill("Courtyard");
  await expect(page.getByText("Autosaved", { exact: true })).toBeVisible();
  const [entry] = await list();
  const draft = await maps("edit", { map: entry.id });
  await maps("save", { ...draft, plan: { ...draft.plan, name: "Other tab" } });
  await title.fill("My version");
  await expect(
    page.getByRole("button", { name: "Save as copy" }),
  ).toBeVisible();
  await capture("map-conflict");
  await click("Save as copy");
  await expect
    .poll(async () => (await list()).map((m: { name: string }) => m.name))
    .toEqual(["My version", "Other tab"]);
});

test("Switching screens during an autosave finishes queued edits in the background", async ({
  page,
  baseURL,
}) => {
  const { title, list, click } = await workshop(page, baseURL!, "Leaving");
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/v1/maps", async (route) => {
    if (route.request().postDataJSON().action !== "autosave")
      return route.continue();
    const response = await route.fetch();
    await wait;
    await route.fulfill({ response });
  });
  await title.fill("Original draft");
  try {
    await expect.poll(async () => (await list()).length).toBe(1);
    await title.fill("Ready for play");
    await click("Campaign settings");
    await expect(title).toHaveCount(0);
  } finally {
    release();
  }
  await expect.poll(async () => (await list())[0].name).toBe("Ready for play");
  await click("Maps");
  await expect(page.getByText("Ready for play", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Resume draft" })).toHaveCount(
    0,
  );
});

test("Large designs still save when they exceed the browser keepalive limit", async ({
  page,
  baseURL,
}) => {
  const { maps, click, read, title } = await workshop(page, baseURL!, "Large");
  await click("Cancel");
  const plan = blankMap();
  for (let i = 0; i < 150; i++)
    plan.layers[0].looks[0].tiles[(i % 32) + "," + Math.floor(i / 32)] = {
      object: { ...objectPreset("chest"), clue: "A".repeat(400) },
    };
  await maps("save", { plan, revision: 0 });
  await reload(page);
  await click("Edit map");
  await title.fill("Packed vault");
  await expect.poll(async () => (await read()).name).toBe("Packed vault");
  expect(Object.keys((await read()).layers[0].looks[0].tiles)).toHaveLength(
    150,
  );
});
