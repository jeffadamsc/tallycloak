// Optional DOM suite. See README for the isolated jsdom install.
import { createRequire } from "node:module";
import { test } from "node:test";
const { JSDOM } = createRequire(import.meta.url)("jsdom");
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { characterBackup } from "./roster-fixture.ts";
process.env.TALLYCLOAK_DB = ":memory:";
process.env.TALLYCLOAK_MODEL = "";
async function mount() {
  // Each import initializes a separate database and sample roster.
  const source = pathToFileURL(process.cwd() + "/apps/api/server.ts");
  source.searchParams.set("test", crypto.randomUUID());
  const { api } = await import(source.href);
  const user = { id: "tester", name: "Tester", managePacks: true };
  const params = new URLSearchParams();
  const { key } = await api(user, "validate", params, {
    raw: characterBackup(),
  });
  await api(user, "restore", params, { key, confirm: true });
  const dom = new JSDOM(readFileSync("dist/index.html", "utf8"), {
    runScripts: "outside-only",
    url: "http://127.0.0.1:4173/",
  });
  const w = dom.window,
    d = w.document;
  w.structuredClone = structuredClone;
  const draftErrors = [];
  w.fetch = async (path, opts) => {
    const { pathname, searchParams } = new URL(path, w.location.href);
    try {
      const result =
        pathname === "/v1/session"
          ? {
              user,
              google: false,
              claimable: false,
              expires: Date.now() + 3600000,
            }
          : await api(
              user,
              pathname.slice(4),
              searchParams,
              JSON.parse(opts?.body ?? "{}"),
            );
      return { ok: true, json: async () => JSON.parse(JSON.stringify(result)) };
    } catch (err) {
      if (pathname === "/v1/build-draft") draftErrors.push(err.message);
      console.error("API error", err);
      return { ok: false, json: async () => ({ error: err.message }) };
    }
  };
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  if (!w.crypto.randomUUID) w.crypto.randomUUID = () => crypto.randomUUID();
  w.eval(readFileSync("dist/main.js", "utf8"));
  const tick = () => new Promise((r) => setTimeout(r, 35));
  const scope = () => d.querySelector("dialog") || d;
  async function click(name) {
    // Consecutive history operations must wait for the prior save to finish.
    if (name === "Undo" || name === "Redo") {
      const ready = 'button[aria-label="' + name + '"]:enabled';
      for (let n = 0; n < 100 && !d.querySelector(ready); n++) await tick();
    }
    // A preview can finish after the first render of a large form.
    if (name === "Confirm")
      for (
        let n = 0;
        n < 100 &&
        d.getElementById("dialogtitle")?.textContent !== "Confirm changes" &&
        !scope().querySelector(".error");
        n++
      )
        await tick();
    const buttons = [...scope().querySelectorAll("button")].filter(
      (x) => !x.closest("[hidden]"),
    );
    const button = buttons.find(
      (x) =>
        x.getAttribute("aria-label") === name || x.textContent.trim() === name,
    );
    assert.ok(
      button && !button.disabled,
      name +
        " unavailable. Visible controls: " +
        buttons
          .map((b) => b.textContent || b.getAttribute("aria-label"))
          .join(" / ") +
        " Problem: " +
        d.querySelector(".error")?.textContent,
    );
    button.click();
    await tick();
    // Click handlers can finish after React's next render on a loaded machine.
    // A completed reversal makes the opposite operation available again.
    if (name === "Undo" || name === "Redo") {
      const opposite = name === "Undo" ? "Redo" : "Undo";
      const ready = 'button[aria-label="' + opposite + '"]:enabled';
      for (let n = 0; n < 100 && !d.querySelector(ready); n++) await tick();
      assert.ok(d.querySelector(ready), name + " did not finish");
    }
    const rendered = {
      "Build character": () =>
        scope().querySelector('[aria-label="Character name"]'),
      "Blank sheet": () => scope().querySelector("[name=maxHP]"),
      "Confirm damage": () => !d.querySelector("dialog"),
      Review: () =>
        d.getElementById("dialogtitle")?.textContent === "Confirm changes",
      "Review level up": () =>
        d.getElementById("dialogtitle")?.textContent === "Confirm changes",
      "Review import": () => scope().querySelector(".sheetdiff"),
      "Review pack": () => scope().querySelector('input[type="checkbox"]'),
      "Confirm enable": () => scope().textContent.includes("Enabled"),
      "Confirm disable": () => scope().textContent.includes("Disabled"),
    }[name];
    if (rendered)
      for (
        let n = 0;
        n < 100 && !rendered() && !scope().querySelector(".error");
        n++
      )
        await tick();
    // A confirmed change can still be saving when the next control is requested.
    if (name === "Confirm")
      for (
        let n = 0;
        n < 100 &&
        d.getElementById("dialogtitle")?.textContent === "Confirm changes" &&
        !scope().querySelector(".error");
        n++
      )
        await tick();
    if (name === "Review build" || name === "Choose spells")
      for (
        let n = 0;
        n < 100 &&
        !scope().querySelector(".summaryplan") &&
        !scope().querySelector("[role=alert]");
        n++
      )
        await tick();
    if (name === "Confirm & create") {
      for (let n = 0; n < 100 && d.querySelector("dialog"); n++) await tick();
      await tick();
      assert.deepEqual(
        draftErrors,
        [],
        "A completed build must not resubmit the cleared draft",
      );
    }
  }
  function fill(selector, value) {
    const el = scope().querySelector(selector);
    assert.ok(el, selector + " is missing");
    const set = Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(el),
      "value",
    ).set;
    set.call(el, value);
    el.dispatchEvent(new w.Event("input", { bubbles: true }));
    el.dispatchEvent(new w.Event("change", { bubbles: true }));
  }
  const hp = () =>
    Number(d.querySelector("[role=meter]").getAttribute("aria-valuenow"));
  for (let n = 0; n < 100 && !d.querySelector("[role=meter]"); n++)
    await tick();
  async function select(title, value) {
    const el = [...scope().querySelectorAll("select")].find(
      (x) =>
        x.getAttribute("aria-label") === title ||
        x.parentElement.firstChild.textContent.trim() === title,
    );
    assert.ok(el, title + " is missing");
    const set = Object.getOwnPropertyDescriptor(
      w.HTMLSelectElement.prototype,
      "value",
    ).set;
    set.call(el, value);
    el.dispatchEvent(new w.Event("change", { bubbles: true }));
    await tick();
  }
  return { d, w, click, scope, hp, fill, select, tick };
}
test("Build a fighter, shop, upgrade, sell and spend XP", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  assert.equal(hp(), 71);
  await click("Shortbow attack 2 +9");
  assert.equal(scope().querySelector("[name=modifier]").value, "9");
  await click("Cancel");
  assert.ok(d.body.textContent.includes("Dexterity"));
  await click("Build");
  assert.ok(d.body.textContent.includes("Ageless Patience"));
  await click("Edit level 2");
  assert.equal(
    scope().querySelector('select[aria-label="Class feat"]').value,
    "Initiate Warden",
  );
  await click("Cancel");
  await click("Build character");
  fill('[aria-label="Character name"]', "Nella");
  await tick();
  await select("Starting level", "5");
  assert.ok(scope().textContent.includes("Level 5"));
  await click("Level 3");
  assert.ok(scope().textContent.includes("General feat"));
  await click("Level 1");
  await select("Starting level", "1");
  await select("Heritage", "Skilled Human");
  await click("Review build");

  assert.ok(scope().textContent.includes("20 HP"));
  await click("Confirm & create");
  assert.equal(hp(), 20);

  await click("Inventory");
  await click("Shop");
  fill('input[aria-label="Search shop"]', "longsword");
  await tick();
  d.querySelector(".shelfitem").click();
  await tick();
  fill('input[aria-label="Search shop"]', "torch");
  await tick();
  d.querySelector(".shelfitem").click();
  await tick();
  assert.ok(d.body.textContent.includes("13 gp 9 sp 9 cp left"));
  await click("Review cart");
  await click("Cancel");
  assert.ok(d.body.textContent.includes("Total · 15 gp"));
  await click("Shop");
  fill('input[aria-label="Search shop"]', "longsword");
  await tick();
  d.querySelector(".shelfitem").click();
  await tick();
  await click("Review cart");
  await click("Confirm");
  await click("Sell");
  await click("Review sale");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("14 gp 5 sp"));
  await click("Undo");
  assert.ok(d.body.textContent.includes("Longsword"));

  await click("Shop");
  fill('input[aria-label="Search shop"]', "longsword");
  await tick();
  d.querySelector(".shelfitem").click();
  await tick();
  await select("Material", "Silver · low");
  await select("Weapon potency", "Weapon potency +1");
  await select("Striking", "Striking");
  assert.ok(scope().textContent.includes("144 gp"));
  await select("Price for Longsword", "free");
  await click("Review cart");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("Longsword · Silver · low"));
  assert.ok(d.body.textContent.includes("Weapon potency +1"));
  await click("Manage Longsword");
  await click("Buy or etch rune");
  await select("Source", "free");
  await click("Review rune");
  await click("Confirm");
  await click("Adjust coins");
  await select("Transaction", "exchange");
  await click("Review balance");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("1 pp"));

  await click("Build");
  await click("XP");
  fill("input[name=xp]", 1125);
  await click("Review XP");
  await click("Confirm");
  await click("Level up");
  await select("Class feat", "Lunge");
  await select("Skill feat", "Battle Medicine");

  await click("Review level up");
  assert.ok(scope().textContent.includes("20 → 32"));
  await click("Confirm");
  for (
    let i = 0;
    i < 70 &&
    (d.querySelector("dialog") || !d.body.textContent.includes("125 / 1,000"));
    i++
  )
    await tick();
  assert.equal(d.querySelector("dialog"), null);
  assert.ok(d.body.textContent.includes("125 / 1,000"));
  d.querySelector(".checks button").click();
  await tick();
  assert.equal(scope().querySelector("input[name=label]").value, "Acrobatics");
  assert.equal(scope().querySelector("input[name=modifier]").value, "6");
  await click("Cancel");
  await click("Overview");
  assert.equal(hp(), 32);
  await click("Undo");
  assert.equal(hp(), 20);
  await click("Redo");
  assert.equal(hp(), 32);
});
test("Damage, import, recovery, spell activity and comparison", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());
  const originalId = w.localStorage.getItem("wayfinder-active:tester");
  assert.ok(originalId);
  await click("Damage");
  fill("[name=amount]", 5);
  await tick();
  await click("Cancel");
  assert.equal(hp(), 71);
  await click("Damage");
  fill("[name=amount]", 5);
  await tick();
  await click("Confirm damage");
  assert.equal(hp(), 66);
  await click("Undo");
  assert.equal(hp(), 71);
  await click("Redo");
  assert.equal(hp(), 66);

  await click("Manage characters");
  await click("Import JSON");
  fill(
    "textarea",
    JSON.stringify({
      build: {
        name: "Tarin",
        class: "Wizard",
        level: 4,
        ancestry: "Dwarf",
        maxHP: 30,
        focusPoints: 2,
        ac: 20,
        custom: 23,
        abilities: {
          breakdown: {
            ancestryFree: ["Int", "Dex"],
            ancestryBoosts: [],
            ancestryFlaws: [],
            backgroundBoosts: ["Int", "Con"],
            classBoosts: ["Int"],
            mapLevelledBoosts: {
              1: ["Int", "Con", "Wis", "Dex"],
              5: ["Int", "Con", "Wis", "Str"],
            },
          },
        },
      },
    }),
  );
  await tick();
  await click("Review import");
  assert.match(
    scope().querySelector(".sheetdiff").textContent,
    /Check against Mira Ashfall/,
  );
  assert.ok(d.body.textContent.includes("custom"));
  assert.match(
    scope().querySelector(".sourcebreak").textContent,
    /Ancestry free/,
  );
  assert.doesNotMatch(
    scope().querySelector(".sourcebreak").textContent,
    /Level 5/,
  );
  fill("[name=hp]", 15);
  fill("[name=temp]", 3);
  await click("Confirm & create");
  assert.equal(hp(), 15);
  await click("Damage");
  fill("[name=amount]", 5);
  await tick();
  await click("Confirm damage");
  assert.equal(hp(), 13);

  await click("Add condition");
  fill("[name=label]", "Frightened");
  await click("Review");
  await click("Confirm");
  assert.ok(d.querySelector(".statgrid").textContent.includes("19"));
  await click("Time & recovery");
  fill("[name=activity]", "refocus");
  await tick();
  await click("Review");
  await click("Confirm");
  assert.ok(d.querySelector(".clock").textContent.includes("08:10"));
  await click("Familiar");
  fill("[name=label]", "Bee");
  fill("[name=hp]", 5);
  fill("[name=max]", 7);
  await click("Review");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("Bee"));

  await click("Inventory");
  await click("Add item");
  fill("dialog form label input", "Candle");
  await tick();
  await select("Item category", "Consumables");
  await click("Review item");
  await click("Confirm");
  await click("Use");
  await click("Confirm");
  assert.equal(scope().querySelectorAll(".gear").length, 0);
  await click("Spells");
  await click("Add spell");
  fill("[name=label]", "Test Mist");
  fill("[name=source]", "Test");
  await click("Review");
  await click("Confirm");
  await click("Cast");
  await click("Confirm");
  await click("Reference");
  assert.ok(d.body.textContent.includes("Off-guard"));
  await click("History");
  assert.ok(d.body.textContent.includes("Cast Test Mist"));
  await click("Assistant");
  assert.ok(d.body.textContent.includes("disabled"));
  await click("Close");

  await click("Switch character");
  const sample = [...d.querySelectorAll("dialog .choice")].find((el) =>
    el.textContent.includes("Mira Ashfall"),
  );
  assert.notEqual(
    w.localStorage.getItem("wayfinder-active:tester"),
    originalId,
  );
  sample.click();
  // The character switch saves the active ID before React renders Overview.
  for (let n = 0; n < 100 && !d.querySelector("[role=meter]"); n++)
    await tick();
  assert.equal(w.localStorage.getItem("wayfinder-active:tester"), originalId);
  assert.equal(hp(), 66);
  await click("Switch character");
  await click("New character");
  await click("Blank sheet");
  fill("[name=name]", "Ulna");
  fill("[name=role]", "Fighter");
  fill("[name=ancestry]", "Orc");
  fill("[name=maxHP]", 27);
  d.querySelector("[name=full]").click();
  await click("Confirm & create");
  assert.equal(hp(), 27);

  await click("Build");
  await click("Import JSON");
  fill(
    "textarea",
    JSON.stringify({
      build: {
        name: "Ulna",
        class: "Fighter",
        level: 2,
        ancestry: "Orc",
        maxHP: 37,
      },
    }),
  );
  await tick();
  await click("Review import");
  await click("Compare with Ulna’s baseline");
  await click("Compare changes");
  await click("Confirm");
  await click("Overview");
  assert.equal(hp(), 27);
  assert.equal(
    d.querySelector("[role=meter]").getAttribute("aria-valuemax"),
    "37",
  );
  await click("Edit Hero Points");
  fill("[name=max]", 5);
  await click("Review");
  await click("Confirm");
  assert.equal(d.querySelectorAll(".pips span").length, 5);
  await click("Undo");
  assert.equal(d.querySelectorAll(".pips span").length, 3);
});
test("Change class, starting budgets and prepared spell copies", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Arlen");
  await tick();
  await select("Starting level", "5");
  await click("Select suggested gear");
  assert.ok(scope().textContent.includes("37 gp 5 sp left"));
  await click("Clear gear");
  await select("Class", "Druid");
  assert.equal(
    scope().querySelector('select[aria-label="Background"]').value,
    "Field Medic",
  );
  await click("Select suggested gear");
  await select("Starting wealth", "lump");
  await click("Choose spells");
  await click("Clear spells");
  assert.ok(scope().textContent.includes("260 gp 4 sp"));
  await click("Review build");
  await click("Confirm & create");
  await click("Spells");
  await click("Add spell");
  fill("[name=label]", "Heal");
  fill("[name=rank]", "3");
  await tick();
  assert.equal(scope().querySelector("[name=cost]").value, "Druid · Rank 3");
  assert.equal(scope().querySelector("[name=prepared]").checked, true);
  await click("Review");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("Druid · Rank 3"));
  function button(label) {
    const line = [...scope().querySelectorAll("section .entry")].find(
      (el) => el.querySelector("b").textContent === "Heal",
    );
    return [...line.querySelectorAll("button")].find(
      (el) => el.textContent === label,
    );
  }
  button("Cast").click();
  await tick();
  await click("Confirm");
  assert.equal(button("Cast").disabled, true);
  await click("Undo");
  assert.equal(button("Cast").disabled, false);
  button("Remove").click();
  await tick();
  await click("Confirm");
  assert.equal(
    [...scope().querySelectorAll("section .entry")].filter(
      (el) => el.querySelector("b").textContent === "Heal",
    ).length,
    0,
  );
  await click("Undo");
  assert.ok(button("Cast"));
});
test("Filter catalog pages and learn an archetype spell", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  // A filter change and the catalog response render separately.
  async function expectResults(text) {
    for (let n = 0; n < 100 && !d.body.textContent.includes(text); n++)
      await tick();
    assert.ok(d.body.textContent.includes(text), "Missing result " + text);
  }
  await click("Reference");
  await select("Filter by kind", "Spell");
  const { spellList } = await import("../packages/content/spells.ts");
  await expectResults("1–20 of " + spellList.length);
  await click("Next");
  await expectResults("21–40 of " + spellList.length);
  await select("Level or rank", "3");
  fill('[aria-label="Search Reference"]', "Fireball");
  await expectResults("Fireball");

  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Eli");
  await tick();
  await select("Class", "Magus");
  await select("Starting level", "20");
  assert.equal(scope().querySelector("[role=alert]"), null);
  await click("Level 20");
  await click("Level 1");
  await select("Class", "Witch");
  const free = [...scope().querySelectorAll("label")].find((x) =>
    x.textContent.includes("Free Archetype variant"),
  );
  free.querySelector("input").click();
  await tick();
  await select("Starting level", "4");
  await click("Level 2");
  await select("Archetype feat", "Wizard Dedication");
  await click("Level 4");
  await select("Archetype feat", "Basic Wizard Spellcasting");
  await click("Choose spells");
  assert.match(scope().textContent, /Daily spells/);
  await click("Review build");
  await click("Confirm & create");
  await click("Spells");

  assert.ok(d.body.textContent.includes("Wizard · Rank 1"));

  await click("Add spell to Wizard · Rank 1");
  assert.equal(scope().querySelector("[name=rank]").value, "1");
  assert.equal(scope().querySelector("[name=source]").value, "Wizard");
  assert.equal(scope().querySelector("[name=prepared]").checked, true);
  fill("input[name=label]", "Force Barrage");
  await click("Review");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("Force Barrage"));
});
test("Prepare and learn from a wizard spellbook", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Talia");
  await tick();
  await select("Class", "Wizard");
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  const expand = d.querySelector('[aria-controls="all-resources"]');
  assert.ok(expand);
  expand.click();
  await tick();
  assert.equal(expand.getAttribute("aria-expanded"), "true");
  assert.ok(d.querySelector(".poollist.expanded"));
  expand.click();
  await tick();
  await click("Spells");
  assert.ok(d.body.textContent.includes("Spellbook · 18"));
  await click("Remove Force Barrage");
  await click("Confirm");
  const book = d.querySelector("details.spellpick");
  book.open = true;
  await click("Prepare Force Barrage");
  assert.equal(scope().querySelector('[name="cost"]').value, "Wizard · Rank 1");
  await click("Review");
  await click("Confirm");
  await click("Record spell");
  fill("[name=rank]", "1");
  await tick();
  fill("[name=label]", "Test Spell");
  await click("Review");
  await click("Confirm");
  assert.ok(
    d.querySelector("details.spellpick").textContent.includes("Test Spell"),
  );
  await click("Erase Test Spell");
  await click("Confirm");
  assert.ok(
    !d.querySelector("details.spellpick").textContent.includes("Test Spell"),
  );
  await click("Undo");
  assert.ok(
    d.querySelector("details.spellpick").textContent.includes("Test Spell"),
  );
});
test("Initiative and profile edits", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  await click("Roll initiative");
  const original = scope().querySelector("[name=modifier]").value;
  const selector = scope().querySelector("select");
  selector.value = "Stealth";
  selector.dispatchEvent(new w.Event("change", { bubbles: true }));
  await tick();
  assert.equal(
    scope().querySelector("[name=label]").value,
    "Initiative · Stealth",
  );
  assert.ok(scope().querySelector("[name=modifier]").value);
  await click("Cancel");
  await click("Build");
  assert.ok(d.body.textContent.includes("Low-light vision"));
  await click("Edit details");
  fill("[name=languages]", "Elven, Fey");
  fill("[name=pronouns]", "she/her");
  await click("Review");
  await click("Confirm");
  assert.ok(d.querySelector(".profilegrid").textContent.includes("Elven, Fey"));
  await click("Build character");
  fill('[aria-label="Character name"]', "Liam");
  await tick();
  await click("Review build");
  await click("Confirm & create");
  await click("Build");
  assert.ok(!d.querySelector(".profilegrid").textContent.includes("she/her"));
  await click("Switch character");
  const sample = [...d.querySelectorAll("dialog .choice")].find((el) =>
    el.textContent.includes("Mira Ashfall"),
  );
  sample.click();
  await tick();
  await click("Build");
  assert.ok(d.querySelector(".profilegrid").textContent.includes("Elven, Fey"));
  await click("Undo");
  assert.ok(!d.querySelector(".profilegrid").textContent.includes("she/her"));
  await click("Redo");
  assert.ok(d.querySelector(".profilegrid").textContent.includes("she/her"));
});
test("Plan, apply and undo levels with variant rules", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  await click("Build");
  await click("Plan ahead");
  await select("Plan through", "8");
  await click("Review plan");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("Edit planned level 8"));
  await click("Level up");
  assert.ok(scope().textContent.includes("Using your saved"));
  await click("Review level up");
  await click("Confirm");
  assert.ok(!d.body.textContent.includes("Edit planned level 6"));
  await click("Undo");
  assert.ok(d.body.textContent.includes("Edit planned level 6"));
  await click("Redo");
  assert.ok(!d.body.textContent.includes("Edit planned level 6"));
  await click("Edit planned level 8");
  await click("Clear plan");
  await click("Confirm");
  assert.ok(!d.body.textContent.includes("Edit planned level 8"));
  await click("Build character");
  fill('[aria-label="Character name"]', "Ally");
  await tick();
  for (const name of [
    "Ancestry Paragon",
    "Gradual Attribute Boosts",
    "Proficiency without Level",
    "Automatic Bonus Progression",
    "Free Archetype variant",
  ]) {
    const input = [...scope().querySelectorAll("label")]
      .find((e) => e.textContent.trim() === name)
      .querySelector("input");
    input.click();
    await tick();
    assert.ok(input.checked);
  }
  await select("Starting level", "20");
  await click("Level 17");
  assert.ok(scope().textContent.includes("Apex attribute"));
  await click("Review build");
  for (
    let i = 0;
    i < 75 && !scope().textContent.includes("Confirm & create");
    i++
  )
    await tick();
  await click("Confirm & create");
  for (let i = 0; i < 75 && d.querySelector("dialog"); i++) await tick();
  await click("Build");
  assert.ok(d.body.textContent.includes("Apex Str"));
});
test("Companion strikes and familiar limits", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Test Druid");
  await tick();
  await select("Class", "Druid");
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  await click("Companions");
  await click("Edit");
  fill('input[maxlength="100"]', "Bark");
  await tick();
  fill("input[type=number]", 9);
  await tick();
  await click("Review companion");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("9 / 14 HP"));
  await click("Bark Jaws attack 2");
  assert.equal(scope().querySelector("[name=modifier]").value, "1");
  await click("Cancel");
  await click("Undo");
  assert.ok(d.body.textContent.includes("14 / 14 HP"));
  await click("Redo");
  assert.ok(d.body.textContent.includes("9 / 14 HP"));
  await click("Add familiar");
  fill("input[name=label]", "Birdie");
  await tick();
  await click("Speech");
  await click("Flier");
  await click("Independent");
  await click("Review");
  assert.ok(scope().textContent.includes("GM override"));
  await click("Confirm");
  assert.ok(d.body.textContent.includes("Speech, Flier, Independent"));
});
test("Local pack, reference search and inventory", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  await click("Settings");
  await click("Content packs");
  await click("Load example");
  await click("Review pack");
  scope().querySelector('input[type="checkbox"]').click();
  await tick();
  await click("Confirm enable");
  assert.ok(scope().textContent.includes("Enabled"));
  await click("Close");
  await click("Reference");
  // This filter appears only after the catalog request lists both sources.
  const filter = 'select[aria-label="Filter by source"]';
  for (let n = 0; n < 100 && !d.querySelector(filter); n++) await tick();
  await select("Filter by source", "Table additions");
  for (
    let n = 0;
    n < 100 && !d.body.textContent.includes("Glimmer Thread");
    n++
  )
    await tick();
  assert.ok(d.body.textContent.includes("Glimmer Thread"));
  await click("Inventory");
  await click("Shop");
  fill('input[aria-label="Search shop"]', "Tin trail");
  await tick();
  assert.ok(
    d.querySelector(".shelfitem").textContent.includes("Tin trail markers"),
  );
  d.querySelector(".shelfitem").click();
  await tick();
  await click("Review cart");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("Tin trail markers"));
  await click("Settings");
  await click("Content packs");
  await click("Disable");
  await click("Confirm disable");
  await click("Close");
  assert.ok(d.body.textContent.includes("Tin trail markers"));
});
test("Print lifecycle and permanent treasure", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  await click("Build");
  await click("Character sheet");
  assert.ok(
    scope().querySelector(".printed").textContent.includes("Dexterity"),
  );
  w.dispatchEvent(new w.Event("beforeprint"));
  assert.ok(
    d.querySelector("#printlayer").textContent.includes("Mira Ashfall"),
  );
  w.dispatchEvent(new w.Event("afterprint"));
  await tick();
  assert.ok(!d.querySelector("#printlayer"));
  await click("Close");
  await click("Build character");
  fill('[aria-label="Character name"]', "Bonus items");
  await tick();
  await select("Starting level", "5");
  await select("Permanent item 1", "Full plate");
  fill("[aria-label='Search starting gear']", "Arrows");
  await tick();
  d.querySelector(".startinglist button").click();
  await tick();
  await click("Review build");
  await click("Confirm & create");
  await click("Inventory");
  assert.ok(d.body.textContent.includes("Arrows"));
  assert.ok(d.body.textContent.includes("Full plate"));
  assert.ok(d.body.textContent.includes("49 gp 9 sp"));
});
test("Create and reopen a level 20 character for each class", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  const { classes } = await import("../packages/content/creation.ts");
  const saved = new Map();
  for (const role of Object.keys(classes)) {
    await click("Switch character");
    await click("New character");
    await click("Build character");
    fill('[aria-label="Character name"]', "Test " + role);
    await tick();
    await select("Class", role);
    await select("Starting level", "20");
    const alert = scope().querySelector("[role=alert]");
    if (alert) throw Error(role + ": " + alert.textContent);
    await click("Select suggested gear");
    await click("Level 20");
    if (
      [...scope().querySelectorAll("button")].some(
        (b) => b.textContent === "Choose spells",
      )
    )
      await click("Choose spells");
    await click("Review build");
    for (let n = 0; n < 80 && !scope().querySelector(".summaryplan"); n++)
      await tick();
    assert.ok(
      scope().querySelector(".summaryplan"),
      role + " no review: " + scope().textContent.slice(-390),
    );
    assert.match(scope().textContent, /Level 20/);
    await click("Confirm & create");
    for (let n = 0; n < 80 && d.querySelector("dialog"); n++) await tick();
    assert.ok(d.body.textContent.includes("Test " + role));
    saved.set(role, hp());
  }
  for (const [role, expected] of saved) {
    await click("Switch character");
    const entry = [...scope().querySelectorAll(".choice")].find(
      (el) => el.querySelector("b")?.textContent === "Test " + role,
    );
    assert.ok(entry, role);
    entry.click();
    // Switching fetches the sheet asynchronously. A single timer can still see the previous Build page.
    const loaded = () =>
      !d.querySelector("dialog") &&
      d.querySelector("[role=meter]") &&
      [...d.querySelectorAll("button")].some(
        (x) => x.textContent === "Test " + role,
      );
    for (let i = 0; i < 100 && !loaded(); i++) await tick();
    assert.ok(loaded(), role + " did not open the requested overview");
    assert.equal(hp(), expected, role);
    await click("Build");
    assert.ok(d.body.textContent.includes("Level 20"), role);
  }
});
test("Effects, search and wand spells", async (t) => {
  const { d, w, click, scope, hp, fill, select, tick } = await mount();
  t.after(() => w.close());

  await click("Add condition");
  fill('input[name="label"]', "Battle song");
  scope().querySelector("[name=adjust]").click();
  await tick();
  scope().querySelector('[name=target][value="Attacks"]').click();
  fill("[name=amount]", "2");
  await click("Review");
  assert.ok(scope().textContent.includes("+2 status"));
  await click("Confirm");
  assert.ok(d.body.textContent.includes("Battle song"));
  await click("Shortbow attack 2 +11");
  await click("Cancel");
  await click("Undo");
  await click("Shortbow attack 2 +9");
  await click("Cancel");
  await click("Redo");
  await click("Build");
  await click("Build character");
  const pick = scope().querySelector('[aria-label="Browse Class"]');
  pick.click();
  fill('[aria-label="Find Class"]', "Wiz");
  await tick();
  const match = pick.parentElement.querySelector("button");
  assert.equal(match.firstChild.textContent, "Wizard");
  assert.match(
    match.querySelector("small").textContent,
    /Key attribute · Intelligence/,
  );
  match.click();
  await tick();
  assert.equal(scope().querySelector('[aria-label="Class"]').value, "Wizard");
  await click("Equipment");
  await select("Starting level", "5");
  await select("Permanent item 1", "Magic wand · rank 1");
  fill('[aria-label="Item 1 spell"]', "Fear");
  await tick();
  fill('[aria-label="Character name"]', "Ryn");
  await tick();
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  await click("Inventory");
  assert.ok(d.body.textContent.includes("Fear"));
  await click("Use wand");
  await click("Confirm");
  d.querySelector(".staffactions").open = true;
  fill(".staffactions input", "10");
  await tick();
  await click("Review overcharge");
  assert.match(scope().textContent, /Broken/);
  await click("Confirm");
  await click("Sell");
  assert.equal(scope().querySelector("select").value, "custom");
  await click("Cancel");
  await click("Record repair");
  await click("Confirm");
  assert.match(d.body.textContent, /Overcharged today/);
  await click("Undo");
  assert.match(d.body.textContent, /Record repair/);
});
test("Heritage feat access follows the latest selection", async (t) => {
  const { w, click, scope, select } = await mount();
  t.after(() => w.close());
  await click("Build");
  await click("Build character");
  await select("Heritage", "Aiuvarin");
  await select("Ancestry feat", "Nimble Elf");
  assert.equal(
    scope().querySelector('[aria-label="Ancestry feat"]').value,
    "Nimble Elf",
  );
  await select("Heritage", "Dromaar");
  assert.ok(
    !scope()
      .querySelector('[aria-label="Ancestry feat"]')
      .textContent.includes("Nimble Elf"),
  );
  await select("Ancestry feat", "Orc Ferocity");
  assert.equal(
    scope().querySelector('[aria-label="Ancestry feat"]').value,
    "Orc Ferocity",
  );
});

