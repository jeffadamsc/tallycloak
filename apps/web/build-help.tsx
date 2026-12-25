import {
  useRef,
  useState,
  useLayoutEffect,
  useId,
  type ButtonHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import {
  ancestries,
  attrName,
  backgrounds,
  backgroundInfo,
  classes,
  skillKey,
  skillFeats,
  ranks,
  type Attribute,
} from "../../packages/content/creation.ts";
import {
  ancestryGuide,
  classGuide,
  heritageGuide,
} from "../../packages/content/creation-guide.ts";
import { heritageNote, versatile } from "../../packages/content/heritages.ts";
import { featReminder } from "../../packages/domain/feat-rules.ts";
import { featFact } from "../../packages/content/feat-facts.ts";
import { coreFeat } from "../../packages/content/core-feats.ts";
import { optionsFor } from "../../packages/content/options.ts";
import { classFeature } from "../../packages/content/features.ts";
import type { Creation } from "../../packages/domain/progression.ts";
import "./build-help.css";

const names = (keys: Attribute[]) => keys.map((k) => attrName[k]).join(" or ");
const attributeUse = {
  Str: "Melee power, Athletics and carrying capacity.",
  Dex: "Agility, Reflex saves, ranged attacks and armor class within your armor’s limit.",
  Con: "Hit Points gained each level, Fortitude saves and recovery during rest.",
  Int: "Extra trained skills, languages and knowledge such as Arcana.",
  Wis: "Perception, Will saves and skills such as Medicine and Survival.",
  Cha: "Social influence, including Deception, Diplomacy and Intimidation.",
};
export function attributeHelp(k: Attribute) {
  return attrName[k] + ". " + attributeUse[k];
}
export function ancestryHelp(name: string, alternate = false) {
  if (!Object.hasOwn(ancestries, name))
    return "Choose your ancestry to set starting HP, Speed, attribute boosts and ancestry feats.";
  const a = ancestries[name];
  const stats =
    name === "Awakened Animal"
      ? "6–10 HP depending on size. Movement depends on habitat and heritage."
      : a.hp +
        " HP and " +
        a.speed +
        " ft land Speed before heritage and feats.";
  const boosts =
    alternate || !a.boosts.length
      ? "Two free boosts."
      : "Boosts to " +
        a.boosts.map((x) => attrName[x]).join(" and ") +
        ", plus one free boost." +
        (a.flaw ? " Flaw in " + attrName[a.flaw] + "." : "");
  return [ancestryGuide.get(name)?.[1], stats, boosts]
    .filter(Boolean)
    .join(" ");
}
export function heritageHelp(name: string) {
  return (
    (versatile.has(name) ? "Versatile heritage. " : "") +
    (heritageGuide.get(name) ?? heritageNote(name))
  );
}
export function classHelp(name: string) {
  if (!Object.hasOwn(classes, name))
    return "Your class determines your key attribute, HP each level, training and class feats.";
  const c = classes[name];
  return [
    classGuide.get(name),
    "Key attribute · " + names(c.keys) + ".",
    c.hp + " HP plus Constitution each level.",
    classFeature(name, 1),
  ]
    .filter(Boolean)
    .join(" ");
}
export function backgroundHelp(name: string, choice?: Creation) {
  if (!Object.hasOwn(backgrounds, name))
    return "Your life before adventuring gives you attribute boosts and training.";
  const b = backgroundInfo(
    choice?.background === name ? choice : { background: name },
  );
  return [
    b.note,
    b.boosts === 3
      ? "Two free boosts and one chosen by the GM."
      : "Boost " +
        names(b.options) +
        (b.boosts === 2 ? " and one other attribute." : "."),
    [...b.trained, b.lore && b.lore + " Lore", b.feat]
      .filter(Boolean)
      .join(" · "),
  ]
    .filter(Boolean)
    .join(" ");
}
export function pathHelp(role: string, path: string) {
  const p = optionsFor(role, path);
  return (
    [
      p.tradition && p.tradition + " magic",
      ...(p.skills ?? []),
      ...(p.feats ?? []),
      p.focus,
      p.cantrip,
      p.lesson,
    ]
      .filter(Boolean)
      .join(" · ") ||
    "This " +
      role +
      " specialization shapes your class features and which feats you can take."
  );
}
export function featHelp(name: string, role: string) {
  const fact = featFact(name, role);
  const skill = skillFeats[name];
  const requirement =
    coreFeat(name)?.requires ?? (skill && ranks[skill[1]] + " in " + skill[0]);
  const effect = featReminder(name);
  return [
    fact && "Level " + fact.level,
    requirement && !effect?.includes(requirement) && "Requires " + requirement,
    effect ?? "Check the feat’s requirements and benefits with your GM.",
  ]
    .filter(Boolean)
    .join(" · ");
}
const skillUse: Record<string, string> = {
  Acrobatics: "Balance, tumble through a foe or escape a hold.",
  Arcana: "Identify arcane magic and recall magical knowledge.",
  Athletics: "Climb, swim, grapple, shove and trip.",
  Crafting: "Repair gear, make items and identify alchemy.",
  Deception: "Lie, impersonate someone or feint.",
  Diplomacy: "Make requests, gather information and win people over.",
  Intimidation: "Coerce or demoralize a foe.",
  Medicine: "Treat wounds, disease and poison.",
  Nature: "Understand plants, animals and primal magic.",
  Occultism: "Investigate mysteries and occult magic.",
  Performance: "Entertain an audience with your art.",
  Religion: "Understand faiths, undead and divine magic.",
  Society: "Recall history, customs and laws.",
  Stealth: "Hide or sneak past observers.",
  Survival: "Track, navigate and find food.",
  Thievery: "Pick locks, disable devices and steal.",
};
export function skillHelp(name: string) {
  const key = skillKey[name] ?? "Int";
  return (
    name +
    " · " +
    attrName[key] +
    ". " +
    (skillUse[name] ?? "Recall knowledge in this particular specialty.")
  );
}

// Keep a locked choice focusable so the same explanation works for mouse,
// touch and keyboard. The disabled branch never runs the action.
export function HintButton({
  hint,
  disabled,
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { hint: string }) {
  const anchor = useRef<HTMLButtonElement>(null),
    tooltip = useRef<HTMLDivElement>(null),
    id = useId();
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    const button = anchor.current!,
      box = tooltip.current!;
    const close = () => setOpen(false);
    const outside = (e: Event) => {
      if (!button.contains(e.target as Node) && !box.contains(e.target as Node))
        close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    };
    const place = () => {
      const rect = button.getBoundingClientRect();
      const gap = 8;
      const h = box.offsetHeight;
      const left = Math.min(
        window.innerWidth - box.offsetWidth - gap,
        rect.left + rect.width / 2 - box.offsetWidth / 2,
      );
      const top =
        rect.bottom + h + gap <= window.innerHeight
          ? rect.bottom + gap
          : rect.top - h - gap;
      box.style.left = Math.max(gap, left) + "px";
      box.style.top = Math.max(gap, top) + "px";
    };
    place();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("pointermove", outside, true);
    document.addEventListener("focusin", outside, true);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("pointermove", outside, true);
      document.removeEventListener("focusin", outside, true);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, hint]);
  return (
    <>
      <button
        {...props}
        type="button"
        ref={anchor}
        aria-disabled={disabled || undefined}
        aria-describedby={open ? id : undefined}
        // Focusing a control can scroll a different button under a stationary mouse.
        onPointerMove={(e) => {
          if (e.pointerType === "mouse") setOpen(true);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setOpen(false);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          if (disabled || !onClick) setOpen(true);
          else {
            setOpen(false);
            onClick(e);
          }
        }}
      />
      {open &&
        anchor.current &&
        createPortal(
          <div id={id} className="build-tooltip" role="tooltip" ref={tooltip}>
            {hint}
          </div>,
          anchor.current.closest("dialog") ?? document.body,
        )}
    </>
  );
}
export function Help({ label, hint }: { label: string; hint: string }) {
  return (
    <HintButton
      className="field-help"
      aria-label={"About " + label}
      hint={hint}
    >
      ?
    </HintButton>
  );
}

