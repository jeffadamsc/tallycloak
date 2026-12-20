# Local solo play

Keep a separate SQLite stream for each character. One local user owns each stream. Full resolved frames cost more disk than individual field patches but make replay and reversal independent of changing rule code. Save an indexed projection and a receipt in the same write transaction. Keep undo and redo on the current branch. A new edit clears redo. Recovery always forks a new save.

Treat imported numbers as confirmed totals including permanent gear. For confirmed profiles, apply only the progression differences between levels and supported temporary adjustments. Guided builds calculate starting values from choices and use differences for equipment and advancement, preserving manual corrections. Unverified choices remain manual. Only explicit elapsed seconds advance game time. Never infer elapsed days from wall time.

The server owns revision checks and short-lived plans. The user reviews changes before committing. A trusted UI may invoke explicit single-step undo and redo. The optional model only proposes commands for the current save. No provider means no model calls.

Prefer selective conversion of approved records into an original engine. Reusing isolated upstream logic would need a dependency and license review. Embedding a virtual tabletop brings platform dependencies irrelevant to a solo tracker. Use original data and links while external packs remain unapproved.
