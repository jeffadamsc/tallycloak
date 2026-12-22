import { test, expect, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";

test("A saved encounter without a turn can start either tracker without ticking effects", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.mode = "Encounter";
    delete s.turn;
    s.effects = [{ label: "Blinded", value: 1, until: s.time + 6 }];
  });
  const { click, confirm, button } = controls(page);
  const clock = page.locator(".clock");
  await click("Start encounter");
  await confirm();
  await expect(clock).toContainText("Round 1");
  await expect(button("Next turn")).toBeVisible();
  await expect(page.locator(".conditions")).toContainText("1 round left");
  await click("Undo");
  await click("Track rounds");
  await confirm();
  await expect(clock).toContainText("Round 1");
  await expect(button("Next round")).toBeVisible();
  await expect(page.locator(".conditions")).toContainText("1 round left");
  await click("Next round");
  await confirm();
  await expect(clock).toContainText("08:00:06");
  await expect(page.locator(".conditions")).not.toContainText("Blinded");
});

test("Round tracking previews expiry and fear, persists and ends without spending another round", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.effects = [
      { label: "Frightened", value: 2, until: null },
      { label: "Clumsy", origin: "Venom", value: 2, until: s.time + 6 },
      { label: "Clumsy", origin: "Hex", value: 1, until: s.time + 60 },
      { label: "Prone", value: 1, until: null },
    ];
  });
  const { click, button, dialog, confirm, capture } = controls(page);
  const bar = page.locator(".turnbar");
  const conditions = page.locator(".conditions");
  await expect(button("Next round")).toHaveCount(0);
  await expect(button("Track rounds")).toBeVisible();
  await click("Track rounds");
  await expect(dialog).toContainText("Round 1");
  await confirm();
  await expect(bar).toContainText("Round 1");
  await expect(bar).toContainText("Frightened 2 → 1");
  await expect(bar).toContainText("Clumsy · Venom");
  await expect(bar).not.toContainText("Hex");
  await expect(bar).not.toContainText("Reaction ready");
  await expect(conditions).toContainText("10 rounds left");
  await expect(page.locator(".toast")).toHaveCount(0);
  await capture("round-tracker");
  await click("Next round");
  await expect(dialog).toContainText("08:00:06");
  await expect(dialog).toContainText("Expired");
  await expect(dialog).toContainText("Clumsy · Venom");
  await click("Cancel");
  await expect(bar).toContainText("Round 1");
  await expect(conditions).toContainText("From Venom");
  await click("Next round");
  await confirm();
  await reload(page);
  await expect(bar).toContainText("Round 2");
  await expect(conditions).not.toContainText("From Venom");
  await expect(conditions).toContainText("9 rounds left");
  await expect(conditions).toContainText("Frightened 1");
  await expect(conditions).toContainText("Prone");
  await click("Undo");
  await expect(bar).toContainText("Round 1");
  await expect(conditions).toContainText("From Venom");
  await click("Redo");
  await expect(bar).toContainText("Round 2");
  await click("End encounter");
  await confirm();
  await expect(page.locator(".clock")).toContainText("08:00:06");
  await expect(conditions).toContainText("From Hex");
  await expect(button("Track rounds")).toBeVisible();
  await click("Start encounter");
  await confirm();
  await expect(bar).toContainText("Reaction ready");
  await expect(button("Next turn")).toBeVisible();
});

test("Repeat saves and persistent damage share one round advance", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.effects = [
      {
        label: "Confused",
        value: 1,
        origin: "Confusion",
        repeat: "Turn end",
        sourceDC: 20,
        until: s.time + 60,
      },
    ];
    s.persistent = [{ label: "fire", formula: "3" }];
  });
  const { click, dialog, review, confirm } = controls(page);
  const bar = page.locator(".turnbar");
  await click("Track rounds");
  await confirm();
  await expect(bar).toContainText("Confusion");
  await expect(bar).toContainText("persistent fire");
  await click("Next round");
  await expect(dialog).toContainText("Choose Next round again");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(bar).toContainText("Round 1");
  await expect(bar).not.toContainText("Confusion");
  await click("Next round");
  await dialog.getByLabel("fire flat check").fill("20");
  await click("Review next round");
  await expect(dialog).toContainText("3 damage");
  await confirm();
  await expect(bar).toContainText("Round 2");
  await expect(page.locator(".clock")).toContainText("08:00:06");
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "68");
  await expect(page.locator(".conditions")).not.toContainText(
    "persistent fire",
  );
  await click("Undo");
  await expect(bar).toContainText("Round 1");
  await expect(bar).toContainText("persistent fire");
});

test("A required Fortitude save opens before damage and leaves the current round in place", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.air = { rounds: 0, saves: 0 };
    s.effects = [{ label: "Unconscious", value: 1, until: null }];
    s.persistent = [{ label: "fire", formula: "3" }];
  });
  const { click, dialog, confirm, review } = controls(page);
  const bar = page.locator(".turnbar");
  await click("Track rounds");
  await confirm();
  await expect(bar).toContainText("Fortitude save for air");
  await click("Next round");
  await expect(dialog.getByLabel("Breathing event")).toHaveValue("Save");
  await dialog.getByLabel("d20 face").fill("20");
  await review();
  await confirm();
  await expect(bar).toContainText("Round 1");
  await expect(bar).not.toContainText("Fortitude save for air");
  await click("Next round");
  await expect(dialog.getByLabel("fire flat check")).toBeVisible();
});
