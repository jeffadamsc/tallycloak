import { useRef, useState } from "react";
import {
  mapMiniatures,
  miniatureGroups,
  type MapMiniature,
} from "../../packages/domain/maps.ts";
import { Icon } from "./icons.tsx";
import { Miniature } from "./map-miniature.tsx";
import "./miniature-picker.css";

const groups = Object.entries(miniatureGroups);
const pageSize = 16;
function title(art: MapMiniature) {
  return art[0].toUpperCase() + art.slice(1);
}

export function MiniaturePicker({
  label,
  art,
  suggestion,
  choose,
}: {
  label: string;
  art: MapMiniature;
  suggestion: MapMiniature;
  choose: (art?: MapMiniature) => void;
}) {
  const [open, toggle] = useState(false);
  const [group, select] = useState(0);
  const [search, filter] = useState("");
  const [page, go] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const query = search.trim().toLowerCase();
  const options = query
    ? mapMiniatures.filter((m) => m.includes(query))
    : groups[group][1];
  function browse(index: number) {
    select(index);
    filter("");
    go(0);
  }
  function pick(item?: MapMiniature) {
    choose(item);
    toggle(false);
    trigger.current?.focus();
  }
  return (
    <div className="miniature-picker">
      <button
        type="button"
        ref={trigger}
        aria-expanded={open}
        onClick={() => {
          browse(groups.findIndex(([, items]) => items.some((m) => m === art)));
          toggle(!open);
        }}
      >
        <Miniature art={art} />
        <span className="grow">
          {label} · {title(art)}
        </span>
        <Icon name="down" size={16} />
      </button>
      {open && (
        <>
          <div className="miniature-search">
            <select
              aria-label="Miniature category"
              value={query ? "" : group}
              onChange={(e) => browse(+e.target.value)}
            >
              {query && (
                <option value="" disabled>
                  Search results
                </option>
              )}
              {groups.map(([name], i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
            <input
              type="search"
              aria-label="Search miniatures"
              placeholder={"Search all " + mapMiniatures.length + " miniatures"}
              value={search}
              onChange={(e) => {
                filter(e.target.value);
                go(0);
              }}
            />
          </div>
          <button className="link" type="button" onClick={() => pick()}>
            Use automatic art · {title(suggestion)}
          </button>
          {!options.length && (
            <small role="status">No matching miniatures.</small>
          )}
          <div role="group" aria-label={label}>
            {options
              .slice(page * pageSize, (page + 1) * pageSize)
              .map((item) => (
                <button
                  type="button"
                  key={item}
                  title={title(item)}
                  aria-label={"Use " + item + " miniature"}
                  aria-pressed={item === art}
                  onClick={() => pick(item)}
                >
                  <Miniature art={item} />
                  {title(item)}
                </button>
              ))}
          </div>
          {options.length > pageSize && (
            <div className="miniature-pages">
              <button
                type="button"
                disabled={!page}
                onClick={() => go(page - 1)}
              >
                Previous
              </button>
              <small>
                {page + 1} / {Math.ceil(options.length / pageSize)}
              </small>
              <button
                type="button"
                disabled={(page + 1) * pageSize >= options.length}
                onClick={() => go(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
