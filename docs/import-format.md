# Pathbuilder adapter 2

Use a file or pasted JSON up to 1 MiB, with a maximum nesting depth of 30. A bare object or a `build` wrapper must contain a nonempty name and integer level. The adapter rejects markup and unsafe property names.

A minimal synthetic example follows.

```json
{"build":{"name":"Mira","level":3,"class":"Bard","ancestry":"Human","maxHP":29,"acTotal":{"acTotal":19},"focusPoints":1,"money":{"gp":3},"equipment":[["Torch",2]]}}
```

The adapter reads explicit HP and defense totals, speed, focus capacity, coins, simple gear, spell lists, prepared copies, per-day counts, the first reported familiar, named familiar abilities, and recognized companions or eidolons. Confirm template and HP suggestions on the Companions page. Check the preview before saving. A missing maximum, class or ancestry must be filled in. Missing saves and Perception can stay blank. Explicit totals take priority. When components are available the adapter can calculate missing HP and Speed and estimate saves and Perception from the exported proficiency ranks, attributes and level. Check these estimates for gear and other bonuses.

The import form uses `currentHP` or `currentHp` when supplied, including zero. If both are missing, enter **Current HP** or select **Use maximum HP**. For Mira in the example above, enter 19 to start at 19/29 HP. **Use maximum HP** fills only the character’s HP. The separate full recovery option also refills resource pools.

The wallet preserves pp, gp, sp and cp. Known gear names match without case or apostrophe differences. Recognized fundamental runes contribute to list value. Unknown materials and runes need a price check. The importer looks up packed items in `equipmentContainers` to display container names. Review equipment and investment flags, especially if the export marks ordinary gear as invested.

For sorcerers, a special such as `Bloodline: Imperial` supplies the suggested bloodline. The importer also keeps the selected skill for Assurance. Check these choices in **Build → Review current level**.

**Build → Review current level** proposes attribute modifiers from scores or direct modifiers. For scores, odd values of 19 or more suggest pending boosts. When a complete breakdown is present, **Attribute history from import** shows each boost source, ancestry flaws and level choices through the current level. Later proposed boosts stay out of the active totals. Skill and Lore training values of 2, 4, 6 and 8 map to trained through legendary. Feat tuples use name, category and level where available. When available, the boost history fills missing values through the current level and flags discrepancies with exported totals. Unresolved attributes show a dash on the sheet and a blank input during review. Verify the suggestions against your source. The importer accepts abbreviated and full attribute names. It suggests a class path from a single exact match among reported class choices, specials or feats. Resolve ambiguous paths in **Review current level**. Confirming preserves current totals. Skip this review if you plan to keep leveling in Pathbuilder.

**Build → Character details** displays supplied identity fields, languages, senses, defenses, special abilities and formula names. These are descriptive. Nested data without a recognized name stays in the original export. **Edit details** changes individual values through the same review and undo flow as gameplay.

Spell groups preserve caster names and ranks. Spontaneous spells from the same caster share the remaining slots of their rank. Imported prepared copies use individual one-use pools. The rank header counts the available copies even when a search hides some spells. Known spells from prepared casters also appear in the spellbook. Unfilled exported daily slots appear under their own ranks. Verify prepared lists, caster types and starting availability before play. See this [example of exported fields](https://github.com/MrPrimate/pathmuncher/issues/49) for context. A confirmed profile supports future level changes. Reconstructing every past choice requires a guided build.

The importer reads focus spells and focus cantrips grouped by tradition and casting attribute in `focus`. Focus spells use the shared Focus Points pool. If the export lacks a positive focus capacity, the preview flags the spell for manual entry. Focus cantrips remain available at will.

The original file is retained for a new import. Unmapped top-level fields appear in the report. Complex choices, gear internals, runes, feats, variants, additional familiars and many nested details may exist only in the original. Check slot costs and statistics against your sheet.

## Compare without importing

Open **Import JSON → Review import → Check against**. The comparison shows differences first. Expand matching values to inspect the remaining comparable fields. It compares base defenses before temporary conditions, six available attribute modifiers with partial boosts, reported skill ranks, feat levels, coin counts, item quantities, spells, focus and combined daily slots by rank. An asterisk marks estimates. Missing data and entries present only on the local character are omitted.

To check the same fields from the command line, use `npm run compare -- tallycloak-backup.json pathbuilder.json`. It validates the backup and compares its final snapshot with the export. The command prints mismatches, warnings and unknown key counts. Differences produce a nonzero exit status. A match covers only the adapter’s fields. Keep these private files outside the repository.

## Update a baseline

The optional baseline comparison uses the new export for editable totals only. It retains the existing runtime and original source file. A reduction in maximum HP can clamp HP after review. Use a separate import when the new export needs its own complete archive.
