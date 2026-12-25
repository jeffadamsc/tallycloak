import { useEffect, useRef, useState } from "react";
import type { MapToken } from "../../packages/domain/maps.ts";
import { npcArt, type Npc } from "../../packages/domain/npcs.ts";
import type { Spawn } from "./map-editor-tools.ts";
import { Icon } from "./icons.tsx";
import { miniatureArt } from "./map-miniature.tsx";
import { MiniaturePicker } from "./miniature-picker.tsx";
import { NpcLibrary } from "./npcs.tsx";
import "./map-npcs.css";

export type MapNpcs = {
  cards: Npc[];
  partyLevel: number;
  create: (card: Npc) => Promise<Npc>;
};

function CreateNpc({
  npcs,
  close,
  assign,
}: {
  npcs: MapNpcs;
  close: () => void;
  assign: (card: Npc) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, saving] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  async function create(card: Npc) {
    if (busy) return;
    saving(true);
    fail("");
    try {
      const created = await npcs.create(card);
      assign(created);
      close();
    } catch (e) {
      fail((e as Error).message);
      saving(false);
    }
  }
  return (
    <dialog
      className="map-create-npc"
      ref={ref}
      aria-labelledby="map-create-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="modalhead">
        <div className="grow">
          <h2 id="map-create-title">New campaign NPC</h2>
          <small>Save to the NPC library and select for this token.</small>
        </div>
        <button type="button" disabled={busy} onClick={close}>
          Back to map
        </button>
      </div>
      <fieldset className="gm-console" disabled={busy}>
        <NpcLibrary
          npcs={npcs.cards}
          partyLevel={npcs.partyLevel}
          create={create}
        />
      </fieldset>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </dialog>
  );
}

export function MapNpcFields({
  npcs,
  tokens,
  spawn,
  change,
}: {
  npcs: MapNpcs;
  tokens: MapToken[];
  spawn: Spawn;
  change: (spawn: Spawn) => void;
}) {
  const [creating, show] = useState(false);
  const placed = new Set(tokens.map((t) => t.npc));
  const available = npcs.cards.some((n) => !placed.has(n.id));
  const card = npcs.cards.find((n) => n.id === spawn.npc);
  const missing = spawn.npc && !card;
  function assign(card?: Npc) {
    change({
      ...spawn,
      npc: card?.id,
      ...(card && { name: card.name.slice(0, 80), art: npcArt(card) }),
    });
  }
  return (
    <>
      <label>
        Campaign NPC
        <select
          value={spawn.npc ?? ""}
          disabled={!spawn.npc && !available}
          onChange={(e) =>
            assign(npcs.cards.find((n) => n.id === e.target.value))
          }
        >
          <option value="">Map token only</option>
          {missing && <option value={spawn.npc}>Card unavailable</option>}
          {npcs.cards.map(
            (n, i) =>
              (n.id === spawn.npc || !placed.has(n.id)) && (
                <option key={n.id} value={n.id}>
                  {i + 1}. {n.name} · Level {n.level} {n.role}
                </option>
              ),
          )}
        </select>
      </label>
      {!available && (
        <small>
          {!npcs.cards.length
            ? "No NPCs in this campaign yet."
            : "All campaign NPCs are assigned on this map."}
        </small>
      )}
      <button
        className="link map-npc-link"
        type="button"
        onClick={() => show(true)}
      >
        <Icon name="plus" size={16} /> Create NPC
      </button>
      {creating && (
        <CreateNpc npcs={npcs} close={() => show(false)} assign={assign} />
      )}
      <MiniaturePicker
        label="Token art"
        art={miniatureArt(spawn)}
        suggestion={
          card ? npcArt(card) : miniatureArt({ ...spawn, art: undefined })
        }
        choose={(art) =>
          change({ ...spawn, art: art ?? (card && npcArt(card)) })
        }
      />
      <small>Players in sight see the token name and art.</small>
    </>
  );
}
