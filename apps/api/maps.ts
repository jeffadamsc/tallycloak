import { createHash, randomUUID } from "node:crypto";
import { die } from "../../packages/domain/dice.ts";
import { skillCheck, stats } from "../../packages/domain/engine.ts";
import type {
  MapInstance,
  MapMiniature,
  MapMemory,
  MapPlan,
  MapRun,
  MapView,
} from "../../packages/domain/maps.ts";
import { mapMiniatures, miniatureGroups } from "../../packages/domain/maps.ts";
import {
  clearStart,
  directMap,
  mapView,
  playMap,
  reconcileMapChecks,
} from "../../packages/domain/map-play.ts";
import type { Store } from "../../packages/storage/store.ts";
import { AccountError } from "./accounts.ts";
import {
  legacySource,
  migrateDesigns,
  preserve,
  type Recovery,
} from "./map-legacy.ts";
import { playerSeat } from "./participation.ts";
import { mapRequest, validateMap, validateDesign } from "./map-schema.ts";

import {
  migrateLocations,
  readLocation,
  writeLocation,
} from "./map-instances.ts";
import { setupPlacements, readSetup } from "./encounter-maps.ts";
import type { EncounterSetup } from "../../packages/domain/encounter-map.ts";
import { transition, type Review, type Receipt } from "./map-transitions.ts";
export function setupMaps(store: Store) {
  store.db.exec(`
    CREATE TABLE IF NOT EXISTS campaign_maps(
      id TEXT PRIMARY KEY, campaign TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL, name TEXT NOT NULL, plan TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS map_library ON campaign_maps(campaign);
    CREATE TABLE IF NOT EXISTS map_sessions(
      campaign TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL, paused INTEGER NOT NULL, run TEXT);
    CREATE TABLE IF NOT EXISTS map_observations(
      seat TEXT PRIMARY KEY REFERENCES encounter_seats(id) ON DELETE CASCADE,
      campaign TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      nonce TEXT NOT NULL, memory TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS map_miniatures(
      seat TEXT PRIMARY KEY REFERENCES encounter_seats(id) ON DELETE CASCADE,
      suggestion TEXT NOT NULL, art TEXT NOT NULL);
  `);
  migrateLocations(store);
  setupPlacements(store);
  migrateDesigns(store);
}

export type MapDraft = { map?: string; revision: number; plan?: MapPlan };
export type MapLibrary = {
  legacy: Recovery[];
  occurrences: MapInstance["occurrences"];
  locations: Pick<MapInstance, "id" | "name" | "paused" | "revision">[];
  current?: string;
  visit: number;
  maps: { id: string; name: string; revision: number }[];
  party: { id: string; name: string }[];
  revision: number;
  paused: boolean;
  run: MapRun | null;
};
export type PlayerMapState = {
  status?: "waiting" | "unplaced" | "paused";
  view: MapView | null;
  stamp: string;
  roll?: { die: number; total: number };
};

function stale(): never {
  throw new AccountError(409, "Map changed. Refresh before continuing.");
}

// Ignore retired seats even on a read between a selection change and the next GM update.
function retire(run: MapRun, seats: Set<string>) {
  for (const token of run.plan.tokens)
    if (token.seat && !seats.has(token.seat)) {
      delete token.seat;
      delete token.art;
      delete token.suggestedArt;
      delete token.vision;
      delete token.light;
    }
  reconcileMapChecks(run);
}

const heroArt = [
  ...new Set<MapMiniature>([
    "adventurer",
    "mage",
    "healer",
    ...miniatureGroups.Classes,
    ...miniatureGroups.Peoples,
    ...mapMiniatures,
  ]),
];

