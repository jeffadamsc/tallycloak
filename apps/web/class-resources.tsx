import { Kineticist } from "./kineticist.tsx";
import { runesmith } from "../../packages/domain/runic.ts";
import { Runic } from "./runic.tsx";
import { alchemist } from "../../packages/domain/alchemy.ts";
import { Alchemy } from "./alchemy.tsx";
import { useApp } from "./shared.tsx";
import { oracleLimit, curseText } from "../../packages/domain/oracle.ts";
import { swash } from "../../packages/domain/panache.ts";
export function ClassResources() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const max = oracleLimit(s);
  return (
    <>
      {alchemist(s) && <Alchemy />}
      {runesmith(s) && <Runic />}
      <Kineticist />
      {!!max && (
        <div className="resolution">
          <b>
            Cursebound {s.cursebound ?? 0} / {max}
          </b>
          <small>{curseText(s)}</small>
          {s.forestallCurse && <small>Forestall Curse · next action</small>}
          {!!s.cursebound &&
            !s.turn &&
            s.pools
              .filter((p) => p.recovery === "Refocus")
              .slice(0, 1)
              .map((p) => (
                <button
                  key={p.label}
                  onClick={() => run({ kind: "refocus", label: p.label })}
                >
                  Refocus · 10 minutes
                </button>
              ))}
        </div>
      )}
      {swash(s) && s.turn && (
        <div className="resolution">
          <b>
            Panache ·{" "}
            {s.panache === "lasting"
              ? "Until spent"
              : s.panache
                ? "Through turn " + s.panache
                : "None"}
          </b>
          {s.turn.finisher && <small>No further attacks this turn.</small>}
          {s.panache !== "lasting" && (
            <>
              <small>Record an externally resolved bravado check.</small>
              <button
                onClick={() => run({ kind: "panache", grade: "Success" })}
              >
                Success · gain panache
              </button>
              <button
                onClick={() => run({ kind: "panache", grade: "Failure" })}
              >
                Failure · temporary panache
              </button>
            </>
          )}
          {s.panache && (
            <small>Choose a finisher when making an eligible Strike.</small>
          )}
        </div>
      )}
    </>
  );
}
