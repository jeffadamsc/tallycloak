import { useRef, useState } from "react";
import {
  mapFloors,
  mapKinds,
  mapThemes,
  type MapFloor,
  type MapLayer,
  type MapLook,
  type MapPlan,
  type Point,
} from "../../packages/domain/maps.ts";
import { Icon, type IconName } from "./icons.tsx";
import { MapBoard } from "./map-board.tsx";
import {
  Choice,
  NameField,
  NumberField,
  ObjectFields,
  Palette,
  SpawnFields,
} from "./map-editor-fields.tsx";
import {
  archiveExample,
  blankMap,
  center,
  fitsMap,
  newLayer,
  objectPreset,
  paint,
  placeLink,
  placeSpawn,
  tileKey,
  type Seat,
  type Spawn,
  type Stroke,
} from "./map-editor-tools.ts";
import "./map-editor.css";

const toolIcons = {
  Inspect: "search",
  Floor: "grid",
  Wall: "fort",
  Object: "gem",
  Link: "layers",
  Spawn: "users",
  Erase: "minus",
} satisfies Record<string, IconName>;
type Tool = keyof typeof toolIcons;
const links = ["stairs", "ladder", "rope", "portal"] as const;
const objects = mapKinds.filter(
  (kind) => kind !== "wall" && !links.some((link) => link === kind),
);
const erasers = ["Object", "Floor", "Tokens", "Everything"] as const;
const dragTools: Tool[] = ["Floor", "Wall", "Object", "Erase"];

function startingLook(layer: MapLayer) {
  return layer.looks.find((v) => v.id === layer.active)!;
}
function coordinates(p: Point) {
  return Math.floor(p.x) + 1 + ", " + (Math.floor(p.y) + 1);
}

type Draft = { plan: MapPlan; layer: MapLayer; look: MapLook };
function draft(
  plan: MapPlan,
  layer = plan.layers[0],
  look = startingLook(layer),
): Draft {
  return { plan, layer, look };
}

