import { playerReferences } from "./player-reference.ts";

// Use the same Player Core entries as Reference. Deities outside the
// catalogue need their domain access checked at the table.
export const domainSpell = new Map<string, string>();
export const deityDomains = new Map<string, string[]>();
for (const [name, kind, , description] of playerReferences) {
  if (kind === "Domain") {
    const spell = description.match(/Initial focus spell · ([^.]+)/)?.[1];
    if (spell) domainSpell.set(name, spell);
  }
  if (kind === "Deity") {
    const domains = description.match(/Domains · ([^.]+)/)?.[1];
    deityDomains.set(
      name,
      domains?.split(", ").map((d) => d[0].toUpperCase() + d.slice(1)) ?? [],
    );
  }
}
export function domainOptions(deity?: string) {
  const known = [...deityDomains.keys()].find(
    (name) => name.toLowerCase() === deity?.trim().toLowerCase(),
  );
  const domains = known ? deityDomains.get(known)! : [...domainSpell.keys()];
  return {
    known,
    options: domains.filter((d) => domainSpell.has(d)),
    missing: domains.filter((d) => !domainSpell.has(d)),
  };
}
