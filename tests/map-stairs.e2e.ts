import { test, expect } from "./browser.ts";
import { controls } from "./character.ts";

test("Stairs appear on both floors from one tap and stay editable from either end", async ({
  page,
  baseURL,
}, info) => {
  test.setTimeout(90000);
  await page.context().clearCookies();
  const headers: Record<string, string> = { Origin: baseURL! };
  const post = async (path: string, data: object) => {
    const r = await page.request.post("/v1/" + path, { headers, data });
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const { user } = await post("register", {
    username: "Stairs-" + info.project.name,
    password: "isolated stair test",
  });
  headers["X-Tallycloak-Player"] = user.id;
  const {
    managed: [{ id }],
  } = await post("campaign", { action: "create", name: "The tower", level: 5 });
  await page.goto("/#gm/maps/" + id);
  const { click, button, capture } = controls(page);
  const board = page.getByRole("application", { name: "Map board" });
  const stack = page.getByRole("group", { name: "Map layers" });
  const direction = (dir: "up" | "down", x: number) =>
    board.locator(
      '[data-direction="' +
        dir +
        '"][transform="translate(' +
        x * 32 +
        ' 128)"] use[href$="stairs-' +
        dir +
        '"]',
    );
  const stair = (dir: "up" | "down", x = 5) =>
    expect(direction(dir, x)).toBeVisible();
  const clear = () => expect(board.locator("[data-direction]")).toHaveCount(0);
  async function tile(x: number) {
    await board.scrollIntoViewIfNeeded();
    const rect = (await board.boundingBox())!;
    const position = {
      x: (rect.width * (x + 0.5)) / 16,
      y: (rect.height * 4.5) / 10,
    };
    if (info.project.name === "phone") await board.tap({ position });
    else await board.click({ position });
  }
  await click("New map");
  await click("Resize map");
  await page
    .getByRole("combobox", { name: "Map size", exact: true })
    .selectOption("Small");
  await click("Apply size");
  await click("Pan map");
  await click("Stairs & links");
  await expect(button("Up")).toHaveAttribute("aria-pressed", "true");
  await tile(5);
  await stair("up");
  await expect(stack.getByRole("button")).toHaveCount(2);
  await expect(button("Ground floor")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Two-way link")).toBeChecked();
  await click("Undo");
  await clear();
  await expect(stack.getByRole("button")).toHaveCount(1);
  await click("Redo");
  await stair("up");
  await tile(5);
  await click("View landing");
  await stair("down");
  await expect(button("Upper floor")).toHaveAttribute("aria-pressed", "true");
  await click("View landing");
  await stair("up");
  await click("Down");
  await stair("down");
  await expect(stack.getByRole("button")).toHaveCount(3);
  await click("Upper floor");
  await clear();
  await click("Lower floor");
  await stair("up");
  await click("Ground floor");
  await tile(5);
  await page
    .getByLabel("Destination layer")
    .selectOption({ label: "↑ Up · Upper floor" });
  await stair("up");
  await click("Change landing");
  await expect(page.getByText(/Choose a landing on Upper floor/)).toBeVisible();
  await click("Cancel link");
  await stair("up");
  await click("Change landing");
  await tile(8);
  await click("View landing");
  await stair("down", 8);
  await click("View landing");
  await click("Change landing");
  await tile(5);
  await click("Lower floor");
  await clear();
  await click("Ground floor");
  await click("Stairs & links");
  await click("Down");
  await tile(9);
  await stair("down", 9);
  await stair("up");
  await capture("stairs");
  await click("Save map");
  await click("Edit map");
  await click("Ground floor");
  await click("Fit map");
  await stair("down", 9);
  await stair("up");
  await tile(9);
  await click("Remove object");
  await click("Lower floor");
  await clear();
  await click("Undo");
  await stair("down", 9);
  await click("Lower floor");
  await stair("up", 9);
  await page.getByText(/Map settings ·/).click();
  await click("Move layer up");
  await stair("down", 9);
  await click("Move layer down");
  await stair("up", 9);
  // A blocked landing must leave the upper floor and the stairs brush intact.
  await click("Upper floor");
  await click("Wall");
  await tile(6);
  await click("Ground floor");
  await click("Stairs & links");
  await tile(6);
  await expect(
    page.getByRole("status").filter({ hasText: "clear landing tile" }),
  ).toContainText("Upper floor");
  await expect(direction("up", 6)).toHaveCount(0);
  await expect(button("Stairs & links")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByLabel("Pick a different landing tile").check();
  await tile(6);
  await tile(14);
  await stair("up", 6);
  await click("View landing");
  await stair("down", 14);
  await tile(6);
  await expect(page.getByLabel("Object name")).toHaveValue("Wall");
  await click("Add above");
  await expect(stack.getByRole("button").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Add below");
  await expect(stack.getByRole("button").nth(1)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