test("Track an activation without consuming the item, then undo and redo", async (t) => {
  const { d, w, scope, click, fill, tick } = await mount();
  t.after(() => w.close());
  await click("Inventory");
  await click("Manage Dagger");
  const label = [...scope().querySelectorAll("label")].find((x) =>
    x.textContent.includes("Track item charges"),
  );
  label.querySelector("input").click();
  await tick();
  fill('[name="capacity"]', "5");
  fill('[name="remaining"]', "4");
  await click("Review item");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("4/5 charges"));
  fill('[aria-label="Charges for Dagger"]', "2");
  await tick();
  await click("Spend charges");
  await click("Confirm");
  assert.ok(d.body.textContent.includes("2/5 charges"));
  await click("Undo");
  assert.ok(d.body.textContent.includes("4/5 charges"));
  await click("Redo");
  assert.ok(d.body.textContent.includes("2/5 charges"));
});
test("A Mythic build can Rewrite Fate on a skill check and undo the spend", async (t) => {
  const { d, w, scope, click, fill, tick, select } = await mount();
  t.after(() => w.close());
  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Azra");
  await tick();
  const label = [...scope().querySelectorAll("label")].find(
    (x) => x.textContent.trim() === "Mythic",
  );
  label.querySelector("input").click();
  await tick();
  await select("Mythic Calling", "Sage’s Calling");
  await select("Starting level", "12");
  await click("Level 12");
  await select("Mythic destiny", "Godling Dedication");
  await click("Review build");
  await click("Confirm & create");
  await click("Build");
  d.querySelector(".checks button").click();
  await tick();
  scope().querySelector("[name=mythic]").click();
  await tick();
  fill("[name=face]", "16");
  await tick();
  await click("Review");
  assert.ok(scope().textContent.includes("Mythic Points"));
  await click("Confirm");
  await click("Overview");
  assert.ok(d.querySelector('[aria-label="2 of 3"]'));
  await click("Undo");
  assert.ok(d.querySelector('[aria-label="3 of 3"]'));
});

