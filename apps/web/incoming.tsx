import { curseValue, receivedHealing } from "../../packages/domain/oracle.ts";
import { spellModes } from "../../packages/content/spell-guides.ts";
import { useSpellResolution } from "./spell-resolutions.tsx";
import { greaseTarget } from "../../packages/domain/grip.ts";
import { checkInfo } from "../../packages/domain/play.ts";
import { KeepHeld, heldChoices } from "./grip.tsx";
import {
  maneuvers,
  maneuverGuide,
  maneuverNamed,
  maneuverResult,
} from "../../packages/content/maneuvers.ts";
import {
  itemSaves,
  itemRules,
  incomingSupply,
} from "../../packages/content/consumable-effects.ts";
import { spellResistance } from "../../packages/domain/instinct.ts";
import { spellResult } from "../../packages/content/degree-effects.ts";
import { useRecipient, useCataclysm } from "./spell-effects.tsx";
import {
  mirrorAttack,
  cataclysmTypes,
  outcomeDamage,
} from "../../packages/domain/spell-effects.ts";
import {
  snares,
  snareGuide,
  snareBleed,
} from "../../packages/content/snares.ts";
import { traps, hazardGuide } from "../../packages/content/gm-core.ts";
import { damageProfile } from "../../packages/domain/spell-defense.ts";
import {
  persistentChoice,
  persistentText,
} from "../../packages/domain/persistent.ts";
import { spellPersistent } from "../../packages/content/spell-guides.ts";
import {
  criticalHitImmune,
  effectTraits,
  splitFormula,
  type Part,
  damageParts,
  physical,
} from "../../packages/domain/damage.ts";
import {
  bombNames,
  thrownGuide,
  bombOutcome,
} from "../../packages/domain/bombs.ts";
import { MoreDamage, DamageBreakdown } from "./damage-parts.tsx";
import { heldShield, durability } from "../../packages/domain/durability.ts";
import { hazards } from "../../packages/domain/environment.ts";
import { Environment } from "./environment.tsx";
import { currentMaxHP, hpAfterDamage } from "../../packages/domain/health.ts";
import { Select, SuggestInput } from "./dropdown.tsx";
import { useState } from "react";
import { conditionTitle, durationText } from "../../packages/content/play.ts";
import { readPersistent } from "./persistent.tsx";
import {
  confusionRecovery,
  repeatTiming,
} from "../../packages/domain/repeat-saves.ts";
import {
  ConditionFields,
  readCondition,
  StunTiming,
} from "./condition-fields.tsx";
import { bySpellName, spellList } from "../../packages/content/spells.ts";
import {
  saves,
  spellGuide,
  type Defense,
  type SpellGuide,
} from "../../packages/content/guidance.ts";
import { degreeFromTotal, type Degree } from "../../packages/domain/dice.ts";
import { effectInfo, stats } from "../../packages/domain/engine.ts";
import {
  actionList,
  maneuverDefense,
  shieldHardness,
  incomingCheck,
  reflexArmorOptions,
  mitigation,
  resolveSave,
  saveBenefit,
  hasBravery,
  saveBenefitHint,
  selfEffect,
} from "../../packages/domain/play.ts";
import {
  active,
  unavailable,
  extraReactions,
} from "../../packages/domain/turn.ts";
import { modifierText, type Op } from "../../packages/domain/model.ts";
import { D20, ResultChoice, SpellVariant, useD20, useDice } from "./rolls.tsx";
import { Footer, useApp } from "./shared.tsx";