export function choiceHelp(label: string, value: string) {
  if (["Class", "Second class", "Apprentice class"].includes(label))
    return classHelp(value);
  if (label === "Heritage") return heritageHelp(value);
  if (
    [
      "Key attribute",
      "Second key attribute",
      "Apex attribute",
      "Spellcasting attribute",
    ].includes(label) &&
    Object.hasOwn(attrName, value)
  )
    return attributeHelp(value as Attribute);
  if (/skill/i.test(label) && Object.hasOwn(skillKey, value))
    return skillHelp(value);
  if (label.includes("Lore"))
    return (
      "A specialty for recalling knowledge about " +
      value +
      ". Lore generally uses Intelligence."
    );
  return (
    new Map([
      [
        "Arcane thesis",
        "Your approach to research changes how you prepare spells, use a familiar or handle your staff.",
      ],
      [
        "Divine font",
        "Your deity grants extra daily slots for this spell. Check which fonts your deity offers.",
      ],
      [
        "Devotion spell",
        "A champion focus spell. Spend a Focus Point to cast it and Refocus to recover the point.",
      ],
      [
        "Initial hex",
        "A spell tied to your witch’s patron and familiar. It draws on your focus pool.",
      ],
      [
        "Weapon group",
        "Specialize in a family of weapons that share training and critical effects.",
      ],
      [
        "Path to perfection",
        "Improve one saving throw. Pick a different save the second time, then repeat one of those two.",
      ],
      [
        "Skilled Human · expert at level 5",
        "Choose the trained skill that your heritage improves to Expert at level 5.",
      ],
      [
        "Resolve rules",
        "Choose the campaign’s recovery rules for Resolve when using the Stamina variant.",
      ],
      [
        "Trained simple weapon",
        "At level 0 you are trained with this weapon before you gain class proficiencies.",
      ],
      [
        "Trained martial weapon",
        "Your apprenticeship gives you early training with a particular martial weapon.",
      ],
    ]).get(label) ?? (value ? featReminder(value) : undefined)
  );
}
