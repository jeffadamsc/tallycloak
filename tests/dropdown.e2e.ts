import { expect, test, type Locator } from "@playwright/test";

async function activate(control: Locator) {
  if (test.info().project.use.hasTouch) await control.tap();
  else await control.click();
}

async function expectAnchored(control: Locator, menu: Locator) {
  await expect(menu).toBeVisible();
  const anchor = (await control.boundingBox())!;
  const box = (await menu.boundingBox())!;
  expect(Math.abs(box.x - anchor.x)).toBeLessThan(2);
  expect(Math.abs(box.width - anchor.width)).toBeLessThan(2);
  expect(
    Math.min(
      Math.abs(box.y - anchor.y - anchor.height),
      Math.abs(anchor.y - box.y - box.height),
    ),
  ).toBeLessThan(8);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(
    control.page().viewportSize()!.height,
  );
}

test("Builder menus follow the field and scroll independently inside the dialog", async ({
  page,
  browserName,
}, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await page
    .getByRole("button", { name: "Build character", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByRole("combobox", { name: "Class", exact: true });
  const menu = dialog.getByRole("listbox");
  await activate(field);
  await expectAnchored(field, menu);
  await expect(menu).toHaveCSS("background-color", "rgb(24, 30, 37)");
  await expect(menu).toHaveCSS("overscroll-behavior-y", "contain");
  await expect(field).toHaveAttribute("aria-expanded", "true");
  expect(
    await field.evaluate(
      (el) => CSS.supports("selector(:open)") && el.matches(":open"),
    ),
  ).toBe(false);
  await page.screenshot({ path: info.outputPath("dropdown.png") });
  const before = await field.boundingBox();
  const initialScroll = await menu.evaluate((el) => el.scrollTop);
  if (browserName === "webkit" && info.project.use.hasTouch) {
    // Playwright's mobile WebKit driver does not support wheel input.
    await menu.evaluate((el) => el.scrollBy(0, 480));
  } else {
    await menu.hover();
    await page.mouse.wheel(0, 480);
  }
  await expect
    .poll(() => menu.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(initialScroll);
  expect(await field.boundingBox()).toEqual(before);
  await dialog.locator(".stepbody").evaluate((el) => el.scrollBy(0, 30));
  expect((await field.boundingBox())!.y).toBeLessThan(before!.y);
  await expect(async () => expectAnchored(field, menu)).toPass({
    timeout: 3000,
  });
  await field.press("Escape");
  await expect(menu).toBeHidden();
  await expect(dialog).toBeVisible();
  await field.press("Space");
  await field.press("End");
  await expect(menu.getByRole("option").last()).toBeInViewport();
  await field.press("Home");
  await field.press("w");
  await field.press("i");
  await field.press("z");
  await field.press("Enter");
  await expect(field).toHaveValue("Wizard");
  await expect(menu).toBeHidden();
  await activate(field);
  await expect(
    menu.getByRole("option", { name: "Wizard", selected: true }),
  ).toBeInViewport();
  await activate(menu.getByRole("option", { name: "Witch", exact: true }));
  await expect(field).toHaveValue("Witch");
  await expect(menu).toBeHidden();
});

test("Reference filters stay attached through resize and dismiss without changing the filter", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reference", exact: true }).click();
  const field = page.getByRole("combobox", { name: "Level or rank" });
  const menu = page.getByRole("listbox");
  await activate(field);
  await expectAnchored(field, menu);
  const size = page.viewportSize()!;
  await page.setViewportSize({
    width: size.width + 60,
    height: size.height - 80,
  });
  await expect(async () => expectAnchored(field, menu)).toPass({
    timeout: 3000,
  });
  await field.press("End");
  await field.press("Tab");
  await expect(menu).toBeHidden();
  await expect(field).toHaveValue("");
  await activate(field);
  await page.getByLabel("Search Reference").click();
  await expect(menu).toBeHidden();
  await expect(field).toHaveValue("");
});

test("Spell suggestions keep free text and use the same anchored menu", async ({
  page,
}, info) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Incoming effect", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByRole("combobox", { name: "Spell or effect" });
  const menu = dialog.getByRole("listbox");
  await field.fill("fire");
  await expectAnchored(field, menu);
  await expect(field).not.toHaveAttribute("list");
  await page.screenshot({ path: info.outputPath("spell-suggestions.png") });
  await activate(menu.getByRole("option", { name: "Fireball", exact: true }));
  await expect(field).toHaveValue("Fireball");
  await expect(menu).toBeHidden();
  await expect(dialog).toContainText("6d6 fire damage");
  await field.fill("Fear from a cursed ring");
  await expect(menu).toBeHidden();
  await expect(field).toHaveValue("Fear from a cursed ring");
  await field.fill("fireb");
  await field.press("ArrowDown");
  await field.press("Enter");
  await expect(field).toHaveValue("Fireball");
});
