import { coreWeapons } from "../content/core-weapons.ts";
// Mechanical options are keyed by catalog identity so renaming gear doesn't change a Strike.
export type WeaponTraits = {
  range?: number;
  volley?: number;
  deadly?: number;
  fatal?: number;
  fatalAim?: number;
  twoHand?: number;
  versatile?: string[];
  capacity?: number;
  kickback?: boolean;
  scatter?: number;
  concussive?: boolean;
  backstabber?: boolean;
  sweep?: boolean;
  forceful?: boolean;
  backswing?: boolean;
  nonlethal?: boolean;
  jousting?: boolean;
  reach?: boolean;
};
const P = ["piercing"],
  S = ["slashing"];
const pistol = { concussive: true, fatal: 8 };
export const traits: Record<string, WeaponTraits> = {
  ...Object.fromEntries(coreWeapons.map((x) => [x.label, x])),
  Talons: { versatile: P },
  "Surki claw": { versatile: ["bludgeoning"] },
  Seedpod: { range: 30 },
  Fist: { nonlethal: true },
  "Crane wing": { nonlethal: true },
  "Cobra fang": { deadly: 10 },
  "Dragon tail": { nonlethal: true, backswing: true },
  "Wolf jaw": { nonlethal: true, backstabber: true },
  "Tiger claw": { nonlethal: true },
  "Lashing branch": { nonlethal: true },
  Sap: { nonlethal: true },
  Whip: { nonlethal: true, reach: true },
  Club: { range: 10 },
  Dagger: { range: 10, versatile: S },
  Hatchet: { range: 10, sweep: true },
  Spear: { range: 20 },
  "Light hammer": { range: 20 },
  Trident: { range: 20 },
  Starknife: { range: 20, deadly: 6, versatile: S },
  Javelin: { range: 30 },
  Dart: { range: 20 },
  "Main-gauche": { versatile: S },
  Shortsword: { versatile: S },
  Halberd: { reach: true, versatile: S },
  Morningstar: { versatile: P },
  Longsword: { versatile: P },
  Greatsword: { versatile: P },
  "Bastard sword": { twoHand: 12 },
  Staff: { twoHand: 8 },
  Katana: { deadly: 8, twoHand: 10, versatile: P },
  Lance: { deadly: 8, jousting: true, reach: true },
  "Bo staff": { reach: true },
  Longspear: { reach: true },
  Ranseur: { reach: true },
  Guisarme: { reach: true },
  Greatclub: { backswing: true },
  "Battle axe": { sweep: true },
  Greataxe: { sweep: true },
  Flail: { sweep: true },
  "War flail": { sweep: true },
  Scimitar: { sweep: true, forceful: true },
  Falchion: { sweep: true, forceful: true },
  Glaive: { deadly: 8, forceful: true, reach: true },
  Katar: { deadly: 6 },
  Rapier: { deadly: 8 },
  Scythe: { deadly: 10 },
  "Light pick": { fatal: 8 },
  Pick: { fatal: 10 },
  Greatpick: { fatal: 12 },
  Longbow: { range: 100, volley: 30, deadly: 10 },
  "Composite longbow": { range: 100, volley: 30, deadly: 10 },
  Shortbow: { range: 60, deadly: 10 },
  "Composite shortbow": { range: 60, deadly: 10 },
  Sling: { range: 50 },
  Arbalest: { range: 110, backstabber: true },
  Crossbow: { range: 120 },
  "Heavy crossbow": { range: 120 },
  "Hand crossbow": { range: 60 },
  "Air repeater": { range: 30, capacity: 6 },
  "Double-barreled pistol": { ...pistol, range: 30, capacity: 2 },
  Pepperbox: { ...pistol, range: 60, capacity: 3 },
  "Flintlock pistol": { ...pistol, range: 40 },
  "Dueling pistol": { concussive: true, fatal: 10, range: 60 },
  "Flintlock musket": { concussive: true, fatal: 10, range: 70 },
  Arquebus: { concussive: true, fatal: 12, kickback: true, range: 150 },
  "Harmona gun": { kickback: true, range: 150 },
  Jezail: { concussive: true, fatalAim: 12, range: 90 },
  Blunderbuss: { concussive: true, scatter: 10, range: 40 },
  "Hand cannon": { range: 30, versatile: ["bludgeoning", "slashing"] },
};
export const twoHandedMelee = new Set([
  ...coreWeapons.filter((x) => x.twoHands).map((x) => x.label),
  "Greatsword",
  "Greatpick",
  "Bo staff",
  "Greatclub",
  "War flail",
  "Longspear",
  "Lance",
  "Greataxe",
  "Falchion",
  "Glaive",
  "Halberd",
  "Ranseur",
  "Guisarme",
  "Scythe",
  "Maul",
]);
// Choose the applicable Player Core 2 attack for the animal selected at creation.
export const animalAttacks = new Map<string, { type: string; agile?: boolean }>(
  [
    ["Ape fist", { type: "bludgeoning" }],
    ["Jaws", { type: "piercing" }],
    ["Claws", { type: "slashing", agile: true }],
    ["Horn", { type: "piercing" }],
    ["Antler", { type: "piercing" }],
    ["Frog jaws", { type: "bludgeoning" }],
    ["Tongue", { type: "bludgeoning", agile: true }],
    ["Fangs", { type: "piercing" }],
  ],
);
export type StrikeOptions = {
  finisher?: string;
  animal?: string;
  breath?: string;
  stratagem?: boolean;
  mightyRage?: boolean;
  witnessedSpell?: boolean;
  distance?: number;
  surface?: boolean;
  thrown?: boolean;
  both?: boolean;
  twoHands?: boolean;
  alternate?: string;
  supported?: boolean;
  offGuard?: boolean;
  suppressPrecision?: boolean;
  switchLethality?: boolean;
  sweep?: boolean;
  backswing?: boolean;
  priorAttacks?: number;
  mountedGrip?: boolean;
  joust?: boolean;
  vicious?: boolean;
};
export function rangerPrecision(level: number, hit: number) {
  if (hit === 1) return level >= 19 ? 3 : level >= 11 ? 2 : 1;
  if (hit === 2 && level >= 17) return level >= 19 ? 2 : 1;
  return hit === 3 && level >= 19 ? 1 : 0;
}
