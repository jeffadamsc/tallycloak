import { createContext, useContext, type ReactNode } from "react";
import type { View, Preview, Roster } from "../../packages/storage/store.ts";
import type { Op, Selector } from "../../packages/domain/model.ts";
import { Icon, type IconName } from "./icons.tsx";
import type { Page, Panel } from "./navigation.ts";
export { pages, type Page, type Panel } from "./navigation.ts";
export type DialogState = {
  name: Panel;
  label?: string;
  stat?: Selector;
  origin?: string;
};
export type Directory = { roster: Roster; model: string | null };
type AppContext = {
  v: View | undefined;
  dir: Directory;
  open: (name: Panel, label?: string, stat?: Selector, origin?: string) => void;
  go: (page: Page) => void;
  run: (op: Op | Op[]) => void;
  select: (id: string) => void;
  close: () => void;
  save: (v: View) => void;
  review: (p: Preview) => void;
  task: (fn: () => Promise<void>) => void;
  busy: boolean;
};
export const Context = createContext<AppContext>(null!);
export const useRoster = () => useContext(Context);
export function useApp() {
  const context = useRoster();
  if (!context.v) throw new Error("Select a character first.");
  return { ...context, v: context.v };
}
let activePlayer: string | undefined;
export const currentPlayer = () => activePlayer;
export function setPlayer(id: string | undefined) {
  activePlayer = id;
}
export async function api<T>(
  path: string,
  body?: object,
  options?: Pick<RequestInit, "signal" | "keepalive">,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (activePlayer) headers["X-Tallycloak-Player"] = activePlayer;
  if (body) headers["Content-Type"] = "application/json";
  const payload = body ? JSON.stringify(body) : undefined;
  const response = await fetch("/v1/" + path, {
    signal: options?.signal,
    // Browsers reject keepalive requests larger than 64 KiB.
    keepalive:
      options?.keepalive && !!payload && new Blob([payload]).size <= 65536,
    headers,
    method: body ? "POST" : "GET",
    body: payload,
  });
  if (response.status === 401 && activePlayer)
    window.dispatchEvent(new Event("session-expired"));
  const data = await response.json().catch(() => {
    throw Object.assign(
      new Error(
        `The server returned an unreadable response (HTTP ${response.status}). Refresh to check what was saved before trying again.`,
      ),
      { status: response.status },
    );
  });
  if (!response.ok)
    throw Object.assign(new Error(data.error || "Request failed"), {
      status: response.status,
    });
  return data;
}
export function Card({
  title,
  icon,
  children,
  action,
  className = "",
}: {
  title: string;
  icon: IconName;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={"card " + className}>
      <div className="cardhead">
        <h2>
          <Icon name={icon} fill={icon === "heart"} size={22} />
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Action({
  label,
  icon,
  click,
  disabled = false,
  className = "",
}: {
  label: string;
  icon: IconName;
  click: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={"icon " + className}
      title={label}
      aria-label={label}
      onClick={click}
      disabled={disabled}
    >
      <Icon name={icon} />
    </button>
  );
}
export function Button({
  text,
  icon,
  click,
  className = "",
}: {
  text: string;
  icon: IconName;
  click: () => void;
  className?: string;
}) {
  return (
    <button type="button" className={className} onClick={click}>
      <Icon name={icon} />
      {text}
    </button>
  );
}
export function Field({
  name,
  title,
  value,
  type = "text",
  min,
  max,
  required = true,
}: {
  name: string;
  title: string;
  value?: string | number | null;
  type?: string;
  min?: number;
  max?: number;
  required?: boolean;
}) {
  return (
    <label>
      {title}
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={value ?? ""}
        min={min}
        max={max}
        maxLength={140}
      />
    </label>
  );
}
export function Num(props: Omit<Parameters<typeof Field>[0], "type">) {
  return <Field min={0} max={99999} {...props} type="number" />;
}
export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const num = (f: FormData, k: string) => Number(str(f, k));
export function Footer({
  title,
  disabled = false,
}: {
  title: string;
  disabled?: boolean;
}) {
  const { busy, close } = useRoster();
  return (
    <footer>
      <button type="button" onClick={close}>
        Cancel
      </button>
      <button disabled={busy || disabled} className="primary">
        {title}
      </button>
    </footer>
  );
}
