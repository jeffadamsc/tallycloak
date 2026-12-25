import { CampaignChat, RoomReadiness, BeforeBuild } from "./campaign-room.tsx";
import { gmPage, gmPages } from "./campaign-nav.tsx";
import { AskRules } from "./rules.tsx";
import { useEffect, useRef, useState } from "react";
import type {
  CampaignChange,
  CampaignInfo,
  CampaignList,
} from "../api/campaigns.ts";
import { useAccount } from "./accounts.tsx";
import { Select } from "./dropdown.tsx";
import { Icon } from "./icons.tsx";
import { api, Card, num, str, useRoster } from "./shared.tsx";
import "./campaigns.css";
import { GmMaps, PlayerMaps } from "./maps.tsx";
import { PlayerTable } from "./participation.tsx";
import { GmConsole } from "./gm-console.tsx";

type Managed = CampaignList["managed"][number];
type Joined = CampaignList["joined"][number];
type Change = (op: CampaignChange, done?: (list: CampaignList) => void) => void;

function InviteLink({
  campaign,
  change,
}: {
  campaign: Managed;
  change: Change;
}) {
  const { busy } = useRoster();
  const [replace, confirm] = useState(false);
  const [message, tell] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const url = location.origin + "/#invite=" + campaign.invite;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      tell("Link copied.");
    } catch {
      input.current?.select();
      tell("Select Copy to share this link.");
    }
  }
  return (
    <Card title="Invite players" icon="compass">
      <strong>
        {location.host} · Level {campaign.level}
      </strong>
      <RoomReadiness id={campaign.id} />
      <p>
        Send this link to your players. Each person needs your approval to join.
      </p>
      {["127.0.0.1", "localhost", "[::1]"].includes(location.hostname) && (
        <small>
          This local link works only on this device. Use a hosted game to invite
          players on other devices.
        </small>
      )}
      <div className="row">
        <input
          ref={input}
          readOnly
          aria-label="Invite link"
          onFocus={(e) => e.target.select()}
          value={url}
        />
        <button onClick={copy}>Copy link</button>
      </div>
      <small role="status">{message}</small>
      {replace ? (
        <div className="notice">
          <p>
            The previous link will stop working. Current players and requests
            will stay.
          </p>
          <div className="wrap">
            <button onClick={() => confirm(false)}>Cancel</button>
            <button
              disabled={busy}
              onClick={() => change({ action: "renew", id: campaign.id })}
            >
              Confirm replacement
            </button>
          </div>
        </div>
      ) : (
        <button className="link" onClick={() => confirm(true)}>
          Replace link
        </button>
      )}
    </Card>
  );
}

function Members({
  campaign,
  change,
  playing,
  refresh,
}: {
  campaign: Managed;
  change: Change;
  playing: boolean;
  refresh: () => void;
}) {
  const { busy } = useRoster();
  const [removing, confirm] = useState("");
  const { id, members } = campaign;
  return (
    <Card title="Players" icon="users">
      <div className="campaign-member">
        <small>Checking for join requests every 4 seconds.</small>
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={refresh}
        >
          Refresh players
        </button>
      </div>
      {!members.length && (
        <p>No players yet. Play solo or invite others to join.</p>
      )}
      {members.map((m) => (
        <div key={m.id} className="campaign-member">
          <div className="grow">
            <b>{m.name}</b>
            <small>
              {!m.active
                ? "Requested to join"
                : m.character
                  ? `${m.character.name} · Level ${m.character.level} ${m.character.role}`
                  : "Choosing a character"}
            </small>
            {m.character?.backstory && (
              <details>
                <summary>Backstory from {m.character.name}</summary>
                <p className="lines">{m.character.backstory}</p>
              </details>
            )}
          </div>
          <div className="wrap">
            {!m.active && (
              <button
                className="primary"
                disabled={busy}
                onClick={() => change({ action: "add", id, member: m.id })}
              >
                Add player
              </button>
            )}
            {removing === m.id ? (
              <>
                <button onClick={() => confirm("")}>Cancel</button>
                <button
                  disabled={busy}
                  onClick={() => change({ action: "remove", id, member: m.id })}
                >
                  Confirm removal
                </button>
              </>
            ) : (
              <button
                disabled={busy}
                onClick={() =>
                  m.active
                    ? confirm(m.id)
                    : change({ action: "remove", id, member: m.id })
                }
              >
                {m.active ? "Remove player" : "Decline"}
              </button>
            )}
          </div>
        </div>
      ))}
      <button
        className="link"
        disabled={busy}
        onClick={() => {
          if (playing) location.hash = "campaigns";
          else
            change({ action: "play", id }, () => {
              location.hash = "campaigns";
            });
        }}
      >
        <Icon name={playing ? "users" : "plus"} size={16} />
        {playing ? "My campaign character" : "Play in this campaign"}
      </button>
    </Card>
  );
}