export function campaignMap(
  store: Store,
  value: unknown,
):
  | MapPlan
  | { plan: MapPlan }
  | Review
  | Receipt
  | EncounterSetup
  | null
  | MapInstance
  | MapLibrary
  | MapDraft
  | PlayerMapState {
  const op = mapRequest.parse(value);
  const { db, owner } = store;
  const { id } = op;
  const apply = (): ReturnType<typeof campaignMap> => {
    const player =
      "actor" in op ? playerSeat(store, id, op.actor).id : undefined;
    if (
      !player &&
      !db.prepare("SELECT 1 FROM campaigns WHERE id=? AND gm=?").get(id, owner)
    )
      throw new AccountError(403, "Only the GM can manage maps.");
    if (op.action === "recoverDraft")
      return preserve(store, id, op.map, op.revision, validateMap(op.plan));
    if (op.action === "inspectLegacy")
      return legacySource(store, id, op.source);
    if (op.action === "readSetup") return readSetup(store, id, op.plan);
    const rows = db
      .prepare(
        `SELECT s.id,m.actor,m.player,a.suggestion,a.art FROM encounter_seats s
      JOIN campaign_members m ON m.id=s.member LEFT JOIN map_miniatures a ON a.seat=s.id
      WHERE m.active=1 AND m.campaign=? ORDER BY m.rowid`,
      )
      .all(id);
    const seats = new Set(rows.map((r) => String(r.id)));
    const focus = db
      .prepare("SELECT * FROM map_focus WHERE campaign=?")
      .get(id);
    let instance = String(focus?.instance ?? "");
    let visit = Number(focus?.visit ?? 0);
    let location = instance ? readLocation(store, id, instance) : undefined;
    let revision = Number(focus?.revision ?? 0);
    let paused = location?.paused ?? false;
    let run: MapRun | null = location?.run ?? null;
    if (run) retire(run, seats);
    const boundBefore = new Set(run?.plan.tokens.map((t) => t.seat));

    // Keep the player's choice with this selection, across location visits.
    // Allocate a different initial picture for each hero as they arrive.
    function dressParty(active: MapRun) {
      const used = new Set(rows.flatMap((r) => [r.art, r.suggestion]));
      for (const token of active.plan.tokens) {
        if (!token.seat) continue;
        const row = rows.find((r) => r.id === token.seat);
        if (!row) continue;
        const suggestion = (row.suggestion ??
          heroArt.find((a) => !used.has(a)) ??
          "adventurer") as MapMiniature;
        const art = (row.art ?? token.art ?? suggestion) as MapMiniature;
        if (!row.art)
          db.prepare(
            "INSERT INTO map_miniatures(seat,suggestion,art) VALUES(?,?,?)",
          ).run(token.seat, suggestion, art);
        used.add(suggestion);
        used.add(art);
        token.suggestedArt = suggestion;
        token.art = art;
      }
    }

    function observe(active: MapRun, seat: string, write: boolean) {
      const row = db
        .prepare(
          "SELECT memory,nonce FROM location_memory WHERE seat=? AND instance=?",
        )
        .get(seat, instance);
      const memory: MapMemory = row ? JSON.parse(String(row.memory)) : {};
      const view = mapView(active, seat, memory);
      // An off-screen change should not even increment a visible revision.
      // Reopening access invalidates requests from an older tab, even
      // when a resume or reassignment restores the exact same scene.
      const renew =
        seat === player ||
        (op.action === "confirmTransition" && !boundBefore.has(seat)) ||
        op.action === "resume" ||
        op.action === "showInstance" ||
        (op.action === "order" &&
          (op.order.action === "assign" || op.order.action === "placePlayer") &&
          op.order.seat === seat);
      const nonce = !row || (write && renew) ? randomUUID() : String(row.nonce);
      if (write) {
        const serialized = JSON.stringify(memory);
        if (renew || serialized !== row?.memory)
          db.prepare(
            `INSERT INTO location_memory(seat,instance,nonce,memory) VALUES(?,?,?,?)
          ON CONFLICT(instance,seat) DO UPDATE SET nonce=excluded.nonce,memory=excluded.memory`,
          ).run(seat, instance, nonce, serialized);
      }
      const stamp = createHash("sha256")
        .update(JSON.stringify([nonce, seat, view]))
        .digest("hex");
      return { view, stamp };
    }
    function persist() {
      if (!run || !location || op.action === "showInstance") visit++;
      if (run) {
        reconcileMapChecks(run);
        dressParty(run);
        if (!instance) instance = randomUUID();
        writeLocation(store, id, {
          id: instance,
          occurrences: location?.occurrences ?? [],
          name: location?.name ?? run.plan.name,
          revision: revision + 1,
          paused,
          run,
        });
      }
      db.prepare(
        `INSERT INTO map_focus VALUES(?,?,?,?) ON CONFLICT(campaign) DO UPDATE SET instance=excluded.instance, visit=excluded.visit, revision=excluded.revision`,
      ).run(id, run ? instance : null, visit, revision + 1);
      if (!run)
        db.prepare("DELETE FROM map_instances WHERE campaign=? AND id=?").run(
          id,
          instance,
        );
      // Capture what each seat can see at every change, including between polls.
      if (run && !paused)
        for (const token of run.plan.tokens)
          if (token.seat) observe(run, token.seat, true);
    }

    if (
      op.action === "previewTransition" ||
      op.action === "confirmTransition"
    ) {
      return transition(store, op, visit, (next) => {
        if (next.id === instance) {
          location = next;
          run = next.run;
          persist();
        } else writeLocation(store, id, next);
      });
    }
    if ("actor" in op) {
      if (
        !player ||
        !run ||
        paused ||
        !run.plan.tokens.some((t) => t.seat === player)
      ) {
        if (op.action === "play") stale();
        return {
          view: null,
          stamp: "",
          status: paused ? "paused" : run ? "unplaced" : "waiting",
        };
      }
      const current = observe(run, player, false);
      if (op.action === "view") return current;
      if (current.stamp !== op.stamp) stale();
      playMap(run, player, op.move, (skill, entered) => {
        const { state } = store.view(op.actor);
        const modifier = (
          skill === "Perception"
            ? stats(state, skill)
            : skillCheck(state, skill)
        )?.total;
        if (modifier == null)
          throw Error("This sheet has no modifier for that check.");
        const face = entered ?? die(20);
        return {
          id: randomUUID(),
          name: store.characterSummary(op.actor).name,
          die: face,
          total: face + modifier,
        };
      });
      if (op.move.action === "miniature") {
        const row = rows.find((r) => r.id === player)!;
        if (row.art) {
          row.art = op.move.art;
          db.prepare("UPDATE map_miniatures SET art=? WHERE seat=?").run(
            op.move.art,
            player,
          );
        }
      }
      persist();
      const next = observe(run, player, false);
      return op.move.action === "check" && next.view?.check?.roll
        ? { ...next, roll: next.view.check.roll }
        : next;
    }

    const party = rows.map((r) => ({
      id: String(r.id),
      name: store.forOwner(String(r.player)).characterSummary(String(r.actor))
        .name,
    }));
    function library(next = revision): MapLibrary {
      const maps = db
        .prepare(
          "SELECT id,name,revision FROM campaign_maps WHERE campaign=? ORDER BY rowid DESC",
        )
        .all(id) as MapLibrary["maps"];
      const locations = db
        .prepare(
          "SELECT id,name,revision,paused FROM map_instances WHERE campaign=? ORDER BY rowid DESC",
        )
        .all(id)
        .map((r) => ({
          id: String(r.id),
          name: String(r.name),
          revision: Number(r.revision),
          paused: !!r.paused,
        }));
      return {
        legacy: db
          .prepare(
            "SELECT id,map,revision,name FROM map_legacy WHERE campaign=? ORDER BY rowid DESC",
          )
          .all(id) as Recovery[],
        maps,
        party,
        revision: next,
        paused,
        run,
        locations,
        occurrences: run ? (location?.occurrences ?? []) : [],
        current: run ? instance : undefined,
        visit,
      };
    }
    function load(
      map: string,
      expected?: number,
    ): MapDraft & { plan: MapPlan } {
      const row = db
        .prepare(
          "SELECT plan,revision FROM campaign_maps WHERE campaign=? AND id=?",
        )
        .get(id, map);
      if (!row || (expected !== undefined && expected !== row.revision))
        stale();
      const plan: MapPlan = JSON.parse(String(row.plan));

      return { map, revision: Number(row.revision), plan };
    }
    if (op.action === "createInstance") {
      const plan = load(op.map, op.revision).plan;
      plan.name = op.name;
      plan.tokens = [];
      const fresh: MapInstance = {
        id: randomUUID(),
        name: op.name,
        occurrences: [],
        revision: 1,
        paused: false,
        run: { plan, checks: [] },
      };
      writeLocation(store, id, fresh);
      return fresh;
    }
    if (op.action === "inspectInstance" || op.action === "showInstance") {
      const choice = readLocation(store, id, op.instance);
      retire(choice.run, seats);
      if (op.action === "inspectInstance") return choice;
      if (op.visit !== visit || choice.revision !== op.revision) stale();
      instance = op.instance;
      location = choice;
      revision = Math.max(revision, choice.revision);
      paused = false;
      run = choice.run;
      if (op.entry) {
        if (!clearStart(run.plan, op.entry))
          throw Error("Choose a clear party entry.");
        for (const p of party) {
          if (run.plan.tokens.some((t) => t.seat === p.id)) continue;
          directMap(run, { action: "placePlayer", seat: p.id, to: op.entry });
          run.plan.tokens.at(-1)!.name = p.name;
        }
      }
      persist();
      return library(revision + 1);
    }
    if (op.action === "library") return library();
    if (op.action === "edit") return load(op.map);
    if (op.action === "save" || op.action === "autosave") {
      const plan = validateDesign(op.plan, op.action === "autosave");
      const map = op.map ?? randomUUID();
      const content = JSON.stringify(plan);
      const creating = op.action === "autosave" ? op.revision === 0 : !op.map;
      if (creating && op.revision !== 0) stale();
      const result = creating
        ? db
            .prepare(
              "INSERT INTO campaign_maps(id,campaign,revision,name,plan) VALUES(?,?,1,?,?) ON CONFLICT(id) DO NOTHING",
            )
            .run(map, id, plan.name, content)
        : db
            .prepare(
              "UPDATE campaign_maps SET plan=?,name=?,revision=revision+1 WHERE campaign=? AND id=? AND revision=?",
            )
            .run(content, plan.name, id, map, op.revision);
      // A response can be lost after commit. Only acknowledge the exact
      // autosave that is already current, without writing a second revision.
      const next = op.revision + 1;
      if (!result.changes) {
        if (op.action !== "autosave") stale();
        if (
          !db
            .prepare(
              "SELECT 1 FROM campaign_maps WHERE campaign=? AND id=? AND revision=? AND plan=?",
            )
            .get(id, map, next, content)
        )
          throw new AccountError(
            409,
            "This map was changed or deleted elsewhere. Save a copy to keep your edits.",
          );
      }
      return op.action === "autosave" ? { map, revision: next } : library();
    }
    if (op.action === "delete") {
      if (
        !db
          .prepare(
            "DELETE FROM campaign_maps WHERE id=? AND campaign=? AND revision=?",
          )
          .run(op.map, id, op.revision).changes
      )
        stale();
      return library();
    }
    if (op.action === "start") {
      if (run) stale();
      run = { plan: load(op.map, op.revision).plan, checks: [] };
    } else {
      if (!run || op.revision !== revision) stale();
      if (op.action === "finish") {
        if (
          db
            .prepare(
              "SELECT 1 FROM encounter_setups WHERE campaign=? AND instance=?",
            )
            .get(id, instance)
        )
          throw Error(
            "This location has saved encounter setups. Pause it or switch locations.",
          );
        paused = false;
        run = null;
      } else if (op.action === "order") {
        const { order } = op;
        if (paused) stale();
        if (
          (order.action === "assign" || order.action === "placePlayer") &&
          order.seat &&
          !seats.has(order.seat)
        )
          stale();
        if ("token" in order) {
          const t = run.plan.tokens.find((t) => t.id === order.token);
          if (t?.guest && order.action === "assign")
            throw Error("Guests do not control player seats.");
          if (
            t?.npc &&
            location?.occurrences.some(
              (o) => o.status === "active" && o.leads.includes(t.npc!),
            ) &&
            order.action !== "place" &&
            order.action !== "senses"
          )
            throw Error("Deploy this participant from their encounter.");
        }
        directMap(run, order);
      } else paused = op.action === "pause";
    }
    if (run)
      for (const t of run.plan.tokens) {
        if (t.seat) t.name = party.find((p) => p.id === t.seat)!.name;
      }
    persist();
    return library(revision + 1);
  };
  // A GM may publish a scene update and change the board in one transaction.
  return db.isTransaction ? apply() : store.write(apply);
}
