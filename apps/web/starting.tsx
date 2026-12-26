import { useState } from "react";
import { stock } from "../../packages/content/gear.ts";
import { moneyText } from "../../packages/domain/economy.ts";
import { stats } from "../../packages/domain/engine.ts";
import {
  browseGear,
  gearRating,
  matchesGear,
  stockAlias,
} from "../../packages/domain/gear-browser.ts";
import {
  carryLimits,
  heldBulk,
  encumbered,
} from "../../packages/domain/market.ts";
import { plus, type State } from "../../packages/domain/model.ts";
import type { Creation } from "../../packages/domain/progression.ts";
import {
  loadoutKey,
  outfit,
  permanentItem,
  startingCeiling,
  startingEquippable,
  startingPrice,
  treasureSlots,
  type Starting,
} from "../../packages/domain/starting.ts";
import { strikes } from "../../packages/domain/strikes.ts";
import { HintButton } from "./build-help.tsx";
import { Select } from "./dropdown.tsx";
import { SpellItem } from "./inventory.tsx";
import { GearCategory, Potency, GearShortcuts } from "./gear-filters.tsx";
import "./starting.css";

const clearFilters = {
  term: "",
  category: "",
  level: "",
  affordable: false,
  potency: "",
};
const categories = [...new Set(stock.map((x) => x.category))].sort();
const permanentCategories = [
  ...new Set(stock.filter((x) => permanentItem(x, 20)).map((x) => x.category)),
].sort();