test("Search and apply a condition from Reference with confirmation", async (t) => {
  const { d, w, click, fill, tick, scope, select } = await mount();
  t.after(() => w.close());
  await click("Reference");
  await select("Filter by kind", "Condition");
  fill('[aria-label="Search Reference"]', "Fascinated");
  await tick();
  await tick();
  await click("Apply Fascinated");
  assert.equal(scope().querySelector("[name=label]").value, "Fascinated");
  await click("Review");
  await click("Confirm");
  await click("Overview");
  assert.ok(d.querySelector(".conditions").textContent.includes("Fascinated"));
});

test("Dual class review shows both casters and gives independent slots", async (t) => {
  const { d, w, scope, click, fill, tick, select } = await mount();
  t.after(() => w.close());
  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Sky");
  await tick();
  await select("Class", "Bard");
  const label = [...scope().querySelectorAll("label")].find(
    (x) => x.textContent.trim() === "Dual Class",
  );
  label.querySelector("input").click();
  await tick();
  await select("Second class", "Wizard");
  await select("Starting level", "5");
  await click("Choose spells");
  assert.match(scope().textContent, /Repertoire/);
  assert.match(scope().textContent, /Curriculum/);
  await click("Review build");
  await click("Confirm & create");
  assert.match(d.querySelector(".meta").textContent, /Bard \/ Wizard/);
  await click("Switch character");
  assert.match(scope().querySelector(".choice").textContent, /Bard \/ Wizard/);
  await click("Close");
  await click("Spells");
  for (const role of ["Bard", "Wizard"]) {
    assert.ok(d.body.textContent.includes(role + " · Spell attack"));
    assert.ok(
      d.querySelector('[aria-label="Add spell to ' + role + ' · Rank 3"]'),
    );
  }
});

