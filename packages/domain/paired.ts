import type { State } from "./model.ts";
import { strikes, ammoOptions } from "./strikes.ts";
import { twoHandedMelee } from "./weapon-traits.ts";

export const paired = new Set([
  "Double Slice",
  "Paired Shots",
  "Double Shot",
  "Double Shot (Archer)",
  "Twin Takedown",
  "Twin Feint",
]);
const oneHanded = new Set([
  "Air repeater",
  "Dueling pistol",
  "Flintlock pistol",
  "Pepperbox",
  "Hand crossbow",
  "Double-barreled pistol",
]);
export function pairedOptions(s: State, name: string) {
  const bow = name.startsWith("Double Shot"),
    guns = name === "Paired Shots",
    feint = name === "Twin Feint",
    prey = name === "Twin Takedown";
  const start = Math.min(2, s.turn?.attacks ?? 0);
  const weapons = strikes(s, prey)
    .map((attack, index) => ({ attack, index }))
    .filter(
      ({ attack: a }) =>
        a.weapon &&
        !a.reloadLeft &&
        (!a.capacity || a.shots > 0) &&
        (bow
          ? a.ranged && a.reload === 0 && (!a.capacity || a.shots >= 2)
          : guns
            ? oneHanded.has(a.key)
            : !a.ranged && !twoHandedMelee.has(a.key)),
    );
  const offGuard = feint ? strikes(s, false, { offGuard: true }) : [];
  return weapons.flatMap((first) =>
    weapons.flatMap((other) => {
      if ((first.index === other.index) !== bow) return [];
      const second = feint
        ? { ...other, attack: offGuard[other.index] }
        : other;
      const ammo: string[] = [];
      for (const { attack } of [first, second]) {
        const source = ammoOptions(s, attack.ammo).find(
          ({ item, index }) =>
            item.quantity > Number(ammo[0] === String(index)),
        );
        if (attack.ammo && !source) return [];
        ammo.push(source ? String(source.index) : "");
      }
      return [
        {
          first,
          second,
          ammo,
          offGuard: feint,
          numbers: [start, Math.min(2, start + Number(feint || prey))],
          penalties: [
            bow ? -2 : 0,
            bow || (name === "Double Slice" && !second.attack.agile) ? -2 : 0,
          ],
          once: guns || name === "Double Slice",
        },
      ];
    }),
  );
}
