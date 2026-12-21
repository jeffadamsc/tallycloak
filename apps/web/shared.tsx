import { createContext, useContext, type ReactNode } from "react";
import type { View, Preview, Roster } from "../../packages/storage/store.ts";
import type { Op, Selector } from "../../packages/domain/model.ts";
import { Icon, type IconName } from "./icons.tsx";
export const pages = [
  "Overview",
  "Build",
  "Spells",
  "Inventory",
  "Companions",
  "Reference",
  "History",
] as const;
export type Page = (typeof pages)[number];
export type Panel =
  | "Characters"
  | "New character"
  | "Import JSON"
  | "Restore backup"
  | "Settings"
  | "Character sheet"
  | "Content packs"
  | "Edit character"
  | "Damage"
  | "Heal"
  | "Temporary HP"
  | "Condition"
  | "New resource"
  | "Edit resource"
  | "Time & recovery"
  | "Add companion"
  | "Edit companion"
  | "Familiar"
  | "Notes"
  | "Character details"
  | "Choose spells"
  | "Add spell"
  | "Add item"
  | "Shop"
  | "Manage item"
  | "Sell item"
  | "Build character"
  | "Revise build"
  | "Plan ahead"
  | "Advancement profile"
  | "Level up"
  | "Experience"
  | "Coins"
  | "Statistic"
  | "Incoming effect"
  | "Roll dice"
  | "Use action"
  | "Use equipment"
  | "Cast spell"
  | "Roll check"
  | "Assistant";
export type DialogState = { name: Panel; label?: string; stat?: Selector };
export type Directory = { roster: Roster; model: string | null };
type AppContext = {
  v: View;
  dir: Directory;
  open: (name: Panel, label?: string, stat?: Selector) => void;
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
export const useApp = () => useContext(Context);
export async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(
    "/v1/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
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
  const { busy, close } = useApp();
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