export function Treasure({
  origin,
  target,
  starting,
  equip,
  balance,
}: {
  origin: Creation;
  target: number;
  starting: Starting;
  equip: (v: Starting) => void;
  balance: number;
}) {
  const [selected, setFilters] = useState(clearFilters);
  const [gifts, setGifts] = useState(clearFilters);
  const extras = starting.extras ?? [];
  const ceiling = startingCeiling(target);
  const filters =
    +selected.level > ceiling ? { ...selected, level: "" } : selected;
  const { matches, excluded, priceCount } = browseGear(
    origin,
    target,
    balance,
    filters,
  );
  const available = new Set(
    stock.filter((x) => permanentItem(x, target - 1) && matchesGear(x, gifts)),
  );
  const selectedCategory = (category: string) =>
    setFilters({ ...filters, category });
  return (
    <>
      {target > 1 && starting.funds === "standard" && (
        <details>
          <summary>
            Choose permanent items ·{" "}
            {starting.permanent?.filter(Boolean).length ?? 0}/
            {treasureSlots(target).length}
          </summary>
          <small>
            Choose up to the level shown for each slot. Leaving a slot empty
            keeps your currency unchanged. Filters keep your existing
            selections.
          </small>
          <div className="startingfilters">
            <input
              type="search"
              aria-label="Search permanent items"
              placeholder="Search permanent items"
              value={gifts.term}
              onChange={(e) => setGifts({ ...gifts, term: e.target.value })}
            />
            <div className="pair">
              <GearCategory
                name="Permanent item category"
                available={permanentCategories}
                value={gifts.category}
                set={(category) => setGifts({ ...gifts, category })}
              />
              <Potency
                name="Permanent item potency"
                value={gifts.potency}
                set={(potency) => setGifts({ ...gifts, potency })}
              />
            </div>
            <div className="planheading">
              <small role="status">
                {available.size} matching permanent items through level{" "}
                {target - 1}
              </small>
              <button
                type="button"
                className="link"
                onClick={() => setGifts(clearFilters)}
              >
                Reset permanent filters
              </button>
            </div>
          </div>
          <div className="pickgrid">
            {treasureSlots(target).map((cap, i) => (
              <label key={i}>
                Item {i + 1} · Level {cap} or lower
                <Select
                  aria-label={"Permanent item " + (i + 1)}
                  value={starting.permanent?.[i] ?? ""}
                  onChange={(e) => {
                    const permanent = treasureSlots(target).map((_, j) =>
                      i === j
                        ? e.target.value
                        : (starting.permanent?.[j] ?? ""),
                    );
                    equip({
                      ...starting,
                      permanent,
                      spells: { ...starting.spells, ["gift" + i]: "" },
                    });
                  }}
                >
                  <option value="">Choose later</option>
                  {stock
                    .filter(
                      (x) =>
                        x.level <= cap &&
                        (starting.permanent?.[i] === x.label ||
                          available.has(x)),
                    )
                    .sort(
                      (a, b) =>
                        b.level - a.level || a.label.localeCompare(b.label),
                    )
                    .map((x) => (
                      <option value={x.label} key={x.label}>
                        L{x.level} · {x.label} ·{" "}
                        {moneyText(startingPrice(x, origin))}
                        {gearRating(x) && " · " + gearRating(x)}
                      </option>
                    ))}
                </Select>
              </label>
            ))}
          </div>
          {starting.permanent?.map((id, i) => (
            <SpellItem
              key={i}
              id={id}
              title={"Item " + (i + 1) + " spell"}
              value={starting.spells?.["gift" + i] ?? ""}
              set={(value) =>
                equip({
                  ...starting,
                  spells: { ...starting.spells, ["gift" + i]: value },
                })
              }
            />
          ))}
        </details>
      )}
      <details>
        <summary>Buy additional equipment · {extras.length} lots</summary>
        <small>
          Buy items through level {ceiling} with{" "}
          {balance >= 0 ? moneyText(balance) : "no funds"} left. Confirm rarity,
          access and special effects with the GM.
        </small>
        {extras.map((item, i) => (
          <div className="choicepair" key={i}>
            <b>{item}</b>
            <SpellItem
              id={item}
              title="Spell name"
              value={starting.spells?.["buy" + i] ?? ""}
              set={(value) =>
                equip({
                  ...starting,
                  spells: { ...starting.spells, ["buy" + i]: value },
                })
              }
            />
            <button
              className="link"
              onClick={() =>
                equip({
                  ...starting,
                  extras: extras.filter((_, j) => j !== i),
                  spells: {
                    ...starting.spells,
                    ...Object.fromEntries(
                      extras.map((_, j) => [
                        "buy" + j,
                        starting.spells?.["buy" + (j >= i ? j + 1 : j)] ?? "",
                      ]),
                    ),
                  },
                })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <div className="startingfilters">
          <GearShortcuts value={filters.category} set={selectedCategory} />
          <input
            type="search"
            placeholder="Search starting gear"
            aria-label="Search starting gear"
            value={filters.term}
            onChange={(e) => setFilters({ ...filters, term: e.target.value })}
          />
          <div className="pair">
            <label>
              Category
              <GearCategory
                name="Starting gear category"
                available={categories}
                value={filters.category}
                set={selectedCategory}
              />
            </label>
            <label>
              Potency
              <Potency
                name="Starting gear potency"
                value={filters.potency}
                set={(potency) => setFilters({ ...filters, potency })}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              Maximum item level
              <Select
                aria-label="Maximum item level"
                value={filters.level}
                onChange={(e) =>
                  setFilters({ ...filters, level: e.target.value })
                }
              >
                <option value="">Levels 0–{ceiling}</option>
                {Array.from({ length: ceiling + 1 }, (_, i) => (
                  <option key={i} value={i}>
                    Up to level {i}
                  </option>
                ))}
              </Select>
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={filters.affordable}
                onChange={(e) =>
                  setFilters({ ...filters, affordable: e.target.checked })
                }
              />
              Affordable only
            </label>
          </div>
          <div className="planheading">
            <small>
              Potency is a rune rating. Item level sets the purchase limit.
            </small>
            <button
              type="button"
              className="link"
              onClick={() => setFilters(clearFilters)}
            >
              Reset filters
            </button>
          </div>
          <small role="status">
            {[
              matches.length + (matches.length === 1 ? " result" : " results"),
              filters.term.trim() && "“" + filters.term.trim() + "”",
              filters.category,
              filters.potency &&
                "Potency " + (+filters.potency ? "+" : "") + filters.potency,
              filters.level && "Up to level " + filters.level,
              filters.affordable && "Affordable only",
              priceCount > 0 && priceCount + " over budget",
              excluded.length > 0 &&
                excluded.length + " unavailable at creation",
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </div>
        <div className="startinglist">
          {matches.map(({ item, price, short }) => {
            const slot =
              starting.funds === "standard"
                ? treasureSlots(target).findLastIndex(
                    (cap, i) =>
                      !starting.permanent?.[i] && permanentItem(item, cap),
                  )
                : -1;
            const reason =
              extras.length >= 40
                ? "The 40-item limit is full. Remove an item first."
                : short;
            return (
              <HintButton
                hint={reason || "Add this item to your starting equipment."}
                key={item.label}
                className="choicepair"
                disabled={!!reason}
                onClick={() =>
                  equip({
                    ...starting,
                    extras: [...extras, item.label],
                    spells: { ...starting.spells, ["buy" + extras.length]: "" },
                  })
                }
              >
                <span>
                  {item.label}
                  {item.pack > 1 ? " × " + item.pack : ""}
                  <small>
                    {[
                      item.category,
                      "Item level " + item.level,
                      gearRating(item),
                      stockAlias(item.label),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  {item.category === "Magic" && (
                    <small>Confirm special effects with the GM.</small>
                  )}
                  {reason && (
                    <small>
                      {reason}
                      {slot >= 0 &&
                        " Available as permanent item " + (slot + 1) + "."}
                    </small>
                  )}
                </span>
                <b>{moneyText(price)}</b>
              </HintButton>
            );
          })}
          {!matches.length && !excluded.length && !priceCount && (
            <small>
              No matching stock. Reset filters or ask the GM about adding a
              custom item in Inventory.
            </small>
          )}
        </div>
        {excluded.length > 0 &&
          (filters.term.trim() || filters.category || filters.potency) && (
            <details open={!matches.length}>
              <summary>
                {excluded.length} unavailable for starting purchases
              </summary>
              <div className="startinglist">
                {excluded.map(({ label, reason }) => (
                  <small key={label}>
                    <b>{label}</b> · {reason}
                  </small>
                ))}
              </div>
            </details>
          )}
      </details>
    </>
  );
}

export function GearSummary({
  state,
  list = false,
}: {
  state: State;
  list?: boolean;
}) {
  const { light, storage, issue } = heldBulk(state);
  const { threshold, maximum } = carryLimits(state);
  return (
    <div className="gearsummary" aria-label="Equipment effects">
      {list && (
        <small>
          {state.items
            .map(
              (item) =>
                (item.quantity > 1 ? item.quantity + " × " : "") +
                item.label +
                " (" +
                (item.equipped ? "equipped" : item.location || "carried") +
                ")" +
                (gearRating(item) ? " · " + gearRating(item) : ""),
            )
            .join(" · ")}
        </small>
      )}
      <b>
        Level {state.build.level} · AC {stats(state, "AC").total} · Speed{" "}
        {stats(state, "Speed").total} ft
      </b>
      <small>
        Bulk · {Math.floor(light / 10)}
        {light % 10 ? " + " + (light % 10) + "L" : ""} / {threshold} · max{" "}
        {maximum}
      </small>
      {storage.map((bag) => (
        <small key={bag.name}>
          {bag.name} · {bag.used / 10} / {bag.capacity / 10} Bulk ·{" "}
          {bag.saved / 10} excluded
        </small>
      ))}
      {issue && <small>{issue}</small>}
      {encumbered(state) && (
        <small className="adjusted">
          {Math.floor(light / 10) > maximum && "Over carry limit. "}
          Encumbered · Clumsy 1 and the Speed penalty are included.
        </small>
      )}
      <small>
        Attacks ·{" "}
        {strikes(state)
          .map(
            (attack) =>
              attack.name +
              " " +
              plus(attack.attacks[0]) +
              " (" +
              attack.damage +
              ")",
          )
          .join(" · ")}
      </small>
    </div>
  );
}

export function Loadout({
  base,
  target,
  state,
  starting,
  equip,
  error,
}: {
  base?: State;
  target: number;
  state?: State;
  starting: Starting;
  equip: (v: Starting) => void;
  error?: string;
}) {
  const [rejected, reject] = useState<{
    previous: Starting;
    message: string;
  }>();
  const reset = starting.locations && (
    <button
      type="button"
      className="link"
      onClick={() => equip({ ...starting, locations: undefined })}
    >
      Reset locations
    </button>
  );
  if (error)
    return (
      <div className="notice">
        {error} {reset}
      </div>
    );
  if (!state || !base) return null;
  const { items } = state;
  const { storage } = heldBulk(state);
  return (
    <div className="loadout">
      <div className="planheading">
        <h3>What you wear and carry</h3>
        {reset}
      </div>
      <small>
        Equipping armor replaces the worn suit. Wear your backpack to exclude up
        to 2 Bulk of its contents.
      </small>
      <div className="pickgrid">
        {items.map((item, i) => {
          const key = loadoutKey(items, i);
          const bag = storage.find((x) => x.name === item.label);
          const location = item.equipped
            ? "Equipped"
            : (item.location ?? "Carried");
          const copies = items.filter((other) => other.label === item.label);
          const label =
            item.label +
            (copies.length > 1 ? " #" + (copies.indexOf(item) + 1) : "") +
            (item.quantity > 1 ? " × " + item.quantity : "");
          return (
            <label key={key}>
              {label}
              {gearRating(item) && <small>{gearRating(item)}</small>}
              <Select
                aria-label={"Location for " + label}
                value={location}
                onChange={(e) => {
                  const value = e.target.value;
                  const locations = { ...starting.locations, [key]: value };
                  if (item.category === "Armor" && value === "Equipped") {
                    items.forEach((other, j) => {
                      if (
                        other.equipped &&
                        other.category === "Armor" &&
                        i !== j
                      )
                        locations[loadoutKey(items, j)] = "Carried";
                    });
                  }
                  const next = { ...starting, locations };
                  try {
                    // Keep the last valid arrangement visible when a bag is
                    // full or the character cannot wear the selected armor.
                    outfit(base, next, target);
                    equip(next);
                  } catch (err) {
                    reject({
                      previous: starting,
                      message:
                        err instanceof Error
                          ? err.message
                          : "Check equipment choices.",
                    });
                  }
                }}
              >
                <option value="Carried">Carried</option>
                {startingEquippable(item) && (
                  <option value="Equipped">
                    {bag && !bag.pouch ? "Worn" : "Equipped"}
                  </option>
                )}
                {!bag &&
                  storage.map((container) => (
                    <option key={container.name} value={container.name}>
                      Stow in {container.name}
                    </option>
                  ))}
              </Select>
            </label>
          );
        })}
      </div>
      {rejected?.previous === starting && (
        <small role="alert">{rejected.message} Locations unchanged.</small>
      )}
      <GearSummary state={state} />
    </div>
  );
}
