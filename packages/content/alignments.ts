// Rows describe priorities, columns describe the character's approach to authority.
// These are roleplay prompts only. They never grant traits or change a check.
export const alignments = [
  "Lawful Good",
  "Neutral Good",
  "Chaotic Good",
  "Lawful Neutral",
  "True Neutral",
  "Chaotic Neutral",
  "Lawful Evil",
  "Neutral Evil",
  "Chaotic Evil",
] as const;
export type Alignment = (typeof alignments)[number];

export const alignmentCues: Record<Alignment, string> = {
  "Lawful Good": "Keep a promise even when protecting someone costs you.",
  "Neutral Good": "Help whoever needs it most, even across a feud.",
  "Chaotic Good": "Defy an unjust order to give someone a way out.",
  "Lawful Neutral": "Apply the same standard to a friend and a stranger.",
  "True Neutral": "Weigh the likely harm before committing to either side.",
  "Chaotic Neutral": "Keep your options open and resist being bound by a deal.",
  "Lawful Evil": "Use a contract or office to put others in your debt.",
  "Neutral Evil": "Secure your own advantage at someone else’s expense.",
  "Chaotic Evil": "Take what you want and lash out at anyone in your way.",
};