test("Track ammunition with a Strike and reverse both changes together", async (t) => {
  const { d, w, scope, click, fill, tick } = await mount();
  t.after(() => w.close());
  const arrowCount = () => d.querySelector(".strikes").textContent;
  assert.match(arrowCount(), /40 arrows/);
  d.querySelector(".strike button").click();
  await tick();
  assert.ok(scope().querySelector('select[name="ammo"]').value);
  fill("[name=face]", "5");
  await tick();
  await click("Review");
  assert.match(scope().textContent, /Arrows/);
  await click("Confirm");
  assert.match(arrowCount(), /39 arrows/);
  await click("Undo");
  assert.match(arrowCount(), /40 arrows/);
  await click("Redo");
  assert.match(arrowCount(), /39 arrows/);
});
test("Buy a magical staff, prepare and cast from Inventory with undo", async (t) => {
  const { d, w, click, fill, select, tick } = await mount();
  t.after(() => w.close());
  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Jenna");
  await tick();
  await select("Class", "Cleric");
  await select("Starting level", "5");
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  await click("Inventory");
  await click("Shop");
  fill('[aria-label="Search shop"]', "Staff of healing (greater)");
  await tick();
  d.querySelector(".shelfitem").click();
  await tick();
  await select("Price for Staff of healing (greater)", "free");
  await click("Review cart");
  await click("Confirm");
  const panel = () => d.querySelector(".staffactions");
  const gear = panel().closest(".entry");
  const equip = [...gear.querySelectorAll("button")].find(
    (x) => x.textContent === "Equip",
  );
  equip.click();
  await tick();
  await click("Confirm");
  panel().open = true;
  await select("Extra charges", "1");
  await click("Prepare staff");
  await click("Confirm");
  assert.match(panel().textContent, /4 charges/);
  await select("Staff spell", "1");
  await click("Cast Heal");
  await click("Confirm");
  assert.match(panel().textContent, /3 charges/);
  await click("Undo");
  assert.match(panel().textContent, /4 charges/);
});

