import { test, expect } from "./browser.ts";
import { conditions } from "../packages/content/play.ts";
import { spellList } from "../packages/content/spells.ts";
import { spellRules } from "../packages/content/spell-rules.ts";
import { actionList, actionType } from "../packages/domain/play.ts";
import { featureActions } from "../packages/content/guidance.ts";
import { sample } from "../packages/test-fixtures/sample.ts";

test.beforeEach(async ({ page }) => {
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const original = roster.findLast((s: { sample: boolean }) => s.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + original.id)
  ).json();
  backup.events[0].state = {
    ...sample,
    sample: false,
    build: { ...sample.build, name: "Catalog test" },
  };
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Settings");
  await click("Restore backup as a copy");
  const dialog = page.getByRole("dialog");
  await dialog.locator("[type=file]").setInputFiles({
    name: "catalog.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
});
test("Every shared action is discoverable under its timing, with a visible cost and guidance", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const shared = actionList(sample).filter((x) => !featureActions.has(x.name));
  expect(shared).toHaveLength(95);
  const costs: Record<string, RegExp> = {
    "Single actions": /^1 action$/,
    Activities: /^2 actions$/,
    "Free actions": /^(Free|Triggered free)$/,
    Exploration: /^Exploration/,
    Downtime: /^Downtime/,
    Automatic: /^Automatic$/,
    Variable: /^Variable$/,
    Reactions: /^Reaction$/,
  };
  await click("Filter actions");
  const filter = page.getByLabel("Action type", { exact: true });
  for (const [kind, pattern] of Object.entries(costs)) {
    if (kind === "Reactions") await click("Filter reactions");
    else await filter.selectOption({ label: kind });
    const rows = await page
      .locator(".actionresults .playentry")
      .evaluateAll((nodes) =>
        nodes.map((n) => [
          n.querySelector("b")!.textContent!,
          n.querySelector(".entrycost")!.textContent!,
          n.querySelector("small")!.textContent!,
        ]),
      );
    for (const action of shared.filter((a) => actionType(a) === kind)) {
      const matches = rows.filter(([name]) => name === action.name);
      expect(matches, action.name).toHaveLength(1);
      expect(matches[0][1], action.name).toMatch(
        action.name === "Delay"
          ? /^Triggered free$/
          : action.name === "Release"
            ? /^Free$/
            : pattern,
      );
      expect(matches[0][2].length, action.name).toBeGreaterThan(12);
    }
  }
  await click("Filter actions");
  await filter.selectOption({ label: "Variable" });
  await click("Use Cast a Spell");
  await expect(
    page.getByRole("button", { name: "Cast Glimmer" }),
  ).toBeVisible();
  await click("Filter actions");
  await click("Use Activate an Item");
  await expect(
    page.getByRole("button", { name: "Use Healing potion", exact: true }),
  ).toBeVisible();
});
test("All built-in conditions switch between plain, valued and persistent fields without carrying stale inputs", async ({
  page,
}) => {
  const numbered = new Set([
    "Clumsy",
    "Doomed",
    "Drained",
    "Dying",
    "Enfeebled",
    "Frightened",
    "Sickened",
    "Slowed",
    "Stunned",
    "Stupefied",
    "Wounded",
  ]);
  await page
    .getByRole("button", { name: "Add condition", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByLabel("Condition or effect");
  expect(conditions.size).toBe(42);
  for (const [label, explanation] of conditions) {
    await name.fill(label);
    await expect(dialog, label).toContainText(explanation);
    await expect(dialog.locator("[name=value]"), label).toHaveCount(
      Number(numbered.has(label)),
    );
    await expect(dialog.locator("[name=damageFormula]"), label).toHaveCount(
      Number(label === "Persistent Damage"),
    );
    await expect(dialog.locator("select[name=duration]"), label).toHaveCount(
      Number(label !== "Persistent Damage"),
    );
  }
});
for (let start = 0; start < spellList.length; start += 45) {
  const group = spellList.slice(start, start + 45);
  test(
    "Incoming spell controls match the catalog from " +
      group[0].label +
      " through " +
      group.at(-1)!.label,
    async ({ page }) => {
      await page
        .getByRole("button", { name: "Incoming effect", exact: true })
        .click();
      const dialog = page.getByRole("dialog");
      const field = dialog.getByLabel("Spell or effect");
      for (const { label, rank, minimum } of group) {
        const rule = spellRules.get(label.toLowerCase())!;
        await field.fill(label);
        await expect(dialog.locator("a.rulesource"), label).toHaveAttribute(
          "href",
          "https://2e.aonprd.com/Spells.aspx?ID=" + rule.id,
        );
        // The default target of Harm is living. Telekinetic Maneuver defaults
        // to Trip, an attack against Reflex DC rather than an opponent's save.
        const defense =
          label === "Harm"
            ? "Fortitude"
            : label === "Telekinetic Maneuver"
              ? "AC"
              : rule.defense;
        const hasSave = ["Reflex", "Fortitude", "Will"].includes(defense);
        await expect(
          dialog.getByLabel("What did the GM call for?"),
          label,
        ).toHaveCount(0);
        await expect(
          dialog.getByLabel("Save DC", { exact: true }),
          label,
        ).toHaveCount(Number(hasSave));
        await expect(dialog.getByLabel("Attacker’s total"), label).toHaveCount(
          Number(defense === "AC"),
        );
        if (hasSave)
          await expect(dialog, label).toContainText(defense + " save");
        if (rank < 10)
          await expect(
            dialog.locator(".incomingsearch select").first(),
            label,
          ).toHaveValue(String(minimum || rank || 1));
        if (rule.variable)
          await expect(
            dialog
              .getByRole("combobox", { name: "Actions", exact: true })
              .locator("option"),
            label,
          ).toHaveCount(rule.variable.length);
      }
    },
  );
}
