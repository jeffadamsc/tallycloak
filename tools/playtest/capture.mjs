// Evaluated in the seat browser. Keep this function free of outer bindings.
export function captureControls(last) {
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
  const options = (el) =>
    el.tagName === "SELECT"
      ? JSON.stringify(
          Array.from(el.options, (o) => [o.value, o.textContent, o.disabled]),
        )
      : undefined;
  function walk(el) {
    if (el.nodeType === 3) {
      if (/\w$/.test(out.at(-1) || "") && /^\w/.test(el.textContent))
        out.push(" ");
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
      const choices = options(el);
      const id =
        prior?.text === text && prior.choices === choices ? prior.id : ++last;
      numbers.set(el, { id, text, choices });
      list.set(id, el);
      const tag = el.tagName,
        name = el.getAttribute("aria-label") || el.getAttribute("title") || "",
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
      label(el) === numbers.get(el).text &&
      options(el) === numbers.get(el).choices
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
}

// Track acknowledgements separately from clicks. Do not log credentials,
// request payloads or private response bodies.
export function acknowledgements(page) {
  const pending = new Map();
  const results = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (
      r.method() === "POST" &&
      /^\/v1\/(register|login|campaign|create|restore|confirm|build|build-draft)$/.test(
        path,
      )
    )
      pending.set(r, path.slice(4));
  });
  page.on("response", (r) => {
    const request = r.request();
    const path = pending.get(request);
    if (path)
      results.push(
        path + (r.ok() ? " acknowledged" : " failed (HTTP " + r.status() + ")"),
      );
    pending.delete(request);
  });
  page.on("requestfailed", (r) => {
    if (pending.has(r))
      results.push(
        pending.get(r) + " unconfirmed. Check with look before retrying.",
      );
    pending.delete(r);
  });
  return {
    check() {
      if (pending.size)
        throw Error(
          [...pending.values()].join(", ") +
            " pending. Wait and use look. Do not submit again.",
        );
    },
    read() {
      return results.splice(0);
    },
  };
}
