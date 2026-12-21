import { test, expect, reload } from "./browser.ts";
import {
  assemble,
  nextLevel,
  propose,
  recommend,
  secondClass,
} from "../packages/domain/planner.ts";

test("A dual-class character applies Assured Evasion and overlapping poison defenses through review, reload and undo", async ({
  page,
}, info) => {
  let character = assemble(
    recommend({
      name: "Ibis " + info.project.name,
      ancestry: "Ratfolk",
      heritage: "Sewer Rat",
      role: "Fighter",
      dual: secondClass("Swashbuckler"),
    }),
    [],
  );
  while (character.build.level < 13)
    character = nextLevel(character, propose(character));
  const { hp } = character;
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const sample = roster.findLast((x: { sample: number }) => x.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + sample.id)
  ).json();
  backup.events = [{ ...backup.events[0], state: character }];

  const dialog = page.getByRole("dialog");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const meter = page.getByRole("meter");
  const face = dialog.getByLabel("d20 face");
  const apply = async () => {
    await click("Review");
    await expect(dialog).toContainText("Confirm changes");
    await click("Confirm");
    await expect(dialog).toBeHidden();
  };
  await page.goto("/");
  await click("Settings");
  await click("Restore backup as a copy");
  await dialog.locator("[type=file]").setInputFiles({
    name: "saves.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();

  await click("Incoming effect");
  await dialog.getByLabel("Spell or effect").fill("Fireball");
  await expect(dialog).toContainText("Assured Evasion");
  await face.fill("8");
  await click("Success");
  await expect(dialog).toContainText(
    "Adjusted to Critical success · No damage",
  );
  await click("Critical failure");
  await expect(dialog).toContainText("Adjusted to Failure · Full damage");
  await click("Failure");
  await expect(dialog).toContainText("Failure · Half damage");
  await dialog.getByLabel("Damage before halving").fill("23");
  await expect(dialog).toContainText(`11 damage · HP ${hp} → ${hp - 11}`);
  await dialog.getByText("Adjustments & rules").click();
  const automatic = dialog.getByLabel("Use automatic save benefits");
  await automatic.uncheck();
  await expect(dialog).toContainText(`23 damage · HP ${hp} → ${hp - 23}`);
  await automatic.check();
  await apply();
  await reload(page);
  await expect(meter).toHaveAttribute("aria-valuenow", String(hp - 11));
  await click("Undo");
  await expect(meter).toHaveAttribute("aria-valuenow", String(hp));

  await click("Incoming effect");
  await click("Poison, disease or curse");
  await dialog.getByLabel("Affliction name").fill("Adder venom");
  await dialog.getByLabel("Highest stage").fill("3");
  await dialog.getByLabel("Save DC").fill("35");
  await face.fill("1");
  await expect(dialog).toContainText("Sewer Rat");
  await expect(dialog).toContainText("Failure · Stage 1");
  await apply();
  const conditions = page.locator(".conditions");
  await expect(conditions).toContainText("Adder venom · Stage 1");
  await click("Undo");
  await expect(conditions).not.toContainText("Adder venom");
});
