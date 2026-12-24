import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Store } from "../../packages/storage/store.ts";
import { AccountError } from "./accounts.ts";

const id = z.string().uuid();
const settings = {
  name: z.string().trim().min(1).max(80),
  level: z.number().int().min(0).max(20),
};
const change = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), ...settings }),
  z.object({ action: z.literal("update"), id, ...settings }),
  z.object({ action: z.literal("renew"), id }),
  z.object({ action: z.literal("join"), invite: z.string() }),
  z.object({ action: z.literal("play"), id }),
  z.object({ action: z.literal("add"), id, member: id }),
  z.object({ action: z.literal("remove"), id, member: id }),
  z.object({ action: z.literal("choose"), id, actor: id.nullable() }),
]);

export type CampaignChange = z.infer<typeof change>;
export type CampaignInfo = { id: string; name: string; level: number };
export type CampaignList = ReturnType<typeof campaigns>;
const token = () => randomBytes(24).toString("base64url");

export function setupCampaigns(store: Store) {
  store.db.exec(`
    CREATE TABLE IF NOT EXISTS campaigns(
      id TEXT PRIMARY KEY, gm TEXT NOT NULL REFERENCES players(id),
      name TEXT NOT NULL, level INTEGER NOT NULL CHECK(level BETWEEN 0 AND 20),
      invite TEXT NOT NULL UNIQUE);
    CREATE INDEX IF NOT EXISTS campaigns_by_gm ON campaigns(gm);
    CREATE TABLE IF NOT EXISTS campaign_members(
      id TEXT PRIMARY KEY, campaign TEXT NOT NULL REFERENCES campaigns(id),
      player TEXT NOT NULL REFERENCES players(id), active INTEGER NOT NULL,
      actor TEXT REFERENCES actors(id) ON DELETE SET NULL, UNIQUE(campaign,player));
    CREATE INDEX IF NOT EXISTS memberships_by_player ON campaign_members(player);
  `);
}

export function campaigns(store: Store) {
  const managed = store.db
    .prepare(
      "SELECT id,name,level,invite FROM campaigns WHERE gm=? ORDER BY rowid DESC",
    )
    .all(store.owner) as (CampaignInfo & { invite: string })[];
  const joined = store.db
    .prepare(
      `SELECT c.id,c.name,c.level,m.active,m.actor FROM campaign_members m
    JOIN campaigns c ON c.id=m.campaign WHERE m.player=? ORDER BY m.rowid DESC`,
    )
    .all(store.owner) as (CampaignInfo & {
    active: number;
    actor: string | null;
  })[];
  const members = store.db.prepare(
    `SELECT m.id,p.name,m.player,m.actor,m.active FROM campaign_members m
    JOIN players p ON p.id=m.player WHERE m.campaign=? ORDER BY m.active,m.rowid`,
  );
  return {
    managed: managed.map((c) => ({
      ...c,
      members: members.all(c.id).map((m) => ({
        id: String(m.id),
        name: String(m.name),
        active: !!m.active,
        character:
          m.active && m.actor
            ? store.forOwner(String(m.player)).characterSummary(String(m.actor))
            : null,
      })),
    })),
    joined: joined.map((c) => ({ ...c, active: !!c.active })),
  };
}

export function invitation(store: Store, invite: unknown): CampaignInfo {
  const campaign = store.db
    .prepare("SELECT id,name,level FROM campaigns WHERE invite=?")
    .get(z.string().parse(invite));
  if (!campaign)
    throw new AccountError(
      404,
      "This invitation is invalid or has been replaced. Ask the GM for a new link.",
    );
  return campaign as CampaignInfo;
}

export function changeCampaign(store: Store, body: unknown) {
  const op = change.parse(body);
  const { db, owner } = store;
  store.write(() => {
    if (op.action === "create") {
      db.prepare(
        "INSERT INTO campaigns(id,gm,name,level,invite) VALUES(?,?,?,?,?)",
      ).run(randomUUID(), owner, op.name, op.level, token());
      return;
    }
    const campaign =
      op.action === "join" ? invitation(store, op.invite).id : op.id;
    if (op.action === "choose") {
      const membership = db
        .prepare(
          `SELECT c.level FROM campaigns c JOIN campaign_members m ON m.campaign=c.id
        WHERE c.id=? AND m.player=? AND m.active=1`,
        )
        .get(campaign, owner);
      if (!membership)
        throw new AccountError(
          403,
          "You need to be a player in this campaign.",
        );
      if (
        op.actor &&
        store.characterSummary(op.actor).level !== membership.level
      )
        throw new AccountError(
          400,
          "Choose a level " + membership.level + " character.",
        );
      db.prepare(
        "UPDATE campaign_members SET actor=? WHERE campaign=? AND player=?",
      ).run(op.actor, campaign, owner);
      return;
    }
    const gm = db
      .prepare("SELECT 1 FROM campaigns WHERE id=? AND gm=?")
      .get(campaign, owner);
    if (op.action === "join" || op.action === "play") {
      // An invite only requests a seat. Only the GM can seat themselves directly.
      if (op.action === "join" && gm)
        throw new AccountError(
          400,
          "You already run this campaign. Choose Play in this campaign in GM mode.",
        );
      if (op.action === "play" && !gm)
        throw new AccountError(403, "Only the GM can do that.");
      db.prepare(
        `INSERT INTO campaign_members(id,campaign,player,active) VALUES(?,?,?,?)
        ON CONFLICT(campaign,player) DO NOTHING`,
      ).run(randomUUID(), campaign, owner, gm ? 1 : 0);
      return;
    }
    if (!gm)
      throw new AccountError(403, "Only the GM can manage this campaign.");
    if (op.action === "update") {
      db.prepare("UPDATE campaigns SET name=?,level=? WHERE id=?").run(
        op.name,
        op.level,
        campaign,
      );
    } else if (op.action === "renew") {
      db.prepare("UPDATE campaigns SET invite=? WHERE id=?").run(
        token(),
        campaign,
      );
    } else {
      const result = db
        .prepare(
          op.action === "add"
            ? "UPDATE campaign_members SET active=1 WHERE campaign=? AND id=?"
            : "DELETE FROM campaign_members WHERE campaign=? AND id=?",
        )
        .run(campaign, op.member);
      if (!result.changes)
        throw new AccountError(
          404,
          "This player is no longer listed. Refresh the campaign.",
        );
    }
  });
  return campaigns(store);
}
