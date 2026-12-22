import { test, expect, reload } from "./browser.ts";
test("play, import, change characters, undo, reload, restore", async ({
  page,
}, info) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const hp = page.getByRole("meter");
  const name = "Test " + info.project.name;
  await page.goto("/");
  await expect(page).toHaveTitle("Tallycloak · PF2e Companion");
  await expect(button("Tallycloak")).toBeVisible();
  await expect(hp).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    page.viewportSize()!.width,
  );
  await page.screenshot({
    path: info.outputPath("overview.png"),
    fullPage: true,
  });
  await button("Manage characters").click();
  await button("Import JSON").click();
  await dialog.locator("[type=file]").setInputFiles({
    name: "export.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        build: {
          name,
          class: "Wizard",
          level: 3,
          ancestry: "Dwarf",
          maxHP: 30,
          acTotal: { acTotal: 20 },
          focusPoints: 2,
          custom: 1,
        },
      }),
    ),
  });
  await button("Review import").click();
  await expect(dialog).toContainText("custom");
  await dialog.getByLabel("Current HP").fill("15");
  await dialog.getByLabel("Temporary HP").fill("3");
  await button("Confirm & create").click();
  await expect(hp).toHaveAttribute("aria-valuenow", "15");
  for (const action of ["Cancel", "Confirm damage"]) {
    await button("Damage").click();
    const preview = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname === "/v1/preview",
    );
    await dialog.getByLabel("Final damage after mitigation").fill("5");
    expect((await preview).status()).toBe(200);
    await expect(dialog).toContainText("HP 15 → 13", { timeout: 15000 });
    await button(action).click();
    await expect(hp).toHaveAttribute(
      "aria-valuenow",
      action === "Cancel" ? "15" : "13",
    );
  }
  await button("Undo").click();
  await expect(hp).toHaveAttribute("aria-valuenow", "15");
  await reload(page);
  await button("Redo").click();
  await expect(hp).toHaveAttribute("aria-valuenow", "13");
  await button("Add condition").click();
  await dialog.getByLabel("Condition or effect").fill("Frightened");
  await button("Review").click();
  await button("Confirm").click();
  await expect(page.locator(".statgrid")).toContainText("19");
  await button("Time & recovery").click();
  await dialog.getByLabel("Activity").selectOption("refocus");
  await button("Review").click();
  await button("Confirm").click();
  await expect(page.locator(".clock")).toContainText("08:10");
  await button("Settings").click();
  const waiting = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download character backup" }).click();
  const backup = await waiting;
  expect(backup.suggestedFilename()).toMatch(/^tallycloak-.*\.json$/);
  await button("Restore backup as a copy").click();
  await dialog.locator("[type=file]").setInputFiles(await backup.path());
  await button("Review backup").click();
  await button("Restore copy").click();
  await expect(dialog).toBeHidden();
  await button("Switch character").click();
  await expect(dialog.locator(".choice").filter({ hasText: name })).toHaveCount(
    2,
  );
  await dialog
    .locator(".choice")
    .filter({ hasText: "Mira Ashfall" })
    .first()
    .click();
  await expect(hp).toHaveAttribute("aria-valuenow", "71");
  await button("Assistant").click();
  await expect(dialog).toContainText("disabled");
});
