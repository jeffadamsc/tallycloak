import { context } from "esbuild";
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { logoPath, logoStrokeWidth } from "../apps/web/logo.ts";
mkdirSync("dist", { recursive: true });
cpSync("assets", "dist", { recursive: true });
cpSync("apps/web/index.html", "dist/index.html");
writeFileSync(
  "dist/favicon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <rect width="24" height="24" rx="5" fill="#10151a"/>
  <path d="${logoPath}" fill="none" stroke="#ecc68b" stroke-width="${logoStrokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>
</svg>`,
);
for (const file of ["LICENSE.md", "THIRD_PARTY_NOTICES.txt"])
  cpSync(file, "dist/" + file);
const watch = process.argv.includes("--watch");
const ctx = await context({
  entryPoints: ["apps/web/main.tsx"],
  bundle: true,
  external: ["/valley.png"],
  outdir: "dist",
  minify: !watch,
  sourcemap: watch ? false : "external",
  sourcesContent: false,
  define: { "process.env.NODE_ENV": watch ? '"development"' : '"production"' },
});
if (watch) {
  await ctx.watch();
  const server = spawn(process.execPath, ["--watch", "apps/api/server.ts"], {
    stdio: "inherit",
  });
  server.on("exit", () => ctx.dispose());
} else {
  await ctx.rebuild();
  await ctx.dispose();
}
