// Individual remastered weapon entries. Prices use copper and Bulk uses tenths.
import type { WeaponTraits } from "../domain/weapon-traits.ts";
type Profile = WeaponTraits & {
  id: number;
  label: string;
  price: number;
  bulk: number;
  die: number;
  type: string;
  group: string;
  training: "Simple" | "Martial" | "Advanced";
  traits: string;
  agile?: boolean;
  finesse?: boolean;
  propulsive?: boolean;
  ranged?: boolean;
  thrown?: boolean;
  twoHands?: boolean;
  ancestry?: string;
};
// prettier-ignore
export const coreWeapons:Profile[]=[
  {"id":424,"label":"Blowgun","price":10,"bulk":1,"die":1,"type":"piercing","group":"Dart","training":"Simple","traits":"Agile Nonlethal","agile":true,"nonlethal":true,"range":20,"ranged":true},
  {"id":433,"label":"Bola","price":50,"bulk":1,"die":6,"type":"bludgeoning","group":"Sling","training":"Martial","traits":"Nonlethal Ranged Trip Thrown","nonlethal":true,"range":20,"ranged":true,"thrown":true},
  {"id":368,"label":"Clan Dagger","price":200,"bulk":1,"die":4,"type":"piercing","group":"Knife","training":"Simple","traits":"Uncommon Agile Dwarf Parry Versatile B","agile":true,"versatile":["bludgeoning"],"ancestry":"Dwarf"},
  {"id":405,"label":"Dogslicer","price":10,"bulk":1,"die":6,"type":"slashing","group":"Sword","training":"Martial","traits":"Uncommon Agile Backstabber Finesse Goblin","agile":true,"finesse":true,"backstabber":true,"ancestry":"Goblin"},
  {"id":420,"label":"Dwarven Waraxe","price":300,"bulk":20,"die":8,"type":"slashing","group":"Axe","training":"Advanced","traits":"Uncommon Dwarf Sweep Two-Hand 1d12","sweep":true,"twoHand":12,"ancestry":"Dwarf"},
  {"id":406,"label":"Elven Curve Blade","price":400,"bulk":20,"die":8,"type":"slashing","group":"Sword","training":"Martial","traits":"Uncommon Elf Finesse Forceful","finesse":true,"forceful":true,"twoHands":true,"ancestry":"Elf"},
  {"id":407,"label":"Filcher's Fork","price":100,"bulk":1,"die":4,"type":"piercing","group":"Spear","training":"Martial","traits":"Uncommon Agile Backstabber Deadly d6 Finesse Halfling Thrown 20 ft.","agile":true,"finesse":true,"backstabber":true,"range":20,"deadly":6,"ancestry":"Halfling"},
  {"id":421,"label":"Gnome Flickmace","price":300,"bulk":10,"die":6,"type":"bludgeoning","group":"Flail","training":"Advanced","traits":"Uncommon Gnome Reach Sweep","reach":true,"sweep":true,"ancestry":"Gnome"},
  {"id":408,"label":"Gnome Hooked Hammer","price":200,"bulk":10,"die":6,"type":"bludgeoning","group":"Hammer","training":"Martial","traits":"Uncommon Gnome Trip Two-Hand 1d10 Versatile P","twoHand":10,"versatile":["piercing"],"ancestry":"Gnome"},
  {"id":438,"label":"Halfling Sling Staff","price":500,"bulk":10,"die":10,"type":"bludgeoning","group":"Sling","training":"Martial","traits":"Uncommon Halfling Propulsive","propulsive":true,"range":80,"ranged":true,"ancestry":"Halfling"},
  {"id":409,"label":"Horsechopper","price":90,"bulk":20,"die":8,"type":"slashing","group":"Polearm","training":"Martial","traits":"Uncommon Goblin Reach Trip Versatile P","reach":true,"versatile":["piercing"],"twoHands":true,"ancestry":"Goblin"},
  {"id":415,"label":"Orc Knuckle Dagger","price":70,"bulk":1,"die":6,"type":"piercing","group":"Knife","training":"Martial","traits":"Uncommon Agile Disarm Orc","agile":true,"ancestry":"Orc"},
  {"id":422,"label":"Orc Necksplitter","price":200,"bulk":10,"die":8,"type":"slashing","group":"Axe","training":"Advanced","traits":"Uncommon Forceful Orc Sweep","sweep":true,"forceful":true,"ancestry":"Orc"},
  {"id":423,"label":"Sawtooth Saber","price":500,"bulk":1,"die":6,"type":"slashing","group":"Sword","training":"Advanced","traits":"Uncommon Agile Finesse Twin","agile":true,"finesse":true},
  {"id":395,"label":"Shield Bash","price":0,"bulk":0,"die":4,"type":"bludgeoning","group":"Shield","training":"Martial","traits":""},
  {"id":396,"label":"Shield Boss","price":50,"bulk":0,"die":6,"type":"bludgeoning","group":"Shield","training":"Martial","traits":"Attached to Shield"},
  {"id":397,"label":"Shield Spikes","price":50,"bulk":0,"die":6,"type":"piercing","group":"Shield","training":"Martial","traits":"Attached to Shield"},
  {"id":417,"label":"Spiked Chain","price":300,"bulk":10,"die":8,"type":"slashing","group":"Flail","training":"Martial","traits":"Uncommon Disarm Finesse Trip","finesse":true,"twoHands":true},
  {"id":410,"label":"Kama","price":100,"bulk":1,"die":6,"type":"slashing","group":"Knife","training":"Martial","traits":"Uncommon Agile Monk Trip","agile":true,"ancestry":"Monk"},
  {"id":412,"label":"Khakkhara","price":200,"bulk":10,"die":6,"type":"bludgeoning","group":"Club","training":"Martial","traits":"Uncommon Monk Shove Two-Hand d10 Versatile P","twoHand":10,"versatile":["piercing"],"ancestry":"Monk"},
  {"id":414,"label":"Nunchaku","price":20,"bulk":1,"die":6,"type":"bludgeoning","group":"Club","training":"Martial","traits":"Uncommon Backswing Disarm Finesse Monk","finesse":true,"backswing":true,"ancestry":"Monk"},
  {"id":416,"label":"Sai","price":60,"bulk":1,"die":4,"type":"piercing","group":"Knife","training":"Martial","traits":"Uncommon Agile Disarm Finesse Monk Versatile B","agile":true,"finesse":true,"versatile":["bludgeoning"],"ancestry":"Monk"},
  {"id":439,"label":"Shuriken","price":1,"bulk":0,"die":4,"type":"piercing","group":"Dart","training":"Martial","traits":"Uncommon Agile Monk Thrown","agile":true,"range":20,"ranged":true,"thrown":true,"ancestry":"Monk"},
  {"id":418,"label":"Temple Sword","price":200,"bulk":10,"die":8,"type":"slashing","group":"Sword","training":"Martial","traits":"Uncommon Monk Trip","ancestry":"Monk"},
  {"id":419,"label":"Wakizashi","price":100,"bulk":1,"die":4,"type":"slashing","group":"Sword","training":"Martial","traits":"Uncommon Agile Deadly d8 Finesse Versatile P","agile":true,"finesse":true,"deadly":8,"versatile":["piercing"]},
  {"id":467,"label":"Adze","price":100,"bulk":20,"die":10,"type":"slashing","group":"Axe","training":"Martial","traits":"Forceful Sweep Tripkee","sweep":true,"forceful":true,"twoHands":true,"ancestry":"Tripkee"},
  {"id":468,"label":"Breaching Pike","price":800,"bulk":10,"die":6,"type":"piercing","group":"Spear","training":"Martial","traits":"Uncommon Hobgoblin Razing Reach","reach":true,"ancestry":"Hobgoblin"},
  {"id":469,"label":"Capturing Spetum","price":900,"bulk":20,"die":10,"type":"piercing","group":"Polearm","training":"Advanced","traits":"Uncommon Hampering Hobgoblin Reach Trip","reach":true,"twoHands":true,"ancestry":"Hobgoblin"},
  {"id":470,"label":"Claw Blade","price":200,"bulk":1,"die":4,"type":"slashing","group":"Knife","training":"Martial","traits":"Uncommon Agile Catfolk Deadly d8 Disarm Finesse Versatile P","agile":true,"finesse":true,"deadly":8,"versatile":["piercing"],"ancestry":"Catfolk"},
  {"id":471,"label":"Cruuk","price":40,"bulk":1,"die":6,"type":"bludgeoning","group":"Club","training":"Martial","traits":"Shove thrown 30 ft. Tripkee","range":30,"ancestry":"Tripkee"},
  {"id":473,"label":"Fangwire","price":400,"bulk":1,"die":4,"type":"slashing","group":"Brawling","training":"Martial","traits":"Uncommon Agile Backstabber Deadly d8 Finesse Grapple Kobold","agile":true,"finesse":true,"backstabber":true,"deadly":8,"ancestry":"Kobold"},
  {"id":474,"label":"Flying Talon","price":600,"bulk":10,"die":4,"type":"piercing","group":"Flail","training":"Advanced","traits":"Uncommon Agile Finesse Kobold Ranged Trip Tethered Thrown 10 ft. Trip","agile":true,"finesse":true,"range":10,"ancestry":"Kobold"},
  {"id":475,"label":"Hand Adze","price":50,"bulk":1,"die":4,"type":"slashing","group":"Axe","training":"Martial","traits":"Agile Finesse Sweep Thrown 10 ft. Tripkee","agile":true,"finesse":true,"sweep":true,"range":10,"ancestry":"Tripkee"},
  {"id":476,"label":"Khopesh","price":200,"bulk":10,"die":8,"type":"slashing","group":"Sword","training":"Martial","traits":"Uncommon Trip"},
  {"id":477,"label":"Mambele","price":60,"bulk":10,"die":6,"type":"slashing","group":"Axe","training":"Martial","traits":"Uncommon Deadly d8 Disarm Thrown 20 ft.","range":20,"deadly":8},
  {"id":478,"label":"Spirit Thresher","price":200,"bulk":20,"die":12,"type":"bludgeoning","group":"Flail","training":"Advanced","traits":"Uncommon Kholo Sweep Versatile S","sweep":true,"versatile":["slashing"],"twoHands":true,"ancestry":"Kholo"},
  {"id":480,"label":"Thunder Sling","price":500,"bulk":1,"die":6,"type":"piercing","group":"Sling","training":"Martial","traits":"Uncommon Agile Propulsive Tengu","agile":true,"propulsive":true,"range":50,"ranged":true,"ancestry":"Tengu"},
  {"id":481,"label":"Tricky Pick","price":1000,"bulk":10,"die":6,"type":"piercing","group":"Pick","training":"Advanced","traits":"Uncommon Backstabber Fatal d10 Kobold Modular (B, P, or S)","backstabber":true,"fatal":10,"versatile":["bludgeoning","slashing"],"ancestry":"Kobold"},
  {"id":482,"label":"Whip Claw","price":500,"bulk":10,"die":6,"type":"slashing","group":"Flail","training":"Advanced","traits":"Uncommon Catfolk Finesse Hampering Reach","finesse":true,"reach":true,"twoHands":true,"ancestry":"Catfolk"},
  {"id":472,"label":"Daikyu","price":800,"bulk":20,"die":8,"type":"piercing","group":"Bow","training":"Advanced","traits":"Uncommon Forceful Propulsive","propulsive":true,"forceful":true,"range":80,"ranged":true},
  {"id":479,"label":"Tengu Gale Blade","price":400,"bulk":1,"die":6,"type":"slashing","group":"Sword","training":"Martial","traits":"Uncommon Agile Disarm Finesse Tengu","agile":true,"finesse":true,"ancestry":"Tengu"},
];
export const weaponProfile = new Map(coreWeapons.map((x) => [x.label, x]));
