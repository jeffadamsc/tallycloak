import { test, expect, type Page } from "./browser.ts";

export async function openSampleCopy(
  page: Page,
  setup?: (s: import("../packages/domain/model.ts").State) => void,
) {
  const { roster } = await (await page.request.get("/v1/roster")).json();
  const original = roster.findLast((x: { sample: number }) => x.sample);
  const backup = await (
    await page.request.get("/v1/backup?id=" + original.id)
  ).json();
  setup?.(backup.events[0].state);
  backup.events[0].state.sample = false;
  backup.events[0].state.build.name = "Play test";
  await page.goto("/");
  const { click, dialog } = controls(page);
  await click("Settings");
  await click("Restore backup as a copy");
  await dialog.locator("[type=file]").setInputFiles({
    name: "copy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await click("Review backup");
  await click("Restore copy");
  await expect(dialog).toBeHidden();
}
export function controls(page: Page) {
  const dialog = page.getByRole("dialog");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = async (name: string) => {
    await button(name).click();
    // The sheet ignores clicks while a history change is being saved.
    if (name === "Undo" || name === "Redo")
      await expect(button(name === "Undo" ? "Redo" : "Undo")).toBeEnabled();
  };
  const review = async () => {
    await click("Review");
    await expect(dialog).toContainText("Confirm changes");
  };
  const confirm = async () => {
    await click("Confirm");
    await expect(dialog).toBeHidden();
  };
  async function capture(name: string) {
    expect(
      await page
        .locator("body")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(2);
    const path = test.info().outputPath(name + ".png");
    if (await dialog.count()) {
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(2);
      await dialog.screenshot({ path });
    } else await page.screenshot({ path, fullPage: true });
  }
  return { dialog, button, click, review, confirm, capture };
}
