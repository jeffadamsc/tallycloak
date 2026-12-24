import { bundledContents } from "./gear.ts";

// Short table reminders. Source pages stay separate from the character catalog.
export const reminders = [
  [
    "Basic saving throws",
    "basic Reflex Fortitude Will save damage",
    "For a basic saving throw, critical success prevents damage. Success deals half damage, failure deals full damage and critical failure deals double. Check the effect for additional consequences.",
    "Player Core",
    "Rules.aspx?ID=2297",
  ],
  [
    "Overnight rest",
    "rest night sleep 8 hours healing Hit Points recovery daily preparations",
    "Normally, once per 24 hours after resting for about 8 hours, recover HP equal to your level times your Constitution modifier (minimum multiplier 1). Check for exceptions such as poor rest.",
    "Player Core",
    "Rules.aspx?ID=2443",
  ],
  [
    "Cover",
    "lesser standard greater cover armor class AC bonus circumstance",
    "Lesser cover grants +1 circumstance to AC. Standard cover grants +2 and greater cover grants +4 to AC, Reflex saves against area effects and relevant Stealth checks. Check the line of effect with the GM.",
    "Player Core",
    "Rules.aspx?ID=2372",
  ],
  [
    "Initiative ties",
    "initiative tie order tied enemy PC",
    "The GM rolls for enemies. An enemy wins a tie against a PC. Tied PCs choose their order together when their turns come up.",
    "Player Core",
    "Rules.aspx?ID=2423",
  ],
  [
    "Disarm",
    "trained Athletics action attack weapon free hand grasp Reflex DC",
    "One action with the attack trait. You need trained Athletics, a free hand and a foe at most one size larger. A weapon with the Disarm trait can replace the free hand. Roll Athletics against Reflex DC. Critical success drops the item in the foe’s space. Success weakens the grip until the foe regrips with Interact or lets go. Further Disarm attempts on it get +2 circumstance. Its holder takes −2 circumstance on attacks and checks needing a firm grip. Failure has no effect. Critical failure leaves you off-guard until your next turn starts.",
    "Player Core",
    "Actions.aspx?ID=2383",
  ],
  [
    "Aid",
    "aid check DC preparation help ally reaction",
    "Prepare to help, then use your reaction when the ally attempts the check. The usual DC is 15, subject to GM adjustment. Success grants the ally +1 circumstance. Critical success grants +2, or +3 at master and +4 at legendary. Critical failure gives −1.",
    "Player Core",
    "Actions.aspx?ID=2292",
  ],
  [
    "Adventurer’s pack",
    "contents equipment gear rope",
    "Included supplies: " +
      bundledContents({ label: "Adventurer’s pack" }) +
      ". Count their Bulk once.",
    "Player Core 268",
    "Rules.aspx?ID=2143",
  ],
  [
    "Accomplishment XP",
    "XP experience points award moderate minor major accomplishment",
    "Per character, a minor accomplishment earns 10 XP, a moderate one 30 XP and a major one 80 XP. The GM judges the significance of the outcome.",
    "GM Core",
    "Rules.aspx?ID=2648",
  ],
  [
    "Encounter budget and XP",
    "party size two players encounter budget awards difficulty",
    "Adjust the encounter budget for party size. Award XP using the four-character baseline for the chosen threat. A trivial encounter normally earns no XP. The GM can award accomplishment XP for a meaningful outcome.",
    "GM Core",
    "Rules.aspx?ID=2716",
  ],
  [
    "Multiple attack penalty",
    "MAP agile attack second third strike",
    "On your turn the second attack normally takes −5 and subsequent attacks take −10. With an agile weapon those penalties are −4 and −8. Count all actions with the attack trait.",
    "Player Core",
    "Rules.aspx?ID=2289",
  ],
].map(([title, terms, detail, page, path]) => ({
  title,
  terms,
  detail,
  page,
  url: "https://2e.aonprd.com/" + path,
  edition: "Remaster",
  version: "table-1",
  kind: "Table reminder",
}));
