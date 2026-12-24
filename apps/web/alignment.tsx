import { useState } from "react";
import {
  alignments,
  alignmentCues,
  type Alignment,
} from "../../packages/content/alignments.ts";

export function AlignmentMatrix({
  value,
  choose,
}: {
  value?: string;
  choose: (value?: Alignment) => void;
}) {
  const selected = alignments.find((name) => name === value);
  return (
    <div className="alignment-matrix">
      <small>Optional roleplay cue. Select again to clear.</small>
      <div role="group" aria-label="Alignment matrix">
        {alignments.map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={selected === name}
            onClick={() => choose(selected === name ? undefined : name)}
          >
            {name}
          </button>
        ))}
      </div>
      <small aria-live="polite">
        {selected
          ? alignmentCues[selected]
          : "Alignment has no effect on rolls."}
      </small>
    </div>
  );
}

export function ProfileAlignment({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <fieldset>
      <legend>Roleplay</legend>
      <AlignmentMatrix value={value} choose={(name) => setValue(name ?? "")} />
      <label>
        Alignment
        <textarea
          name="alignment"
          rows={1}
          maxLength={4000}
          placeholder="Choose above or use your own words"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
    </fieldset>
  );
}
