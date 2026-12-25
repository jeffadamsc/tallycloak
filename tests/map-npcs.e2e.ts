import {
  miniatureGroups,
  miniatureSheets,
} from "../packages/domain/map-miniatures.ts";
import { test, expect } from "./browser.ts";
import { controls } from "./character.ts";

test("Create NPCs from empty and exhausted spawn lists while keeping the map and public token art", async ({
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
    username: "MapArtist-" + info.project.name,
    password: "isolated miniature testing",
  });
  headers["X-Tallycloak-Player"] = user.id;
  const {
    managed: [{ id }],
  } = await post("campaign", { action: "create", name: "Market", level: 5 });
  await page.goto("/#gm/maps/" + id);
  const { click, capture, button, dialog } = controls(page);
  const board = page.getByRole("application", { name: "Map board" });
  async function tile(x: number) {
    await board.scrollIntoViewIfNeeded();
    const rect = (await board.boundingBox())!;
    await board.click({
      position: {
        x: (rect.width * (x + 0.5)) / 32,
        y: (rect.height * 9.5) / 24,
      },
    });
  }

  await click("New map");
  await click("Fit map");
  await page.getByLabel("Map name").fill("The hidden market");
  await click("Spawn");
  await page.getByLabel("Token type").selectOption("NPC");
  const pick = page.getByRole("combobox", {
    name: "Campaign NPC",
    exact: true,
  });
  await expect(pick).toBeDisabled();
  await expect(page.getByText("No NPCs in this campaign yet.")).toBeVisible();
  await click("Create NPC");
  await expect(dialog).toBeVisible();
  await click("Back to map");
  await expect(page.getByLabel("Map name")).toHaveValue("The hidden market");
  await click("Create NPC");
  await dialog.getByLabel("NPC role").selectOption("archer");
  await dialog.getByLabel("NPC name").fill("Anwen");
  await dialog.getByLabel("GM story notes").fill("Private merchant story");
  await click("NPC art · Archer");
  const choices = dialog.getByRole("group", { name: "NPC art" });
  const sheets = new Set<string>();
  for (const [label, items] of Object.entries(miniatureGroups)) {
    await dialog.getByLabel("Miniature category").selectOption({ label });
    const images = await choices.locator("svg").evaluateAll((cells) =>
      cells.map((svg) => ({
        sheet: svg.querySelector("image")!.getAttribute("href")!,
        cell: svg.getAttribute("viewBox"),
        name: svg.closest("button")!.getAttribute("aria-label"),
      })),
    );
    expect(images.map((image) => image.name)).toEqual(
      items.map((m) => "Use " + m + " miniature"),
    );
    expect(new Set(images.map((image) => image.cell)).size).toBe(16);
    expect(
      images.every((image) => image.sheet === images[0].sheet),
    ).toBeTruthy();
    sheets.add(images[0].sheet);
    await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      if (img.naturalWidth !== img.naturalHeight || img.naturalWidth < 1024)
        throw Error(src);
    }, images[0].sheet);
    if (info.project.name === "desktop")
      await choices.screenshot({
        path: info.outputPath("miniatures-" + label + ".png"),
      });
  }
  expect([...sheets]).toEqual(
    miniatureSheets.map((name) => "/" + name + ".webp"),
  );
  await dialog
    .getByLabel("Miniature category")
    .selectOption({ label: "Monsters" });
  await expect(button("Use dragon miniature")).toBeVisible();
  const search = dialog.getByLabel("Search miniatures");
  await search.fill("a");
  await expect(
    dialog.getByRole("group", { name: "NPC art" }).getByRole("button"),
  ).toHaveCount(16);
  await click("Next");
  await click("Previous");
  await search.fill("unknown miniature");
  await expect(dialog.getByText("No matching miniatures.")).toBeVisible();
  await search.fill("ELEMENTAL");
  await click("Use water elemental miniature");
  await click("NPC art · Water elemental");
  await click("Use automatic art · Archer");
  await click("NPC art · Archer");
  await capture("map-npc-creation");
  await click("Use merchant miniature");
  const save = () =>
    dialog.getByRole("button", { name: "Create NPC", exact: true }).click();
  await save();
  await expect(dialog).toBeHidden();
  await expect(pick).not.toHaveValue("");
  const first = await pick.inputValue();
  await expect(
    page.getByRole("textbox", { name: "Token name", exact: true }),
  ).toHaveValue("Anwen");
  await click("Token art · Merchant");
  await click("Use rogue miniature");
  await page
    .getByRole("textbox", { name: "Token name", exact: true })
    .fill("Masked trader");
  await tile(13);
  await expect(pick).toBeDisabled();
  await expect(
    page.getByText("All campaign NPCs are assigned on this map."),
  ).toBeVisible();
  await click("Create NPC");
  await dialog.getByLabel("Build with PC rules").check();
  await dialog.getByLabel("NPC class").selectOption("Wizard");
  await expect(button("NPC art · Wizard")).toBeVisible();
  await dialog.getByLabel("NPC ancestry").selectOption("Elf");
  await expect(button("NPC art · Elf")).toBeVisible();
  await dialog.getByLabel("NPC name").fill("Anwen");
  await save();
  await expect(dialog).toBeHidden();
  const second = await pick.inputValue();
  expect(second).toBeTruthy();
  expect(second).not.toBe(first);
  await expect(button("Token art · Elf")).toBeVisible();
  await tile(14);
  await expect(page.getByLabel("Map name")).toHaveValue("The hidden market");
  await page.getByLabel("Token type").selectOption("Creature");
  await page
    .getByRole("textbox", { name: "Token name", exact: true })
    .fill("Fire elemental");
  await click("Token art · Fire elemental");
  await click("Use lich miniature");
  await tile(17);
  await expect(board.locator('[data-miniature="lich"] image')).toHaveAttribute(
    "href",
    "/miniatures-supernatural.webp",
  );
  await expect(board.locator('[data-miniature="elf"] image')).toHaveAttribute(
    "href",
    "/miniatures-peoples.webp",
  );
  await click("Show token names");
  await expect(
    board.locator("text").filter({ hasText: "Masked trader" }),
  ).toBeVisible();
  await capture("map-npc-spawns");
  await click("Save map");
  const session = await post("gm-session", { id, action: "read" });
  expect(session.state.npcs).toHaveLength(2);
  expect(session.state.npcs[0]).toMatchObject({
    id: first,
    level: 5,
    art: "merchant",
    story: "Private merchant story",
  });
  expect(session.state.slots).toHaveLength(0);
  await click("Edit map");
  await click("Fit map");
  await click("Select");
  await tile(13);
  await expect(pick).toHaveValue(first);
  await expect(pick.locator("option")).toHaveCount(2);
  await expect(button("Token art · Rogue")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Token name", exact: true }),
  ).toHaveValue("Masked trader");
  await pick.selectOption("");
  await tile(14);
  await expect(pick).toHaveValue(second);
  await pick.selectOption(first);
  await expect(button("Token art · Merchant")).toBeVisible();
  await click("Save map");
  await click("Start map");
  const { run } = await post("maps", { id, action: "library" });
  expect(run.plan.tokens[0].npc).toBeUndefined();
  expect(run.plan.tokens[1]).toMatchObject({
    npc: first,
    art: "merchant",
    name: "Anwen",
  });
  expect(run.plan.tokens[2]).toMatchObject({ kind: "creature", art: "lich" });
  await tile(17);
  await expect(page.getByLabel("Map token")).toHaveValue(run.plan.tokens[2].id);
  expect(JSON.stringify(run)).not.toContain("Private merchant story");
});