import {
  afflictionGuides,
  guideNamed,
} from "../../packages/content/affliction-guides.ts";
import { stingVenom, stageChange } from "../../packages/domain/afflictions.ts";
import { Affliction } from "./affliction.tsx";
export function Incoming({ initial = "" }: { initial?: string }) {
  const {
    open,
    v: { state: s },
  } = useApp();
  const [name, setName] = useState(initial);
  const spell = bySpellName.get(name.trim().toLowerCase());
  const profile = guideNamed(name);
  const min = spell?.minimum || spell?.rank || 1;
  const [rank, setRank] = useState(min);
  const [actions, setActions] = useState(2);
  const [custom, setCustom] = useState(false);
  const [selection, setVariant] = useState<string>();
  const scores = s.progress?.attributes;
  const highest =
    scores &&
    Object.entries(scores)
      .filter(([, v]) => v === Math.max(...Object.values(scores)))
      .map(
        ([k]) =>
          ({
            Str: "Strength",
            Dex: "Dexterity",
            Con: "Constitution",
            Int: "Intelligence",
            Wis: "Wisdom",
            Cha: "Charisma",
          })[k]!,
      );
  const hex = name.trim().toLowerCase() === "jealous hex" ? highest : undefined;
  const inverted =
    active(s, "Undeath's Blessing") &&
    ["harm", "heal"].includes(name.trim().toLowerCase());
  const variant =
    (selection &&
    spellModes(name.trim().toLowerCase(), rank, true)?.includes(selection) ===
      false
      ? undefined
      : selection) ??
    hex?.[0] ??
    (curseValue(s, "Bones") && name.trim().toLowerCase() === "heal"
      ? "Undead target"
      : curseValue(s, "Bones") && name.trim().toLowerCase() === "harm"
        ? "Living target"
        : inverted
          ? "Undead target"
          : undefined);
  const supply = incomingSupply(name);
  const trap = hazardGuide(name) ?? snareGuide(name) ?? supply;
  const maneuver = maneuverNamed(name);
  const guide = custom
    ? undefined
    : maneuver
      ? maneuverGuide(maneuver)
      : (trap ?? spellGuide(name, rank, actions, variant));
  const weapon =
    !!thrownGuide(name) || name.trim().toLowerCase() === "weapon attack";
  const hazard = hazards.find(
    (h) => h.toLowerCase() === name.trim().toLowerCase(),
  );
  function select(value: string) {
    setName(value);
    setVariant(undefined);
    const selected = bySpellName.get(value.trim().toLowerCase());
    setRank(selected?.minimum || selected?.rank || 1);
    if (
      !value.trim() ||
      selected ||
      maneuverNamed(value) ||
      hazardGuide(value) ||
      snareGuide(value) ||
      incomingSupply(value) ||
      spellGuide(value, 1) ||
      thrownGuide(value) ||
      value.trim().toLowerCase() === "weapon attack"
    )
      setCustom(false);
    setActions(2);
  }
  return (
    <>
      <div className="incomingsearch">
        <label className="grow">
          Spell or effect
          <SuggestInput
            choices={[
              ...spellList.map((x) => x.label),
              ...maneuvers,
              ...hazards,
              ...traps.keys(),
              ...snares.keys(),
              ...itemSaves.keys(),
              ...[...afflictionGuides.values()].map((g) => g.name),
              ...bombNames,
              "Weapon attack",
            ]}
            value={name}
            placeholder="Spell, hazard or other effect"
            maxLength={120}
            onValue={select}
          />
        </label>
        {spell && !custom && min < 10 && (
          <label>
            Rank
            <Select value={rank} onChange={(e) => setRank(+e.target.value)}>
              {Array.from({ length: 11 - min }, (_, i) => (
                <option key={i}>{i + min}</option>
              ))}
            </Select>
          </label>
        )}
        {guide?.variable && (
          <label>
            Actions
            <Select
              value={actions}
              onChange={(e) => setActions(+e.target.value)}
            >
              {guide.variable.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </Select>
          </label>
        )}
      </div>
      {hex && <small>Highest attribute · {hex.join(" or ")}</small>}
      {guide && !trap && hex?.length !== 1 && (
        <SpellVariant
          choices={hex ?? spellModes(name.trim().toLowerCase(), rank, true)}
          rank={rank}
          name={name}
          value={variant}
          change={setVariant}
        />
      )}
      {profile ? (
        <Affliction key={profile.id} label={profile.name} />
      ) : hazard ? (
        <Environment key={hazard} name={hazard} />
      ) : guide || weapon || custom ? (
        <Resolve
          key={custom ? "custom" : [name, rank, actions, variant].join("/")}
          name={
            maneuver ||
            spell?.label ||
            supply?.name ||
            [...snares.keys()].find(
              (x) => x.toLowerCase() === name.trim().toLowerCase(),
            ) ||
            name.trim() ||
            "Custom effect"
          }
          variant={variant}
          guide={guide}
          weapon={weapon || trap?.defense === "AC"}
          trap={trap}
          rank={rank}
        />
      ) : (
        <>
          <small>
            {name.trim()
              ? "Choose a matching spell above, or use the GM’s instructions for a custom effect."
              : "Search a spell, maneuver or hazard by name, or enter Fall, Falling object or Environmental damage."}
          </small>
          <div className="wrap">
            <button type="button" onClick={() => select("Weapon attack")}>
              Weapon attack
            </button>
            <button type="button" onClick={() => setCustom(true)}>
              Custom effect
            </button>
            <button type="button" onClick={() => open("Affliction")}>
              Poison, disease or curse
            </button>
          </div>
        </>
      )}
    </>
  );
}

function Resolve({
  name,
  variant,
  guide,
  trap,
  weapon,
  rank,
}: {
  name: string;
  variant?: string;
  guide?: SpellGuide;
  trap?: ReturnType<typeof hazardGuide>;
  weapon: boolean;
  rank: number;
}) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const p = damageProfile(s);
  const maneuver = guide?.maneuver;
  const isSpell = !!guide && !trap && !maneuverNamed(name);
  const disarm = maneuver === "Disarm";
  const targets = disarm ? heldChoices(s) : [];
  const [targetIndex, chooseItem] = useState(targets[0]?.index ?? -1);
  const selectedItem = targets.find((t) => t.index === targetIndex);
  const held = selectedItem?.item;
  const [included, includeBonus] = useState(false);
  const weakened = held?.grip === "loose";
  const subject = itemSaves.has(name)
    ? "Item"
    : snares.has(name)
      ? "Snare"
      : "Hazard";
  const recipient = useRecipient(s, isSpell ? name : "", rank, variant);
  const spellKey = isSpell ? name.toLowerCase() : "";
  const resolution = useSpellResolution(
    s,
    guide?.event ? "" : spellKey,
    rank,
    variant,
    true,
    guide?.actions ?? 2,
  );
  const cataclysm = spellKey === "cataclysm";
  const overLevel =
    spellKey === "massacre" &&
    variant !== "Backlash" &&
    s.build.level > (rank >= 10 ? 19 : 17);
  const bomb = weapon ? thrownGuide(name) : undefined;
  const holy = bomb?.type === "spirit";
  const requiredTrait = bomb?.label === "Unholy Water" ? "holy" : "unholy";
  const [unholy, markUnholy] = useState(false);
  const [missSplash, toggleSplash] = useState(false);
  const [splashEntry, enterSplash] = useState("");
  const [manualDefense, choose] = useState<Defense>("None");
  const grease = spellKey === "grease";
  const greasing = grease && variant === "Item";
  const objects = greasing
    ? s.items.flatMap((item, index) =>
        greaseTarget(item) ? [{ item, index }] : [],
      )
    : [];
  const [object, pickObject] = useState(objects[0]?.index ?? -1);
  const usage =
    greasing && object >= 0 ? greaseTarget(s.items[object]) : undefined;
  const [greaseDC, setGreaseDC] = useState("");
  const [acro, chooseAcro] = useState(false);
  const defense =
    usage === "pickup" || usage === "worn"
      ? "None"
      : (guide?.defense ?? (weapon ? "AC" : manualDefense));
  const skillDefense = grease && acro && defense === "Reflex";
  const [isBasic, toggle] = useState(false);
  const basic = guide ? guide.basic : isBasic;
  const [traits, setTraits] = useState(
    guide?.traits ??
      (holy
        ? "divine, holy, splash, thrown"
        : bomb
          ? "alchemical, bomb, splash, thrown"
          : ""),
  );
  const sting = spellKey === "spider sting";
  const mixed = sting
    ? splitFormula("piercing+poison", "1d4+1d4")
    : splitFormula(guide?.type, guide?.damage);
  const [type, setType] = useState(
    bomb?.type ??
      mixed?.[0].type ??
      guide?.type ??
      (spellKey === "disintegrate" ? "untyped" : ""),
  );
  const otherDice = useDice(mixed?.[1]?.formula);
  const [otherAmount, setOtherAmount] = useState("");
  const otherTotal = otherAmount === "" ? otherDice.value?.total : +otherAmount;
  const [ongoing, setOngoing] = useState<boolean>();
  const [reaction, react] = useState("");
  const [applyBenefit, allow] = useState(true);
  const [attack, setAttack] = useState<Degree>();
  const [total, setTotal] = useState("");
  const [natural, setNatural] = useState(0);
  const [amount, setAmount] = useState("");
  const [block, setBlock] = useState("");
  const [ignore, setIgnore] = useState(false);
  const [manual, setManual] = useState(false);
  const [scaledFor, setScaledFor] = useState<Degree>();
  const [extraDamage, addDamage] = useState(false);
  const healing = !!guide?.healing;

  const armorOptions =
    !skillDefense && defense === "Reflex" ? reflexArmorOptions(s) : [];
  const [chosenArmor, setChosenArmor] = useState<string>();
  const armorSave = armorOptions.find(
    (option) =>
      option.name ===
      (chosenArmor ?? (guide?.damage || basic ? "Bulwark" : "")),
  )?.name;
  const info = skillDefense
    ? checkInfo(s, "Acrobatics")
    : incomingCheck(s, defense, traits, reaction, isSpell, armorSave);
  const lash =
    spellKey === "commanding lash" &&
    (active(s, "Frightened") || active(s, "Stupefied") || s.persistent?.length);
  if (lash && info.total !== null) {
    info.total -= 2;
    info.explanation += " · Commanding Lash −2 circumstance";
  }
  const roll = useD20(
    info.total,
    String(trap?.dc ?? ""),
    skillDefense ? "Acrobatics" : defense,
  );
  const save = defense !== "AC" && defense !== "None";
  const medallion =
    defense === "Will" &&
    /\bfear\b/i.test(traits) &&
    active(s, "Iron Medallion")?.value === 2;
  const bonus = skillDefense
    ? undefined
    : saveBenefit(s, defense, traits, armorSave);
  const incapacitation =
    save &&
    s.build.edition === "Remaster" &&
    !!guide &&
    /\bincapacitation\b/i.test(traits) &&
    s.build.level > (trap?.level ?? rank * 2);
  const [parts, setParts] = useState<Part[]>([]);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const ragingResistance = isSpell ? spellResistance(s) : 0;
  const [chosenTradition, chooseTradition] = useState(false);
  const tagsForDamage = effectTraits(
    traits +
      (isSpell ? ", spells" : "") +
      (chosenTradition && ragingResistance ? ", chosen tradition" : ""),
    [
      { type },
      ...parts,
      ...(mixed?.slice(1) ?? []),
      ...(cataclysm ? cataclysmTypes.map((type) => ({ type })) : []),
    ],
  );
  const otherImmune =
    mixed?.[1] && mitigation(s, mixed[1].type, tagsForDamage).immune;
  const immuneVenom = sting && !!otherImmune;
  const suggested = mitigation(s, type, tagsForDamage);
  const traitImmune = mitigation(s, "", tagsForDamage).immune;
  const [resist, setResist] = useState<string>();
  const [weak, setWeak] = useState<string>();
  const [immuneChoice, setImmune] = useState<boolean>();
  const [effectChoice, setEffect] = useState<boolean>();
  const immune = immuneChoice ?? !!suggested.immune;
  const skip =
    (spellKey === "life-giving form" &&
      variant === "Healing touch" &&
      !!active(s, "Life-Giving Form immunity")) ||
    (spellKey === "fatal aria" && !!active(s, "Fatal Aria immunity")) ||
    overLevel ||
    (holy && !unholy) ||
    (effectChoice ?? (!!traitImmune && traitImmune !== "all"));
  const resistance = resist ?? String(suggested.resistance);
  const weakness = weak ?? String(suggested.weakness);
  const ac = stats(s, "AC");
  const reactions = actionList(s).filter((a) => a.cost === -1);
  const canReact = !unavailable(s, -1);
  const has = (label: string) =>
    !unavailable(s, -1, label) && reactions.some((a) => a.name === label);
  const extraBlock = extraReactions(s).includes("Shield Block");
  const heldUp = active(s, "Raised shield");
  const [raise, setRaise] = useState(false);
  const original =
    total !== "" && ac.total !== null
      ? degreeFromTotal(+total, ac.total, natural)
      : undefined;
  const raiseOffer =
    weapon &&
    !bomb &&
    !heldUp &&
    has("Reactive Shield") &&
    (original === "Success" || original === "Critical success") &&
    reaction !== "Nimble Dodge"
      ? selfEffect(s, "Reactive Shield")
      : undefined;
  const raising = !skip && raise ? raiseOffer : undefined;
  const shieldAC = raising?.adjustment?.amount ?? 0;
  const circumstance =
    ac.applied.find((x) => x.type === "circumstance" && x.value > 0)?.value ??
    0;
  const dodge = reaction === "Nimble Dodge" ? Math.max(0, 2 - circumstance) : 0;
  const maneuverCheck = maneuver && maneuverDefense(s, maneuver);
  const repeatBonus = weakened && !included ? 2 : 0;
  const attackerTotal = +total + repeatBonus;
  const dcName = guide?.attackDC ? guide.attackDC + " DC" : "AC";
  const armor = maneuverCheck
    ? maneuverCheck.dc
    : ac.total === null
      ? null
      : ac.total + dodge + Math.max(0, shieldAC - circumstance);
  const originalGrade = immuneVenom
    ? ("Critical success" as const)
    : save
      ? roll.grade
      : defense === "AC"
        ? total !== "" && armor !== null
          ? degreeFromTotal(attackerTotal, armor, natural)
          : attack
        : undefined;
  const [bypassImage, ignoreImage] = useState(false);
  const image =
    defense === "AC" && !guide?.attackDC && !bypassImage
      ? mirrorAttack(s, originalGrade)
      : undefined;
  const imageDie = useDice(image?.needsRoll ? "1d" + image.sides : "");
  const resolvedImage = image
    ? mirrorAttack(s, originalGrade, imageDie.value?.total)
    : undefined;
  const grade = resolvedImage ? resolvedImage.grade : originalGrade;
  const followUp =
    spellKey === "disintegrate" &&
    variant !== "Object or force construct" &&
    defense === "AC" &&
    !extraDamage &&
    (grade === "Success" || grade === "Critical success")
      ? spellGuide(
          "Disintegrate",
          rank,
          2,
          grade === "Critical success"
            ? "Save after critical hit"
            : "Save after hit",
        )
      : undefined;
  const secondCheck = incomingCheck(s, "Fortitude", traits, reaction, true);
  const secondRoll = useD20(secondCheck.total, "", "Fortitude");
  const secondBenefit = saveBenefit(s, "Fortitude", traits);
  const { outcome, factor: saveFactor } = followUp
    ? resolveSave(
        "Fortitude",
        true,
        secondRoll.grade,
        applyBenefit ? secondBenefit : undefined,
        false,
        followUp,
      )
    : resolveSave(
        defense,
        !!basic,
        grade,
        applyBenefit
          ? medallion && grade?.endsWith("ailure")
            ? "Iron Medallion"
            : bonus
          : undefined,
        applyBenefit && incapacitation,
        guide,
      );
  const factor = sting
    ? 1
    : spellKey === "harm" && active(s, "Half Heal and Harm") && saveFactor === 1
      ? 0.5
      : saveFactor;
  const secondary =
    (sting && !saveFactor) ||
    (spellKey === "live wire" && outcome === "Failure")
      ? undefined
      : mixed?.[1];
  const venom =
    sting && outcome && !skip && !ignore
      ? stingVenom(s, outcome, roll.dc === "" ? null : +roll.dc)
      : undefined;
  const [triggerDamage, trigger] = useState("");
  const reflects = spellKey === "retributive pain";
  const formula =
    reflects && +triggerDamage > 0
      ? String(Math.floor(+triggerDamage / 2))
      : outcomeDamage(followUp ?? guide, outcome);
  const dice = useDice(
    bomb?.direct ?? mixed?.[0].formula ?? formula ?? guide?.healing ?? "",
  );
  const cat = useCataclysm(variant, factor);
  const catRoll = cataclysm && !extraDamage;
  const critImmune =
    defense === "AC" && !followUp && factor === 2 && criticalHitImmune(s);
  const hit = bomb && grade ? bombOutcome(bomb, grade, critImmune) : undefined;
  const missed = weapon && grade === "Failure";
  const splashOnly = missed && !!(bomb || missSplash);
  const splash = hit?.splash ?? (splashOnly ? +splashEntry : 0);
  const blastCheck = incomingCheck(s, "Fortitude", "sonic, alchemical", "");
  const blast = useD20(blastCheck.total, String(bomb?.dc ?? ""));
  const stoneSave = !!(
    bomb?.dc &&
    hit?.factor &&
    !mitigation(s, "deafened", "").immune
  );
  const stoneResult = resolveSave(
    "Fortitude",
    false,
    blast.grade,
    saveBenefit(s, "Fortitude", "sonic, alchemical"),
  ).outcome;
  const ready = defense === "None" || !!grade;
  const outcomeText =
    maneuver && outcome
      ? maneuverResult(maneuver, outcome, true)
      : spellResult(spellKey, outcome, variant);
  const candidates = (
    !sting && outcome ? (guide?.effects?.(outcome) ?? []) : []
  )
    .map((x) => ({
      ...x,
      value:
        x.value -
        Number(x.label === "Frightened" && hasBravery(s) && applyBenefit),
    }))
    .filter((x) => x.value > 0);
  const prevented = candidates.filter((x) => mitigation(s, x.label, "").immune);
  const effects = candidates.filter(
    (x) =>
      !prevented.includes(x) &&
      !(
        ((spellKey === "vision of death" && x.label === "Fleeing") ||
          (spellKey === "divine wrath" && x.label === "Slowed")) &&
        prevented.some(
          (p) => p.label === "Sickened" || p.label === "Frightened",
        )
      ),
  );
  if (hit?.effect && !mitigation(s, hit.effect.label, "").immune)
    effects.push(hit.effect);
  if (
    stoneSave &&
    (stoneResult === "Failure" || stoneResult === "Critical failure")
  )
    effects.push({ label: "Deafened", value: 1, seconds: 6 });
  const buff = recipient.buff;
  const endedFrenzy =
    spellKey === "moon frenzy" &&
    variant === "End frenzy" &&
    (outcome === "Success" || outcome === "Critical success") &&
    active(s, "Moon Frenzy");
  const showDamage =
    !skip &&
    ready &&
    (!!factor || splashOnly) &&
    !healing &&
    (!!formula || catRoll || !guide || extraDamage) &&
    (!followUp || !!outcome);
  const needsAmount =
    (showDamage &&
      !catRoll &&
      !splashOnly &&
      (!!formula || weapon || extraDamage)) ||
    (healing && !skip);
  const raw =
    reflects && formula
      ? Number(formula)
      : splashOnly
        ? 0
        : amount !== ""
          ? Number(amount)
          : bomb?.direct === "1"
            ? 1
            : dice.value?.total;
  const resolved =
    !splashOnly && !!grade && scaledFor === grade && amount !== "";
  const actualFactor = resolved || critImmune ? 1 : factor;
  const magic = active(s, "Shield spell");
  const raised = heldUp || raising;
  const blockReady =
    !unavailable(s, -1, "Shield Block") && (!raising || extraBlock);
  const before =
    save &&
    (isSpell ||
      /\b(magic|magical|arcane|divine|occult|primal|cantrip|spell)\b/i.test(
        traits,
      ))
      ? [
          "Call on Ancient Blood",
          "Orc Superstition",
          "Leshy Superstition",
        ].find(has)
      : defense === "AC" && !guide?.attackDC && has("Nimble Dodge")
        ? "Nimble Dodge"
        : undefined;
  const canBlock =
    weapon &&
    (!type.trim() || physical(type) || parts.some((p) => physical(p.type))) &&
    heldShield(s);
  const swift =
    canBlock &&
    !raised &&
    canBlock.talismans?.includes("Swift Block Cabochon") &&
    !unavailable(s, -1);
  const after =
    showDamage &&
    (!immune || !!parts.length || !!secondary) &&
    blockReady &&
    (!reaction || reaction !== before) &&
    (magic || swift || (has("Shield Block") && raised && canBlock));
  const magicBlock = after && !!magic && reaction === "Shield spell";
  const physicalBlock =
    after &&
    canBlock &&
    (swift || (!!raised && has("Shield Block"))) &&
    reaction === "Shield Block";
  const canCringe =
    weapon &&
    !bomb &&
    showDamage &&
    !raising &&
    !parts.length &&
    factor === 2 &&
    has("Cringe") &&
    !immune;
  const cringe = canCringe && reaction === "Cringe";
  const spending =
    !skip &&
    (cringe ||
      magicBlock ||
      physicalBlock ||
      reaction === before ||
      (!raising && reaction === "Other")) &&
    reaction;
  const shield = heldShield(s);
  const shieldStats = shield && durability(shield);
  const shieldValue = shieldHardness(s);
  const hardness =
    magicBlock && magic
      ? magic.value
      : physicalBlock
        ? (shieldValue ?? Number(block)) + (swift ? 5 : 0)
        : spending === "Other"
          ? Number(block)
          : 0;
  const salve =
    active(s, "Shielding Salve") &&
    !!raw &&
    !!factor &&
    ((weapon &&
      (!type.trim() ||
        physical(type) ||
        parts.some((p) => physical(p.type)))) ||
      spellKey === "force barrage");
  const damage = damageParts(
    s,
    showDamage
      ? catRoll
        ? cat.parts
        : [
            { type, amount: raw ?? 0 },
            ...(secondary
              ? [{ type: secondary.type, amount: otherTotal ?? 0 }]
              : []),
            ...(splash
              ? [{ type, amount: splash, kind: "splash" as const }]
              : []),
            ...(splashOnly ? [] : parts),
          ]
      : [],
    factor,
    tagsForDamage,
    assign,
    hardness + (salve ? 5 : 0),
    {
      attack: defense === "AC" && !followUp,
      resistanceReduction: catRoll ? 10 : 0,
      cringe,
      resolved,
      immune: immuneChoice,
      weakness: weak === undefined ? undefined : +weak,
      resistance: resist === undefined ? undefined : +resist,
    },
  );
  const attackTypes =
    defense === "AC" &&
    !skip &&
    (grade === "Success" || grade === "Critical success")
      ? damage.lines.map((l) => l.type).filter(Boolean)
      : [];
  const mountainHit =
    active(s, "Mountain Resilience")?.until &&
    attackTypes.some((t) =>
      ["bludgeoning", "piercing", "slashing"].includes(t.toLowerCase()),
    );
  const split =
    showDamage &&
    (catRoll || !!splash || (!splashOnly && !!parts.length) || !!secondary);
  const lasting: ReturnType<typeof spellPersistent> = skip
    ? undefined
    : trap &&
        name.trim().toLowerCase() === "flensing blades" &&
        (outcome === "Failure" || outcome === "Critical failure")
      ? { label: "bleed", formula: "1d10" }
      : (snareBleed(name, outcome) ??
        hit?.persistent ??
        (guide && (outcome || guide.event)
          ? spellPersistent(name, rank, outcome, variant)
          : undefined));
  const previous =
    lasting && s.persistent?.find((p) => p.label === lasting.label);
  const strength =
    previous && lasting
      ? persistentChoice(
          previous.formula,
          lasting.formula,
          previous.multiplier,
          lasting.multiplier,
        )
      : "higher";
  const track =
    lasting &&
    strength !== "lower" &&
    (ongoing ??
      (strength === "higher" &&
        (damage.final > 0 || !!guide) &&
        !mitigation(s, lasting.label, "persistent").immune));
  const confused =
    !skip &&
    damage.final > 0 &&
    (weapon || isSpell || defense === "AC") &&
    s.effects.some((e) => e.label === "Confused" && !e.stageBound);
  const recovery = useD20(0, "11", "Confused");
  const pending =
    !skip &&
    (!ready ||
      (!ignore && resolution.pending) ||
      (reflects && !!factor && !(+triggerDamage > 0)) ||
      (showDamage && catRoll && !cat.complete) ||
      (!!followUp && !outcome) ||
      damage.final > 99999 ||
      (stoneSave && !blast.ready) ||
      (splashOnly && !splash) ||
      (showDamage && secondary && !otherImmune && otherTotal === undefined) ||
      (sting &&
        ((!immune && (!raw || raw > 4)) ||
          (secondary && (!otherTotal || otherTotal > 4)))) ||
      (split &&
        !splashOnly &&
        parts.some((p) => !p.type.trim() || !p.amount)) ||
      (needsAmount && (raw === undefined || raw < 0) && !immune) ||
      ((magicBlock || physicalBlock) && !damage.mitigated) ||
      (!guide && defense === "None" && !raw && !manual && !spending && !split));
  const factorLabel = sting
    ? secondary
      ? "Sting and poison"
      : "Sting only"
    : splashOnly
      ? "Splash only"
      : critImmune
        ? "Normal damage · immune to critical hits"
        : factor === 2
          ? "Double damage"
          : factor === 0.5
            ? "Half damage"
            : factor === 0
              ? "No damage"
              : "Full damage";
  const attackHit =
    grade === "Critical success"
      ? "Critical hit"
      : grade === "Success"
        ? "Hit"
        : grade === "Critical failure"
          ? "Critical miss"
          : "Miss";

  const consequence = (showDamage || guide?.damage || weapon) && !immune;
  const result =
    (!followUp && grade !== outcome ? "Adjusted to " : "") +
    (defense === "AC"
      ? resolvedImage?.loss && grade === "Critical failure"
        ? "Image destroyed"
        : attackHit
      : outcome) +
    (consequence ? " · " + factorLabel : "");
  const hasAmount =
    (catRoll && cat.complete) ||
    (raw !== undefined && raw >= 0) ||
    (!!secondary && otherTotal !== undefined);
  const hpAfter = hpAfterDamage(s, damage.final);
  const [rescue, chooseRescue] = useState(false);
  const [keepHeld, keep] = useState<number[]>([]);
  const offerFerocity =
    showDamage &&
    s.hp > 0 &&
    hpAfter === 0 &&
    !spending &&
    !raising &&
    has("Orc Ferocity");
  const ferocity = offerFerocity && rescue;
  const heal =
    healing && raw && raw > 0 && !skip
      ? spellKey === "harm" && active(s, "Undeath's Blessing")
        ? raw + 2 * active(s, "Undeath's Blessing")!.value
        : spellKey === "heal" && active(s, "Half Heal and Harm")
          ? Math.floor(raw / 2)
          : raw
      : 0;
  const tags = [
    p.resistances && "Resistance " + p.resistances,
    p.weaknesses && "Weakness " + p.weaknesses,
    p.immunities && "Immunity " + p.immunities,
  ]
    .filter(Boolean)
    .join(" · ");
  function submit(form: HTMLFormElement) {
    if (pending) return;
    const f = new FormData(form);
    const ops: Op[] = [];
    if (salve)
      ops.push({
        kind: "condition",
        label: "Shielding Salve",
        value: 0,
        seconds: 0,
      });
    if (raising)
      ops.push(
        { kind: "activity", label: "Reactive Shield", cost: -1 },
        { kind: "condition", ...raising },
      );
    if (resolvedImage && !skip) {
      if (resolvedImage.loss) ops.push(resolvedImage.loss);
      if (image?.needsRoll) ops.push(...imageDie.ops("Mirror Image"));
    }
    if (medallion && !skip && save)
      ops.push({
        kind: "condition",
        label: "Iron Medallion",
        seconds: (active(s, "Iron Medallion")!.until ?? s.time + 60) - s.time,
        value: 1,
      });
    if (save && !skip && !immuneVenom)
      ops.push(roll.op(name + " · " + (skillDefense ? "Acrobatics" : defense)));
    if (!skip && !ignore && usage)
      ops.push({
        kind: "grease",
        index: object,
        grade: outcome,
        dc: greaseDC ? +greaseDC : undefined,
      });
    if (followUp && !skip) ops.push(secondRoll.op("Disintegrate · Fortitude"));
    if (catRoll && showDamage) ops.push(...cat.ops);
    if (stoneSave && !skip) ops.push(blast.op(name + " · Fortitude"));
    if (
      !skip &&
      !catRoll &&
      !splashOnly &&
      amount === "" &&
      (showDamage || healing)
    )
      ops.push(
        ...dice.ops(
          healing ? "Healing" : mixed ? type + " damage" : "Incoming damage",
        ),
      );
    if (secondary && otherAmount === "" && showDamage)
      ops.push(...otherDice.ops(secondary.type + " damage"));
    if (lasting && track && !ignore && !f.has("damageFormula"))
      ops.push({
        kind: "persistent",
        ...lasting,
        origin: guide ? name : undefined,
        replace: true,
      });
    const detail = [
      trap ? subject + " " + trap.level : isSpell && "Rank " + rank,
      resolvedImage?.loss &&
        "Mirror Image · " + originalGrade + " · lost one image",
      variant,
      !skip && !ignore && resolution.detail,
      skip ? "Immune to effect" : outcome,
      !skip && disarm && (selectedItem?.name ?? "Untracked item"),
      !skip && outcomeText,
      !skip &&
        total !== "" &&
        defense === "AC" &&
        (repeatBonus ? total + " + 2 = " : "") +
          attackerTotal +
          " vs " +
          dcName +
          " " +
          armor,
      !skip && followUp && "Attack · " + grade,
      !skip && save && applyBenefit && bonus,
      !skip && armorSave && (!applyBenefit || bonus !== armorSave) && armorSave,
      !skip && incapacitation && applyBenefit && "Incapacitation",
      splash && showDamage && "Splash " + splash,
      split
        ? damage.lines
            .map(
              (l) => (l.type || "Damage") + " " + l.scaled + " → " + l.amount,
            )
            .join(", ") +
          " · Block " +
          hardness +
          " → " +
          damage.final
        : showDamage &&
          hasAmount &&
          raw +
            " " +
            type +
            " × " +
            actualFactor +
            (cringe ? " − " + (s.build.level + 2) : "") +
            " → " +
            damage.scaled +
            (immune
              ? " · Immune"
              : " · Weakness " +
                weakness +
                " · Resistance " +
                resistance +
                " · Block " +
                hardness) +
            " → " +
            damage.final +
            " damage",
      spending,
    ]
      .filter(Boolean)
      .join(" · ");
    if (physicalBlock && swift && shield) {
      ops.push(
        {
          kind: "discharge",
          label: "Swift Block Cabochon",
          index: s.items.indexOf(shield),
        },
        { kind: "condition", ...selfEffect(s, "Raise a Shield")! },
      );
    }
    const spendReaction = spending && !(physicalBlock && swift);
    ops.push({
      kind: "activity",
      cost: spendReaction ? -1 : 0,
      timing: spendReaction ? undefined : "Automatic",
      label:
        physicalBlock || magicBlock
          ? "Shield Block"
          : cringe
            ? "Cringe"
            : ("Incoming · " + name).slice(0, 140),
      detail: detail.slice(0, 600),
    });
    if (
      !skip &&
      held &&
      (outcome === "Success" || outcome === "Critical success")
    )
      ops.push({
        kind: "grip",
        index: targetIndex,
        action: outcome === "Success" ? "Loosen" : "Drop",
      });
    if (magicBlock)
      ops.push(
        { kind: "condition", label: "Shield spell", value: 0, seconds: 0 },
        { kind: "condition", label: "Shield cooldown", value: 1, seconds: 600 },
      );
    if (damage.final || mountainHit)
      ops.push({
        kind: "damage",
        attackTypes,
        amount: damage.final,
        ferocity: ferocity || undefined,
        keepHeld: !hpAfter && keepHeld.length ? keepHeld : undefined,
        types: damage.lines
          .filter((l) => l.amount > 0 && l.type)
          .map((l) => l.type),
        impact: f.has("nonlethal")
          ? "nonlethal"
          : (
                defense === "AC" && !followUp
                  ? outcome === "Critical success"
                  : outcome === "Critical failure"
              )
            ? "critical"
            : undefined,
      });
    if (venom) ops.push(venom);
    if (confused && recovery.ready) {
      ops.push(
        { ...recovery.op("Recover from confusion"), flat: true },
        ...confusionRecovery(s, damage.final, +recovery.face),
      );
    }
    if (physicalBlock && shield && shieldStats && damage.final)
      ops.push({
        kind: "itemHP",
        index: s.items.indexOf(shield),
        delta: -damage.final,
      });
    if (heal && s.hp < currentMaxHP(s))
      ops.push({
        kind: "heal",
        amount: heal,
        magical: isSpell ? true : undefined,
      });
    if (!skip && !ignore) {
      ops.push(...recipient.ops, ...resolution.ops);
      if (endedFrenzy)
        ops.push({
          kind: "condition",
          label: "Moon Frenzy",
          value: 0,
          seconds: 0,
        });
    }
    if (!skip && !ignore)
      for (const x of effects) {
        const origin =
          x.origin ??
          (guide &&
          ![
            "Dying",
            "Wounded",
            "Doomed",
            "Stunned",
            "Unconscious",
            "Prone",
          ].includes(x.label)
            ? name
            : undefined);
        const current = s.effects.find(
          (e) => e.label === x.label && e.origin === origin,
        );
        if (
          !current ||
          current.value < x.value ||
          (current.value === x.value &&
            current.until !== null &&
            (!x.seconds || current.until < s.time + x.seconds))
        )
          ops.push({
            kind: "condition",
            ...x,
            ...(x.label === "Stunned" && f.has("offTurn")
              ? { offTurn: true as const }
              : {}),
            origin,
            sourceDC:
              x.sourceDC ?? (origin && save && roll.dc ? +roll.dc : undefined),
            sourceRank:
              origin && isSpell
                ? rank
                : origin?.toLowerCase() === "stone bullet"
                  ? 6
                  : undefined,
            repeat:
              guide && origin
                ? repeatTiming(origin, x.label, outcome)
                : undefined,
          });
      }
    if (manual && !skip && f.has("damageFormula")) ops.push(readPersistent(f));
    else if (manual && !skip) {
      const { label, value, seconds, suppressors, origin, sourceDC, offTurn } =
        readCondition(f, "condition");
      const duplicate = ops.findIndex(
        (x) =>
          x.kind === "condition" &&
          x.label.toLowerCase() === label.toLowerCase(),
      );
      if (duplicate !== -1) ops.splice(duplicate, 1);
      const old = s.effects.find(
        (x) => x.label === label && x.origin === origin,
      );
      if (
        !old ||
        (sourceDC !== undefined && old.sourceDC !== sourceDC) ||
        old.value !== value ||
        old.until !== (seconds ? s.time + seconds : null)
      )
        ops.push({
          kind: "condition",
          label,
          value,
          seconds,
          suppressors,
          origin,
          offTurn,
          sourceDC,
        });
    }
    run(ops);
  }
  return (
    <form
      className="threat"
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
    >
      {!guide && !weapon && (
        <>
          <label>
            What did the GM call for?
            <Select
              value={defense}
              onChange={(e) => {
                choose(e.target.value as Defense);
                setChosenArmor(undefined);
                roll.changeFace("");
                roll.setDC("");
                toggle(false);
                react("");
                setAttack(undefined);
                setTotal("");
              }}
            >
              <option value="None">Damage or condition only</option>
              {saves.map((x) => (
                <option key={x} value={x}>
                  {x} save
                </option>
              ))}
              <option value="AC">Attack against my AC</option>
            </Select>
          </label>
          {save && (
            <label className="row">
              <input
                type="checkbox"
                checked={isBasic}
                onChange={(e) => toggle(e.target.checked)}
              />
              Basic save for damage
            </label>
          )}
        </>
      )}
      {greasing && (
        <label>
          Grease target
          <Select
            value={object}
            onChange={(e) => {
              pickObject(+e.target.value);
              roll.changeFace("");
            }}
          >
            {objects.map(({ item, index }) => (
              <option key={index} value={index}>
                {item.label} ·{" "}
                {greaseTarget(item) === "check"
                  ? "held"
                  : greaseTarget(item) === "pickup"
                    ? "on ground"
                    : "worn"}
                {item.bulk === undefined ? " · confirm Bulk" : ""}
              </option>
            ))}
            <option value={-1}>Another object · resolve at table</option>
          </Select>
        </label>
      )}
      {usage === "pickup" && (
        <label>
          Grease DC for pickup
          <input
            type="number"
            min={1}
            max={999}
            placeholder="Private"
            value={greaseDC}
            onChange={(e) => setGreaseDC(e.target.value)}
          />
        </label>
      )}
      {usage === "worn" && (
        <small>
          For one minute, gain +2 circumstance to Fortitude saves against
          Grapple.
        </small>
      )}
      {grease && save && (
        <label>
          Grease defense
          <Select
            value={acro ? "Acrobatics" : "Reflex"}
            onChange={(e) => {
              chooseAcro(e.target.value === "Acrobatics");
              roll.changeFace("");
            }}
          >
            <option>Reflex</option>
            <option>Acrobatics</option>
          </Select>
        </label>
      )}
      {reflects && (
        <label>
          Triggering damage
          <input
            type="number"
            min={1}
            max={99999}
            value={triggerDamage}
            onChange={(e) => trigger(e.target.value)}
          />
        </label>
      )}
      {guide && (
        <div className="rulehint">
          {formula && (
            <b>
              {mixed
                ? mixed.map((p) => p.formula + " " + p.type).join(" + ")
                : formula + " " + type}{" "}
              damage.{" "}
            </b>
          )}
          {trap ? (
            <>
              <b>
                {subject} {trap.level} ·{" "}
              </b>
              {trap.hint}{" "}
              {outcome &&
                itemSaves.has(name) &&
                itemRules.get(name)?.result?.(outcome)}
              {trap.dc &&
                " The printed DC is filled in. Use the GM’s DC if it differs."}
            </>
          ) : save ? (
            "Enter the caster’s DC if known. Roll here or type the number on your die."
          ) : defense === "AC" ? (
            "Use the attacker’s total or the outcome from your GM."
          ) : (
            guide.hint
          )}
        </div>
      )}
      {!skip && !ignore && resolution.controls}
      {bomb && (
        <small>
          {bomb.direct} {bomb.type} on a hit plus {bomb.splash} splash. On a
          miss, only the target takes splash. A critical miss deals none.
        </small>
      )}
      {holy && (
        <label className="row">
          <input
            type="checkbox"
            checked={unholy}
            onChange={(e) => markUnholy(e.target.checked)}
          />
          I have the {requiredTrait} trait
        </label>
      )}
      {!!ragingResistance && showDamage && (
        <label className="row">
          <input
            type="checkbox"
            checked={chosenTradition}
            onChange={(e) => chooseTradition(e.target.checked)}
          />
          Cast with one of my two chosen traditions · Raging Resistance{" "}
          {ragingResistance}
        </label>
      )}
      {suggested.immune && (
        <small>
          Immunity to {suggested.immune} from your sheet. Check its scope in
          Adjustments.
        </small>
      )}
      {before && !skip && !immuneVenom && (
        <label className="row">
          <input
            type="checkbox"
            checked={reaction === before}
            onChange={(e) => {
              react(e.target.checked ? before : "");
              roll.changeFace("");
            }}
          />
          {before} · spend your reaction for{" "}
          {save
            ? "+1 to saves against magic"
            : "+2 AC against a visible attacker"}
        </label>
      )}
      {immuneVenom && !skip && (
        <small>Immune to poison · only the piercing damage applies.</small>
      )}
      {!skip && save && !immuneVenom && (
        <>
          {armorOptions.length > 0 && (
            <label>
              Reflex modifier
              <Select
                value={armorSave ?? ""}
                onChange={(event) => {
                  setChosenArmor(event.target.value);
                  roll.changeFace("");
                }}
              >
                <option value="">Dexterity</option>
                {armorOptions.map(({ name, value }) => (
                  <option key={name} value={name}>
                    {name} +{value}
                  </option>
                ))}
              </Select>
              <small>
                Use armor in place of Dexterity only to avoid damage.
              </small>
            </label>
          )}
          {incapacitation && applyBenefit && (
            <small>
              Incapacitation · your level exceeds{" "}
              {trap ? "the hazard’s level" : "twice the spell rank"}. Improve
              the save one degree.
            </small>
          )}
          {bonus && applyBenefit && (
            <small>
              {saveBenefitHint(bonus)}
              {hasBravery(s) && " Bravery reduces frightened by 1."}
            </small>
          )}
          <D20
            title={
              skillDefense
                ? "Acrobatics check"
                : (basic ? "Basic " : "") + defense + " save"
            }
            explanation={info.explanation}
            roll={roll}
            dcLabel="Save DC"
            report="save"
            result={result}
          />
        </>
      )}
      {!skip && defense === "AC" && (
        <div className="rollbox">
          <b>
            Your {dcName} {armor ?? "unknown"}
            {dodge > 0 && " · Nimble Dodge +" + dodge}
          </b>
          {maneuverCheck && <small>{maneuverCheck.explanation}</small>}
          {disarm &&
            (targets.length ? (
              <label>
                Held item
                <Select
                  value={targetIndex}
                  onChange={(e) => {
                    chooseItem(+e.target.value);
                    includeBonus(false);
                    setAttack(undefined);
                  }}
                >
                  {targets.map(({ name, index }) => (
                    <option value={index} key={index}>
                      {name}
                    </option>
                  ))}
                  <option value={-1}>Other item · resolve at table</option>
                </Select>
              </label>
            ) : (
              <small>
                No held item on the sheet. Resolve the item at the table.
              </small>
            ))}
          {weakened && (
            <small>
              Weakened grip · +2 circumstance to Disarm {held.label}. Use only
              the highest circumstance bonus.
            </small>
          )}
          {weakened && total !== "" && (
            <label className="row">
              <input
                type="checkbox"
                checked={included}
                onChange={(e) => includeBonus(e.target.checked)}
              />
              The applicable bonus is already included
            </label>
          )}
          {armor !== null && (
            <label>
              Attacker’s total
              <input
                type="number"
                value={total}
                placeholder={
                  repeatBonus ? "Before the +2 bonus" : "Including their bonus"
                }
                onChange={(e) => {
                  setTotal(e.target.value);
                  setRaise(false);
                  setAttack(undefined);
                  setNatural(0);
                }}
              />
            </label>
          )}
          {raiseOffer && (
            <label className="row">
              <input
                type="checkbox"
                checked={!!raising}
                onChange={(e) => {
                  setRaise(e.target.checked);
                  react("");
                }}
              />
              Reactive Shield · spend your reaction on this melee hit to raise
              your shield and recheck AC
            </label>
          )}
          {!total ? (
            <ResultChoice kind="attack" value={attack} change={setAttack} />
          ) : (
            <details className="adjust">
              <summary>Natural 1 or 20</summary>
              <div>
                <label>
                  Attacker’s die
                  <Select
                    value={natural}
                    onChange={(e) => setNatural(+e.target.value)}
                  >
                    <option value="0">Neither</option>
                    <option value="1">Natural 1</option>
                    <option value="20">Natural 20</option>
                  </Select>
                </label>
              </div>
            </details>
          )}
        </div>
      )}
      {!skip &&
        defense === "AC" &&
        !guide?.attackDC &&
        active(s, "Mirror Image") && (
          <>
            <label className="row">
              <input
                type="checkbox"
                checked={bypassImage}
                onChange={(e) => ignoreImage(e.target.checked)}
              />
              Attacker ignores Mirror Image
            </label>
            {image?.needsRoll && (
              <button type="button" onClick={imageDie.generate}>
                Roll Mirror Image · d{image.sides}
              </button>
            )}
            {image?.needsRoll && imageDie.value && (
              <small>
                Rolled {imageDie.value.total} ·{" "}
                {resolvedImage?.loss ? "Image hit" : "Target hit"}
              </small>
            )}
            {resolvedImage?.loss && (
              <b>
                Remove one image.{" "}
                {grade === "Success"
                  ? "Take a normal hit."
                  : "No other attack effects."}
              </b>
            )}
          </>
        )}
      {skip ? (
        <b>
          {overLevel
            ? "Above the initial wave’s level limit. Check Backlash if nobody dies."
            : holy && !unholy
              ? bomb!.label +
                " cannot damage you without the " +
                requiredTrait +
                " trait."
              : "Immune to this effect"}
        </b>
      ) : (
        ready && (
          <>
            {defense === "AC" && <b className="outcome">{result}</b>}
            {followUp && (
              <D20
                title="Disintegrate · Fortitude save"
                roll={secondRoll}
                report="save"
                dcLabel="Save DC"
                explanation={secondCheck.explanation}
                result={outcome}
              />
            )}
            {venom && (
              <b>
                Spider Sting venom · Stage {stageChange(s, venom).stage} ·
                Enfeebled {stageChange(s, venom).stage}. Next save in 1 round.
              </b>
            )}
            {catRoll && showDamage && cat.controls}
            {spellKey === "massacre" &&
              (outcome === "Critical failure" ||
                (damage.final > 0 && hpAfter === 0)) && (
                <b>
                  Death effect · check immunity and resolve death with the GM.
                </b>
              )}
            {!ignore && endedFrenzy && (
              <b>End Moon Frenzy and remove its remaining temporary HP.</b>
            )}
            {guide &&
              !maneuver &&
              !trap &&
              (guide.reminder ||
                guide.atTable ||
                (!guide.effects && !guide.damage)) &&
              defense !== "None" && <small>{guide.hint}</small>}
            {usage === "check" && outcome && (
              <b>
                {outcome === "Critical failure"
                  ? "Release the item into an adjacent square the GM chooses."
                  : outcome === "Failure"
                    ? "−2 circumstance to checks using this item for 1 minute."
                    : "Keep using the item normally."}
              </b>
            )}
            {outcomeText && <b>{outcomeText}</b>}
            {missed && !bomb && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={missSplash}
                  onChange={(e) => toggleSplash(e.target.checked)}
                />
                This weapon deals splash damage
              </label>
            )}
            {splashOnly && !bomb && (
              <label>
                Splash to target
                <input
                  required
                  type="number"
                  min={1}
                  max={49999}
                  value={splashEntry}
                  onChange={(e) => enterSplash(e.target.value)}
                />
              </label>
            )}
            {hit?.splash ? (
              <small>
                {hit.splash} {type} splash included once
                {hit.nearby
                  ? " · other creatures within 5 feet also take splash"
                  : ""}
                .
              </small>
            ) : null}
            {stoneSave && (
              <D20
                title="Blasting stone · Fortitude save"
                roll={blast}
                fixedDC
                dcLabel="Fortitude DC"
                explanation={blastCheck.explanation}
                result={stoneResult}
              />
            )}
            {hit?.effect && (
              <small>
                {hit.note}
                {hit.effect.seconds ? " · Tracked for one round." : ""}
              </small>
            )}
            {showDamage && !guide && !bomb && (
              <label>
                Damage type
                <input
                  maxLength={50}
                  value={type}
                  placeholder="If known"
                  onChange={(e) => {
                    setType(e.target.value);
                    setResist(undefined);
                    setWeak(undefined);
                    setImmune(undefined);
                  }}
                />
              </label>
            )}
            {!reflects &&
              (showDamage || healing) &&
              !catRoll &&
              !splashOnly &&
              !immune && (
                <div className="rollbox">
                  <div className="row">
                    <label className="grow">
                      {mixed
                        ? type + " damage"
                        : healing
                          ? "Healing from the GM"
                          : actualFactor === 2
                            ? "Damage before doubling"
                            : actualFactor === 0.5
                              ? "Damage before halving"
                              : "Damage from the GM"}
                      <input
                        type="number"
                        name="incomingDamage"
                        min={sting ? 1 : 0}
                        max={sting ? 4 : 49999}
                        value={amount}
                        placeholder={
                          bomb?.direct === "1"
                            ? "1"
                            : dice.value
                              ? String(dice.value.total)
                              : "Enter total"
                        }
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </label>
                    {dice.formula && bomb?.direct !== "1" && (
                      <button
                        type="button"
                        onClick={() => {
                          setAmount("");
                          setScaledFor(undefined);
                          dice.generate();
                        }}
                      >
                        Roll {dice.formula}
                      </button>
                    )}
                  </div>
                  {dice.value && amount === "" && (
                    <small>
                      {dice.value.formula}{" "}
                      {dice.value.faces.length > 0 &&
                        "· [" + dice.value.faces.join(", ") + "]"}{" "}
                      · total {dice.value.total}
                    </small>
                  )}
                  {dice.error && <small role="alert">{dice.error}</small>}
                  {showDamage &&
                    !critImmune &&
                    amount !== "" &&
                    factor !== 1 && (
                      <label className="row">
                        <input
                          type="checkbox"
                          checked={resolved}
                          onChange={(e) =>
                            setScaledFor(e.target.checked ? grade : undefined)
                          }
                        />
                        GM already {factor === 2 ? "doubled" : "halved"} the
                        damage
                      </label>
                    )}
                </div>
              )}
            {showDamage && secondary && !otherImmune && (
              <div className="rollbox">
                <div className="row">
                  <label className="grow">
                    {secondary.type} damage
                    <input
                      type="number"
                      min={sting ? 1 : 0}
                      max={sting ? 4 : 49999}
                      value={otherAmount}
                      placeholder={
                        otherDice.value
                          ? String(otherDice.value.total)
                          : "Enter total"
                      }
                      onChange={(e) => setOtherAmount(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setOtherAmount("");
                      otherDice.generate();
                    }}
                  >
                    Roll {secondary.formula}
                  </button>
                </div>
                {otherAmount === "" && otherDice.value && (
                  <small>
                    {otherDice.formula} · [{otherDice.value.faces.join(", ")}] ·
                    total {otherDice.value.total}
                  </small>
                )}
              </div>
            )}
            {showDamage && !catRoll && !splashOnly && (
              <MoreDamage
                type={type}
                factor={factor}
                parts={parts}
                change={setParts}
              />
            )}
            {split && (
              <DamageBreakdown
                damage={damage}
                choose={(name, value) =>
                  setAssign({ ...assign, [name]: value })
                }
              />
            )}
            {salve && <b>Shielding Salve prevents up to 5 damage and ends.</b>}
            {canCringe && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={cringe}
                  onChange={(e) => react(e.target.checked ? "Cringe" : "")}
                />
                Cringe · spend your reaction to reduce critical damage by{" "}
                {s.build.level + 2}. You must be aware of the attacker. That
                attacker is immune for 24 hours.
              </label>
            )}
            {after && (damage.mitigated > 0 || magicBlock || physicalBlock) && (
              <>
                {magic && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={!!magicBlock}
                      onChange={(e) =>
                        react(e.target.checked ? "Shield spell" : "")
                      }
                    />
                    Block up to {magic.value} with Shield · spends your{" "}
                    {extraBlock ? "extra " : ""}reaction and starts a 10-minute
                    cooldown
                  </label>
                )}
                {(swift || (raised && canBlock && has("Shield Block"))) && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={!!physicalBlock}
                      onChange={(e) =>
                        react(e.target.checked ? "Shield Block" : "")
                      }
                    />
                    {swift
                      ? "Swift Block Cabochon · discharge to raise and Shield Block (+5 Hardness)"
                      : "Shield Block"}
                    {shieldValue
                      ? " · Hardness " + (shieldValue + (swift ? 5 : 0))
                      : ""}{" "}
                    · spend your {extraBlock && !swift ? "extra " : ""}reaction
                    against a physical attack
                  </label>
                )}
              </>
            )}
            {physicalBlock && shieldStats && (
              <small>
                Shield HP {shieldStats.hp} →{" "}
                {Math.max(0, shieldStats.hp - damage.final)}
                {shieldStats.hp <= damage.final
                  ? " · Destroyed"
                  : shieldStats.hp - damage.final <= shieldStats.bt
                    ? " · Broken, lose the raised AC bonus"
                    : ""}
              </small>
            )}
            {((physicalBlock && !shieldStats) || spending === "Other") && (
              <label>
                {physicalBlock ? "Shield Hardness" : "Damage prevented"}
                <input
                  type="number"
                  min={0}
                  max={9999}
                  required={!!physicalBlock}
                  value={block}
                  onChange={(e) => setBlock(e.target.value)}
                />
                {physicalBlock && (
                  <small>Record damage to the shield separately.</small>
                )}
              </label>
            )}
            {showDamage && (hasAmount || immune) && (
              <div className="resolution" aria-live="polite">
                <b>
                  {damage.final} damage · HP {s.hp} → {ferocity ? 1 : hpAfter}
                </b>
                <small>
                  {split
                    ? "Total after defenses" + (hardness ? " and block" : "")
                    : immune
                      ? "Immune to " + type
                      : [
                          (actualFactor !== 1 || cringe) &&
                            raw +
                              " × " +
                              actualFactor +
                              (cringe ? " − " + (s.build.level + 2) : "") +
                              " = " +
                              damage.scaled,
                          +weakness > 0 && "Weakness +" + weakness,
                          +resistance > 0 && "Resistance −" + resistance,
                          hardness > 0 &&
                            "Blocked " + (damage.mitigated - damage.final),
                          s.temp > 0 &&
                            "Temp HP absorbs " + Math.min(s.temp, damage.final),
                          s.stamina &&
                            damage.final > s.temp &&
                            "Stamina absorbs " +
                              Math.min(
                                s.stamina.current,
                                damage.final - s.temp,
                              ),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                </small>
              </div>
            )}
            {offerFerocity && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={rescue}
                  onChange={(e) => chooseRescue(e.target.checked)}
                />
                Orc Ferocity · use your reaction to stay at 1 HP and increase
                wounded by 1
              </label>
            )}
            {mountainHit && hasAmount && (
              <small>
                Physical hit · Mountain Resilience loses 1 minute even if all
                damage is prevented.
              </small>
            )}
            {spellKey === "vision of death" &&
              damage.final > s.temp + (s.stamina?.current ?? 0) &&
              !hpAfter &&
              !ferocity && (
                <b role="alert">
                  Vision of Death kills at 0 HP. Resolve any exception with the
                  GM before applying damage.
                </b>
              )}
            {damage.final > 99999 && (
              <small>Damage exceeds the supported total of 99,999.</small>
            )}
            {showDamage &&
              !hpAfter &&
              !ferocity &&
              damage.final > s.temp + (s.stamina?.current ?? 0) &&
              !active(s, "Dying") &&
              s.build.edition === "Remaster" && (
                <>
                  <label className="row">
                    <input type="checkbox" name="nonlethal" />
                    Nonlethal knockout · no Dying
                  </label>
                  {s.hp > 0 && <KeepHeld keep={keepHeld} change={keep} />}
                </>
              )}
            {healing && hasAmount && (
              <b>
                HP {s.hp} →{" "}
                {Math.min(
                  currentMaxHP(s),
                  s.hp + receivedHealing(s, heal, isSpell),
                )}
              </b>
            )}
            {lasting && !ignore && (
              <div className="resolution">
                {strength === "lower" && previous ? (
                  <small>
                    Keep {persistentText(previous)} persistent {lasting.label} ·
                    stronger or equal
                  </small>
                ) : (
                  <>
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={!!track}
                        onChange={(e) => setOngoing(e.target.checked)}
                      />
                      Track {persistentText(lasting)} persistent {lasting.label}
                    </label>
                    <small>
                      {strength === "choose" && previous
                        ? "Ask the GM before replacing " +
                          persistentText(previous) +
                          ". "
                        : showDamage && !damage.final
                          ? "The initial damage was prevented. Check with the GM. "
                          : ""}
                      Roll damage and recovery at turn end.
                    </small>
                  </>
                )}
              </div>
            )}
            {!ignore &&
              prevented.map((x) => (
                <small key={x.label}>
                  Immune to {x.label} · no condition applied
                </small>
              ))}
            {!ignore &&
              [...effects, ...(buff ? [buff] : [])].map((x) => (
                <div key={x.label + (x.origin ?? "")} className="resolution">
                  <b>
                    Apply {conditionTitle(x.label, x.value, !!x.seconds)}
                    {x.seconds > 0 ? " · " + durationText(x.seconds) : ""}
                  </b>
                  <small>
                    {x.adjustment
                      ? modifierText(x.adjustment)
                      : guide &&
                          effectInfo(x.label, x.value, s.build.edition) ===
                            "Manual tracking"
                        ? guide.hint
                        : effectInfo(x.label, x.value, s.build.edition)}
                    {active(s, x.label) && " Keep the stronger effect."}
                  </small>
                </div>
              ))}
            {!ignore &&
              !manual &&
              effects.some((x) => x.label === "Stunned" && !x.seconds) && (
                <StunTiming incoming />
              )}
            {!ignore && recipient.controls}
            {guide?.effects &&
              !guide.reminder &&
              !effects.length &&
              !guide.damage && <small>No condition applies.</small>}
            {guide?.atTable && !guide.damage && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={extraDamage}
                  onChange={(e) => addDamage(e.target.checked)}
                />
                {cataclysm
                  ? "Use one GM total instead of separate damage types"
                  : followUp
                    ? "Use the GM’s resolved damage instead of rolling Fortitude"
                    : "Include damage from the GM"}
              </label>
            )}
            {(!guide || guide.atTable || guide.damage) && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={manual}
                  onChange={(e) => setManual(e.target.checked)}
                />
                Add a condition
              </label>
            )}
          </>
        )
      )}
      <details className="adjust">
        <summary>Adjustments & rules</summary>
        <div>
          {guide && (
            <a
              className="rulesource"
              target="_blank"
              rel="noreferrer"
              href={
                guide.source ??
                "https://2e.aonprd.com/Search.aspx?q=" +
                  encodeURIComponent(name)
              }
            >
              Read {name} on Archives of Nethys ↗
            </a>
          )}
          {guide && defense !== "None" && <small>{guide.hint}</small>}
          {tags && <small>{tags}</small>}
          <label>
            Effect traits
            <input
              value={traits}
              maxLength={120}
              placeholder="fear, mental"
              onChange={(e) => setTraits(e.target.value)}
            />
          </label>
          {(bonus || incapacitation) && (
            <label className="row">
              <input
                type="checkbox"
                checked={applyBenefit}
                onChange={(e) => allow(e.target.checked)}
              />
              Use automatic save benefits
            </label>
          )}
          <label className="row">
            <input
              type="checkbox"
              checked={skip}
              disabled={holy && !unholy}
              onChange={(e) => {
                setEffect(e.target.checked);
                react("");
              }}
            />
            Immune to entire effect
          </label>
          {showDamage && (
            <>
              {(guide || bomb) && (
                <label>
                  Damage type
                  <input
                    value={type}
                    maxLength={50}
                    onChange={(e) => {
                      setType(e.target.value);
                      setResist(undefined);
                      setWeak(undefined);
                      setImmune(undefined);
                    }}
                  />
                </label>
              )}
              <div className="pair">
                <label>
                  Weakness
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={weakness}
                    onChange={(e) => setWeak(e.target.value)}
                  />
                </label>
                <label>
                  Resistance
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={resistance}
                    onChange={(e) => setResist(e.target.value)}
                  />
                </label>
              </div>
              <label className="row">
                <input
                  type="checkbox"
                  checked={immune}
                  onChange={(e) => setImmune(e.target.checked)}
                />
                Immune to this damage
              </label>
            </>
          )}
          {(showDamage || healing) && (
            <label>
              {healing ? "Healing dice" : "Damage dice"}
              <input
                value={dice.formula}
                maxLength={140}
                onChange={(e) => dice.change(e.target.value)}
              />
            </label>
          )}
          {canReact && !skip && !raising && (
            <label className="row">
              <input
                type="checkbox"
                checked={reaction === "Other"}
                onChange={(e) => react(e.target.checked ? "Other" : "")}
              />
              Spend my reaction for another effect
            </label>
          )}
          {(effects.length > 0 ||
            buff ||
            recipient.available ||
            endedFrenzy) && (
            <label className="row">
              <input
                type="checkbox"
                checked={ignore}
                onChange={(e) => setIgnore(e.target.checked)}
              />
              Skip suggested conditions
            </label>
          )}
          {guide && !guide.damage && !guide.atTable && !skip && (
            <label className="row">
              <input
                type="checkbox"
                checked={manual}
                onChange={(e) => setManual(e.target.checked)}
              />
              Add a condition manually
            </label>
          )}
        </div>
      </details>
      {!skip && manual && <ConditionFields field="condition" />}
      {confused && (
        <>
          <small>
            Damage from an attack or spell allows a flat check, even if you have
            no save at turn end. Leave the die blank to decline.
          </small>
          <D20
            title="Recover from confusion"
            flat
            fixedDC
            lockedDC
            roll={recovery}
            result={
              recovery.ready
                ? +recovery.face >= 11
                  ? "Confused ends"
                  : "Confused continues"
                : undefined
            }
          />
        </>
      )}
      <Footer title="Review" disabled={pending} />
    </form>
  );
}
