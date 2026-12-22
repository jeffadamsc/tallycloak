# Player accounts and private rosters

Each player signs in before opening a sheet. Players can register and sign in with a username and password offline. Configuring Google OAuth adds a second sign-in option. Each account owns its characters, imports, backups, history, previews and recoveries. Sign out returns to sign-in and clears the displayed sheet. Keep the existing loopback default.

## Approaches

The approved approach requires sign-in on every installation. It gives all character operations one access rule and keeps unclaimed saves private. Optional accounts would keep the old solo startup but introduce a second access path to protect. Automatically assigning saves to the first registrant could give an unrelated player the entire old roster.

## Implementation choices

- Keep one SQLite database. Migrate the existing roster in place, preserving character IDs, event streams and receipts. An authenticated player can claim the old roster once using a random code printed in the server terminal. Restarting before a claim replaces the code. New players get their own editable sample.
- Derive ownership only from an expiring server session with an HttpOnly cookie. Check ownership in storage, including retry and review keys. Share installed content packs across the installation. Only the player who claims the legacy roster (or the first account on a fresh installation) can change them because changes affect every player. Never include credentials or account identity in character backups.
- Use salted password hashes, throttle failed attempts and preserve the existing origin checks. Enable Google's authorization code flow only with a client ID and secret. Identify Google players by their verified Google subject. Keep password and Google accounts separate even if their names match.
- Keep active character preferences per account. Test attempted cross-account reads, writes and restore operations, old database upgrades, session expiry and logout, Google success and failure with a fake provider, and the sign-in screen at both browser sizes.

Public hosting, account linking, password recovery by email and character sharing are outside this change. The builder selects the library, route names, configuration names and presentation within the existing app.
