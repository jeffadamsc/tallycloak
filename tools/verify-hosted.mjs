import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// Run after a release from a checkout built at the same revision.
const host = "tallycloak.jeffadamsc.com";
const origin = "https://" + host;
const path = "/v1/session?next=%2Fsheet&tab=build";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const browser = await chromium.launch({
  channel: process.env.TALLYCLOAK_TEST_BROWSER,
});
try {
  const page = await browser.newPage();
  const redirect = await page.request.get("http://" + host + path, {
    maxRedirects: 0,
  });
  expect([301, 308]).toContain(redirect.status());
  expect(redirect.headers().location).toBe(origin + path);
  const session = await page.request.get(origin + path);
  expect(session.status()).toBe(200);
  expect(session.headers()["strict-transport-security"]).toMatch(
    /max-age=[1-9]/,
  );
  expect((await session.json()).user).toBeNull();
  expect((await page.request.get(origin + "/v1/roster")).status()).toBe(401);

  for (const asset of ["main.js", "main.css", "favicon.svg"]) {
    const response = await page.request.get(origin + "/" + asset);
    expect(digest(await response.body()), asset).toBe(
      digest(readFileSync("dist/" + asset)),
    );
  }
  await page.goto(origin);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    "href",
    "/favicon.svg",
  );
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create account" }),
  ).toBeVisible();
  await expect(page.getByLabel("Username")).toBeVisible();
  console.log(
    "Verified HTTPS, private roster, deployed assets and account forms at " +
      origin,
  );
} finally {
  await browser.close();
}
