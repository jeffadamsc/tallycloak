import { test, expect, reload } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";

test("S20 · an unlisted staff offers manual charges without consuming the item or investment", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.items.push({
      label: "Staff of Fog",
      category: "Other",
      equipped: true,
      invested: true,
      quantity: 1,
    });
  });
  const { click, dialog, review, confirm } = controls(page);
  const search = page.getByLabel("Search actions");
  await search.fill("Staff of Fog");
  await click("Use Staff of Fog");
  await expect(dialog).not.toContainText("Consumes 1");
  await expect(dialog).toContainText("Track item charges");
  await click("Manage item");
  await dialog.getByLabel("Track item charges").check();
  await dialog.getByLabel("Maximum charges").fill("2");
  await dialog.getByLabel("Charges left").fill("2");
  await click("Review item");
  await confirm();
  await search.fill("Staff of Fog");
  await click("Use Staff of Fog");
  await dialog.getByLabel("Charges to spend").fill("1");
  await review();
  await confirm();
  await reload(page);
  await click("Inventory");
  const staff = page.getByRole("button", { name: /^Staff of Fog × 1/ });
  await expect(staff).toContainText("1/2 charges");
  await expect(staff).toContainText("Invested");
  await click("Undo");
  await expect(staff).toContainText("2/2 charges");
});