test("Retrain a feat at its original level and undo the fee and downtime", async (t) => {
  const { d, w, scope, click, fill, select, tick } = await mount();
  t.after(() => w.close());
  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Rachel");
  await tick();
  await click("Review build");
  await click("Confirm & create");
  await click("Build");
  await click("Edit build");
  await select("Class feat", "Double Slice");
  scope().querySelector(".retraining input").click();
  await tick();
  fill(".retraining input[type=number][min='0']", "50");
  await tick();
  await click("Review retraining");
  assert.match(scope().textContent, /Double Slice/);
  await click("Confirm");
  assert.ok(d.body.textContent.includes("Double Slice"));
  await click("Undo");
  assert.ok(d.body.textContent.includes("Sudden Charge"));
});
test("Overview casts a prepared copy with its dice and restores the slot on undo", async (t) => {
  const { d, w, click, fill, select, tick, scope } = await mount();
  t.after(() => w.close());
  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Zola");
  await tick();
  await select("Class", "Wizard");
  await click("Choose spells");
  await click("Review build");
  await click("Confirm & create");
  await click("Filter spells");
  const spell = () => d.querySelector('[aria-label="Cast Force Barrage"]');
  assert.match(spell().textContent, /Prepared/);
  await click("Cast Force Barrage");
  assert.equal(scope().querySelector(".rollbox input").value, "2d4+2");
  await click("Roll");
  await click("Review");
  assert.match(scope().textContent, /force damage/);
  await click("Edit");
  assert.ok(scope().querySelector(".rollresult"));
  await click("Review");
  await click("Confirm");
  assert.match(spell().textContent, /Expended/);
  await click("Cast Force Barrage");
  assert.equal(scope().querySelector("footer .primary").disabled, true);
  await click("Cancel");
  await click("Undo");
  assert.match(spell().textContent, /Prepared/);
});
test("Overview spends a selected number of charges and Hunted Shot spends two arrows in one action", async (t) => {
  const { d, w, click, fill, tick, scope } = await mount();
  t.after(() => w.close());
  await click("Inventory");
  await click("Manage Dagger");
  const label = [...scope().querySelectorAll("label")].find((x) =>
    x.textContent.includes("Track item charges"),
  );
  label.querySelector("input").click();
  await tick();
  fill('[name="capacity"]', "5");
  fill('[name="remaining"]', "4");
  await click("Review item");
  await click("Confirm");
  await click("Overview");
  await click("Start encounter");
  await click("Confirm");
  await click("Filter equipment");
  await click("Use Dagger");
  fill('input[type="number"]', "2");
  await tick();
  await click("Review");
  await click("Confirm");
  assert.match(
    d.querySelector('[aria-label="Use Dagger"]').textContent,
    /2\/5 charges/,
  );
  await click("Filter actions");
  await click("Use Hunted Shot");
  const strike = [...scope().querySelectorAll("button")].find((x) =>
    x.textContent.includes("Shortbow"),
  );
  strike.click();
  await tick();
  const modifiers = [...scope().querySelectorAll("[name=modifier]")].map(
    (x) => x.value,
  );
  assert.deepEqual(modifiers, ["14", "9"]);
  await click("Roll d20");
  const rolls = [...scope().querySelectorAll("button")].filter(
    (x) => x.textContent.trim() === "Roll d20",
  );
  assert.equal(rolls.length, 1);
  rolls[0].click();
  await tick();
  assert.equal(scope().textContent.match(/Pending d20/g)?.length, 2);
  await click("Review");
  await click("Confirm");
  assert.match(d.querySelector(".strikes").textContent, /38 arrows/);
  assert.match(d.querySelector(".turnbar").textContent, /1 left/);
  await click("Undo");
  assert.match(d.querySelector(".strikes").textContent, /40 arrows/);
  assert.match(d.querySelector(".turnbar").textContent, /2 left/);
});

