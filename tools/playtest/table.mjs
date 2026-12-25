import { lookupRules } from "../../packages/ai/rules.ts";
import { formatReferences } from "../ask-rules.mjs";
import { issueCategory, tableBriefs } from "./brief.ts";
import { chromium } from "playwright";
import { mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { randomBytes } from "node:crypto";
const stamp = () => new Date().toISOString();
const root = process.env.TALLYCLOAK_PLAYTEST_DIR ?? "/records";
const port = Number(process.env.PORT ?? 4173);
const url = "http://127.0.0.1:" + port + "/";
const briefs = tableBriefs(process.env);
const browser = await chromium.launch({ headless: true });
const chat = [],
  seats = Object.create(null);
let scene = "setup";
let invite = "";
const names = new Map();
const players = [...briefs.keys()].filter((r) => r !== "dm");
let votes;
function record(file, data) {
  appendFileSync(
    root + "/" + file + ".jsonl",
    JSON.stringify({ at: stamp(), scene, ...data }).replace(
      /#invite=[\w-]+/g,
      "[private invitation]",
    ) + "\n",
  );
}
function say(role, message) {
  const line = { n: chat.length + 1, role, message };
  chat.push(line);
  record("chat", line);
}
async function seat(role) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await ctx.route("**/*", (r) =>
    r.request().url().startsWith(url) ? r.continue() : r.abort(),
  );
  const p = await ctx.newPage();
  p.setDefaultTimeout(2800);
  p.on("pageerror", (e) => record("errors", { role, error: e.message }));
  p.on("console", (m) => {
    if (m.type() === "error")
      record("errors", { role, error: m.text().slice(0, 300) });
  });
  await p.goto(url);
  await p
    .getByRole("button", { name: "Create account" })
    .waitFor({ timeout: 10000 });
  mkdirSync(root + "/" + role, { recursive: true });
  return {
    role,
    ctx,
    p,
    step: 0,
    seen: 0,
    secret: randomBytes(20).toString("hex"),
    lock: false,
  };
}
for (const [role, brief] of briefs) {
  seats[role] = await seat(role);
  writeFileSync(root + "/" + role + "/brief.md", brief + "\n");
}
function unread(s, all = false) {
  const msgs = chat.slice(all ? 0 : s.seen);
  s.seen = chat.length;
  return msgs
    .map((m) => "CHAT " + m.n + " " + m.role + "> " + m.message)
    .join("\n");
}
async function screen(s, save = true) {
  const { p, role } = s;
  const { snap, last } = await p.evaluate((last) => {
    const activeRoot = () =>
      document.querySelector("dialog[open]") ||
      document.querySelector("[role=dialog][aria-modal=true]") ||
      document.body;
    const root = activeRoot();
    const list = new Map(),
      numbers = new WeakMap(),
      out = [];
    const label = (el) =>
      (
        el.getAttribute("aria-label") ||
        (el.matches("input, textarea, select")
          ? el.labels?.[0]?.innerText
          : el.innerText) ||
        el.getAttribute("title") ||
        el.placeholder ||
        el.type ||
        ""
      )
        .replace(/\s+/g, " ")
        .trim();
    function walk(el) {
      if (el.nodeType === 3) {
        out.push(el.textContent);
        return;
      }
      if (
        el.nodeType !== 1 ||
        ["SCRIPT", "STYLE", "SVG", "NOSCRIPT", "HEAD", "TEMPLATE"].includes(
          el.tagName,
        )
      )
        return;
      const css = getComputedStyle(el);
      if (css.display === "none" || css.visibility === "hidden" || el.hidden)
        return;
      if (el.tagName === "BR") {
        out.push("\n");
        return;
      }
      const block =
        !css.display.startsWith("inline") &&
        !["flex", "inline-flex"].includes(
          getComputedStyle(el.parentElement || el).display,
        );
      if (block) out.push("\n");
      if (
        el.matches(
          "button,a[href],select,textarea,input:not([type=hidden]),summary,[role=button],[role=tab]",
        ) &&
        el.getClientRects().length
      ) {
        // A React update can reuse a button for a different action. Never
        // recycle its number for that action, even across page navigation.
        const text = label(el);
        const prior = window.__tableNumbers?.get(el);
        const id = prior?.text === text ? prior.id : ++last;
        numbers.set(el, { id, text });
        list.set(id, el);
        const tag = el.tagName,
          name =
            el.getAttribute("aria-label") || el.getAttribute("title") || "",
          hint = el.placeholder || "";
        const val =
          tag === "SELECT"
            ? "select " + (el.selectedOptions[0]?.textContent || "")
            : "INPUT TEXTAREA".split(" ").includes(tag)
              ? el.type +
                " " +
                (el.type === "password"
                  ? "[private]"
                  : el.type === "checkbox" || el.type === "radio"
                    ? el.checked
                      ? "checked"
                      : "unchecked"
                    : el.value || hint)
              : el.innerText || "";
        out.push(
          " [" +
            id +
            (el.disabled ? "!" : "") +
            "] " +
            (el.getAttribute("aria-pressed") === "true" ? "(selected) " : "") +
            (el.matches("button, a, summary, [role=button], [role=tab]")
              ? text + "\n"
              : (name && !val.includes(name) ? name + " " : "") +
                val.replace(/\s+/g, " ").trim() +
                " "),
        );
      } else
        for (const child of el.childNodes) {
          if (
            el.tagName === "DETAILS" &&
            !el.open &&
            child.nodeName !== "SUMMARY"
          )
            continue;
          walk(child);
        }
      if (block) out.push("\n");
    }
    walk(root);
    // A background control can still be visible to Playwright beneath a dialog.
    window.__tableNumbers = numbers;
    window.__tableControl = (i) => {
      const el = list.get(i);
      return el &&
        activeRoot() === root &&
        root.contains(el) &&
        label(el) === numbers.get(el).text
        ? el
        : null;
    };
    const snap = out
      .join("")
      .split("\n")
      .map((x) => x.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
    return { snap, last };
  }, s.last ?? 0);
  s.last = last;
  s.text = snap.replace(/#invite=[\w-]+/g, "[private invitation]");
  if (save) {
    const file = role + "/" + String(s.step).padStart(4, "0");
    writeFileSync(root + "/" + file + ".txt", s.text + "\n");
    if (snap.includes("#invite=") || snap.includes("password [private]"))
      return;
    await p
      .screenshot({
        path: root + "/" + file + ".jpg",
        quality: 70,
        timeout: 4000,
      })
      .catch(() => {});
  }
}
async function control(s, id) {
  const h = (
    await s.p.evaluateHandle((i) => window.__tableControl?.(i), Number(id))
  ).asElement();
  if (!h || !(await h.isVisible()))
    throw Error(
      "Screen changed or control unavailable. Check the refreshed numbers below before continuing.",
    );
  return h;
}
function excerpt(s, part = "") {
  const lines = s.text.split("\n");
  if (/^\d+$/.test(part))
    return lines.slice(Number(part) - 1, Number(part) + 129).join("\n");
  if (part) {
    const re = new RegExp(part, "i");
    return lines
      .filter(
        (x, i) =>
          re.test(x) ||
          re.test(lines[i - 1] || "") ||
          re.test(lines[i + 1] || ""),
      )
      .join("\n")
      .slice(0, 11000);
  }
  return s.text.length < 9500
    ? s.text
    : s.text.slice(0, 6800) +
        "\n... use look 80 or look REGEX for " +
        lines.length +
        " lines ...\n" +
        s.text.slice(-2100);
}
async function chooseOption(h, index, p) {
  if (!(await h.evaluate((el, i) => !!el.options[i], index)))
    throw Error("Option unavailable. Use opts to check the current list.");
  const custom = (await h.getAttribute("aria-haspopup")) === "listbox";
  if (!custom) return h.selectOption({ index });
  if ((await h.getAttribute("aria-expanded")) !== "true") await h.click();
  const label = await h.evaluate(
    (e, i) => e.options[i]?.textContent?.trim(),
    index,
  );
  if (!label) throw Error("Option unavailable");
  const menu = p.getByRole("listbox");
  const choice = menu.getByRole("option", { name: label, exact: true });
  if ((await choice.count()) === 1) return choice.click();
  throw Error(
    "Choose an unambiguous option or use the arrow keys followed by Enter",
  );
}

async function selectTile(page, arg) {
  const pair = arg.match(/^(\d+)\s+(\d+)$/);
  if (!pair) throw Error("Use tile COLUMN ROW, starting at 1.");
  const board = page.getByRole("application", {
    name: "Map board",
    exact: true,
  });
  if ((await board.count()) !== 1 || !(await board.isVisible()))
    throw Error("Open one map before choosing a tile.");
  // The board draws 32 SVG units per tile. Its rendered width and height
  // change independently with the zoom and viewing angle.
  const position = await board.evaluate(
    (el, [column, row]) => {
      const { width, height } = el.viewBox.baseVal;
      const cols = width / 32,
        rows = height / 32;
      if (column < 1 || column > cols || row < 1 || row > rows) return null;
      const box = el.getBoundingClientRect();
      return {
        x: (box.width * (column - 0.5)) / cols,
        y: (box.height * (row - 0.5)) / rows,
      };
    },
    [Number(pair[1]), Number(pair[2])],
  );
  if (!position)
    throw Error("Tile outside the board. Check the map dimensions.");
  await board.click({ position });
}

async function run(s, line) {
  const { p, role } = s;
  const seen = s.seen;
  let result = [],
    updated = false,
    looked = false,
    show = false,
    part = "";
  for (const cmd of line.split(/\s*;;\s*/)) {
    const [, verb, arg = ""] = cmd.match(/^(\S+)(?:\s+(.+))?$/) || [];
    if (!verb) continue;
    if (verb === "brief") {
      result.push(briefs.get(role));
      continue;
    }
    if (verb === "scene" && role === "dm") {
      if (!/^(setup|[1-9]\d*|review)$/.test(arg))
        throw Error("Use scene NUMBER, scene setup or scene review");
      scene = arg;
      record("events", { role, step: s.step, text: "Begin scene " + scene });
      result.push("Recording scene " + scene);
      continue;
    }
    if (verb === "rules") {
      const legacy = arg.startsWith("--legacy ");
      const reply = await lookupRules({
        question: legacy ? arg.slice(9) : arg,
        edition: legacy ? "legacy" : "current",
      });
      result.push(formatReferences(reply));
      record("citations", {
        role,
        step: s.step,
        sources: reply.refs.map(({ url, version }) => ({ url, version })),
      });
      continue;
    }
    if (verb === "say") {
      if (
        arg &&
        role !== "dm" &&
        /^\d+$/.test(scene) &&
        chat.slice(seen).some((m) => m.role === "dm")
      ) {
        result.push(
          "Message not sent. Read the new GM message and reply if still relevant. Keep any roll you already made.",
        );
        break;
      }
      if (arg) say(role, arg);
      continue;
    }
    if (verb === "name" && role !== "dm") {
      const proposed = arg.trim().replace(/\s+/g, " ");
      if (!proposed) throw Error("Use name CHARACTER");
      for (const [other, name] of names)
        if (other !== role && name.toLowerCase() === proposed.toLowerCase())
          throw Error("Name already in use by " + other + ". Pick another.");
      names.set(role, proposed);
      say(role, "Playing " + proposed);
      continue;
    }
    if (verb === "poll" && role === "dm") {
      if (arg === "cancel") {
        if (!votes) throw Error("No open poll");
        votes = undefined;
        say(role, "Poll cancelled");
      } else {
        if (!arg || votes)
          throw Error("Use poll QUESTION or poll cancel to close an open poll");
        votes = new Map();
        say(role, "Final vote · " + arg + " (use vote CHOICE)");
      }
      continue;
    }
    if (verb === "vote" && role !== "dm") {
      if (!votes) throw Error("No open poll");
      if (!arg) throw Error("Use vote CHOICE");
      if (votes.has(role)) throw Error("You already voted");
      votes.set(role, arg);
      result.push("Vote recorded");
      if (votes.size === players.length) {
        say(
          "table",
          "Final votes · " +
            players.map((r) => r + " · " + votes.get(r)).join(" / "),
        );
        votes = undefined;
      }
      continue;
    }
    if (verb === "chat") {
      result.push(unread(s, true));
      continue;
    }
    if (verb === "wait") {
      const until = Date.now() + Math.min(+arg || 20, 60) * 1000;
      while (s.seen === chat.length && Date.now() < until)
        await p.waitForTimeout(250);
      break;
    }
    if (verb === "note" || verb === "log") {
      record(verb === "note" ? "issues" : "events", {
        role,
        step: s.step,
        ...(verb === "note" && { category: issueCategory(arg) }),
        text: arg,
      });
      result.push("Saved " + verb + " at " + role + "/" + s.step);
      continue;
    }
    if (verb === "look") {
      await screen(s, false);
      looked = true;
      show = true;
      part = arg;
      continue;
    }
    if (verb === "invite" && role === "dm") {
      const clip = await p.evaluate(() => navigator.clipboard.readText());
      if (!clip.startsWith(url + "#invite="))
        throw Error("Use Copy link first");
      invite = clip;
      say(role, "[Campaign invitation — open with join] " + arg);
      continue;
    }
    if (verb === "join" && role !== "dm") {
      if (!invite) throw Error("GM has not shared link");
      await p.goto(invite);
    } else if (verb === "home") await p.goto(url);
    else if (verb === "reload") await p.reload();
    else if (verb === "key") await p.keyboard.press(arg);
    else if (verb === "scroll") await p.mouse.wheel(0, +arg);
    else if (verb === "tile") await selectTile(p, arg);
    else if (verb === "shot") {
    } else if (["click", "fill", "pass", "select", "opts"].includes(verb)) {
      const [, id, value = ""] = arg.match(/^(\d+)(?:\s+(.*))?$/) || [];
      const h = await control(s, id);
      const label = await h.evaluate((e) => window.__tableNumbers.get(e).text);
      if (
        ["opts", "select"].includes(verb) &&
        !(await h.evaluate((e) => e instanceof HTMLSelectElement))
      )
        throw Error(
          "Control " + id + " is not a select. Use look to check the number.",
        );
      if (verb === "opts") {
        const opts = await h.evaluate((e) =>
          [...e.options].map((o, i) => i + " " + o.textContent),
        );
        const re = new RegExp(value, "i");
        result.push(
          opts
            .filter((o) => re.test(o))
            .join("\n")
            .slice(0, 10000),
        );
        continue;
      }
      if (verb === "click") {
        if (looked && !value)
          throw Error(
            "After look in a batch, specify the label with click NUMBER LABEL",
          );
        const actual = (label || "").replace(/\s+/g, " ").trim();
        if (value && actual.toLowerCase() !== value.trim().toLowerCase())
          throw Error(
            "Expected " + value + ", found " + actual + ". Use look again.",
          );
        if (
          await h.evaluate((e, base) => {
            const anchor = e.closest("a[href]");
            return !!anchor && !anchor.href.startsWith(base);
          }, url)
        )
          throw Error(
            "External link blocked. Use rules QUESTION for local citations.",
          );
        await h.click();
      }
      if (verb === "fill" || verb === "pass") {
        if (
          !(await h.evaluate((e) =>
            e.matches("input, textarea, [contenteditable=true]"),
          ))
        )
          throw Error(
            "Control " +
              id +
              " is not a text field. Check the refreshed numbers below.",
          );
        if (
          (await h.evaluate((e) => e.type === "password")) !==
          (verb === "pass")
        )
          throw Error("Use pass only for password fields");
        await h.fill(verb === "pass" ? s.secret : value);
      }
      if (verb === "select") {
        if (/^\d+$/.test(value)) await chooseOption(h, +value, p);
        else {
          const index = await h.evaluate((e, v) => {
            const a = [...e.options].map((o) =>
              o.textContent.trim().toLowerCase(),
            );
            const i = a.indexOf(v);
            if (i >= 0) return i;
            const matches = a.flatMap((o, j) => (o.includes(v) ? [j] : []));
            return matches.length === 1 ? matches[0] : -1;
          }, value.toLowerCase());
          if (index < 0)
            throw Error("Use opts ID [filter] then select ID index");
          await chooseOption(h, index, p);
        }
      }
      s.label = label.slice(0, 140);
    } else throw Error("Unknown command " + verb);
    await p.waitForTimeout(280);
    s.step++;
    updated = true;
    show = true;
    record("actions", { role, step: s.step, cmd, label: s.label || "" });
    s.label = "";
  }
  if (updated) await screen(s);
  if (show) result.push(role + "/" + s.step + "\n" + excerpt(s, part));
  return result;
}
for (const s of Object.values(seats)) {
  await screen(s);
}
const server = createServer((sock) => {
  const rl = createInterface({ input: sock });
  let chain = Promise.resolve();
  rl.on(
    "line",
    (line) =>
      (chain = chain
        .then(async () => {
          const [role, ...rest] = line.split(" ");
          const s = seats[role];
          if (!s || s.lock) return sock.write("Busy or invalid seat\n.\n");
          s.lock = true;
          const startStep = s.step;
          let res;
          try {
            res = await run(s, rest.join(" ").trim());
          } catch (e) {
            record("controller", {
              role,
              step: s.step,
              problem: e.message.slice(0, 300),
            });
            await screen(s, s.step !== startStep).catch(() => {});
            res = [e.message.slice(0, 380), excerpt(s)];
          } finally {
            s.lock = false;
          }
          sock.write([...res, unread(s)].filter(Boolean).join("\n") + "\n.\n");
        })
        .catch((e) => sock.write("Error " + String(e) + "\n.\n"))),
  );
}).listen(
  process.env.TALLYCLOAK_PLAYTEST_DIR
    ? root + "/table.sock"
    : "/tmp/table.sock",
  () => console.log("READY " + stamp()),
);
browser.on("disconnected", () => server.close());
