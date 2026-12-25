import { archiveExample } from "./legacy-map-fixture.ts";
import {
  miniatureGroups,
  miniatureSheets,
} from "../packages/domain/map-miniatures.ts";

import { bank } from "./bank-fixture.ts";
import { test, expect } from "./browser.ts";
import { controls } from "./character.ts";

test("Recover the old cast", async ({ page, baseURL }, info) => {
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
  const { click, button, capture } = controls(page);
  const original = archiveExample([]);
  original.tokens[1].npc = "missing";
  const map = crypto.randomUUID();
  await page.evaluate(
    ({ map, id, player, plan }) =>
      sessionStorage.setItem(
        "tallycloak-map:" + player + ":" + id + ":" + map,
        JSON.stringify({ map, revision: 0, plan }),
      ),
    { map, id, player: user.id, plan: original },
  );
  await page.reload();
  await click("Resume draft");
  await expect(button("Spawn")).toHaveCount(0);
  await click("Save map");
  const b = bank();
  await post("gm-session", {
    action: "save",
    id,
    state: b.state,
    reason: "Roster",
    revision: 0,
  });
  await page.goto("/#gm");
  await click("Encounters");
  await click("Attach map");
  await click("Import placements");
  await click("Cancel import");
  await click("Import placements");
  await page.getByLabel("Link Player start").selectOption("omit");
  await page.getByLabel("Link Archivist").selectOption("one");
  await page.getByLabel("Link Vault sentinel").selectOption("two");
  await click("Use placements");
  await click("Place one");
  await click("Miniature · Scholar");
  const dialog = page;
  const choices = dialog.getByRole("group", { name: "Miniature", exact: true });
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
    dialog
      .getByRole("group", { name: "Miniature", exact: true })
      .getByRole("button"),
  ).toHaveCount(16);
  await click("Next");
  await click("Previous");
  await search.fill("unknown miniature");
  await expect(dialog.getByText("No matching miniatures.")).toBeVisible();
  await search.fill("ELEMENTAL");
  await click("Use water elemental miniature");
  await click("Miniature · Water elemental");
  await capture("import-placements");
  // Keep private notes out of the recovered board.
  const {
    locations: [location],
  } = await post("maps", { id, action: "library" });
  const { run } = await post("maps", {
    id,
    action: "inspectInstance",
    instance: location.id,
  });
  expect(run.plan.tokens).toEqual([]);
  expect(JSON.stringify(run)).not.toContain("Private merchant story");
});