test("Shield blocks damage, spends a reaction and enters cooldown together", async (t) => {
  const { d, w, click, fill, select, tick, scope, hp } = await mount();
  t.after(() => w.close());
  await click("Spells");
  await click("Add spell");
  fill("[name=label]", "Shield");
  fill("[name=source]", "Test");
  await tick();
  await click("Review");
  await click("Confirm");
  await click("Overview");
  await click("Start encounter");
  await click("Confirm");
  await click("Filter spells");
  await click("Cast Shield");
  await click("Review");
  await click("Confirm");
  const before = hp();
  await click("Incoming effect");
  fill('input[role="combobox"]', "Fear");
  await tick();
  assert.doesNotMatch(scope().textContent, /Block up to/);
  fill('input[role="combobox"]', "");
  await tick();
  await click("Weapon attack");
  await click("Hit");
  assert.equal(scope().querySelector("footer .primary").disabled, true);
  fill("[name=incomingDamage]", "13");
  await tick();
  const block = [...scope().querySelectorAll("label")].find((x) =>
    x.textContent.includes("Block up to"),
  );
  block.querySelector("input").click();
  await tick();
  await click("Review");
  await click("Confirm");
  assert.equal(hp(), before - 3);
  const spell = () => d.querySelector('[aria-label="Cast Shield"]');
  assert.match(spell().textContent, /cooldown/);
  assert.match(d.querySelector(".turnbar").textContent, /Reaction spent/);
  await click("Undo");
  assert.equal(hp(), before);
  assert.doesNotMatch(spell().textContent, /cooldown/);
  assert.match(d.querySelector(".turnbar").textContent, /Reaction ready/);
});

