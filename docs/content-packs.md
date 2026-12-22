# Local content packs

Tallycloak keeps the original `wayfinder-1` format identifier so existing files and their review digests stay valid.

All signed-in players can use and export shared packs. The [pack manager](../README.md#player-accounts) controls installation and activation for the whole installation.

Use **Settings → Content packs** for original material or content you have permission to use locally. Select a JSON file up to 3 MB, paste JSON, or choose **Load example**. Review the records, source, revision and digest. Confirm your rights before enabling the pack. Enabling or disabling affects the entire local roster and invalidates outstanding action previews. Refresh other windows.

```json
{
  "format": "wayfinder-1",
  "title": "Trail supplies",
  "revision": "1",
  "source": "Original material for my table",
  "rights": "original",
  "entries": [
    {
      "kind": "Equipment",
      "name": "Copper trail markers",
      "category": "Tools",
      "level": 0,
      "bulk": 1,
      "price": 5,
      "pack": 10
    },
    {
      "kind": "Spell",
      "name": "Lantern Thread",
      "rank": 1,
      "traditions": ["Arcane", "Primal"],
      "description": "Mark the end of a rope."
    },
    {
      "kind": "Class feat",
      "name": "Trail Map",
      "role": "Ranger",
      "level": 2
    }
  ]
}
```

Choose `original` for your work or `authorized` for content you have permission to use. Keep source and revision meaningful. Each pack accepts 1–5,000 entries with unique names. The [schema](../packages/content/packs.ts) rejects unknown fields and collisions with active entries.

- **Equipment** uses copper and tenths of Bulk per lot. In the example, 5 cp buys ten markers weighing 1 light Bulk altogether. Optional weapon and armor profiles enable strike or armor calculations.
- **Staves** use the Equipment category `Staves`, a lot size of one and a spell list such as `"staff": [{"label":"Heal","rank":1}]`. Every listed spell needs a matching local spell record with an eligible tradition. Include lower-rank entries explicitly.
- **Spell** uses rank 0 for cantrips. Choose one or more traditions. Check rarity and class-specific access separately.
- **Class, ancestry, heritage, background and feats** add guided choices. Supply enough choices for the target levels. Verify prerequisites, proficiency tracks and special grants manually.
- **Rules and references** can include actions, abilities, conditions, creatures, hazards, rituals, traits, languages, formulas and archetype notes. Descriptions are plain text. Records cannot run scripts.

Use the source filter in **Reference** to inspect an active pack. **Export** saves a copy of its normalized data. Keep packs with your character backups. A whole-roster SQLite backup also captures the installed packs.

Disable an earlier revision before installing one with the same title. Switch back by disabling the newer revision and enabling the prior one. Characters retain stored selections. Restore the appropriate pack before recalculation, advancement or editing. Content changes have their own enable and disable controls outside character undo history.
