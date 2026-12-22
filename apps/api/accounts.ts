import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import type { Store } from "../../packages/storage/store.ts";

export type Player = { id: string; name: string; managePacks: boolean };
export type Session = {
  user: Player | null;
  expires: number | null;
  google: boolean;
  claimable: boolean;
};

export class AccountError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
const credentials = z.object({
  username: z
    .string()
    .trim()
    .regex(
      /^[a-zA-Z0-9_.-]{3,40}$/,
      "Use 3–40 letters, numbers, dots, underscores or hyphens.",
    ),
  password: z.string().min(1).max(256),
});
const lifetime = 7 * 24 * 3600;
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
function passwordHash(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, hash) => (error ? reject(error) : resolve(hash)),
    );
  });
}
export function cookieValue(header: string | undefined, name: string) {
  return (
    header
      ?.split(/;\s*/)
      .find((c) => c.startsWith(name + "="))
      ?.slice(name.length + 1) ?? ""
  );
}
function player(row: Record<string, unknown>): Player {
  return {
    id: String(row.id),
    name: String(row.name),
    managePacks: !!row.manager,
  };
}

export class Accounts {
  private store: Store;
  private attempts = new Map<string, { count: number; until: number }>();
  private hashing = 0;
  claimCode?: string;

  private readonly hosted: boolean;
  readonly cookieName: string;
  constructor(store: Store, hosted = false) {
    this.hosted = hosted;
    this.cookieName = hosted ? "__Host-tallycloak" : "tallycloak";
    this.store = store;
    store.db.exec(`
      CREATE TABLE IF NOT EXISTS players(
        id TEXT PRIMARY KEY, name TEXT NOT NULL, username TEXT UNIQUE COLLATE NOCASE,
        salt TEXT, hash BLOB, google TEXT UNIQUE, manager INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(
        digest TEXT PRIMARY KEY, player TEXT NOT NULL REFERENCES players(id), expires INTEGER NOT NULL);
    `);
    if (store.db.prepare("SELECT 1 FROM actors WHERE owner='' LIMIT 1").get())
      this.claimCode = randomBytes(16).toString("hex");
  }

  private create(
    name: string,
    local?: { salt: string; hash: Buffer },
    google?: string,
  ): Player {
    const db = this.store.db;
    const id = randomUUID();
    db.prepare(
      `INSERT INTO players(id,name,username,salt,hash,google,manager)
      VALUES(?,?,?,?,?,?,? AND NOT EXISTS(SELECT 1 FROM players) AND NOT EXISTS(SELECT 1 FROM actors WHERE owner=''))`,
    ).run(
      id,
      name,
      local ? name : null,
      local?.salt ?? null,
      local?.hash ?? null,
      google ?? null,
      this.hosted ? 0 : 1,
    );
    return player(db.prepare("SELECT * FROM players WHERE id=?").get(id)!);
  }

  google(subject: string, email: string): Player {
    // A verified email is a display label. Only the provider subject identifies a returning player.
    const row = this.store.db
      .prepare(
        "UPDATE players SET name=? WHERE google=? RETURNING id,name,manager",
      )
      .get(email, subject);
    return row ? player(row) : this.create(email, undefined, subject);
  }

  async password(mode: "login" | "register", body: unknown): Promise<Player> {
    const { username, password } = credentials.parse(body);
    if (mode === "register" && password.length < 12)
      throw new AccountError(
        400,
        "Use at least 12 characters for your password.",
      );
    const key = username.toLowerCase(),
      now = Date.now();
    for (const [name, a] of this.attempts)
      if (a.until <= now) this.attempts.delete(name);
    const limit = this.attempts.get(key) ?? { count: 0, until: now + 60000 };
    if (limit.count >= 6 || this.hashing >= 4 || this.attempts.size >= 500)
      throw new AccountError(429, "Too many attempts. Try again in a minute.");
    limit.count++;
    this.attempts.set(key, limit);
    const db = this.store.db;
    const lookup = () =>
      db.prepare("SELECT * FROM players WHERE username=?").get(username);
    const row = lookup();
    // Run the same derivation for unknown usernames and failed password checks.
    const salt = String(row?.salt ?? randomBytes(16).toString("hex"));
    this.hashing++;
    try {
      const hash = await passwordHash(password, salt);
      if (mode === "register") {
        if (lookup()) throw new AccountError(400, "That username is taken.");
        this.attempts.delete(key);
        return this.create(username, { salt, hash });
      }
      if (!row || !timingSafeEqual(hash, row.hash as Uint8Array))
        throw new AccountError(401, "Incorrect username or password.");
      this.attempts.delete(key);
      return player(row);
    } finally {
      this.hashing--;
    }
  }
  claim(user: Player, code: unknown) {
    if (!this.claimCode || code !== this.claimCode)
      throw new AccountError(400, "Invalid or already used claim code.");
    this.store.write(() => {
      if (!this.store.forOwner(user.id).claimLegacy())
        throw new AccountError(400, "Roster already claimed.");
      this.store.db
        .prepare("UPDATE players SET manager=1 WHERE id=?")
        .run(user.id);
    });
    this.claimCode = undefined;
  }

  current(token: string) {
    if (!token) return null;
    const row = this.store.db
      .prepare(
        `SELECT id,name,manager,expires FROM players JOIN sessions ON sessions.player=players.id
      WHERE digest=? AND expires>?`,
      )
      .get(digest(token), Date.now());
    return row ? { user: player(row), expires: Number(row.expires) } : null;
  }
  sessionCookie(previous: string, user?: Player) {
    const expires = user ? Date.now() + lifetime * 1000 : null;
    const token = user ? randomBytes(32).toString("base64url") : "";
    this.store.write(() => {
      this.store.db
        .prepare("DELETE FROM sessions WHERE digest=? OR expires<=?")
        .run(digest(previous), Date.now());
      if (user)
        this.store.db
          .prepare("INSERT INTO sessions VALUES(?,?,?)")
          .run(digest(token), user.id, expires);
    });
    return {
      expires,
      cookie:
        this.cookieName +
        "=" +
        token +
        (this.hosted ? "; Secure; Path=/" : "; Path=/v1/") +
        "; HttpOnly; SameSite=Strict; Max-Age=" +
        (user ? lifetime : 0),
    };
  }
}
