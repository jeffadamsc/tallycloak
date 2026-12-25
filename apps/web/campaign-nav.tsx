import { Icon } from "./icons.tsx";
import { useRoster } from "./shared.tsx";

export const gmPages = [
  {
    id: "settings",
    label: "Campaign settings",
    icon: "settings",
    hint: "Players & invites",
  },
  {
    id: "encounters",
    label: "Encounters",
    icon: "sword",
    hint: "Create & manage",
  },
  { id: "maps", label: "Maps", icon: "layers", hint: "Build & play" },
] as const;

export function gmPage(hash: string) {
  const [base, page, campaign, extra] = hash.split("/");
  if (base !== "#gm" || extra !== undefined) return;
  const current = gmPages.find((p) => p.id === (page || "settings"));
  if (current) return { ...current, campaign };
}

export function campaignRoute(hash: string) {
  return (
    hash === "#campaigns" ||
    /^#campaigns\/chat\/[a-f0-9-]{36}$/.test(hash) ||
    hash.startsWith("#invite=") ||
    !!gmPage(hash)
  );
}

export function CampaignShortcuts() {
  const { busy, close } = useRoster();
  return (
    <div
      className="campaign-shortcuts"
      role="group"
      aria-label="Campaign tools"
    >
      {(
        [
          { label: "Campaigns", icon: "compass", hash: "#campaigns" },
          { label: "GM mode", icon: "fort", hash: "#gm" },
          ...gmPages.slice(1).map((p) => ({ ...p, hash: "#gm/" + p.id })),
        ] as const
      ).map(({ label, icon, hash }) => (
        <button
          key={hash}
          aria-label={label}
          title={
            hash === "#campaigns"
              ? "Player mode · character, chat and map"
              : "GM tools · " + label
          }
          disabled={busy}
          onClick={() => {
            close();
            location.hash = hash;
          }}
        >
          <Icon name={icon} size={17} />
          {hash === "#campaigns"
            ? "Campaigns · Play"
            : hash === "#gm"
              ? label
              : "GM " + label}
        </button>
      ))}
    </div>
  );
}
