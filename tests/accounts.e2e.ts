import { test, expect, reload } from "./browser.ts";
import { controls } from "./character.ts";

test("Registration, returning players and sign-out keep rosters private in the same browser", async ({
  page,
}) => {
  await page.context().clearCookies();
  await page.goto("/");
  const { button, click, capture } = controls(page);
  await expect(button("Sign in")).toBeVisible();
  await expect(page.getByText("Mira Ashfall")).toHaveCount(0);
  await expect(page.getByText("Continue with Google")).toHaveCount(0);
  await capture("sign-in");
  const name = "River-" + test.info().project.name;
  const password = "my private test passphrase";
  const fill = async (username: string, secret = password) => {
    await page.getByLabel("Username").fill(username);
    await page.locator('input[type="password"]').fill(secret);
  };
  const active = async () => {
    await expect(button("Manage characters")).toBeVisible();
    return (await (await page.request.get("/v1/roster")).json()).roster[0].id;
  };
  await click("Create account");
  await fill(name);
  await click("Create account");
  const id = await active();
  await reload(page);
  expect(await active()).toBe(id);
  const secondTab = await page.context().newPage();
  await secondTab.goto("/");
  await expect(
    secondTab.getByRole("button", { name: "Manage characters" }),
  ).toBeVisible();
  await click("Settings");
  await expect(page.getByRole("dialog")).toContainText(name);
  await click("Sign out");
  await expect(button("Sign in")).toBeVisible();
  await expect(
    secondTab.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await secondTab.close();
  await expect(page.getByText("Mira Ashfall")).toHaveCount(0);
  await click("Create account");
  await fill(name + "2");
  await click("Create account");
  expect(await active()).not.toBe(id);
  await click("Settings");
  await click("Sign out");
  await fill(name, "wrong password");
  await click("Sign in");
  await expect(page.getByRole("alert")).toContainText("Incorrect");
  await fill(name);
  await click("Sign in");
  expect(await active()).toBe(id);
  await click("Settings");
  await click("Content packs");
  await expect(button("Load example")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toContainText("pack manager");
});

test("The configured Google option leads to the local OAuth endpoint and failed sign-in offers retry", async ({
  page,
}) => {
  await page.context().clearCookies();
  await page.route("**/v1/session", (route) =>
    route.fulfill({ json: { user: null, google: true, claimable: false } }),
  );
  await page.goto("/?auth=failed");
  await expect(page.getByRole("alert")).toContainText("Google sign-in");
  await expect(
    page.getByRole("link", { name: "Continue with Google" }),
  ).toHaveAttribute("href", "/v1/google");
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
});
test("An existing roster can be claimed later from Settings", async ({
  page,
}) => {
  const { click, button } = controls(page);
  await page.route("**/v1/session", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      json: { ...(await response.json()), claimable: true },
    });
  });
  await page.goto("/");
  await click("Continue without claiming");
  await click("Settings");
  await click("Claim existing roster");
  await page.getByLabel("Roster claim code").fill("incorrect");
  await click("Claim roster");
  await expect(page.getByRole("alert")).toContainText("Invalid");
  await click("Continue without claiming");
  await expect(button("Manage characters")).toBeVisible();
});
