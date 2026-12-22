import { test } from "node:test";
import assert from "node:assert/strict";
import { conditions } from "../packages/content/play.ts";
import { act } from "../packages/domain/engine.ts";
import type { Op } from "../packages/domain/model.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";
import { Store } from "../packages/storage/store.ts";
import { sorcererExport } from "./imperial-sorcerer.ts";

function apply(label: string): Op[] {
  switch (label) {
    case "Dying":
    case "Unconscious":
      return [{ kind: "damage", amount: 30 }];
    case "Wounded":
      return [
        { kind: "damage", amount: 30 },
        { kind: "heal", amount: 3 },
      ];
    case "Persistent Damage":
      return [{ kind: "persistent", label: "fire", formula: "3" }];
    default:
      return [{ kind: "condition", label, value: 1, seconds: 60 }];
  }
}

for (const label of conditions.keys()) {
  test(
    "Imperial sorcerer can review, undo, replay and restore " + label,
    () => {
      const db = new Store(":memory:", "player");
      try {
        const { state } = readBuild(sorcererExport);
        const ready = act({ ...state, hp: 30 }, [
          { kind: "foundation", data: state.candidate!, reviewed: true },
        ]).state;
        const start = db.create(ready, "");
        const proposal = db.preview(start.id, 1, apply(label), "ui");
        assert.deepEqual(db.view(start.id).state, start.state);
        const saved = db.execute(proposal.id);
        if (label === "Persistent Damage") {
          assert.equal(saved.state.persistent?.[0].label, "fire");
          assert.equal(saved.state.persistent?.[0].formula, "3");
        } else {
          const entry = saved.state.effects.find((x) => x.label === label);
          assert.equal(entry?.value, 1);
          if (!["Dying", "Wounded", "Unconscious"].includes(label))
            assert.equal(entry?.until, ready.time + 60);
        }
        assert.deepEqual(db.replay(start.id), saved.state);
        assert.deepEqual(
          db.reverse(start.id, 2, "undo", "back").state,
          start.state,
        );
        assert.deepEqual(
          db.reverse(start.id, 3, "redo", "forward").state,
          saved.state,
        );
        const copy = db.restore(db.backup(start.id));
        assert.notEqual(copy.id, start.id);
        assert.deepEqual(copy.state, saved.state);
        assert.deepEqual(
          db.reverse(copy.id, copy.revision, "undo", "copy-back").state,
          start.state,
        );
        assert.deepEqual(db.view(start.id).state, saved.state);
      } finally {
        db.close();
      }
    },
  );
}