export function MapEditor({
  initial,
  party,
  npcs,
  busy,
  onSave,
  onCancel,
}: {
  initial?: MapPlan;
  party: Seat[];
  npcs: string[];
  busy: boolean;
  onSave: (plan: MapPlan) => void;
  onCancel: () => void;
}) {
  const [view, setView] = useState(() => draft(initial ?? blankMap())),
    { plan, layer, look } = view,
    history = useRef<{ past: Draft[]; future: Draft[]; group?: string }>({
      past: [],
      future: [],
    }).current,
    [tool, setTool] = useState<Tool>(initial ? "Inspect" : "Wall"),
    [shape, setShape] = useState<Stroke>("Line"),
    [floor, setFloor] = useState<MapFloor>("stone"),
    [wall, setWall] = useState(() => objectPreset("wall")),
    [object, setObject] = useState(() => objectPreset("door")),
    [link, setLink] = useState(() => objectPreset("stairs")),
    [target, setTarget] = useState(""),
    [paired, setPaired] = useState(true),
    [origin, setOrigin] = useState<Point>(),
    [erase, setErase] = useState<(typeof erasers)[number]>("Object"),
    [spawn, setSpawn] = useState<Spawn>({
      kind: "player",
      name: "Player start",
      reserve: false,
    }),
    [selected, setSelected] = useState<Point>(),
    [notice, setNotice] = useState("");
  const destination =
      plan.layers.find((l) => l.id === target) ??
      plan.layers.find((l) => l !== layer) ??
      layer,
    shown = origin ? destination : layer,
    shownLook = shown === layer ? look : startingLook(shown),
    tokens = plan.tokens.filter((t) => t.layer === shown.id),
    key = selected ? tileKey(selected) : "",
    item = look.tiles[key]?.object,
    occupants = tokens.filter((t) => tileKey(t) === key),
    canDrag = dragTools.includes(tool);

  function clearSelection() {
    setSelected(undefined);
    setOrigin(undefined);
    setNotice("");
    history.group = undefined;
  }

  function record(next: Draft, group?: string) {
    if (!group || history.group !== group) {
      history.past.push(view);
      if (history.past.length > 20) history.past.shift();
    }
    history.future = [];
    history.group = group;
    setView(next);
    setNotice("");
  }

  // Cloning the whole draft preserves layer and look references within the plan.
  function edit(apply: (next: Draft) => void, group?: string) {
    const next = structuredClone(view);
    try {
      apply(next);
    } catch (error) {
      setNotice((error as Error).message);
      return false;
    }
    if (new Blob([JSON.stringify(next.plan)]).size > 1024 * 1024) {
      setNotice(
        "This change would exceed the 1 MiB map limit. Remove an unused look or simplify the design first.",
      );
      return false;
    }
    record(next, group);
    return true;
  }

  function back(from: Draft[], to: Draft[]) {
    const next = from.pop();
    if (!next) return;
    to.push(view);
    clearSelection();
    setView(next);
  }

  function resize(width: number, height: number) {
    if (!fitsMap(plan, width, height)) {
      setNotice(
        "Clear tiles, tokens and link destinations outside the new size on every look first.",
      );
      return;
    }
    clearSelection();
    edit((d) => Object.assign(d.plan, { width, height }));
  }

  function addLayer() {
    clearSelection();
    edit((d) => {
      d.layer = newLayer("Layer " + (d.plan.layers.length + 1));
      d.look = startingLook(d.layer);
      d.plan.layers.push(d.layer);
    });
  }

  function removeLayer() {
    clearSelection();
    edit((d) => {
      d.plan.layers = d.plan.layers.filter((l) => l !== d.layer);
      for (const l of d.plan.layers)
        for (const v of l.looks)
          for (const [coord, tile] of Object.entries(v.tiles))
            if (tile.object?.destination?.layer === d.layer.id) {
              const [x, y] = coord.split(",").map(Number);
              throw Error(
                "Remove the link from " +
                  l.name +
                  " · " +
                  v.name +
                  " (" +
                  coordinates({ x, y }) +
                  ") first.",
              );
            }
      d.plan.tokens = d.plan.tokens.filter((t) => t.layer !== layer.id);
      d.layer = d.plan.layers[0];
      d.look = startingLook(d.layer);
    });
  }

  function copyLook() {
    clearSelection();
    edit((d) => {
      d.look = {
        ...structuredClone(d.look),
        id: crypto.randomUUID(),
        name: "Look " + (d.layer.looks.length + 1),
      };
      d.layer.looks.push(d.look);
    });
  }

  function removeLook() {
    clearSelection();
    edit((d) => {
      d.layer.looks = d.layer.looks.filter((v) => v !== d.look);
      if (d.layer.active === d.look.id) d.layer.active = d.layer.looks[0].id;
      d.look = startingLook(d.layer);
    });
  }

  function chooseTool(next: Tool) {
    clearSelection();
    setTool(next);
    setShape(next === "Floor" ? "Area" : "Line");
  }

  function mark(from: Point, to = from) {
    if (busy) return;
    setNotice("");
    const at = center(to);
    if (tool === "Link") {
      if (!origin) {
        setOrigin(at);
        setSelected(undefined);
      } else if (
        edit((d) =>
          placeLink(
            d.plan,
            d.layer,
            d.look,
            origin,
            link,
            { layer: destination.id, ...at },
            paired,
          ),
        )
      ) {
        setSelected(origin);
        setOrigin(undefined);
        setNotice(
          link.name +
            " linked to " +
            destination.name +
            " (" +
            coordinates(at) +
            ").",
        );
      }
      return;
    }
    setSelected(at);
    if (tool === "Inspect") return;
    if (tool === "Spawn") {
      edit((d) => placeSpawn(d.plan, { layer: layer.id, ...at }, spawn));
      return;
    }
    edit((d) =>
      paint(
        d.plan,
        d.layer,
        d.look,
        tool === "Floor"
          ? { floor }
          : tool === "Erase"
            ? { erase }
            : { object: tool === "Wall" ? wall : object },
        from,
        to,
        shape,
      ),
    );
  }

  return (
    <fieldset disabled={busy} className="map-editor">
      <div className="map-tools map-editor-head">
        <NameField
          label="Map name"
          value={plan.name}
          fallback="New map"
          change={(name) => edit((d) => (d.plan.name = name), "map")}
        />
        {!initial && (
          <>
            <button
              onClick={() => {
                chooseTool("Inspect");
                record(draft(archiveExample(party)));
              }}
            >
              Use example
            </button>
            <button
              onClick={() => {
                chooseTool("Wall");
                record(draft(blankMap()));
              }}
            >
              Blank map
            </button>
          </>
        )}
        <button onClick={onCancel}>Cancel</button>
        <button className="primary" onClick={() => onSave(plan)}>
          Save map
        </button>
      </div>
      <div className="map-tools map-editor-head">
        <label>
          Layer
          <select
            value={layer.id}
            onChange={(e) => {
              clearSelection();
              setView(
                draft(plan, plan.layers.find((l) => l.id === e.target.value)!),
              );
            }}
          >
            {plan.layers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <button disabled={plan.layers.length >= 8} onClick={addLayer}>
          <Icon name="plus" size={14} />
          Add layer
        </button>
        <Choice
          label="Background"
          value={layer.theme}
          options={mapThemes}
          change={(theme) => edit((d) => (d.layer.theme = theme))}
        />
        <label>
          Look
          <select
            value={look.id}
            onChange={(e) => {
              clearSelection();
              setView(
                draft(
                  plan,
                  layer,
                  layer.looks.find((v) => v.id === e.target.value)!,
                ),
              );
            }}
          >
            {layer.looks.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
                {v.id === layer.active ? " · start" : ""}
              </option>
            ))}
          </select>
        </label>
        <button disabled={layer.looks.length >= 8} onClick={copyLook}>
          <Icon name="layers" size={15} />
          Copy look
        </button>
      </div>
      <details className="map-editor-settings">
        <summary>
          Map settings · {plan.width} × {plan.height} · {plan.feet} ft per tile
          · {plan.sight} ft sight
        </summary>
        <div className="map-tools map-editor-head">
          <NumberField
            label="Columns"
            min={4}
            max={48}
            value={plan.width}
            change={(w) => resize(w, plan.height)}
          />
          <NumberField
            label="Rows"
            min={4}
            max={48}
            value={plan.height}
            change={(h) => resize(plan.width, h)}
          />
          <NumberField
            label="Tile size (ft)"
            min={1}
            max={50}
            value={plan.feet}
            change={(n) => edit((d) => (d.plan.feet = n))}
          />
          <NumberField
            label="Sight (ft)"
            min={5}
            max={500}
            value={plan.sight}
            change={(n) => edit((d) => (d.plan.sight = n))}
          />
        </div>
        <div className="map-tools map-editor-head">
          <NameField
            label="Layer name"
            value={layer.name}
            fallback="Layer"
            change={(name) => edit((d) => (d.layer.name = name), "layer")}
          />
          <button disabled={plan.layers.length === 1} onClick={removeLayer}>
            Remove layer
          </button>
          <NameField
            label="Look name"
            value={look.name}
            fallback="Look"
            change={(name) => edit((d) => (d.look.name = name), "look")}
          />
          <button
            disabled={look.id === layer.active}
            onClick={() => edit((d) => (d.layer.active = look.id))}
          >
            Start with this look
          </button>
          <button disabled={layer.looks.length === 1} onClick={removeLook}>
            Remove look
          </button>
        </div>
        <small>
          Each layer has its own background. Copy a look to paint an illusion or
          alternate layout. All looks on a layer share tokens. Removing a layer
          also removes its tokens.
        </small>
      </details>
      <div className="map-tools map-editor-bar">
        {(Object.keys(toolIcons) as Tool[]).map((t) => (
          <button
            key={t}
            aria-pressed={tool === t}
            onClick={() => chooseTool(t)}
          >
            <Icon name={toolIcons[t]} size={16} />
            {t}
          </button>
        ))}
        <button
          aria-label="Undo"
          title="Undo"
          disabled={!history.past.length}
          onClick={() => back(history.past, history.future)}
        >
          <Icon name="undo" size={17} />
        </button>
        <button
          aria-label="Redo"
          title="Redo"
          disabled={!history.future.length}
          onClick={() => back(history.future, history.past)}
        >
          <Icon name="redo" size={17} />
        </button>
      </div>
      {notice && (
        <small role="status" className="map-editor-message">
          {notice}
        </small>
      )}
      {origin && (
        <div className="map-tools map-editor-message">
          <b>
            Choose a landing on {shown.name} · {shownLook.name}
          </b>
          <button onClick={clearSelection}>Cancel link</button>
        </div>
      )}
      <div className="map-layout">
        <div className="map-editor-board">
          <MapBoard
            width={plan.width}
            height={plan.height}
            feet={plan.feet}
            theme={shown.theme}
            tiles={shownLook.tiles}
            tokens={tokens}
            selected={origin && shown === layer ? origin : selected}
            onPoint={mark}
            onDrag={canDrag ? mark : undefined}
          />
          {tool === "Floor" && (
            <Palette
              theme={layer.theme}
              options={mapFloors}
              value={floor}
              choose={setFloor}
            />
          )}
          {(tool === "Wall" || tool === "Object") && (
            <Palette
              theme={layer.theme}
              options={["wall", ...objects]}
              value={tool === "Wall" ? "wall" : object.kind}
              choose={(kind) => {
                if (kind === "wall") chooseTool("Wall");
                else {
                  if (tool === "Wall") chooseTool("Object");
                  setObject(objectPreset(kind));
                }
              }}
            />
          )}
          {tool === "Link" && !origin && (
            <Palette
              theme={layer.theme}
              options={links}
              value={link.kind}
              choose={(kind) => setLink(objectPreset(kind))}
            />
          )}
        </div>
        <div className="map-panel">
          <b>
            {tool}
            {selected ? " · " + coordinates(selected) : ""}
          </b>
          {canDrag && (
            <>
              <Choice
                label="Drag shape"
                value={shape}
                options={["Line", "Area", "Outline"] as const}
                change={setShape}
              />
              <small>
                Tap one tile or drag{" "}
                {shape === "Outline"
                  ? "between room corners."
                  : shape === "Area"
                    ? "to fill a rectangle."
                    : "to draw a straight line."}
              </small>
            </>
          )}
          {tool === "Floor" && (
            <>
              <Choice
                label="Floor material"
                value={floor}
                options={mapFloors}
                change={setFloor}
              />
              <small>
                Void blocks movement. Add an object to require a special
                crossing on other floors.
              </small>
            </>
          )}
          {tool === "Wall" && <ObjectFields object={wall} change={setWall} />}
          {tool === "Erase" && (
            <Choice
              label="Erase"
              value={erase}
              options={erasers}
              change={setErase}
            />
          )}
          {tool === "Object" && (
            <>
              <Choice
                label="Object type"
                value={object.kind}
                options={objects}
                change={(kind) => setObject(objectPreset(kind))}
              />
              <ObjectFields object={object} change={setObject} />
            </>
          )}
          {tool === "Link" && (
            <>
              <small>
                Pick a starting tile, then a landing tile. Links to other layers
                use their starting look.
              </small>
              <Choice
                label="Link type"
                value={link.kind}
                options={links}
                change={(kind) => setLink(objectPreset(kind))}
              />
              <label>
                Destination layer
                <select
                  value={destination.id}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  {plan.layers.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="row">
                <input
                  type="checkbox"
                  checked={paired}
                  onChange={(e) => setPaired(e.target.checked)}
                />
                Add a return link
              </label>
              <ObjectFields object={link} change={setLink} />
            </>
          )}
          {tool === "Spawn" && (
            <>
              <Choice
                label="Token type"
                options={["Player start", "NPC", "Creature"] as const}
                value={
                  spawn.kind === "player"
                    ? "Player start"
                    : spawn.kind === "npc"
                      ? "NPC"
                      : "Creature"
                }
                change={(name) =>
                  setSpawn({
                    kind:
                      name === "Player start"
                        ? "player"
                        : name === "NPC"
                          ? "npc"
                          : "creature",
                    name,
                    reserve: false,
                  })
                }
              />
              <SpawnFields
                party={party}
                npcs={npcs}
                spawn={spawn}
                change={setSpawn}
              />
              <small>
                {spawn.seat
                  ? "Tap to place or move this player’s start."
                  : "Tap to add a token. Inspect a tile to edit or remove it."}{" "}
                {plan.tokens.length}/100 placed.
              </small>
            </>
          )}
          {tool === "Inspect" && (
            <>
              {!selected ? (
                <small>Choose a tile to edit its object or tokens.</small>
              ) : (
                <small>
                  Floor · {look.tiles[key]?.floor ?? layer.theme + " default"}
                </small>
              )}
              {occupants.map((token) => (
                <div className="map-editor-detail" key={token.id}>
                  <b>
                    {token.kind === "npc"
                      ? "NPC"
                      : token.kind === "player"
                        ? "Player start"
                        : "Creature"}
                  </b>
                  <SpawnFields
                    npcs={npcs}
                    party={party.filter(
                      (p) =>
                        !plan.tokens.some(
                          (t) => t.id !== token.id && t.seat === p.id,
                        ),
                    )}
                    spawn={token}
                    change={(value) =>
                      edit(
                        (d) =>
                          Object.assign(
                            d.plan.tokens.find((t) => t.id === token.id)!,
                            value,
                          ),
                        token.id,
                      )
                    }
                  />
                  <button
                    onClick={() =>
                      edit(
                        (d) =>
                          (d.plan.tokens = d.plan.tokens.filter(
                            (t) => t.id !== token.id,
                          )),
                      )
                    }
                  >
                    Remove token
                  </button>
                </div>
              ))}
              {item && (
                <div className="map-editor-detail">
                  <b>{item.kind}</b>
                  {item.destination && (
                    <small>
                      Leads to{" "}
                      {
                        plan.layers.find(
                          (l) => l.id === item.destination!.layer,
                        )?.name
                      }{" "}
                      ({coordinates(item.destination)}). Edit each end
                      separately.
                    </small>
                  )}
                  <ObjectFields
                    object={item}
                    change={(next) =>
                      edit((d) => (d.look.tiles[key].object = next), item.id)
                    }
                  />
                  <button
                    onClick={() =>
                      edit((d) =>
                        paint(
                          d.plan,
                          d.layer,
                          d.look,
                          { erase: "Object" },
                          selected!,
                          selected!,
                          "Line",
                        ),
                      )
                    }
                  >
                    Remove object
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </fieldset>
  );
}
