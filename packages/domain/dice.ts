export const degrees = [
  "Critical failure",
  "Failure",
  "Success",
  "Critical success",
] as const;
export type Degree = (typeof degrees)[number];
export function degree(face: number, modifier: number, dc: number): Degree {
  return degreeFromTotal(face + modifier, dc, face);
}
export function degreeFromTotal(total: number, dc: number, face = 0): Degree {
  const d = total - dc;
  const step =
    (d >= 10 ? 3 : d >= 0 ? 2 : d <= -10 ? 0 : 1) +
    (face === 20 ? 1 : face === 1 ? -1 : 0);
  return degrees[Math.max(0, Math.min(3, step))];
}

export function die(sides: number) {
  if (!Number.isInteger(sides) || sides < 2 || sides > 100)
    throw Error("Use a d2 through d100.");
  const data = new Uint8Array(1);
  do {
    crypto.getRandomValues(data);
  } while (data[0] >= 256 - (256 % sides));
  return (data[0] % sides) + 1;
}

// A small additive grammar. Stored faces are replayed and checked against their own die sizes.
export function rollRange(formula: string) {
  return {
    min: evaluate(formula, undefined, -1).total,
    max: evaluate(formula, undefined, 1).total,
  };
}
export function rollDice(formula: string, supplied?: number[]) {
  return evaluate(formula, supplied);
}
function evaluate(formula: string, supplied?: number[], bound?: number) {
  const clean = formula.toLowerCase().replace(/−/g, "-").replace(/\s+/g, "");
  const terms = clean.match(/[+-]?(?:\d*d\d+|\d+)/g);
  if (
    !terms ||
    /\d\s+\d/.test(formula) ||
    terms.slice(1).some((t) => !/^[-+]/.test(t)) ||
    terms.join("") !== clean ||
    terms.length > 20 ||
    clean.length > 140
  )
    throw Error("Use dice and numbers, like 2d8 + 5 or d6 + d4 − 1.");
  let total = 0;
  const faces: number[] = [];
  for (const term of terms) {
    const sign = term.startsWith("-") ? -1 : 1;
    const [left, right] = term.replace(/^[+-]/, "").split("d");
    if (!right) {
      if (+left > 99999) throw Error("Use a number up to 99,999.");
      total += sign * Number(left);
      continue;
    }
    const count = left ? Number(left) : 1,
      sides = Number(right);
    if (count < 1 || count + faces.length > 100 || sides < 2 || sides > 100)
      throw Error("Roll up to 100 dice, d2 through d100.");
    for (let i = 0; i < count; i++) {
      const face = bound
        ? sign === bound
          ? sides
          : 1
        : supplied
          ? supplied[faces.length]
          : die(sides);
      if (!Number.isInteger(face) || face < 1 || face > sides)
        throw Error("Missing or invalid d" + sides + " result.");
      faces.push(face);
      total += face * sign;
    }
  }
  if (supplied && faces.length !== supplied.length)
    throw Error("Unexpected dice results.");
  return { formula, faces, total };
}

export function scaleRoll(total: number, factor: number) {
  return factor === 0.5 && total === 1 ? 1 : Math.floor(total * factor);
}
