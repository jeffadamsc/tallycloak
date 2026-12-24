import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, Player } from "../api/accounts.ts";
import { api, setPlayer } from "./shared.tsx";
import { campaignRoute } from "./campaign-nav.tsx";
import { Icon } from "./icons.tsx";
import "./accounts.css";

const account = createContext<{
  user: Player;
  logout: () => Promise<void>;
  claimable: boolean;
  showClaim: () => void;
}>(null!);
export const useAccount = () => useContext(account);
const changeKey = "tallycloak-session";
const destinationKey = "tallycloak-invitation";

export function AccountGate({ children }: { children: ReactNode }) {
  const [session, update] = useState<Session>();
  const [register, create] = useState(false),
    [skip, skipClaim] = useState(false);
  const [busy, wait] = useState(false),
    [error, fail] = useState(
      new URLSearchParams(location.search).get("auth") === "failed"
        ? "Google sign-in failed or was cancelled. Try again."
        : "",
    );
  function show(next: Session) {
    setPlayer(next.user?.id);
    update(next);
    create(false);
    skipClaim(false);
  }
  function changed(next: Session) {
    show(next);
    localStorage.setItem(changeKey, crypto.randomUUID());
  }
  useEffect(() => {
    const auth = new URLSearchParams(location.search).get("auth");
    if (auth) {
      // The provider returns to a fixed callback. Restore only this tab’s campaign destination.
      const saved = sessionStorage.getItem(destinationKey);
      sessionStorage.removeItem(destinationKey);
      history.replaceState(
        null,
        "",
        saved && campaignRoute(saved) ? "/" + saved : "/",
      );
    }
    const refresh = () => location.reload();
    const storage = (e: StorageEvent) => {
      if (e.key === changeKey) refresh();
    };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) refresh();
    };
    window.addEventListener("storage", storage);
    window.addEventListener("pageshow", restored);
    window.addEventListener("session-expired", refresh);
    void api<Session>("session")
      .then(auth === "google" ? changed : show)
      .catch(() => fail("Could not reach Tallycloak."));
    return () => {
      window.removeEventListener("storage", storage);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("session-expired", refresh);
    };
  }, []);
  useEffect(() => {
    const expires = session?.expires;
    if (!expires) return;
    const clear = () => {
      show({
        user: null,
        expires: null,
        claimable: false,
        google: session.google,
      });
      fail("Your session expired. Sign in again.");
    };
    const resume = () => {
      if (Date.now() >= expires) clear();
    };
    const timer = window.setTimeout(clear, Math.max(0, expires - Date.now()));
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
    };
  }, [session]);
  async function logout() {
    changed(await api<Session>("logout", {}));
    fail("");
  }
  if (!session)
    return (
      <main className="container">
        <p>{error || "Opening Tallycloak…"}</p>
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </main>
    );
  const user = session.user;
  if (user && (!session.claimable || skip))
    return (
      <account.Provider
        value={{
          user,
          logout,
          claimable: session.claimable,
          showClaim: () => skipClaim(false),
        }}
      >
        {children}
      </account.Provider>
    );
  async function submit(form: HTMLFormElement) {
    if (busy) return;
    fail("");
    wait(true);
    try {
      const data = Object.fromEntries(new FormData(form));
      const next = await api<Session>(
        user ? "claim" : register ? "register" : "login",
        data,
      );
      if (user) {
        const last = localStorage.getItem("wayfinder-active");
        if (last) localStorage.setItem("wayfinder-active:" + user.id, last);
      }
      changed(next);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not reach Tallycloak.");
    } finally {
      wait(false);
    }
  }
  const action = user
    ? "Claim roster"
    : register
      ? "Create account"
      : "Sign in";
  return (
    <main className="account-page">
      <section className="account-panel">
        <div className="account-brand">
          <Icon name="logo" size={36} />
          Tallycloak
        </div>
        <h1>
          {user
            ? "Existing characters"
            : register
              ? "Create account"
              : "Sign in"}
        </h1>
        <p>
          {user
            ? "To add the existing roster to " +
              user.name +
              ", enter the one-time code from the Tallycloak terminal. You can also claim them later in Settings."
            : location.hash.startsWith("#invite=")
              ? "Sign in or create an account to review your campaign invitation."
              : register
                ? "Create a private roster for your Pathfinder 2e characters."
                : "Open your Pathfinder 2e characters."}
        </p>
        <form
          key={action}
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          {user ? (
            <label>
              Roster claim code
              <input name="code" required autoComplete="one-time-code" />
            </label>
          ) : (
            <>
              <label>
                Username
                <input
                  name="username"
                  required
                  maxLength={40}
                  autoCapitalize="none"
                  autoComplete="username"
                  spellCheck={false}
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  required
                  minLength={register ? 12 : 1}
                  maxLength={256}
                  autoComplete={register ? "new-password" : "current-password"}
                />
                {register && <small>Use at least 12 characters.</small>}
              </label>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {action}
            <Icon name="right" size={17} />
          </button>
          {!user && session.google && (
            <a
              className="button"
              href="/v1/google"
              onClick={() => {
                if (campaignRoute(location.hash))
                  sessionStorage.setItem(destinationKey, location.hash);
                else sessionStorage.removeItem(destinationKey);
              }}
            >
              Continue with Google
            </a>
          )}
        </form>
        {user ? (
          <button
            className="link"
            disabled={busy}
            onClick={() => {
              skipClaim(true);
              fail("");
            }}
          >
            Continue without claiming
          </button>
        ) : (
          <div className="account-switch">
            {register ? "Already registered?" : "New to Tallycloak?"}
            <button
              className="link"
              disabled={busy}
              onClick={() => {
                create(!register);
                fail("");
              }}
            >
              {register ? "Sign in" : "Create account"}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
