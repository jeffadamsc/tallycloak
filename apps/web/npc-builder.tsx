import { ancestries, classes, paths } from "../../packages/content/creation.ts";
import { allowedKeys } from "../../packages/domain/builder.ts";
import type { NpcBuild } from "../../packages/domain/npc-builder.ts";

export function NpcBuildFields({
  build,
  change,
}: {
  build: NpcBuild;
  change: (next: NpcBuild) => void;
}) {
  const choices = paths[build.role];
  const path = build.path ?? choices?.[0] ?? "";
  const keys = allowedKeys(build.role, path);
  return (
    <>
      <div className="gm-fields">
        <label>
          NPC class
          <select
            value={build.role}
            onChange={(e) => {
              const role = e.target.value;
              change({
                ...build,
                role,
                path: undefined,
                key: role === "Ranger" ? "Dex" : undefined,
              });
            }}
          >
            {Object.keys(classes)
              .sort()
              .map((name) => (
                <option key={name}>{name}</option>
              ))}
          </select>
        </label>
        {choices?.length > 0 && (
          <label>
            NPC path · {classes[build.role].sub}
            <select
              value={path}
              onChange={(e) =>
                change({ ...build, path: e.target.value, key: undefined })
              }
            >
              {choices.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        )}
        {build.role === "Cleric" && (
          <label>
            Divine font
            <select
              value={build.font ?? "Heal"}
              onChange={(e) =>
                change({ ...build, font: e.target.value as NpcBuild["font"] })
              }
            >
              <option>Heal</option>
              <option>Harm</option>
            </select>
          </label>
        )}
        <label>
          NPC ancestry
          <select
            value={build.ancestry ?? "Human"}
            onChange={(e) => change({ ...build, ancestry: e.target.value })}
          >
            {Object.keys(ancestries)
              .sort()
              .map((name) => (
                <option key={name}>{name}</option>
              ))}
          </select>
        </label>
        {keys.length > 1 && (
          <label>
            NPC key attribute
            <select
              value={build.key ?? keys[0]}
              onChange={(e) =>
                change({ ...build, key: e.target.value as NpcBuild["key"] })
              }
            >
              {keys.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="wrap">
        <label className="row">
          <input
            type="checkbox"
            checked={!!build.automaticBonus}
            onChange={(e) =>
              change({ ...build, automaticBonus: e.target.checked })
            }
          />
          Automatic Bonus Progression
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={!!build.withoutLevel}
            onChange={(e) =>
              change({ ...build, withoutLevel: e.target.checked })
            }
          />
          Proficiency without Level
        </label>
      </div>
      <small>
        Use the player builder’s recommended choices and class kit for levels
        1–20. Only the GM card is saved. Review feats, gear and spell limits in
        the preview.
        {build.automaticBonus
          ? " Automatic bonuses scale with level."
          : " Add magic equipment and its bonuses separately."}
        {build.withoutLevel &&
          " The benchmark table uses standard proficiency. Set the XP variant in Encounter too."}
      </small>
    </>
  );
}
