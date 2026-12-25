import { test as base, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { characterBackup } from "./roster-fixture.ts";
export { expect, type Locator, type Page } from "@playwright/test";

// V8 can discard counters for the previous document during a reload, even
// with resetOnNavigation disabled. Save each segment before leaving the page.
type Entries = Awaited<ReturnType<Page["coverage"]["stopJSCoverage"]>>;
const earlier = new WeakMap<Page, Entries>();
export async function reload(page: Page) {
  const entries = await page.coverage.stopJSCoverage();
  earlier.set(page, [...(earlier.get(page) ?? []), ...entries]);
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await page.reload();
}

// Measure the public navigation surface independently for each viewport.
// Record only screen identifiers and executed bundle offsets. A character's data never belongs in this report.
let cookies:
  | Awaited<ReturnType<ReturnType<Page["context"]>["cookies"]>>
  | undefined;
let fixtureOwner: string;
export const test = base.extend({
  page: async ({ page, baseURL }, use, info) => {
    if (!cookies) {
      const options = {
        headers: { Origin: baseURL! },
        data: { username: "Browser", password: "isolated test account" },
      };
      let response = await page.request.post("/v1/register", options);
      if (!response.ok())
        response = await page.request.post("/v1/login", options);
      if (!response.ok()) throw Error("Could not sign in to the test server");
      const { user } = await response.json();
      fixtureOwner = user.id;
      const { roster } = await (await page.request.get("/v1/roster")).json();
      if (!roster.length) {
        const headers = { ...options.headers, "X-Tallycloak-Player": user.id };
        const review = await page.request.post("/v1/validate", {
          headers,
          data: { raw: characterBackup() },
        });
        const restored = await page.request.post("/v1/restore", {
          headers,
          data: { key: (await review.json()).key, confirm: true },
        });
        if (!restored.ok())
          throw Error("Could not restore the browser test character");
      }
      cookies = await page.context().cookies();
    } else await page.context().addCookies(cookies);
    // The single-worker fixture reuses one synthetic account. A picker test
    // can finish mid-build, so start each workflow with a clean draft slot.
    const headers = { Origin: baseURL!, "X-Tallycloak-Player": fixtureOwner };
    const draft = await page.request.post("/v1/build-draft", {
      headers,
      data: { action: "read" },
    });
    const saved = await draft.json();
    if (saved.draft)
      await page.request.post("/v1/build-draft", {
        headers,
        data: { action: "discard", previous: saved.revision },
      });
    const pages = new Set<string>(),
      panels = new Set<string>();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.exposeFunction("reportScreen", (tab: string, panel: string) => {
      if (tab) pages.add(tab);
      if (panel) panels.add(panel);
    });
    await page.addInitScript(() => {
      let last = "";
      new MutationObserver(() => {
        const tab =
          document.querySelector("nav[aria-label=Main] [aria-current=page]")
            ?.textContent || "";
        const panel =
          document.querySelector<HTMLElement>(
            "dialog[open] [data-panel]:not([hidden])",
          )?.dataset.panel || "";
        if (tab + "/" + panel === last) return;
        last = tab + "/" + panel;
        void (
          window as unknown as {
            reportScreen: (tab: string, panel: string) => Promise<void>;
          }
        ).reportScreen(tab, panel);
      }).observe(document, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-current", "open", "hidden", "data-panel"],
      });
    });
    await page.coverage.startJSCoverage({ resetOnNavigation: false });
    await use(page);
    const entries = [
      ...(earlier.get(page) ?? []),
      ...(await page.coverage.stopJSCoverage()),
    ];
    earlier.delete(page);
    const scripts = entries.filter(
      (x) => x.url.endsWith("/main.js") && x.source,
    );
    const source = scripts[0]?.source;
    if (!source)
      throw Error("Chromium returned no Tallycloak script coverage.");
    const bundle = createHash("sha256").update(source).digest("hex");
    const executed: number[][] = [];
    for (const script of scripts) {
      if (script.source !== source)
        throw Error("Tallycloak bundle changed during the workflow.");
      // V8 ranges nest. The innermost counter determines whether code ran.
      const hits = new Uint8Array(source.length);
      const ranges = script.functions.flatMap((f) => f.ranges);
      ranges.sort(
        (a, b) => b.endOffset - b.startOffset - (a.endOffset - a.startOffset),
      );
      for (const { count, startOffset, endOffset } of ranges)
        hits.fill(count ? 1 : 0, startOffset, endOffset);
      for (let i = 0; i < hits.length; i++) {
        if (!hits[i]) continue;
        const start = i;
        while (hits[i]) i++;
        executed.push([start, i]);
      }
    }
    if (errors.length) throw new Error(errors.join("\n"));
    if (info.status === "passed")
      writeFileSync(
        info.outputPath("visited.json"),
        JSON.stringify({
          project: info.project.name,
          bundle,
          executed,
          pages: [...pages],
          panels: [...panels],
        }),
      );
  },
});
