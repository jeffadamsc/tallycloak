import { z } from "zod";

// Keep narrative text separate from the printable profile and session notes.
export const storyLimit = 12000;
export const storyText = z.string().max(storyLimit);
export const characterStory = z
  .object({
    shared: storyText,
    private: storyText,
  })
  .strict();
