import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { lookupRules } from "../packages/ai/rules.ts";

export function formatReferences(reply) {
  const lines = [
    reply.mode +
      " · " +
      reply.catalog +
      " catalog entries · " +
      reply.passages +
      " imported passages",
  ];
  if (reply.mode === "generated" || !reply.refs.length)
    lines.push(reply.answer);
  if (reply.mode === "fallback")
    lines.push(
      "Local generation unavailable or invalid citations. Review the sources.",
    );
  for (const [i, item] of reply.refs.entries()) {
    lines.push(
      `[${i + 1}] ${item.title} · ${item.edition} · ${item.page} · ${item.kind}\n${item.detail}\n${item.url}`,
    );
  }
  return lines.join("\n\n");
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        edition: { type: "string", default: "current" },
        generate: { type: "boolean" },
        json: { type: "boolean" },
      },
    });
    const question = positionals.join(" ").trim();
    if (
      !question ||
      question.length > 400 ||
      !["current", "all", "legacy"].includes(values.edition)
    )
      throw Error(
        'Usage: npm run rules:ask -- [--edition current|legacy|all] [--generate] [--json] "Question (1–400 characters)"',
      );
    const reply = await lookupRules({
      question,
      edition: values.edition,
      generate: values.generate,
    });
    console.log(values.json ? JSON.stringify(reply) : formatReferences(reply));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
