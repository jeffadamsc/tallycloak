import { test, expect } from "./browser.ts";
import { controls } from "./character.ts";
test("A player or GM can ask a cited rules question without Ollama or a sheet change", async ({
  page,
}) => {
  await page.goto("/");
  const { click, capture } = controls(page);
  await click("Reference");
  const panel = page.locator("details.rules");
  await panel.locator("summary").click();
  await panel
    .getByLabel("Rules question")
    .fill("How does Cooperative Nature affect Aid?");
  await panel.getByRole("button", { name: "Find rule" }).click();
  await expect(panel.getByRole("status")).toContainText("+4");
  await expect(panel.getByRole("link").first()).toHaveAttribute(
    "href",
    /Feats.aspx\?ID=4475/,
  );
  await capture("ask-rules");
  await panel.getByLabel("Rules question").fill("zzzznotarule");
  await panel.getByRole("button", { name: "Find rule" }).click();
  await expect(panel.getByRole("status")).toContainText("No matching");
  await expect(panel.getByRole("link")).toHaveCount(0);
  await page.goto("/#gm");
  await panel.locator("summary").click();
  await panel.getByLabel("Rules question").fill("initiative tie");
  await panel.getByRole("button", { name: "Find rule" }).click();
  await expect(panel.getByRole("status")).toContainText("GM");
});