test("A disrupted spell spends actions without registering an attack or damage", async (t) => {
  const { d, w, click, fill, tick, scope } = await mount();
  t.after(() => w.close());
  await click("Spells");
  await click("Add spell");
  fill("[name=label]", "Ignition");
  fill("[name=source]", "Test");
  await tick();
  await click("Review");
  await click("Confirm");
  await click("Overview");
  await click("Add condition");
  fill("[name=label]", "Grabbed");
  await click("Review");
  await click("Confirm");
  await click("Add condition");
  fill("[name=label]", "Stupefied");
  await click("Review");
  await click("Confirm");
  await click("Start encounter");
  await click("Confirm");
  await click("Filter spells");
  await click("Cast Ignition");
  assert.match(scope().textContent, /Grabbed \+ Stupefied · DC 6/);
  assert.equal(
    scope().querySelectorAll("[name=grip],[name=stupefied]").length,
    1,
  );
  assert.equal(scope().querySelector("[name=face]"), null);
  fill("[name=stupefied]", "2");
  await tick();
  assert.match(scope().textContent, /Spell disrupted/);
  await click("Review");
  const change = scope().querySelector(".diff").textContent;
  assert.match(change, /Disrupted/);
  assert.doesNotMatch(change, /fire damage/);
  await click("Confirm");
  assert.match(d.querySelector(".turnbar").textContent, /1 left/);
  await click("Filter actions");
  assert.match(
    d.querySelector(".strikes .suggested").getAttribute("aria-label"),
    /attack 1/,
  );
});

test("Delay, Release, Ready and a readied Strike use the right kind of action", async (t) => {
  const { d, w, click, fill, select, tick, scope } = await mount();
  t.after(() => w.close());
  const doIt = async () => {
    await click("Review");
    await click("Confirm");
  };
  const bar = () => d.querySelector(".turnbar").textContent;
  await click("Start encounter");
  await click("Confirm");
  await click("Filter actions");
  await select("Action type", "Free actions");
  await click("Use Delay");
  await doIt();
  assert.match(bar(), /Return from Delay/);
  await click("Return from Delay");
  await doIt();
  await click("Use Release");
  await select("Item to drop", "0");
  await doIt();
  assert.match(bar(), /3 left/);
  assert.match(d.body.textContent, /Pick up Shortbow/);
  await click("Undo");
  assert.doesNotMatch(d.body.textContent, /Pick up Shortbow/);
  await select("Action type", "Single actions");
  await click("Use Force Open");
  await click("Roll d20");
  await doIt();
  await select("Action type", "Activities");
  await click("Use Ready");
  fill("[name=readyAction]", "Strike");
  fill("[name=trigger]", "Door opens");
  await tick();
  await doIt();
  assert.match(bar(), /0 left/);
  await click("Readied · Strike");
  const bow = [...scope().querySelectorAll("button")].find((b) =>
    b.textContent.includes("Shortbow"),
  );
  bow.click();
  await tick();
  assert.match(scope().textContent, /Door opens/);
  assert.equal(scope().querySelector("[name=modifier]").value, "9");
  await click("Roll d20");
  await doIt();
  assert.match(bar(), /Reaction spent/);
  await click("Undo");
  assert.match(bar(), /Readied · Strike/);
});

