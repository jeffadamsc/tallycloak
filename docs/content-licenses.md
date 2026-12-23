# Content inventory

Version `notes-1` contains six original, short reference notes. The manifest in [catalog.ts](../packages/content/catalog.ts) identifies each note’s title, kind, edition, book or page, link, version and automation status. SQLite indexes the notes alongside the `local-2` selection and reminder records. The [catalog](../packages/content/catalog.ts) assigns source links, record kinds and coverage labels at runtime. Search links are discovery aids and do not establish redistribution permission. The sample build and application code are original. The sample uses Pathfinder names for its choices, equipment and spells. [Artwork provenance](artwork.md) covers both local PNGs.

| Source | Review decision |
| --- | --- |
| [Pathbuilder](https://pathbuilder2e.com/) and [Pathmuncher workflow](https://docs.ddb.mrprimate.co.uk/docs/pathmuncher/getting-started) | Accept user-provided JSON only. Preserve it privately. No remote ID fetch or enumeration. No stable official schema assumed. |
| [Archives of Nethys](https://2e.aonprd.com/) | Use links for individual checks. No upstream HTML, catalog dumps or artwork ingested. |
| [Foundry PF2e release 8.7.2](https://github.com/foundryvtt/pf2e/releases/tag/pf2e-8.7.2) · [42040d8](https://github.com/foundryvtt/pf2e/commit/42040d8) | Candidate only. No code, packs, art, notices or platform components reused. Pack inventory, exact full revision and per-record permissions remain unverified. |
| [Ollama tool calling](https://docs.ollama.com/capabilities/tool-calling) | Optional local endpoint. No bundled model, external provider credentials or external rule text. |

## Builder and equipment sources

The [creature benchmarks](../packages/content/npcs.ts) and [starter cards](../packages/content/npc-starters.ts) use mechanical values from [GM Core, Building Creatures](https://2e.aonprd.com/Rules.aspx?ID=2874) and guidance from [Building NPCs](https://2e.aonprd.com/Rules.aspx?ID=2919). NPC profiles, tactical prompts and the North Gate scenario were written for Tallycloak.

The [index comparison](core-index.md) links to the [Player Core](https://2e.aonprd.com/Sources.aspx?ID=216), [Player Core 2](https://2e.aonprd.com/Sources.aspx?ID=227) and [GM Core](https://2e.aonprd.com/Sources.aspx?ID=218) listings used to check names and mechanical data. The core tables store identifiers, rules facts and short play guidance. The review queue links individual records to the corresponding rules. See [trait guidance](../packages/content/trait-reference.ts), [player references](../packages/content/player-reference.ts), [GM references](../packages/content/gm-reference.ts) and [hazards and vehicles](../packages/content/gm-core.ts).

The application uses original logic and locally authored tables for selected mechanical facts. [Class and creation data](../packages/content/creation.ts), [feature reminders](../packages/content/features.ts), [class options](../packages/content/options.ts), [spells](../packages/content/spells.ts), [archetype checks](../packages/domain/archetypes.ts), [class decisions](../packages/domain/decisions.ts), [ancestry profiles](../packages/domain/profile.ts), [equipment](../packages/content/gear.ts), [weapon statistics](../packages/domain/strikes.ts) and [starting budgets](../packages/domain/starting.ts) are separate from the six reference notes. See [coverage and rule links](rules-coverage.md). The tables contain short names, numbers and reminders. No Pathbuilder database, third-party packs, upstream rule descriptions or images are bundled. Check each source and its required attribution before distribution.

Rule checks use individual class and archetype pages linked from [rules coverage](rules-coverage.md), selected level and name checks such as the [Commander example](https://pathdb.net/feat/defiant-banner), and [Paizo errata](https://paizo.com/pathfinder/faq) for updated firearm costs. These sources are for checking mechanical facts and linking only. The application reads [local Tallycloak packs](content-packs.md) only after explicit review. Each record inherits its pack’s title, revision, source and rights declaration. The pack digest identifies the reviewed data. This declaration records the local operator’s decision and conveys no redistribution rights.

The [play prompts](../packages/content/play.ts), [school options](../packages/content/curricula.ts), [versatile heritages](../packages/content/heritages.ts) and [mythic choices](../packages/content/mythic.ts) use original short labels, reminders and selected mechanical facts. See the individual sources in [rules coverage](rules-coverage.md). The [Pathbuilder release notes](https://pathbuilder2e.com/patchnotes.html?v=77) inform feature comparisons only.

The [feat fact table](../packages/content/feat-facts.ts) links individual mechanical profiles to Archives of Nethys where identified. The associated timing, cost and effect prompts are local summaries. The [feat audit](feat-coverage.md) distinguishes three unconfirmed names and a playtest option from individual published links. The [chapter audit](player-rules-audit.md) includes character-facing GM rules and documents remaining source checks.

## Before importing external packs

Review [Paizo licenses](https://paizo.com/licenses), [ORC](https://paizo.com/orclicense), [Community Use update](https://paizo.com/blog/updates-on-the-community-use-policy-and-fan-content-policy), [Fan Content](https://paizo.com/licenses/fancontent) and [Compatibility](https://paizo.com/licenses/compatibility) for the actual intended use. Keep OGL, ORC, code licenses and art permissions separate. No clearance for external pack distribution is assumed.

Require an immutable revision and hashes, inventory by category and edition, notices, exclusions and a decision per record for transformation, indexing, display, redistribution and model access. Quarantine unverified records. This local build uses the original-data fallback until that review is complete.
