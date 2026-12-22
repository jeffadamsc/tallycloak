import { expect, test, type Locator } from "./browser.ts";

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

test("Keyboard shortcuts dismiss or commit a filter without opening a system picker", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reference", exact: true }).click();
  const field = page.getByRole("combobox", { name: "Level or rank" });
  const menu = page.getByRole("listbox");
  await field.press("Alt+ArrowDown");
  await expectAnchored(field, menu);
  await field.press("PageDown");
  await field.press("Alt+ArrowUp");
  await expect(menu).toBeHidden();
  await field.press("ArrowLeft");
  await field.press("ArrowRight");
  await expect(field).toHaveValue("");
  await field.press("F4");
  await expectAnchored(field, menu);
  await field.press("End");
  const last = await menu.getByRole("option").last().textContent();
  await field.press("Enter");
  await expect(menu).toBeHidden();
  await expect(field.locator("option:checked")).toHaveText(last!);
  await expect(field).not.toHaveValue("");
  expect(
    await field.evaluate(
      (el) => CSS.supports("selector(:open)") && el.matches(":open"),
    ),
  ).toBe(false);
});
test("Free text stays intact when Enter dismisses unselected suggestions", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Incoming effect", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByRole("combobox", { name: "Spell or effect" });
  await field.fill("fire");
  await expect(dialog.getByRole("listbox")).toBeVisible();
  await field.press("Enter");
  await expect(dialog.getByRole("listbox")).toBeHidden();
  await expect(field).toHaveValue("fire");
  await expect(dialog).toBeVisible();
});

test("Grouped heritage choices preserve the section labels and select a versatile heritage", async ({
  page,
}) => {
  await page.goto("/");
  for (const name of ["Build", "Build character"])
    await page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByRole("combobox", { name: "Heritage", exact: true });
  await activate(field);
  const menu = dialog.getByRole("listbox");
  await expectAnchored(field, menu);
  await expect(
    menu.getByText("Versatile heritages", { exact: true }),
  ).toBeAttached();
  await activate(menu.getByRole("option", { name: "Aiuvarin", exact: true }));
  await expect(field).toHaveValue("Aiuvarin");
  await expect(menu).toBeHidden();
});

test("Menu fallback · reference choices still track resizing when observer APIs are unavailable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "ResizeObserver");
    Reflect.deleteProperty(window, "IntersectionObserver");
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Reference", exact: true }).click();
  const field = page.getByRole("combobox", { name: "Filter by kind" });
  const menu = page.getByRole("listbox");
  await activate(field);
  await expectAnchored(field, menu);
  const size = page.viewportSize()!;
  await page.setViewportSize({
    width: size.width + 32,
    height: size.height - 100,
  });
  await expect(async () => expectAnchored(field, menu)).toPass({
    timeout: 3000,
  });
  await field.press("End");
  await field.press("Enter");
  await expect(menu).toBeHidden();
  await expect(field).not.toHaveValue("");
});

test("Builder guidance explains ancestry, heritage, feats and fixed boosts with hover, keyboard or tap", async ({
  page,
}, info) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Build").click();
  await button("Build character").click();
  const dialog = page.getByRole("dialog");
  const field = (name: string) =>
    dialog.getByRole("combobox", { name, exact: true });
  await field("Ancestry").selectOption("Elf");
  const about = button("About Ancestry");
  const tip = dialog.getByRole("tooltip");
  if (info.project.use.hasTouch) await about.tap();
  else await about.hover();
  await expect(tip).toContainText("6 HP");
  await expect(tip).toContainText("30 ft");
  await expect(tip).toContainText("Constitution");
  await page.screenshot({ path: info.outputPath("builder-help.png") });
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
  await activate(field("Heritage"));
  const cave = dialog
    .getByRole("listbox")
    .getByRole("option", { name: "Cavern Elf", exact: true });
  await expect(cave).toContainText(/darkvision/i);
  await activate(cave);
  await button("About Heritage").focus();
  await expect(tip).toContainText(/darkvision/i);
  if (!info.project.use.hasTouch) {
    await about.hover();
    await expect(tip).toHaveCount(1);
    await expect(tip).toContainText("6 HP");
  }
  await page.keyboard.press("Escape");
  await expect(button("About Ancestry feat")).toHaveCount(1);
  const fixed = button("Ancestry Dexterity");
  await expect(fixed).toBeDisabled();
  await fixed.focus();
  await expect(tip).toContainText(/fixed/i);
  await expect(fixed).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
});