test("Exploration uses game time, secret rolls can stay with the GM, and downtime is separate", async (t) => {
  const { d, w, click, fill, select, tick, scope } = await mount();
  t.after(() => w.close());
  const doIt = async () => {
    await click("Review");
    await click("Confirm");
  };
  await click("Filter actions");
  await select("Action type", "Exploration");
  await click("Use Search");
  assert.match(scope().textContent, /GM rolls Perception/);
  assert.equal(scope().querySelector('[name="face"]'), null);
  fill('[name="minutes"]', "12");
  await tick();
  await doIt();
  assert.match(d.querySelector(".clock").textContent, /08:12/);
  await click("Undo");
  assert.match(d.querySelector(".clock").textContent, /08:00/);
  await select("Action type", "Downtime");
  await click("Use Long-Term Rest");
  assert.equal(scope().querySelector("[name=minutes]").value, "1440");
  await doIt();
  assert.match(d.querySelector(".clock").textContent, /Day 2/);
  await click("Start encounter");
  await click("Confirm");
  await click("Use Long-Term Rest");
  assert.equal(scope().querySelector("footer .primary").disabled, true);
});
test("A failed Grabbed check spends the item and action, Retch removes Sickened", async (t) => {
  const { d, w, click, fill, tick, scope, hp } = await mount();
  t.after(() => w.close());
  const doIt = async () => {
    await click("Review");
    await click("Confirm");
  };
  await click("Start encounter");
  await click("Confirm");
  for (const name of ["Grabbed", "Sickened"]) {
    await click("Add condition");
    fill("[name=label]", name);
    await doIt();
  }
  await click("Filter actions");
  await click("Use Retch");
  fill("[name=face]", "19");
  fill("[name=dc]", "16");
  await tick();
  await doIt();
  assert.doesNotMatch(d.querySelector(".conditions").textContent, /Sickened/);
  await click("Filter equipment");
  await click("Use Healing potion (lesser)");
  const before = hp();
  fill("[name=grip]", "1");
  await tick();
  assert.match(scope().textContent, /Action disrupted/);
  await doIt();
  assert.equal(hp(), before);
  assert.match(d.querySelector(".turnbar").textContent, /1 left/);
  assert.match(
    d.querySelector('[aria-label="Use Healing potion (lesser)"]').textContent,
    /1 left/,
  );
});

test("Spellstrike spends a prepared spell, two actions and two attack steps with one weapon roll", async (t) => {
  const { w, d, click, select, fill, tick, scope } = await mount();
  t.after(() => w.close());
  await click("Build");
  await click("Build character");
  fill('[aria-label="Character name"]', "Ren");
  await tick();
  await select("Class", "Magus");
  await click("Choose spells");
  await click("Clear spells");
  await click("Review build");
  await click("Confirm & create");
  await click("Spells");
  await click("Add spell");
  fill("[name=label]", "Fear");
  fill("[name=rank]", "1");
  await tick();
  await click("Review");
  await click("Confirm");
  await click("Overview");
  await click("Start encounter");
  await click("Confirm");
  await click("Filter actions");
  await click("Use Spellstrike");
  const fear = [...scope().querySelectorAll("option")].find((x) =>
    x.textContent.startsWith("Fear · Rank"),
  );
  await select("Imbued spell", fear.value);
  fill("[name=face]", "13");
  fill("[name=dc]", "10");
  await tick();
  assert.equal(scope().querySelectorAll("[name=face]").length, 1);
  assert.match(scope().textContent, /Will save/);
  await click("Review");
  await click("Confirm");
  assert.match(d.querySelector(".turnbar").textContent, /1 left/);
  assert.match(
    d.querySelector(".strikes .suggested").getAttribute("aria-label"),
    /attack 3/,
  );
  assert.match(
    d.querySelector(".conditions").textContent,
    /Spellstrike expended/,
  );
  await click("Use Recharge Spellstrike");
  await click("Review");
  await click("Confirm");
  assert.doesNotMatch(
    d.querySelector(".conditions").textContent,
    /Spellstrike expended/,
  );
  await click("Filter spells");
  const spell = () => d.querySelector('[aria-label="Cast Fear"]').textContent;
  assert.match(spell(), /Expended/);
  await click("Undo");
  await click("Undo");
  assert.match(spell(), /Prepared/);
});

test("Rest overrides display Constitution, allow GM healing, and guard encounters", async (t) => {
  const { d, w, click, scope, hp, tick, fill } = await mount();
  t.after(() => w.close());
  await click("Damage");
  fill("[name=amount]", 30);
  await tick();
  await click("Confirm damage");
  assert.equal(hp(), 41);
  await click("Short Rest");
  fill("input[type=number]", 4);
  await tick();
  await click("Review");
  assert.match(scope().textContent, /clock unchanged/);
  await click("Confirm");
  assert.equal(hp(), 45);
  await click("Long Rest");
  const healing = Number(scope().querySelector("input[type=number]").value);
  assert.ok(healing > 0);
  assert.match(scope().textContent, /Natural healing/);
  await click("Review");
  await click("Confirm");
  assert.equal(hp(), 45 + healing);
  assert.match(d.querySelector(".clock").textContent, /08:00/);
  await click("Undo");
  assert.equal(hp(), 45);
  await click("Start encounter");
  await click("Confirm");
  await click("Long Rest");
  assert.match(scope().textContent, /End the encounter/);
  assert.equal(scope().querySelector("input[type=number]"), null);
});

test("Incoming poison uses the preset and commits one stage with reversible HP", async (t) => {
  const { w, d, click, fill, scope, tick, hp } = await mount();
  t.after(() => w.close());
  const initial = hp();
  await click("Incoming effect");
  fill(".incomingsearch input", "Giant Scorpion Venom");
  await tick();
  assert.match(scope().textContent, /Fortitude DC 22/);
  assert.equal(scope().querySelector("[name=dc]"), null);
  fill("[name=face]", "1");
  await tick();
  fill("[name=stageHit]", "7");
  await tick();
  await click("Review");
  await click("Confirm");
  assert.equal(hp(), initial - 7);
  assert.match(d.querySelector(".conditions").textContent, /Enfeebled 1/);
  await click("Undo");
  assert.equal(hp(), initial);
});

test("Controller separates adjacent values, rejects replaced options and waits for registration", async () => {
  const { captureControls, acknowledgements } =
    await import("../tools/playtest/capture.mjs");
  const { EventEmitter } = await import("node:events");
  const dom = new JSDOM(
    '<div style="display:flex"><span>Rank 2</span><span>4 / 4</span></div><select aria-label="Skill"><option>Arcana</option></select>',
    { runScripts: "outside-only" },
  );
  try {
    const w = dom.window;
    w.HTMLElement.prototype.getClientRects = () => [{}];
    const capture = w.eval("(" + captureControls.toString() + ")");
    const { snap, last } = capture(0);
    assert.match(snap, /Rank 2 4 \/ 4/);
    assert.equal(w.__tableControl(last).tagName, "SELECT");
    w.document.querySelector("option").textContent = "Society";
    assert.equal(w.__tableControl(last), null);
    assert.ok(capture(last).last > last);
    const p = new EventEmitter();
    const a = acknowledgements(p);
    const req = {
      url: () => "https://example.invalid/v1/register",
      method: () => "POST",
    };
    p.emit("request", req);
    assert.throws(a.check, /register pending/);
    p.emit("response", { request: () => req, ok: () => true });
    a.check();
    assert.deepEqual(a.read(), ["register acknowledged"]);
  } finally {
    dom.window.close();
  }
});