function Manage({
  data,
  change,
  page,
  refresh,
}: {
  data: CampaignList;
  change: Change;
  page: NonNullable<ReturnType<typeof gmPage>>;
  refresh: () => void;
}) {
  const { busy } = useRoster();
  const { user } = useAccount();
  const [form, edit] = useState<"new" | "edit">();
  const key = "tallycloak-gm:" + user.id;
  const selected = page.campaign || sessionStorage.getItem(key);
  const current =
    data.managed.find((c) => c.id === selected) ??
    (page.campaign ? undefined : data.managed[0]);
  useEffect(() => {
    if (current) sessionStorage.setItem(key, current.id);
  }, [current, key]);
  if (page.campaign && !current)
    return (
      <Card icon="fort" title="Campaign unavailable">
        <p>
          This account can only manage campaigns it created. Open Player mode
          for campaigns you joined.
        </p>
        <a className="button" href="#gm">
          My GM campaigns
        </a>
      </Card>
    );
  const previous = form === "edit" ? current : undefined;
  const settings = (form || !current) && (
    <Card
      icon={previous ? "edit" : "fort"}
      title={previous ? "Edit campaign" : "New campaign"}
      className="campaign-form"
    >
      {!current && (
        <p>
          You haven’t created a campaign on this account. Create one to
          {page.id === "maps"
            ? " build a map"
            : page.id === "encounters"
              ? " plan encounters"
              : " manage players, encounters and maps"}
          . Only the creator can edit a campaign. For games you joined, open{" "}
          <a href="#campaigns">Player mode</a>.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          const settings = {
            name: str(fields, "name"),
            level: num(fields, "level"),
          };
          change(
            previous
              ? { action: "update", id: previous.id, ...settings }
              : { action: "create", ...settings },
            (list) => {
              edit(undefined);
              if (!previous)
                location.hash = "#gm/" + page.id + "/" + list.managed[0].id;
            },
          );
        }}
      >
        <label>
          Campaign name
          <input
            name="name"
            maxLength={80}
            required
            pattern=".*\S.*"
            defaultValue={previous?.name}
          />
        </label>
        <label>
          Starting level
          <input
            type="number"
            required
            min={0}
            max={20}
            name="level"
            defaultValue={previous?.level ?? 1}
          />
        </label>
        <p>
          Choose level 0–20. New character selections must match this level.{" "}
          {previous
            ? "Existing selections stay in place."
            : "You can play solo or invite others."}
        </p>
        <footer>
          {current && (
            <button type="button" onClick={() => edit(undefined)}>
              Cancel
            </button>
          )}
          <button className="primary" disabled={busy}>
            {previous ? "Save campaign" : "Create campaign"}
          </button>
        </footer>
      </form>
    </Card>
  );
  return (
    <>
      {current && (
        <div className="campaign-title">
          <div className="grow">
            <h2>{current.name}</h2>
            <p>Starting level {current.level}</p>
          </div>
          <div className="wrap campaign-actions">
            {data.managed.length > 1 && (
              <label>
                Manage campaign
                <Select
                  aria-label="Manage campaign"
                  value={current.id}
                  disabled={busy}
                  onChange={(e) => {
                    location.hash = "#gm/" + page.id + "/" + e.target.value;
                  }}
                >
                  {data.managed.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <button
              className="primary"
              disabled={busy || !!form}
              onClick={() => edit("edit")}
            >
              <Icon name="edit" size={16} />
              Edit campaign
            </button>
            <button disabled={busy || !!form} onClick={() => edit("new")}>
              <Icon name="plus" size={16} />
              New campaign
            </button>
          </div>
        </div>
      )}
      {current && settings}
      {current && <CampaignChat key={current.id} id={current.id} />}
      <div
        className="campaign-destinations"
        role="group"
        aria-label="GM navigation"
      >
        {gmPages.map((p) => (
          <button
            key={p.id}
            disabled={busy}
            aria-pressed={p.id === page.id}
            onClick={() => {
              if (p.id !== page.id)
                location.hash =
                  "#gm/" + p.id + (current ? "/" + current.id : "");
            }}
          >
            <Icon name={p.icon} size={20} />
            <span>
              {p.label}
              <small aria-hidden="true">{p.hint}</small>
            </span>
          </button>
        ))}
      </div>
      {!current ? (
        settings
      ) : page.id === "maps" ? (
        <GmMaps key={current.id} id={current.id} />
      ) : page.id === "encounters" ? (
        <GmConsole key={current.id} campaign={current} />
      ) : (
        <div className="campaign-columns">
          <Members
            key={current.id}
            campaign={current}
            change={change}
            playing={data.joined.some((c) => c.id === current.id)}
            refresh={refresh}
          />
          <InviteLink key={current.invite} campaign={current} change={change} />
        </div>
      )}
    </>
  );
}

function ManagedCampaigns({ data }: { data: CampaignList }) {
  return (
    <section className="managed-campaigns">
      <h2>Campaigns you run</h2>
      {data.managed.map((c) => (
        <div className="campaign-member" key={c.id}>
          <b className="grow">{c.name}</b>
          <div className="wrap">
            {gmPages.map((p) => (
              <a
                key={p.id}
                className="button"
                aria-label={p.label + " for " + c.name}
                href={"#gm/" + p.id + "/" + c.id}
              >
                <Icon name={p.icon} size={16} />
                {p.label}
              </a>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

function PlayerCampaign({
  campaign,
  change,
  own,
}: {
  campaign: Joined;
  change: Change;
  own: boolean;
}) {
  const { dir, open, select, busy } = useRoster();
  const { id, name, level, active, actor } = campaign;
  const chat = location.hash === "#campaigns/chat/" + id;
  const selected = dir.roster.find((r) => r.id === actor);
  const choices = dir.roster.filter((r) => r.level === level || r.id === actor);
  const [choice, pick] = useState(actor ?? "");
  return (
    <Card title={name} icon="compass">
      <p>
        Starting level {level}
        {own && " · You’re the GM"}
      </p>
      {!active ? (
        <p>
          Waiting for GM approval. We’ll check automatically. Then choose or
          build a level {level} character and save it to play.
        </p>
      ) : (
        <>
          {!selected && (
            <p>
              Approved · Choose or build a level {level} character, then save it
              to open the sheet, chat and map.
            </p>
          )}
          {!selected && <BeforeBuild id={id} level={level} />}
          {selected && (
            <div className="campaign-member">
              <b className="grow">
                Saved for play · {selected.name} · Level {selected.level}{" "}
                {selected.role}
              </b>
              <button
                disabled={busy}
                onClick={() => {
                  select(selected.id);
                  location.hash = "";
                }}
              >
                Open character
              </button>
            </div>
          )}
          {selected && (
            <>
              <CampaignChat
                key={"chat" + selected.id}
                id={id}
                actor={selected.id}
                active={chat}
              />
              <PlayerMaps id={id} actor={selected.id} />
              <PlayerTable key={selected.id} id={id} actor={selected.id} />
            </>
          )}
          {choices.length > 0 ? (
            <>
              <label>
                Campaign character
                <Select value={choice} onChange={(e) => pick(e.target.value)}>
                  <option value="">No character selected</option>
                  {choices.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} · Level {r.level} {r.role} · {r.id.slice(0, 6)}
                    </option>
                  ))}
                </Select>
              </label>
              <small>
                {(choice || null) !== actor && (
                  <strong>
                    Unsaved ·{" "}
                    {choice
                      ? dir.roster.find((r) => r.id === choice)?.name
                      : "Remove selection"}
                    .{" "}
                  </strong>
                )}
                New selections must be level {level}.
                {!own &&
                  " The GM sees your character’s name, class, level and anything you write in Backstory for the GM."}
              </small>
            </>
          ) : (
            <p>
              You have no level {level} characters yet. Build one here or return
              to your roster to import one.
            </p>
          )}
          <div className="wrap">
            {choices.length > 0 && (
              <button
                className="primary"
                disabled={busy || (choice || null) === actor}
                onClick={() =>
                  change({ action: "choose", id, actor: choice || null })
                }
              >
                {choice || !actor ? "Save character" : "Clear selection"}
              </button>
            )}
            <button
              disabled={busy}
              onClick={() => open("Build character", String(level))}
            >
              Build at level {level}
            </button>
          </div>
        </>
      )}
    </Card>
  );
}

export function Campaigns({ route, error }: { route: string; error: string }) {
  const { user, logout } = useAccount();
  const { task, busy, close } = useRoster();
  const gm = gmPage(route);
  const invite = route.startsWith("#invite=") ? route.slice(8) : "";
  const [data, show] = useState<CampaignList>();
  const [preview, offer] = useState<CampaignInfo>();
  const [failure, fail] = useState("");
  const [refresh, reload] = useState(0);
  const watching = gm?.id === "settings" || (!gm && !invite);
  const paused = watching && busy;
  useEffect(() => {
    if (paused) return;
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    fail("");
    function load() {
      Promise.all([
        api<CampaignList>("campaigns"),
        invite ? api<CampaignInfo>("campaign-invite", { invite }) : undefined,
      ])
        .then(([list, info]) => {
          if (!current) return;
          show(list);
          offer(info);
          if (
            watching &&
            (gm?.id === "settings"
              ? list.managed.length
              : list.joined.some((c) => !c.active))
          )
            timer = setTimeout(load, 4000);
        })
        .catch((e) => {
          if (current) fail(e.message);
        });
    }
    load();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [invite, refresh, watching, paused, gm?.id]);
  const change: Change = (op, done) =>
    task(async () => {
      const list = await api<CampaignList>("campaign", op);
      show(list);
      done?.(list);
    });
  const exit = () => {
    close();
    location.hash = "";
  };
  const already = preview && data?.joined.some((c) => c.id === preview.id);
  const own = preview && data?.managed.some((c) => c.id === preview.id);
  return (
    <div className="campaigns">
      <header>
        <div className="container campaign-bar">
          <button className="brand" disabled={busy} onClick={exit}>
            <Icon name="logo" size={34} />
            Tallycloak
          </button>
          <small className="grow">{user.name}</small>
          <button className="link" disabled={busy} onClick={() => task(logout)}>
            Sign out
          </button>
        </div>
      </header>
      <div className="hero">
        <div className="container campaign-heading">
          <div>
            <button disabled={busy} className="link" onClick={exit}>
              <span aria-hidden="true">←</span> Back to characters
            </button>
            <h1>{invite ? "Campaign invitation" : "Campaigns"}</h1>
          </div>
          {!invite && (
            <div
              role="group"
              aria-label="Campaign mode"
              className="campaign-switch"
            >
              <button
                disabled={busy}
                aria-pressed={!gm}
                onClick={() => {
                  close();
                  location.hash = "campaigns";
                }}
              >
                <Icon name="users" size={17} />
                Player mode
              </button>
              <button
                disabled={busy}
                aria-pressed={!!gm}
                onClick={() => {
                  close();
                  location.hash = "gm";
                }}
              >
                <Icon name="fort" size={17} />
                GM mode
              </button>
            </div>
          )}
        </div>
      </div>
      <main className="container">
        {(error || failure) && (
          <div role="alert" className="error">
            {error || failure}
          </div>
        )}
        {!failure && !data && <p>Loading campaigns…</p>}
        {data &&
          (invite ? (
            preview && (
              <Card
                icon="compass"
                className="campaign-form"
                title={preview.name}
              >
                <p>
                  Starting level {preview.level} · {location.host}
                </p>
                <p>
                  After approval, save your character in Player mode to open
                  campaign chat and the shared map.
                </p>
                {own || already ? (
                  <button
                    onClick={() =>
                      location.replace(
                        own ? "#gm/settings/" + preview.id : "#campaigns",
                      )
                    }
                  >
                    {own ? "Manage campaign" : "View my campaigns"}
                  </button>
                ) : (
                  <>
                    <p>
                      The GM will see your account name ({user.name}). Once
                      approved, you can choose a character to share its name,
                      class and level.
                    </p>
                    <footer>
                      <button disabled={busy} onClick={exit}>
                        Cancel
                      </button>
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() =>
                          change({ action: "join", invite }, () =>
                            location.replace("#campaigns"),
                          )
                        }
                      >
                        Request to join
                      </button>
                    </footer>
                  </>
                )}
              </Card>
            )
          ) : gm ? (
            <Manage
              data={data}
              change={change}
              page={gm}
              refresh={() => reload((n) => n + 1)}
            />
          ) : data.joined.length || data.managed.length ? (
            <>
              {route.startsWith("#campaigns/chat/") &&
                !data.joined.some(
                  (c) => c.actor && route.endsWith("/" + c.id),
                ) && (
                  <p role="alert">
                    Chat requires an approved membership and a saved character
                    in this campaign.
                  </p>
                )}
              {!!data.joined.length && <h2>Campaigns you play in</h2>}
              <div className="campaign-columns">
                {data.joined.map((c) => (
                  <PlayerCampaign
                    key={c.id + c.actor + c.level}
                    campaign={c}
                    own={data.managed.some((m) => m.id === c.id)}
                    change={change}
                  />
                ))}
              </div>
              {!!data.managed.length && <ManagedCampaigns data={data} />}
            </>
          ) : (
            <Card
              title="No campaigns yet"
              icon="compass"
              className="campaign-form"
            >
              <p>
                Open an invitation link from your GM to join a campaign. To run
                your own, switch to GM mode.
              </p>
              <p>
                Playing solo? You can keep using your character sheet on its
                own, or create a campaign and choose “Play in this campaign”.
              </p>
            </Card>
          ))}
        {!invite && <AskRules />}
        {(!invite || failure) && (
          <button
            className="link campaign-refresh"
            disabled={busy}
            onClick={() => {
              close();
              reload(refresh + 1);
            }}
          >
            <Icon name="history" size={16} />
            Refresh
          </button>
        )}
      </main>
    </div>
  );
}
