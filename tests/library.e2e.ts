import { test, expect, type Page } from "./browser.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { records } from "../packages/content/catalog.ts";
import { grantedActions, featFact } from "../packages/content/feat-facts.ts";
import { spellList } from "../packages/content/spells.ts";
import { spellRules } from "../packages/content/spell-rules.ts";
import { stock } from "../packages/content/gear.ts";
import type { State } from "../packages/domain/model.ts";

// Restore a single isolated test character. These deliberately broad inventory
// and feat sets exercise visibility and routing, not character eligibility.
async function library(page: Page, state: State) {
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const original = roster.findLast((s: { sample: boolean }) => s.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + original.id)
  ).json();
  state.sample = false;
  state.build.name = "Library test";
  backup.events = [{ ...backup.events[0], state }];
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Settings");
  await click("Restore backup as a copy");
  const dialog = page.getByRole("dialog");
  await dialog.locator("[type=file]").setInputFiles({
    name: "library.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
  const rows = async () =>
    page.locator(".actionresults .playentry").evaluateAll((nodes) =>
      nodes.map((n) => ({
        action: n.getAttribute("aria-label")!,
        name: n.querySelector("b")!.textContent!,
        cost: n.querySelector(".entrycost")!.textContent!,
        detail: n.querySelector("small")!.textContent!,
      })),
    );
  return { click, dialog, rows };
}
for (let start = 0; start < spellList.length; start += 225) {
  const spells = spellList.slice(start, start + 225);
  test(
    "The spell list labels every outgoing cost and offers only reaction spells under Reactions · " +
      start,
    async ({ page }) => {
      const s = rangerSample();
      s.spells = spells.map(({ label, rank }) => ({
        label,
        rank,
        source: "Catalog",
        cost: null,
      }));
      const { click, rows } = await library(page, s);
      await click("Filter spells");
      const visible = await rows();
      expect(visible).toHaveLength(spells.length);
      const reactions: string[] = [];
      for (const { label, rank } of spells) {
        const row = visible.find((x) => x.name === label)!;
        const rule = spellRules.get(label.toLowerCase())!;
        const cost = rule.minutes
          ? rule.minutes + " min"
          : rule.variable
            ? rule.variable[0] + "–" + rule.variable.at(-1) + " actions"
            : rule.actions === -1
              ? "Reaction"
              : rule.actions === 0
                ? "Free"
                : rule.actions === 1
                  ? "1 action"
                  : rule.actions + " actions";
        expect(row.cost, label).toBe(cost);
        expect(row.detail, label).toContain(rank ? "Rank " + rank : "Cantrip");
        expect(row.detail, label).not.toContain("Manual resolution");
        if (rule.actions === -1) reactions.push(label);
      }
      await click("Filter reactions");
      expect(
        (await rows())
          .filter((r) => r.action.startsWith("Cast "))
          .map((x) => x.name),
      ).toEqual(reactions);
    },
  );
}
for (let start = 0; start < stock.length; start += 225) {
  const group = stock.slice(start, start + 225);
  test(
    "Every carried stock entry has a use path and each consumable states what will be spent · " +
      start,
    async ({ page }) => {
      const s = rangerSample();
      s.items = group.map(({ label, category }) => ({
        label,
        stockId: label,
        category,
        quantity: 2,
        equipped: false,
      }));
      const { click, rows } = await library(page, s);
      await click("Filter equipment");
      const visible = await rows();
      expect(visible).toHaveLength(group.length);
      for (const { label, category } of group) {
        const row = visible.find((x) => x.name === label)!;
        expect(row.action, label).toBe("Use " + label);
        expect(row.detail, label).not.toBe("");
        if (category === "Consumables")
          expect(row.detail, label).toContain("Consumes 1 · 2 left");
        if (["Wands", "Scrolls"].includes(category))
          expect(row.cost, label).toBe("Cast");
      }
    },
  );
}
const feats = records.filter(
  (r) =>
    r.kind.endsWith(" feat") || (r.kind === "Archetype" && featFact(r.name)),
);
for (let start = 0; start < feats.length; start += 180) {
  const group = feats.slice(start, start + 180);
  test(
    "Recorded feats and granted actions are findable with their timing, catalog rows " +
      (start + 1) +
      "–" +
      (start + group.length),
    async ({ page }) => {
      const s = rangerSample();
      const names = new Set(group.map((r) => r.name));
      s.progress!.feats = Array.from(names, (label) => ({
        label,
        kind: "Class" as const,
        level: 1,
      }));
      for (const [name, { parent }] of grantedActions)
        if (names.has(parent)) names.add(name);
      const { rows } = await library(page, s);
      const visible = await rows();
      for (const name of names) {
        const fact = featFact(name)!;
        const row = visible.find((x) => x.name === name)!;
        expect(row, name).toBeDefined();
        expect(row.detail.length, name).toBeGreaterThan(10);
        expect(row.cost, name).not.toBe("Variable");
        if (fact.cost === -1)
          expect(row.action, name).toBe("React with " + name);
        else if (fact.cost !== null)
          expect(row.action, name).toBe("Use " + name);
        else if (
          !fact.traits.some((t) => t === "Exploration" || t === "Downtime")
        )
          expect(row.action, name).toBe("View " + name);
      }
    },
  );
}
