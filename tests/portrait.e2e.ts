import { test, expect, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";

test("Crop, save, replace and remove a private portrait without changing another character", async ({
  page,
}) => {
  await openSampleCopy(page);
  const { button, click, dialog, capture } = controls(page);
  const image = button("Switch character").locator("img");
  const file = dialog.locator('input[type="file"]');
  await click("Edit portrait");
  const picker = page.waitForEvent("filechooser");
  await click("Choose image");
  await (
    await picker
  ).setFiles({
    name: "oversized.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
  });
  await expect(dialog.getByRole("alert")).toContainText("10 MB");
  await file.setInputFiles({
    name: "unsupported.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("<svg/>"),
  });
  await expect(dialog.getByRole("alert")).toContainText("Choose a PNG");
  await file.setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("bad image"),
  });
  await expect(dialog.getByRole("alert")).toContainText("Could not open");
  await file.setInputFiles("dist/elara.png");
  const crop = dialog.locator("canvas");
  await expect(crop).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  const zoom = dialog.getByRole("slider", { name: "Zoom" });
  await zoom.press("ArrowRight");
  const cropData = () =>
    crop.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const centered = await cropData();
  const bounds = (await crop.boundingBox())!;
  const x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, y);
  await page.mouse.up();
  expect((await cropData()) !== centered).toBe(true);
  await click("Reset");
  await expect(zoom).toHaveValue("1");
  await zoom.press("ArrowRight");
  await crop.press("ArrowDown");
  expect((await cropData()) !== centered).toBe(true);
  expect(
    await crop.evaluate(
      (el: HTMLCanvasElement) =>
        el.getContext("2d")!.getImageData(0, 0, 1, 1).data[3],
    ),
  ).toBe(0);
  await capture("portrait-crop");
  await click("Save portrait");
  await expect(dialog).toBeHidden();
  await expect(image).toHaveJSProperty("naturalWidth", 384);
  const original = await image.getAttribute("src");
  await reload(page);
  await expect(image).toHaveAttribute("src", original!);
  await expect(image).toHaveJSProperty("naturalHeight", 384);
  await page
    .locator(".heroBody")
    .screenshot({ path: test.info().outputPath("portrait-header.png") });
  await click("Settings");
  await click("Character sheet");
  await expect(dialog.locator(".printed img")).toHaveAttribute(
    "src",
    original!,
  );
  await click("Close");
  await click("Switch character");
  await expect(dialog.locator('img[src="' + original + '"]')).toHaveCount(1);
  await dialog
    .getByRole("button", { name: /Mira Ashfall/ })
    .last()
    .click();
  await expect(image).toHaveAttribute("src", "/elara.png");
  await click("Manage characters");
  await dialog.locator('img[src="' + original + '"]').click();
  await expect(image).toHaveAttribute("src", original!);
  await click("Settings");
  await dialog.getByRole("button", { name: "Edit portrait" }).click();
  await file.setInputFiles("dist/valley.png");
  await expect(crop).toBeVisible();
  await click("Cancel");
  await expect(image).toHaveAttribute("src", original!);
  await click("Edit portrait");
  await file.setInputFiles("dist/valley.png");
  await expect(crop).toBeVisible();
  await click("Save portrait");
  await expect(dialog).toBeHidden();
  await expect(image).not.toHaveAttribute("src", original!);
  await expect(image).toHaveJSProperty("naturalWidth", 384);
  await click("Edit portrait");
  await click("Remove portrait");
  await click("Confirm removal");
  await expect(dialog).toBeHidden();
  await expect(image).toHaveCount(0);
  await reload(page);
  await expect(button("Edit portrait")).toBeVisible();
  await expect(image).toHaveCount(0);
});
