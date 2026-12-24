import { lookupRules } from "../../packages/ai/rules.ts";
import { formatReferences } from "../ask-rules.mjs";
import { chromium } from "playwright";
import { mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { randomBytes } from "node:crypto";
const stamp = () => new Date().toISOString();
const root = "/records",
  url = "http://127.0.0.1:4173/";
const count = Number(process.env.PLAYERS ?? 2);
if (!Number.isSafeInteger(count) || count < 1)
  throw Error("PLAYERS must be a positive integer");
const browser = await chromium.launch({ headless: true });
const chat = [],
  seats = Object.create(null),
  roles = ["dm", ...Array.from({ length: count }, (_, i) => "p" + (i + 1))];
let invite = "";
function record(file, data) {
  appendFileSync(
    root + "/" + file + ".jsonl",
    JSON.stringify({ at: stamp(), ...data }).replace(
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
for (const r of roles) seats[r] = await seat(r);
function unread(s, all = false) {
  const msgs = chat.slice(all ? 0 : s.seen);
  s.seen = chat.length;
  return msgs
    .map((m) => "CHAT " + m.n + " " + m.role + "> " + m.message)
    .join("\n");
}
async function screen(s, save = true) {
  const { p, role } = s;
  const snap = await p.evaluate(() => {
    const modal =
      document.querySelector("dialog[open]") ||
      document.querySelector("[role=dialog][aria-modal=true]");
    const root = modal || document.body;
    const list = [],
      out = [];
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
        list.push(el);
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
            list.length +
            (el.disabled ? "!" : "") +
            "] " +
            (name && !val.includes(name) ? name + " " : "") +
            val.replace(/\s+/g, " ").trim() +
            " ",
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
    window.__tableControls = list;
    return out
      .join("")
      .split("\n")
      .map((x) => x.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  });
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
    await s.p.evaluateHandle((i) => window.__tableControls?.[i - 1], Number(id))
  ).asElement();
  if (!h || !(await h.isVisible()))
    throw Error("No such visible control; look again");
  return h;
}
function excerpt(s, part = "") {
  const lines = s.text.split("\n");
  if (/^\d+/.test(part))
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
async function run(s, line) {
  const { p, role } = s;
  let result = [],
    updated = false,
    show = false,
    part = "";
  for (const cmd of line.split(/\s*;;\s*/)) {
    const [, verb, arg = ""] = cmd.match(/^(\S+)(?:\s+(.+))?$/) || [];
    if (!verb) continue;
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
      if (arg) say(role, arg);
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
        text: arg,
      });
      result.push("Saved " + verb + " at " + role + "/" + s.step);
      continue;
    }
    if (verb === "look") {
      await screen(s, false);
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
    } else if (verb === "reload") await p.reload();
    else if (verb === "key") await p.keyboard.press(arg);
    else if (verb === "scroll") await p.mouse.wheel(0, +arg);
    else if (verb === "shot") {
    } else if (["click", "fill", "pass", "select", "opts"].includes(verb)) {
      const [, id, value = ""] = arg.match(/^(\d+)(?:\s+(.*))?$/) || [];
      const h = await control(s, id);
      const label = await h.evaluate(
        (e) =>
          e.getAttribute("aria-label") ||
          e.innerText?.slice(0, 140) ||
          e.labels?.[0]?.innerText?.slice(0, 100) ||
          e.placeholder ||
          e.type,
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
      if (verb === "click") await h.click();
      if (verb === "fill" || verb === "pass") {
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
      s.label = label;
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
createServer((sock) => {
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
          let res;
          try {
            res = await run(s, rest.join(" ").trim());
          } catch (e) {
            record("controller", {
              role,
              step: s.step,
              problem: e.message.slice(0, 300),
            });
            await screen(s, false).catch(() => {});
            res = [e.message.slice(0, 380), excerpt(s)];
          } finally {
            s.lock = false;
          }
          sock.write([...res, unread(s)].filter(Boolean).join("\n") + "\n.\n");
        })
        .catch((e) => sock.write("Error " + String(e) + "\n.\n"))),
  );
}).listen("/tmp/table.sock", () => console.log("READY " + stamp()));
