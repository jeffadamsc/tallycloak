import { builtins } from "../packages/storage/reference.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RulesLibrary,
  readLibrary,
  localRulesFile,
  answerRules,
  generateRules,
} from "../packages/ai/rules.ts";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const source = {
  title: "Bog travel",
  page: "Test book 45",
  edition: "Supplement" as const,
  url: "https://example.org/travel",
  detail: "Cross the quagmire with a rope.",
  version: "1".repeat(64),
};
const library = new RulesLibrary([
  source,
  { ...source, edition: "Legacy", detail: "Old quagmire instructions." },
]);

test("Driftbell questions bring back the specific rule and its source without a model", async () => {
  for (const [question, path, fragment] of [
    ["How does Cooperative Nature affect Aid?", "Feats.aspx?ID=4475", "+4"],
    ["What is the DC to Aid?", "Actions.aspx?ID=2292", "15"],
    ["Who goes first on a tie in initiative?", "Rules.aspx?ID=2423", "GM"],
    [
      "How much rope is in an adventurer's pack?",
      "Rules.aspx?ID=2143",
      "50 feet",
    ],
    ["How does Hunted Shot work?", "Feats.aspx?ID=4861", "twice"],
    [
      "What XP does a moderate accomplishment grant?",
      "Rules.aspx?ID=2648",
      "30",
    ],
    [
      "Does the encounter budget change XP for two players?",
      "Rules.aspx?ID=2716",
      "party",
    ],
    ["What is the multiple attack penalty?", "Rules.aspx?ID=2289", "−5"],
    ["What does flat-footed mean?", "Conditions.aspx?ID=58", "−2"],
    ["What is a basic Reflex save?", "Rules.aspx?ID=2297", "half"],
    [
      "How much do I heal after a night's rest?",
      "Rules.aspx?ID=2443",
      "Constitution",
    ],
    ["What is the AC bonus for lesser cover?", "Rules.aspx?ID=2372", "+1"],
  ]) {
    const reply = await answerRules(library, { question });
    assert.ok(
      reply.refs[0]?.url.endsWith(path),
      question + " returned " + reply.refs[0]?.title,
    );
    assert.ok(reply.answer.includes(fragment), reply.answer);
    assert.equal(reply.mode, "reference");
    assert.ok(reply.catalog === builtins.length);
  }
});
test("filters editions, binds literal search terms and declines missing evidence", async () => {
  assert.equal(library.find("quagmire")[0].page, source.page);
  assert.equal(library.find("quagmire").length, 1);
  assert.equal(library.find("quagmire", "legacy")[0].edition, "Legacy");
  assert.equal(library.find("quagmire", "all").length, 2);
  for (const question of [
    "unknownwordxx",
    ' OR * " ?! ',
    "What is the ...?",
    "zzyyxx zzqqww armor",
  ]) {
    const reply = await answerRules(
      library,
      { question, generate: true },
      async () => {
        throw Error("must not run");
      },
    );
    assert.equal(reply.mode, "empty");
    assert.deepEqual(reply.refs, []);
  }
  await assert.rejects(answerRules(library, { question: " " }));
  await assert.rejects(answerRules(library, { question: "x".repeat(401) }));
  await assert.rejects(
    answerRules(library, { question: "Aid", actor: "private" }),
  );
});
test("generation requires opt-in, only gets retrieved evidence, and fails closed on bad citations", async () => {
  let calls = 0;
  const generator = async (question: string, refs: unknown[]) => {
    calls++;
    assert.equal(question, "quagmire");
    assert.equal(refs.length, 1);
    return "Use rope [1].";
  };
  const q = { question: "quagmire" };
  await answerRules(library, q, generator);
  assert.equal(calls, 0);
  const reply = await answerRules(library, { ...q, generate: true }, generator);
  assert.equal(reply.answer, "Use rope [1].");
  assert.equal(reply.mode, "generated");
  for (const text of [
    "uncited",
    "[1]",
    "Claim [1] and [2",
    "[1] also [2]",
    "[0]",
    "[1] https://example.org",
  ]) {
    const fallback = await answerRules(
      library,
      { ...q, generate: true },
      async () => text,
    );
    assert.equal(fallback.mode, "fallback");
    assert.match(fallback.answer, /rope/);
  }
  assert.equal(
    (
      await answerRules(library, { ...q, generate: true }, async () => {
        throw Error("unavailable");
      })
    ).mode,
    "fallback",
  );
});
test("local model sees only a question and numbered sources and has no tools", async (t) => {
  const prior = process.env.TALLYCLOAK_MODEL;
  process.env.TALLYCLOAK_MODEL = "test";
  t.after(() => {
    if (prior === undefined) delete process.env.TALLYCLOAK_MODEL;
    else process.env.TALLYCLOAK_MODEL = prior;
  });
  t.mock.method(globalThis, "fetch", async (url: string, opts: RequestInit) => {
    assert.equal(url, "http://127.0.0.1:11434/api/chat");
    const data = JSON.parse(String(opts.body));
    assert.ok(!data.tools);
    assert.ok(data.messages[1].content.includes("rope"));
    return Response.json({ message: { content: "Bring rope [1]." } });
  });
  assert.equal(
    await generateRules("quagmire", library.find("quagmire")),
    "Bring rope [1].",
  );
});
test("only private, validated snapshots are read, hosted and test runs use explicit paths", () => {
  const folder = mkdtempSync(join(tmpdir(), "library-"));
  try {
    const file = join(folder, "rules.jsonl");
    const write = (v: unknown) => writeFileSync(file, JSON.stringify(v) + "\n");
    write(source);
    assert.deepEqual(readLibrary(file), [source]);
    for (const change of [
      { url: "javascript:alert(1)" },
      { version: "" },
      { detail: "" },
      { edition: "test" },
      { extra: "unexpected" },
    ]) {
      write({ ...source, ...change });
      assert.throws(() => readLibrary(file), /line 1/);
    }
    assert.equal(
      localRulesFile({ TALLYCLOAK_PUBLIC_ORIGIN: "https://test.example" }),
      undefined,
    );
    assert.equal(localRulesFile({ TALLYCLOAK_DB: ":memory:" }), undefined);
    assert.equal(localRulesFile({ TALLYCLOAK_RULES_FILE: file }), file);
    assert.deepEqual(readLibrary(undefined), []);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("conditions and named entries outrank incidental mentions in other rules", () => {
  const local = new RulesLibrary([
    { ...source, title: "Counteracting", detail: "Remove a spell." },
    {
      ...source,
      url: "https://example.org/other",
      title: "Spell",
      detail: "A list of counteract results.",
    },
  ]);
  assert.equal(
    local.find("What is the effect of the wounded condition?")[0]?.title,
    "Wounded",
  );
  assert.equal(
    local.find("How do I counteract a spell?")[0]?.title,
    "Counteracting",
  );
});

test("Lantern Court finds the trained Disarm action before the weapon trait", () => {
  for (const query of [
    "Disarm",
    "Disarm Athletics",
    "Do I need a free hand for Disarm?",
  ]) {
    const [action] = library.find(query);
    assert.ok(
      action.url.endsWith("Actions.aspx?ID=2383"),
      query + " returned " + action.url,
    );
    for (const phrase of [
      "trained",
      "free hand",
      "Reflex DC",
      "critical success",
      "off-guard",
    ])
      assert.ok(action.detail.toLowerCase().includes(phrase.toLowerCase()));
  }
  for (const question of ["Disarm weapon trait", "Disarm trait"])
    assert.ok(library.find(question)[0].url.endsWith("Traits.aspx?ID=577"));
  assert.ok(
    library
      .find("Athletics")
      .some(
        (x) =>
          x.url.endsWith("Skills.aspx?ID=36") && x.detail.includes("Disarm"),
      ),
  );
});
