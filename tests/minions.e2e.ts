import { expect, test } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
import { createHero } from "../packages/domain/builder.ts";
import { recommend, nextLevel, propose } from "../packages/domain/planner.ts";

test("Familiar daily choices reach the Witch's actual preparation slots and undo together", async ({
  page,
}) => {
  let s = createHero(recommend({ role: "Witch", name: "Wren" }));
  while (s.build.level < 7) s = nextLevel(s, propose(s));
  await openSampleCopy(page, (state) => {
    Object.assign(state, s);
  });
  const { click, dialog, confirm, review, button, capture } = controls(page);
  await click("Companions");
  await click("Edit familiar");
  await click("Cantrip Connection");
  await click("Spell Battery");
  await expect(dialog.locator("select[name=batterySlot]")).toHaveValue(
    "Witch · Rank 1",
  );
  await capture("familiar-daily-magic");
  await review();
  await confirm();
  await click("Spells");
  const rank = button("Add spell to Witch · Rank 1");
  await expect(rank).toContainText("4 / 4 left");
  await click("Choose spells");
  await expect(dialog).toContainText("Cantrips · 6/6");
  await click("Cancel");
  await click("Undo");
  await expect(rank).toContainText("3 / 3 left");
});

test("Independent action and command buttons follow the owner's turn", async ({
  page,
}) => {
  const { click, confirm, capture } = controls(page);
  await openSampleCopy(page, (s) => {
    s.progress!.feats.push({
      kind: "Class",
      level: 1,
      label: "Animal Companion",
    });
    s.familiar = {
      name: "Tern",
      hp: 25,
      max: 25,
      abilities: "Independent",
      notes: "",
    };
  });
  await click("Start encounter");
  await confirm();
  await click("Companions");
  await click("Command Wolf · 1 action");
  await confirm();
  const pets = page.locator(".petgrid");
  await expect(pets).toContainText("Wolf · 2 actions left");
  await capture("companion-actions");
  await click("Support");
  await confirm();
  await expect(pets).toContainText("Wolf · 1 action left");
  await expect(
    pets.getByRole("button", { name: "Wolf Jaws attack 1" }),
  ).toBeDisabled();
  await pets.getByRole("button", { name: "Other action", exact: true }).click();
  await confirm();
  await expect(pets).toContainText("Tern · 0 actions left");
  await click("Overview");
  await expect(page.locator(".turnbar")).toContainText("2 left");
});

test("A chosen eidolon evolution is visible on the shared HP sheet", async ({
  page,
}) => {
  const { click, dialog, confirm } = controls(page);
  await openSampleCopy(page, (s) => {
    s.progress!.feats.push(
      ...[
        "Summoner Dedication",
        "Advanced Weaponry",
        "Energy Heart",
        "Ranged Combatant",
      ].map((label) => ({ label, level: 1, kind: "Class" })),
    );
  });
  await click("Companions");
  await click("Edit");
  await dialog.getByLabel("Advanced Weaponry · attack").selectOption("Primary");
  await dialog.getByLabel("Added trait").selectOption("shove");
  await dialog.getByLabel("Energy Heart · attack").selectOption("Secondary");
  await dialog.getByLabel("Damage and resistance").selectOption("fire");
  await dialog.getByLabel("Ranged Combatant · damage").selectOption("spirit");
  await click("Review companion");
  await confirm();
  await expect(page.locator(".petgrid")).toContainText("Primary gains shove");
  await expect(page.locator(".petgrid")).toContainText("Secondary deals fire");
  await expect(page.locator(".petgrid")).toContainText("1d4 spirit");
});
