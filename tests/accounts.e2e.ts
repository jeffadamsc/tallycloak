import { test, expect, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";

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
  await openSampleCopy(page);
  await expect(button("Play test")).toBeVisible();
  await click("Manage characters");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Mira Ashfall/ })
    .click();
  await expect(button("Mira Ashfall")).toBeVisible();
  await reload(page);
  await expect(button("Mira Ashfall")).toBeVisible();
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
  await expect(button("Mira Ashfall")).toBeVisible();
  await click("Manage characters");
  await expect(page.getByRole("dialog")).toContainText("Play test");
  await click("Close");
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

test("An idle sheet closes when the session expires without waiting for a request", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  const { button, click } = controls(page);
  await click("Settings");
  await page.clock.fastForward(8 * 24 * 60 * 60 * 1000);
  await expect(button("Sign in")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button("Manage characters")).toHaveCount(0);
});

test("A successful Google return updates the other tabs in this browser", async ({
  page,
  baseURL,
}) => {
  await page.context().clearCookies();
  const register = async (username: string) => {
    const result = await page.request.post("/v1/register", {
      headers: { Origin: baseURL! },
      data: { username, password: "test account password" },
    });
    expect(result.ok()).toBe(true);
  };
  const earlier = "Earlier-" + test.info().project.name;
  await register(earlier);
  await page.goto("/");
  const { click, button } = controls(page);
  await click("Settings");
  await expect(page.getByRole("dialog")).toContainText(earlier);
  const newer = "Newer-" + test.info().project.name;
  const callback = await page.context().newPage();
  // Simulate the provider's successful session cookie replacement and redirect.
  await register(newer);
  await callback.goto("/?auth=google");
  await expect(
    callback.getByRole("button", { name: "Manage characters" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button("Settings")).toBeVisible();
  await click("Settings");
  await expect(page.getByRole("dialog")).toContainText(newer);
  await callback.close();
});
