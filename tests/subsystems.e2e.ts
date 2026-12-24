import { test, expect, reload, type Page } from "./browser.ts";
import { controls, openSampleCopy } from "./character.ts";
import { rituals } from "../packages/content/rituals.ts";
import { createProject, type Setup } from "../packages/domain/campaign.ts";
import type { State } from "../packages/domain/model.ts";

async function activities(
  page: Page,
  projects: Setup[],
  setup?: (s: State) => void,
) {
  await openSampleCopy(page, (s) => {
    s.projects = projects.map((p) => ({
      name: p.type + " scenario",
      data: createProject(p),
    }));
    setup?.(s);
  });
  const tools = controls(page),
    { dialog, click, review, confirm } = tools;
  const resume = (name: string) => click("Continue " + name + " scenario");
  const choose = (name: string) =>
    dialog
      .getByRole("combobox", { name: "Activity", exact: true })
      .selectOption(name);
  const apply = async () => {
    await review();
    await confirm();
  };
  const reported = async (grade: string) => {
    await dialog.getByLabel("Use a result").check();
    await click(grade);
    await apply();
  };
  return { ...tools, resume, choose, apply, reported };
}
test("Influence remembers a social check and permits secret Discover without exposing a DC", async ({
  page,
}) => {
  const { resume, dialog, choose, apply, click, reported } = await activities(
    page,
    [{ type: "Influence", goal: 4 }],
  );
  await resume("Influence");
  await reported("Critical success");
  await resume("Influence");
  await expect(dialog).toContainText("2 / 4 points");
  await choose("Discover");
  await expect(dialog).toContainText("secret Perception");
  await expect(dialog.getByLabel("d20 face")).toHaveCount(0);
  await apply();
  await click("Activities");
  await dialog.getByLabel("Campaign entry").selectOption("Influence scenario");
  await choose("Adjust points");
  await dialog.locator("[name=amount]").fill("-1");
  await apply();
  await resume("Influence");
  await expect(dialog).toContainText("1 / 4 points");
});
test("Defending Victory Points and moving to a new chase obstacle persist separately", async ({
  page,
}) => {
  const { dialog, click, apply, choose, reported, resume } = await activities(
    page,
    [{ type: "Chase", goal: 1 }],
  );
  await click("Activities");
  await choose("Victory");
  await dialog.locator("[name=name]").fill("Hold the line");
  await dialog.locator("[name=goal]").fill("5");
  await dialog.locator("[name=defend]").selectOption("yes");
  await apply();
  await click("Continue Hold the line");
  await reported("Critical failure");
  await resume("Chase");
  await reported("Critical success");
  await resume("Chase");
  await expect(dialog).toContainText("1 / 1 CP");
  await dialog.getByLabel("Points for next obstacle").fill("4");
  await apply();
  await reload(page);
  await resume("Chase");
  await expect(dialog).toContainText("Obstacle 2 · 0 / 4 CP");
  await click("Close");
  await click("Continue Hold the line");
  await expect(dialog).toContainText("3 / 5 remaining");
});
test("Crossing the alarm ends infiltration, while Edge resolves complications and advances no obstacle", async ({
  page,
}) => {
  const { dialog, choose, apply, reported, resume } = await activities(page, [
    { type: "Infiltration", goal: 2, alarm: 3, edge: 0 },
  ]);
  await resume("Infiltration");
  await choose("Gain Edge");
  await dialog.locator("[name=amount]").fill("1");
  await apply();
  await resume("Infiltration");
  await choose("Complication");
  await dialog.getByLabel("Use a result").check();
  await dialog.getByRole("button", { name: "Failure", exact: true }).click();
  await dialog.getByLabel(/Spend 1 eligible Edge/).check();
  await apply();
  await resume("Infiltration");
  await expect(dialog).toContainText("Awareness 0 / 3 · Edge 0");
  await choose("End round");
  await apply();
  await resume("Infiltration");
  await reported("Critical failure");
  await resume("Infiltration");
  await expect(dialog).toContainText("Awareness 3 / 3");
  await expect(
    dialog.getByRole("combobox", { name: "Activity", exact: true }),
  ).toHaveValue("Finish");
});
test("Fording a hex by road and fortifying camp use the budget for the slowest traveler", async ({
  page,
}) => {
  const { dialog, choose, apply, reported, resume } = await activities(page, [
    { type: "Hexploration", speed: 45 },
  ]);
  await resume("Hexploration");
  await dialog.getByLabel("Terrain").selectOption("2");
  await dialog.getByRole("checkbox").first().check();
  await apply();
  await resume("Hexploration");
  await expect(dialog).toContainText("2 activities left");
  await choose("Fortify Camp");
  await reported("Success");
  await resume("Hexploration");
  await expect(dialog).toContainText("Fortified camp");
  await choose("Individual activity");
  await apply();
  await resume("Hexploration");
  await dialog.getByLabel("Slowest Speed").fill("15");
  await apply();
  await resume("Hexploration");
  await expect(dialog).toContainText("Day 2 · 1 activities left");
  await expect(dialog).not.toContainText("Fortified camp");
});
test("A moving vehicle can stop, repair, coast and become destroyed", async ({
  page,
}) => {
  const { dialog, choose, apply, resume } = await activities(
    page,
    [
      {
        type: "Vehicle",
        speed: 30,
        hp: 30,
        hardness: 4,
        ac: 17,
        dc: 18,
        collision: 16,
      },
    ],
    (s) => {
      const v = s.projects![0].data;
      if (v.type === "Vehicle") {
        v.hp = 10;
        v.pilot = true;
        v.aboard = true;
        v.motion = 30;
      }
    },
  );
  await resume("Vehicle");
  await choose("Repair vehicle");
  await dialog.getByLabel("HP repaired").fill("12");
  await apply();
  await resume("Vehicle");
  await expect(dialog).toContainText("22 / 30 HP");
  await choose("Stop");
  await apply();
  await resume("Vehicle");
  await expect(dialog).toContainText("Stopped");
  await choose("Run Over");
  await dialog
    .getByRole("combobox", { name: "Skill", exact: true })
    .selectOption("Athletics");
  await dialog.getByLabel("d20 face").fill("20");
  await apply();
  await resume("Vehicle");
  await choose("Coast");
  await apply();
  await resume("Vehicle");
  await expect(dialog).toContainText("uncontrolled");
  await choose("Vehicle damage");
  await dialog.getByLabel("Damage before Hardness").fill("26");
  await apply();
  await resume("Vehicle");
  await expect(dialog).toContainText("Destroyed");
});
test("Dueling Counter expends the selected prepared copy even when the counter fails", async ({
  page,
}) => {
  const { dialog, click, choose, apply, resume } = await activities(
    page,
    [{ type: "Duel", magic: true }],
    (s) => {
      s.progress!.skills.Arcana = 2;
      s.progress!.skills.Nature = 2;
      const cost = "Wizard · Rank 1";
      s.pools.push({ label: cost, recovery: "Daily", max: 1, current: 1 });
      s.spells.push({
        label: "Fear",
        source: "Wizard",
        rank: 1,
        cost,
        prepared: true,
      });
    },
  );
  await click("Start encounter");
  await click("Confirm");
  await resume("Duel");
  await dialog.getByLabel("d20 face").fill("15");
  await apply();
  await resume("Duel");
  await choose("Change Tradition Focus");
  await dialog
    .getByRole("combobox", { name: "Skill", exact: true })
    .selectOption("Nature");
  await apply();
  await resume("Duel");
  await expect(dialog).toContainText("Dueling Counter");
  await dialog.getByLabel("Opposing spell rank").fill("2");
  await dialog.getByLabel("Opponent’s spell DC").fill("39");
  await dialog.getByLabel("d20 face").fill("1");
  await click("Review");
  await expect(dialog).toContainText("Expended to counter");
  await click("Confirm");
  await expect(page.locator(".turnbar")).toContainText("Reaction spent");
  await resume("Duel");
  await expect(dialog).toContainText("No available spell slots");
});
test("Every Player Core ritual displays its skills, secondary checks and participant count at base rank", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.rituals = rituals.map((r) => r.id);
  });
  const { dialog, click } = controls(page);
  await click("Rituals");
  for (const r of rituals) {
    await dialog
      .getByRole("combobox", { name: "Ritual", exact: true })
      .selectOption(String(r.id));
    await expect(dialog.getByLabel("Ritual rank")).toHaveValue(String(r.rank));
    await expect(dialog.getByLabel("Primary skill")).toHaveValue(r.skills[0]);
    await expect(dialog).toContainText(r.count + " secondary caster");
    await expect(
      dialog.getByRole("combobox", { name: / result$/ }),
    ).toHaveCount(r.assists.length);
    if (r.id === 144) {
      await click("Add traveler");
      await dialog.getByLabel("Traveler 2 level").fill("3");
      await click("Remove traveler");
      await expect(dialog.getByLabel("Traveler 2 level")).toHaveCount(0);
    }
    if (r.id === 149) await dialog.getByLabel("Bonded participants").fill("4");
    if (r.id === 155)
      await dialog.getByLabel("Helper at destination").selectOption("1");
    if (r.id === 108) await dialog.getByLabel("Retry after failure").check();
    if (r.id === 119)
      await dialog.getByLabel("Helper at destination").selectOption("1");
    if (r.id === 123) {
      await dialog.getByLabel("Ritual rank").selectOption("10");
      await expect(dialog).toContainText("16 secondary casters");
    }
  }
});
test("Rune Trap accepts the stored spell rank separately and applies the primary DC override", async ({
  page,
}) => {
  await openSampleCopy(page, (s) => {
    s.rituals = [124];
    s.progress!.skills.Nature = 2;
  });
  const { dialog, click, review, confirm } = controls(page);
  await click("Rituals");
  await dialog.getByLabel("Primary skill").selectOption("Nature");
  await dialog.getByLabel("Stored spell rank").fill("4");
  await dialog.getByLabel("Crafting result").selectOption("Critical failure");
  await dialog.getByText("GM adjustments").click();
  await dialog.getByLabel("Adjusted DC").fill("15");
  await dialog.getByLabel("Modifier before ritual bonuses").fill("12");
  await dialog.getByLabel("d20 face").fill("20");
  await expect(dialog).toContainText("Lower result by 1");
  await expect(dialog).toContainText("Pay 20 gp");
  await review();
  await expect(dialog).toContainText("Supplied separately");
  await confirm();
});
