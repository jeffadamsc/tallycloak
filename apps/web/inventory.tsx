import { TransferRune } from "./rune-transfer.tsx";
import {
  matchesGear,
  gearRating,
  itemLevel,
} from "../../packages/domain/gear-browser.ts";
import { GearCategory, Potency, GearShortcuts } from "./gear-filters.tsx";
import { ammoOptions, strikes } from "../../packages/domain/strikes.ts";
import { activeRunes } from "../../packages/domain/market.ts";
import { GripAction, gripItemName } from "./grip.tsx";
import { heldItem } from "../../packages/domain/grip.ts";
import {
  durability,
  durabilityText,
  unusable,
} from "../../packages/domain/durability.ts";
import { Select, SuggestInput } from "./dropdown.tsx";
import { Staff } from "./staves.tsx";
import { spellList } from "../../packages/content/spells.ts";
import { useState } from "react";
import {
  bundledContents,
  stock,
  stockByName,
  materials,
  isStaff,
} from "../../packages/content/gear.ts";
import {
  amount,
  categories,
  carried,
  change,
  coinsText,
  denominations,
  moneyText,
  type Wallet,
  type Line,
  type Category,
  type Item,
} from "../../packages/domain/economy.ts";
import {
  carryLimits,
  heldBulk,
  investments,
  expendable,
  quote,
  returns,
  runeCost,
  fitsRune,
  wallet,
} from "../../packages/domain/market.ts";
import {
  Action,
  Button,
  Card,
  Field,
  Footer,
  Num,
  num,
  str,
  useApp,
} from "./shared.tsx";
import { Icon } from "./icons.tsx";
const zero = change(0);
const coinNames = { pp: "Platinum", gp: "Gold", sp: "Silver", cp: "Copper" };
function Money({
  value,
  onChange,
}: {
  value: Wallet;
  onChange: (w: Wallet) => void;
}) {
  return (
    <div className="moneygrid">
      {denominations.map((k) => (
        <label key={k}>
          <span>
            <i className={"coin " + k} />
            {coinNames[k]}
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={1e10}
            placeholder="0"
            value={value[k] || ""}
            onChange={(e) => {
              const n = +e.target.value;
              const next = { ...value, [k]: n };
              if (Number.isSafeInteger(n) && n >= 0 && amount(next) <= 1e10)
                onChange(next);
            }}
          />
        </label>
      ))}
    </div>
  );
}
function WalletForm() {
  const { v, run } = useApp(),
    current = wallet(v.state);
  const [value, write] = useState(zero),
    [action, setAction] = useState<"add" | "spend" | "set" | "exchange">("add");
  const total = amount(value),
    next =
      action === "spend"
        ? v.state.copper - total
        : action === "add"
          ? v.state.copper + total
          : total;
  const valid =
    next >= 0 &&
    next <= 1e10 &&
    Number.isSafeInteger(next) &&
    denominations.every((k) => Number.isInteger(value[k]) && value[k] >= 0) &&
    (action !== "exchange" || next === v.state.copper);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const reason = str(new FormData(e.currentTarget), "reason");
        run({
          kind: "wallet",
          action,
          coins: value,
          reason: reason || undefined,
        });
      }}
    >
      <b>{coinsText(current)} available</b>
      <label>
        Transaction
        <Select
          value={action}
          onChange={(e) => {
            const a = e.target.value as typeof action;
            setAction(a);
            write(
              a === "set"
                ? current
                : a === "exchange"
                  ? change(v.state.copper, true)
                  : zero,
            );
          }}
        >
          <option value="add">Receive coins</option>
          <option value="spend">Spend with change</option>
          <option value="exchange">Exchange denominations</option>
          <option value="set">Set exact balance</option>
        </Select>
      </label>
      <Money value={value} onChange={write} />
      <Field title="Reason (optional)" name="reason" required={false} />
      <p role="status">
        {valid
          ? "New balance · " + moneyText(next)
          : action === "exchange"
            ? "The total must stay at " + moneyText(v.state.copper)
            : "Check the amounts and available coins."}
      </p>
      <Footer title="Review balance" disabled={!valid} />
    </form>
  );
}
export function Inventory() {
  const { v, open, run } = useApp(),
    s = v.state,
    w = wallet(s),
    [q, query] = useState(""),
    [filter, setFilter] = useState(""),
    [potency, setPotency] = useState(""),
    [view, setView] = useState("");
  const { light, unknown, storage, issue } = heldBulk(s);
  const ammoFor = new Map<number, Set<string>>();
  if (s.items.some((item) => item.category === "Ammunition")) {
    for (const attack of strikes(s)) {
      if (!attack.ammo) continue;
      for (const { index } of ammoOptions(s, attack.ammo)) {
        const names = ammoFor.get(index) ?? new Set<string>();
        names.add(attack.name);
        ammoFor.set(index, names);
      }
    }
  }
  const entries = s.items
    .map((x, i) => ({
      x,
      i,
      contents: bundledContents(x),
      level: itemLevel(x),
    }))
    .filter(
      ({ x, contents }) =>
        x.quantity > 0 &&
        matchesGear(
          x,
          { term: q, category: filter, potency },
          x.location,
          x.notes,
          contents,
        ) &&
        (!view ||
          (view === "Equipped"
            ? x.equipped
            : view === "Invested"
              ? x.invested
              : view === "On the ground"
                ? x.grip === "dropped"
                : view === "Storage" || view === "Companion"
                  ? x.location === view
                  : carried(x))),
    );
  const strMod = s.progress?.attributes.Str,
    { threshold, maximum } = carryLimits(s);
  return (
    <div className="inventory">
      <Card
        title="Wallet"
        icon="layers"
        action={
          <Button
            icon="edit"
            className="link"
            text="Adjust coins"
            click={() => open("Coins")}
          />
        }
      >
        <div className="moneygrid">
          {denominations.map((k) => (
            <div className="coinbox" key={k}>
              <i className={"coin " + k} />
              <div>
                <small>{coinNames[k]}</small>
                <b>
                  {w[k].toLocaleString()} {k}
                </b>
              </div>
            </div>
          ))}
        </div>
        <div className="balances">
          <span>Total · {moneyText(s.copper)}</span>
          <span>
            Invested · {investments(s).active} active · {investments(s).used} /{" "}
            {investments(s).limit} today
          </span>
          <span>
            Bulk · {Math.floor(light / 10)}
            {light % 10 ? " + " + (light % 10) + "L" : ""}
            {strMod !== undefined
              ? " / " + threshold + " · max " + maximum
              : ""}
            {unknown ? " · " + unknown + " unknown" : ""}
          </span>
        </div>
        {issue && <small role="alert">{issue}</small>}
        {storage.map((b, i) => (
          <small key={i}>
            {b.name} · {b.used / 10} / {b.capacity / 10} Bulk · {b.saved / 10}{" "}
            excluded
          </small>
        ))}
        {strMod !== undefined && Math.floor(light / 10) > threshold && (
          <small className="adjusted">
            {Math.floor(light / 10) > maximum
              ? "Over carry limit. Move items to storage."
              : s.progress?.source === "guided"
                ? "Encumbered · Clumsy 1 and the Speed penalty are included."
                : "Encumbered. Apply clumsy 1 and speed penalty manually."}
          </small>
        )}
      </Card>
      <Card
        title="Inventory"
        icon="bag"
        action={
          <div className="wrap">
            <Button
              icon="plus"
              text="Add item"
              click={() => open("Add item")}
            />
            <Button
              icon="bag"
              text="Shop"
              className="primary"
              click={() => open("Shop")}
            />
          </div>
        }
      >
        <div className="filters">
          <input
            placeholder="Search items and containers"
            aria-label="Search inventory"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          <GearCategory name="Item category" value={filter} set={setFilter} />
          <Potency name="Inventory potency" value={potency} set={setPotency} />
          <Select
            aria-label="Item status"
            value={view}
            onChange={(e) => setView(e.target.value)}
          >
            <option value="">All locations</option>
            {[
              "Carried",
              "Equipped",
              "Invested",
              "Storage",
              "Companion",
              "On the ground",
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </div>
        {!entries.length && (
          <p className="empty">
            No matching gear. Buy from the shop or add a custom item.
          </p>
        )}
        {entries.map(({ x, i, contents, level }) => (
          <div className="row entry gear" key={i}>
            <button
              className="plain grow"
              onClick={() => open("Manage item", String(i))}
            >
              <b>
                {x.label} × {x.quantity}
              </b>
              <small>
                {[
                  x.grip === "dropped"
                    ? "On the ground"
                    : x.grip === "loose"
                      ? "Equipped · Weakened grip"
                      : x.equipped
                        ? "Equipped"
                        : x.location || "Carried",
                  ammoFor.has(i)
                    ? "Available for " + [...ammoFor.get(i)!].join(", ")
                    : "",
                  x.invested
                    ? "Invested"
                    : x.equipped &&
                        x.category === "Armor" &&
                        x.runes?.some((r) => /Resilient|Shadow/i.test(r))
                      ? "Invest in Manage item to activate magic"
                      : "",
                  x.infused
                    ? "Infused · " +
                      (x.infused.method === "Advanced"
                        ? Math.ceil((x.infused.until - s.time) / 60) +
                          " min or next preparations"
                        : x.infused.method === "Quick"
                          ? "until next turn"
                          : "this turn only")
                    : "",
                  x.size,
                  x.quality
                    ? x.quality === "junk"
                      ? "Shoddy · Junk Tinker"
                      : "Shoddy"
                    : "",
                  x.broken ? "Broken" : "",
                  durabilityText(x),
                  x.charges
                    ? x.charges.current +
                      "/" +
                      x.charges.max +
                      " charges" +
                      (x.charges.daily ? " · daily" : "")
                    : "",
                  x.category,
                  level === undefined ? "" : "Item level " + level,
                  gearRating(x),
                  x.category === "Runes"
                    ? "Manage compatible gear to etch it"
                    : "",
                  s.progress?.origin?.automaticBonus && x.runes?.length
                    ? "Automatic progression replaces fundamental bonuses"
                    : "",
                  x.price === undefined
                    ? ""
                    : moneyText(x.price) +
                      (x.pack && x.pack > 1 ? " / " + x.pack : ""),
                  ...(x.runes ?? []).map((r) =>
                    activeRunes(x)?.includes(r) ? r : r + " (dormant)",
                  ),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
              {x.grease && (
                <small>
                  Grease ·{" "}
                  {x.grease.usage === "pickup"
                    ? "Check to pick up"
                    : x.grease.usage === "check"
                      ? "−2 to checks using this item"
                      : "+2 to Fortitude saves against Grapple"}{" "}
                  · {x.grease.until - s.time}s left
                </small>
              )}
              {contents && <small>Includes {contents}</small>}
              {x.notes && <small>{x.notes}</small>}
            </button>
            <div className="row">
              {x.grip && <GripAction index={i} />}
              {heldItem(x) && (
                <button
                  aria-label={"Drop " + gripItemName(s, i)}
                  title="Release this item onto the ground"
                  onClick={() =>
                    run([
                      { kind: "activity", label: "Release", cost: 0 },
                      { kind: "grip", index: i, action: "Drop" },
                    ])
                  }
                >
                  Drop
                </button>
              )}
              {carried(x) && (
                <>
                  {(![
                    "Ammunition",
                    "Consumables",
                    "Scrolls",
                    "Runes",
                    "Materials",
                    "Treasure",
                  ].includes(x.category ?? "") ||
                    x.equipped) && (
                    <button onClick={() => run({ kind: "equip", index: i })}>
                      {x.equipped ? "Stow" : "Equip"}
                    </button>
                  )}
                  {s.turn &&
                  !x.broken &&
                  (x.category === "Wands" ||
                    isStaff(x) ||
                    x.charges ||
                    expendable(x)) ? (
                    <button onClick={() => open("Use equipment", String(i))}>
                      Use
                    </button>
                  ) : (
                    <>
                      {x.category === "Wands" && <Wand index={i} item={x} />}
                      {isStaff(x) && !x.charges && <Staff index={i} />}
                      {x.charges && <Activate item={x} index={i} />}
                      {!x.charges && expendable(x) && (
                        <button onClick={() => run({ kind: "use", index: i })}>
                          {x.category === "Ammunition" ? "Spend 1" : "Use"}
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
              {x.grip === "dropped" ? (
                <button
                  aria-label={"Mark " + gripItemName(s, i) + " lost"}
                  title="Review removal without payment"
                  onClick={() =>
                    run({
                      kind: "dispose",
                      index: i,
                      quantity: 1,
                      mode: "drop",
                    })
                  }
                >
                  Mark lost
                </button>
              ) : (
                <button onClick={() => open("Sell item", String(i))}>
                  Sell
                </button>
              )}
              <Action
                icon="edit"
                label={"Manage " + x.label}
                click={() => open("Manage item", String(i))}
              />
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
function Wand({ item, index }: { item: Item; index: number }) {
  const { run } = useApp();
  const [face, roll] = useState("");
  if (item.broken)
    return (
      <button onClick={() => run({ kind: "repairWand", index })}>
        Record repair
      </button>
    );
  if (!item.spent)
    return (
      <button
        disabled={item.quantity !== 1}
        onClick={() => run({ kind: "wand", index })}
      >
        Use wand
      </button>
    );
  if (item.overcharged)
    return <small>Overcharged today · another attempt would destroy it.</small>;
  return (
    <details className="staffactions">
      <summary>Expended · Overcharge</summary>
      <small>
        Resolve the spell, then roll a DC 10 flat check. Success breaks the
        wand. Failure destroys it.
      </small>
      <label>
        d20 face
        <input
          type="number"
          min="1"
          max="20"
          value={face}
          onChange={(e) => roll(e.target.value)}
        />
      </label>
      <button
        disabled={!Number.isInteger(+face) || +face < 1 || +face > 20}
        onClick={() => run({ kind: "wand", index, overcharge: Number(face) })}
      >
        Review overcharge
      </button>
    </details>
  );
}
function CategorySelect({
  value,
  set,
}: {
  value: string;
  set: (v: string) => void;
}) {
  return (
    <Select
      aria-label="Item category"
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      {categories.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </Select>
  );
}
export function SpellItem({
  id,
  title,
  value,
  set,
}: {
  id: string;
  title: string;
  value: string;
  set: (value: string) => void;
}) {
  const item = stockByName.get(id);
  if (!item || !["Wands", "Scrolls"].includes(item.category)) return null;
  if (item.spell)
    return (
      <small>
        Rank {item.wandRank} · {item.spell}
      </small>
    );
  const rank = item.wandRank || Number(id.match(/rank (\d+)$/)?.[1]) || 10;
  return (
    <label>
      {title}
      <SuggestInput
        placeholder="Spell name"
        choices={spellList
          .filter((x) => !x.focus && x.rank > 0 && x.rank <= rank)
          .map((x) => ({ label: x.label, detail: "Rank " + x.rank }))}
        aria-label={title}
        required
        value={value}
        maxLength={90}
        onValue={set}
      />
    </label>
  );
}
function errorFor(line: Line) {
  try {
    quote(line);
    return "";
  } catch (e) {
    return e instanceof Error ? e.message : "Review item choices.";
  }
}
function shopCost(line: Line) {
  try {
    return quote(line).cost;
  } catch {
    return NaN;
  }
}
function Options({
  line,
  set,
}: {
  line: Line;
  set: (v: Partial<Line>) => void;
}) {
  const product = stockByName.get(line.id)!;
  const options = materials(product);
  const available = stock.filter((p) => fitsRune(product.category, p.rune));
  const families = [...new Set(available.map((p) => p.rune!.family))];
  if (!options.length && !available.length) return null;
  return (
    <details>
      <summary>Customize gear</summary>
      {options.length > 0 && (
        <label>
          Material
          <Select
            value={line.material ?? ""}
            onChange={(e) => set({ material: e.target.value || undefined })}
          >
            <option value="">Ordinary · {moneyText(product.price)}</option>
            {options.map((x) => (
              <option key={x.name} value={x.name}>
                {x.name} · {moneyText(x.price)}
              </option>
            ))}
          </Select>
        </label>
      )}
      {families.map((family) => {
        const selected = (line.runes ?? []).find(
          (k) => stockByName.get(k)?.rune?.family === family,
        );
        return (
          <label key={family}>
            {family}
            <Select
              value={selected ?? ""}
              onChange={(e) =>
                set({
                  runes: [
                    ...(line.runes ?? []).filter((k) => k !== selected),
                    e.target.value,
                  ].filter(Boolean),
                })
              }
            >
              <option value="">None</option>
              {available
                .filter((r) => r.rune!.family === family)
                .map((x) => (
                  <option key={x.label} value={x.label}>
                    {x.label} · {moneyText(x.price)}
                  </option>
                ))}
            </Select>
          </label>
        );
      })}
    </details>
  );
}
function Shop({ custom }: { custom: boolean }) {
  const { v, run } = useApp(),
    s = v.state;
  const [q, query] = useState(""),
    [filter, setFilter] = useState(""),
    [potency, setPotency] = useState(""),
    [level, setLevel] = useState(""),
    [affordable, toggle] = useState(false),
    [cart, setCart] = useState<Line[]>([]);
  const [label, setLabel] = useState(""),
    [base, setBase] = useState(zero),
    [category, choose] = useState("Other"),
    [qty, count] = useState(1),
    [bulk, setBulk] = useState(0),
    [pack, setPack] = useState(1),
    [pay, paid] = useState(false);
  const products = stock.filter(
    (p) =>
      matchesGear(p, { term: q, category: filter, potency }) &&
      (!level || p.level <= +level) &&
      (!affordable || p.price <= s.copper),
  );
  const lines: Line[] = custom
    ? [
        {
          id: label.trim(),
          quantity: qty,
          mode: pay ? "list" : "free",
          entry: {
            price: amount(base),
            category: category as Category,
            bulk,
            pack,
          },
        },
      ]
    : cart;
  const total = lines.reduce((n, x) => n + shopCost(x), 0);
  const update = (i: number, values: Partial<Line>) =>
    setCart(cart.map((x, j) => (i === j ? { ...x, ...values } : x)));
  const valid =
    lines.length &&
    Number.isSafeInteger(total) &&
    lines.every(
      (l) =>
        l.quantity >= 1 &&
        Number.isInteger(l.quantity) &&
        l.id &&
        (!(l.id.startsWith("Scroll ·") || l.id.startsWith("Magic wand ·")) ||
          l.description?.trim()),
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && total <= s.copper) run({ kind: "shop", lines });
      }}
    >
      {custom ? (
        <>
          <label>
            Item name
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
              maxLength={140}
            />
          </label>
          <label>
            Category
            <CategorySelect value={category} set={choose} />
          </label>
          <div className="three">
            {[
              ["Quantity", qty, count],
              ["Units per lot", pack, setPack],
              [
                "Bulk (0.1 = L)",
                bulk / 10,
                (v: number) => setBulk(Math.round(v * 10)),
              ],
            ].map(([title, n, set], i) => (
              <label key={i}>
                {String(title)}
                <input
                  type="number"
                  required
                  min={i === 2 ? 0 : 1}
                  step={i === 2 ? 0.1 : 1}
                  value={i === 2 ? Number(n) : Number(n) || ""}
                  onChange={(e) =>
                    (set as (n: number) => void)(+e.target.value)
                  }
                />
              </label>
            ))}
          </div>
          <b>List value per lot</b>
          <Money value={base} onChange={setBase} />
          <label className="row">
            <input
              type="checkbox"
              checked={pay}
              onChange={(e) => paid(e.target.checked)}
            />
            Pay from wallet · leave unchecked for loot
          </label>
        </>
      ) : (
        <div className="market">
          <div className="browse">
            <input
              value={q}
              placeholder="Search equipment"
              aria-label="Search shop"
              onChange={(e) => query(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            />
            <GearShortcuts value={filter} set={setFilter} />
            <div className="pair">
              <GearCategory
                name="Item category"
                value={filter}
                set={setFilter}
                available={[...new Set(stock.map((p) => p.category))]}
              />
              <Potency name="Shop potency" value={potency} set={setPotency} />
            </div>
            <div className="pair">
              <Select
                aria-label="Maximum item level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option value="">All levels</option>
                {Array.from({ length: 21 }, (_, i) => (
                  <option key={i} value={i}>
                    Up to level {i}
                  </option>
                ))}
              </Select>
              <button
                type="button"
                className="link"
                onClick={() => {
                  query("");
                  setFilter("");
                  setLevel("");
                  setPotency("");
                  toggle(false);
                }}
              >
                Reset filters
              </button>
            </div>
            <label className="row">
              <input
                type="checkbox"
                checked={affordable}
                onChange={(e) => toggle(e.target.checked)}
              />
              Affordable only · {products.length} results
            </label>
            <div className="shelf">
              {products.map((p) => (
                <button
                  type="button"
                  className="shelfitem"
                  key={p.label}
                  onClick={() => {
                    const i = cart.findIndex(
                      (x) =>
                        !p.daily &&
                        p.category !== "Wands" &&
                        p.category !== "Staves" &&
                        x.id === p.label &&
                        x.mode === "list" &&
                        !x.description &&
                        !x.material &&
                        !x.runes?.length,
                    );
                    if (i >= 0) update(i, { quantity: cart[i].quantity + 1 });
                    else
                      setCart([
                        ...cart,
                        { id: p.label, quantity: 1, mode: "list" },
                      ]);
                  }}
                >
                  <div className="grow">
                    <b>
                      {p.label}
                      {p.pack > 1 ? " × " + p.pack : ""}
                    </b>
                    <small>
                      {p.category} · Level {p.level} · Bulk{" "}
                      {p.bulk === 1 ? "L" : p.bulk / 10}
                      {p.daily ? " · " + p.daily + "/day" : ""}
                      {gearRating(p) && " · " + gearRating(p)}
                    </small>
                  </div>
                  <span>{moneyText(p.price)}</span>
                  <Icon name="plus" size={16} />
                </button>
              ))}
              {!products.length && (
                <p>
                  No match. Reset filters to check all levels and prices, or add
                  a custom item from Inventory.
                </p>
              )}
            </div>
          </div>
          <div className="basket">
            <h3>Cart · {lines.length}</h3>
            {!lines.length && (
              <p>
                Choose gear to buy it, take it for free, or enter the agreed
                price.
              </p>
            )}
            {lines.map((line, i) => (
              <div className="lineitem" key={i}>
                <div className="row">
                  <b className="grow">{line.id}</b>
                  <Action
                    label={"Remove " + line.id}
                    icon="close"
                    click={() => setCart(cart.filter((_, j) => i !== j))}
                  />
                </div>
                {line.runes?.length ? (
                  <small>
                    {gearRating({
                      label: line.id,
                      category: stockByName.get(line.id)?.category,
                      runes: line.runes,
                    })}
                  </small>
                ) : null}
                {stockByName.get(line.id)?.detail && (
                  <small>{stockByName.get(line.id)?.detail}</small>
                )}
                <SpellItem
                  id={line.id}
                  title="Spell name"
                  value={line.description ?? ""}
                  set={(description) => update(i, { description })}
                />
                <div className="row">
                  <input
                    type="number"
                    min={1}
                    max={99999}
                    aria-label={"Quantity of " + line.id}
                    value={line.quantity || ""}
                    required
                    onChange={(e) => update(i, { quantity: +e.target.value })}
                  />
                  <Select
                    aria-label={"Price for " + line.id}
                    value={line.mode}
                    onChange={(e) =>
                      update(i, { mode: e.target.value as Line["mode"] })
                    }
                  >
                    <option value="list">List price</option>
                    <option value="free">Free / loot</option>
                    <option value="half">Half price</option>
                    <option value="double">Double price</option>
                    <option value="custom">Custom per lot</option>
                  </Select>
                </div>
                <details className="adjust">
                  <summary>
                    {[line.size, line.quality || "Size and quality"]
                      .filter(Boolean)
                      .join(" · ")}
                  </summary>
                  <label>
                    Item size
                    <Select
                      value={line.size ?? ""}
                      onChange={(e) =>
                        update(i, {
                          size: (e.target.value || undefined) as Line["size"],
                        })
                      }
                    >
                      <option value="">Small or Medium</option>
                      {["Tiny", "Large", "Huge", "Gargantuan"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </Select>
                  </label>
                  <label>
                    Quality
                    <Select
                      value={line.quality ?? ""}
                      onChange={(e) =>
                        update(i, {
                          quality: (e.target.value ||
                            undefined) as Line["quality"],
                        })
                      }
                    >
                      <option value="">Standard</option>
                      <option value="shoddy">
                        Shoddy · GM availability · half price
                      </option>
                      {s.progress?.feats.some(
                        (f) => f.label === "Junk Tinker",
                      ) &&
                        !stockByName.get(line.id)?.level && (
                          <option value="junk">
                            Junk Tinker · made by you
                          </option>
                        )}
                    </Select>
                  </label>
                  {line.quality && (
                    <small>Half HP and Broken Threshold. Cannot be sold.</small>
                  )}
                </details>
                <Options line={line} set={(values) => update(i, values)} />
                {line.mode === "custom" && (
                  <Money
                    value={change(line.custom || 0)}
                    onChange={(w) => update(i, { custom: amount(w) })}
                  />
                )}
                <small>
                  {Number.isInteger(shopCost(line))
                    ? moneyText(shopCost(line))
                    : errorFor(line)}
                  {Number.isInteger(shopCost(line)) &&
                  quote(line).level > s.build.level
                    ? " · Above level"
                    : ""}
                </small>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="checkout">
        <small>Available · {coinsText(wallet(s))}</small>
        {Number.isSafeInteger(total) && total >= 0 && total <= 1e10 && (
          <b>
            {moneyText(total)} ·{" "}
            {total > s.copper
              ? "Short " + moneyText(total - s.copper)
              : moneyText(s.copper - total) + " left"}
          </b>
        )}
        <Footer
          title={custom ? "Review item" : "Review cart"}
          disabled={!valid || total > s.copper}
        />
      </div>
    </form>
  );
}
function Sale({ item, index }: { item: Item; index: number }) {
  const { run } = useApp(),
    [entered, setEntered] = useState(false),
    [mode, setMode] = useState<"standard" | "full" | "custom" | "drop">(
      item.quality || item.infused
        ? "drop"
        : item.price === undefined || unusable(item) || item.broken
          ? "custom"
          : "standard",
    ),
    [quantity, setQty] = useState(1),
    [value, set] = useState(zero);
  const total = returns(item, quantity, mode, amount(value)),
    valid =
      (mode !== "custom" || entered) &&
      Number.isInteger(quantity) &&
      quantity >= 1 &&
      quantity <= item.quantity &&
      total >= 0 &&
      total <= 1e10;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run({ kind: "dispose", index, quantity, mode, custom: amount(value) });
      }}
    >
      <b>
        {item.label} × {item.quantity}
      </b>
      <label>
        Quantity
        <input
          type="number"
          value={quantity || ""}
          min={1}
          max={item.quantity}
          required
          onChange={(e) => setQty(+e.target.value)}
        />
      </label>
      <label>
        Transaction
        <Select
          value={mode}
          disabled={!!item.quality || !!item.infused}
          onChange={(e) => setMode(e.target.value as typeof mode)}
        >
          <option
            value="standard"
            disabled={item.price === undefined || unusable(item) || item.broken}
          >
            Standard sale · half value except treasure and materials
          </option>
          <option
            value="full"
            disabled={item.price === undefined || unusable(item) || item.broken}
          >
            Full list value
          </option>
          <option value="custom">Custom total</option>
          <option value="drop">Discard without payment</option>
        </Select>
      </label>
      {mode === "custom" && (
        <Money
          value={value}
          onChange={(w) => {
            set(w);
            setEntered(true);
          }}
        />
      )}
      <p>
        {valid
          ? "Receive " + moneyText(total)
          : mode === "custom" && !entered
            ? "Enter a sale amount or choose Discard."
            : "Check the quantity and sale amount"}
      </p>
      <Footer
        title={mode === "drop" ? "Review removal" : "Review sale"}
        disabled={!valid}
      />
    </form>
  );
}
function Activate({ item, index }: { item: Item; index: number }) {
  const { run } = useApp();
  const [cost, setCost] = useState(1);
  if (!item.charges) return null;
  return (
    <div className="row">
      <input
        type="number"
        style={{ width: 68 }}
        aria-label={"Charges for " + item.label}
        min={1}
        max={item.charges.current}
        value={cost || ""}
        onChange={(e) => setCost(Number(e.target.value))}
      />
      <button
        disabled={
          !Number.isInteger(cost) || cost < 1 || cost > item.charges.current
        }
        onClick={() => run({ kind: "activate", index, amount: cost })}
      >
        Spend charges
      </button>
    </div>
  );
}
function ObjectHP({ item, index }: { item: Item; index: number }) {
  const { run, open } = useApp();
  const d = durability(item);
  const [hit, setHit] = useState("");
  const [restore, setRestore] = useState(false);
  const [max, setMax] = useState("");
  const [bt, setBt] = useState("");
  const [hardness, setHardness] = useState("");
  if (item.quantity !== 1) return null;
  const delta = d ? (restore ? +hit : -Math.max(0, +hit - d.hardness)) : 0;
  return (
    <details className="adjust" open={!!d}>
      <summary>{durabilityText(item) ?? "Track object HP"}</summary>
      <div>
        {!d ? (
          <>
            <small>
              Use the values from the item or material, including any upgrades.
            </small>
            <div className="pair">
              <label>
                Maximum HP
                <input
                  type="number"
                  min={1}
                  max={99999}
                  value={max}
                  onChange={(e) => setMax(e.target.value)}
                />
              </label>
              <label>
                Broken Threshold
                <input
                  type="number"
                  min={0}
                  max={99999}
                  value={bt}
                  onChange={(e) => setBt(e.target.value)}
                />
              </label>
            </div>
            <label>
              Hardness
              <input
                type="number"
                min={0}
                max={99999}
                value={hardness}
                onChange={(e) => setHardness(e.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={+max <= +bt || bt === "" || hardness === ""}
              onClick={() =>
                run({
                  kind: "durability",
                  index,
                  stats: { max: +max, bt: +bt, hardness: +hardness },
                })
              }
            >
              Track HP
            </button>
          </>
        ) : (
          <>
            <small>
              Hardness {d.hardness} · Broken at {d.bt} HP or less
            </small>
            {d.hp === 0 ? (
              <small>A destroyed item cannot be repaired.</small>
            ) : (
              <>
                {d.hp < d.max && (
                  <button
                    type="button"
                    onClick={() => open("Use action", "Repair/" + index)}
                  >
                    Repair with Crafting
                  </button>
                )}
                <div className="pair">
                  <label>
                    Change HP
                    <Select
                      value={restore ? "restore" : "damage"}
                      onChange={(e) => {
                        setRestore(e.target.value === "restore");
                        setHit("");
                      }}
                    >
                      <option value="damage">Direct damage</option>
                      <option value="restore">Restore HP</option>
                    </Select>
                  </label>
                  <label>
                    {restore ? "HP restored" : "Before Hardness"}
                    <input
                      type="number"
                      value={hit}
                      min={0}
                      max={99999}
                      onChange={(e) => setHit(e.target.value)}
                    />
                  </label>
                </div>
                {hit !== "" && (
                  <small>
                    {d.hp} → {Math.min(d.max, Math.max(0, d.hp + delta))} HP
                  </small>
                )}
                <button
                  type="button"
                  disabled={!delta || (restore && d.hp === d.max)}
                  onClick={() => run({ kind: "itemHP", index, delta })}
                >
                  Review item HP
                </button>
              </>
            )}
          </>
        )}
      </div>
    </details>
  );
}
function Manage({ item, index }: { item: Item; index: number }) {
  const contents = bundledContents(item);
  const { run, v } = useApp(),
    [tracking, track] = useState(!!item.charges),
    [edited, mark] = useState(false),
    [category, choose] = useState(item.category || "Other"),
    [value, set] = useState(change(item.price ?? 0)),
    [rune, pick] = useState(""),
    [mode, how] = useState<"buy" | "free" | "owned">("buy");
  const options = stock
    .filter((x) => fitsRune(item.category, x.rune))
    .filter((x) => {
      try {
        runeCost(item, x.label);
        return true;
      } catch {
        return false;
      }
    });
  function ownedIndex(label: string) {
    const i = v.state.items.findIndex(
      (x) => x.stockId === label && x.quantity > 0,
    );
    return i >= 0 && !runeCost(item, label).old ? i : -1;
  }
  function selectRune(label: string) {
    pick(label);
    how(ownedIndex(label) >= 0 ? "owned" : "buy");
  }
  const owned = ownedIndex(rune);
  const preferred = options.find((x) => ownedIndex(x.label) >= 0);
  if (rune)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run({
            kind: "etch",
            index,
            rune,
            mode,
            owned: mode === "owned" ? owned : undefined,
          });
        }}
      >
        <b>{item.label}</b>
        <small>{gearRating(item)}</small>
        <label>
          Rune
          <Select value={rune} onChange={(e) => selectRune(e.target.value)}>
            {options.map((r) => (
              <option key={r.label}>{r.label}</option>
            ))}
          </Select>
        </label>
        <label>
          Source
          <Select
            value={mode}
            onChange={(e) => how(e.target.value as typeof mode)}
          >
            <option value="buy">
              Pay difference · {moneyText(runeCost(item, rune).cost)}
            </option>
            <option value="owned" disabled={owned < 0}>
              Use owned rune
            </option>
            <option value="free">Granted by GM</option>
          </Select>
        </label>
        {owned >= 0 && (
          <small>
            {v.state.items[owned].quantity} loose ·{" "}
            {mode === "owned"
              ? "Uses one rune and keeps your coins."
              : "You can use an owned rune instead."}
          </small>
        )}
        <Footer title="Review rune" />
      </form>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run({
          kind: "manage",
          index,
          label: str(f, "label"),
          category,
          price: edited ? amount(value) : item.price,
          bulk: str(f, "bulk") ? Math.round(10 * num(f, "bulk")) : undefined,
          notes: str(f, "notes"),
          location: str(f, "location") || "Carried",
          invested: f.has("invested"),
          split: num(f, "split") || undefined,
          capacity: tracking ? num(f, "capacity") : 0,
          remaining: tracking ? num(f, "remaining") : undefined,
          daily: f.has("daily"),
        });
      }}
    >
      <Field name="label" title="Item" value={item.label} />
      {contents && (
        <div className="actionbrief">
          <b>Pack contents</b>
          <p>{contents}</p>
          <small>These supplies are already included in the pack’s Bulk.</small>
        </div>
      )}
      <ObjectHP item={item} index={index} />
      <div className="pair">
        <label>
          Category
          <CategorySelect value={category} set={(v) => choose(v as Category)} />
        </label>
        <label>
          Container or location
          <SuggestInput
            name="location"
            choices={[
              ...new Set([
                "Carried",
                ...heldBulk(v.state)
                  .storage.filter((x) => x.name !== item.label)
                  .map((x) => x.name),
                "Backpack",
                "Belt",
                "Storage",
                "Companion",
              ]),
            ]}
            defaultValue={item.location || "Carried"}
            maxLength={140}
          />
        </label>
      </div>
      <small>
        Choose a uniquely named container. Outer capacity includes nested gear.
        Equip your backpack to exclude up to 2 Bulk. Choose Companion to assign
        gear to your active animal or construct. Storage and Companion exclude
        items from carried Bulk.
      </small>
      <div className="pair">
        <label>
          Bulk per lot (0.1 = L)
          <input
            type="number"
            name="bulk"
            defaultValue={item.bulk === undefined ? "" : item.bulk / 10}
            min={0}
            step={0.1}
          />
        </label>
        {item.quantity > 1 ? (
          <Num
            name="split"
            title="Split off (optional)"
            min={1}
            max={item.quantity - 1}
            required={false}
          />
        ) : (
          <label className="row">
            <input
              type="checkbox"
              name="invested"
              defaultChecked={item.invested}
            />
            Invested
          </label>
        )}
      </div>
      {item.quantity === 1 && category !== "Wands" && category !== "Staves" && (
        <>
          <label className="row">
            <input
              type="checkbox"
              checked={tracking}
              onChange={(e) => track(e.target.checked)}
            />
            Track item charges
          </label>
          {tracking && (
            <>
              <div className="pair">
                <Num
                  name="remaining"
                  title="Charges left"
                  value={item.charges?.current ?? 1}
                />
                <Num
                  name="capacity"
                  title="Maximum charges"
                  min={1}
                  value={item.charges?.max ?? 1}
                />
              </div>
              <label className="row">
                <input
                  type="checkbox"
                  name="daily"
                  defaultChecked={item.charges?.daily}
                />
                Refill during daily preparations
              </label>
            </>
          )}
        </>
      )}
      <b>List value per {item.pack || 1}</b>
      <Money
        value={value}
        onChange={(w) => {
          set(w);
          mark(true);
        }}
      />
      <label>
        Notes and material
        <textarea name="notes" defaultValue={item.notes} maxLength={800} />
      </label>
      {!!options.length && (
        <button
          type="button"
          onClick={() => selectRune((preferred ?? options[0]).label)}
        >
          {preferred
            ? "Use owned rune · " + preferred.label
            : "Buy or etch rune"}
        </button>
      )}
      {!!item.runes?.length && <TransferRune from={index} />}
      <Footer title="Review item" />
    </form>
  );
}
export function TradePanel({ name, label }: { name: string; label?: string }) {
  const { v } = useApp(),
    index = Number(label),
    item = v.state.items[index];
  if (name === "Coins") return <WalletForm />;
  if (name === "Shop" || name === "Add item")
    return <Shop custom={name === "Add item"} />;
  return name === "Sell item" ? (
    <Sale item={item} index={index} />
  ) : (
    <Manage item={item} index={index} />
  );
}
