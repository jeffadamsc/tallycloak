import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export function browserRuntime(
  platform: NodeJS.Platform,
  hasSession: boolean,
  env: NodeJS.ProcessEnv,
) {
  const override = env.TALLYCLOAK_E2E_RUNTIME ?? env.WAYFINDER_E2E_RUNTIME;
  if (override === "docker" || override === "native") return override;
  if (override)
    throw new Error("Use native or docker for TALLYCLOAK_E2E_RUNTIME.");
  const channel = env.TALLYCLOAK_TEST_BROWSER ?? env.WAYFINDER_TEST_BROWSER;
  if (platform === "darwin" && !hasSession && !channel) return "docker";
  return "native";
}

export function localDockerSocket(value: string) {
  const endpoint = value.trim();
  if (!endpoint.startsWith("unix:///"))
    throw new Error("Browser tests require a local Docker socket.");
  return endpoint;
}

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

function dockerTest(args: string[]) {
  const { version } = JSON.parse(
    readFileSync("node_modules/playwright/package.json", "utf8"),
  );
  const image = "mcr.microsoft.com/playwright:v" + version + "-noble";
  const context = spawnSync(
    "docker",
    ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"],
    { encoding: "utf8" },
  );
  if (context.status !== 0)
    throw new Error(
      "Start local Docker Desktop or use npm run e2e in a Mac desktop terminal.",
    );
  const socket = localDockerSocket(process.env.DOCKER_HOST || context.stdout);
  const host = ["--host", socket];
  if (
    spawnSync("docker", [...host, "image", "inspect", image], {
      stdio: "ignore",
    }).status !== 0
  )
    throw new Error(
      "Start local Docker and install the matching browser image with docker pull " +
        image,
    );
  const root = "/tmp/tallycloak";
  // Keep the live roster and host credentials outside the test container.
  const inputs = [
    "package.json",
    "playwright.config.ts",
    "dist",
    "apps/api",
    "packages",
    "tests",
    "node_modules/playwright",
    "node_modules/playwright-core",
    "node_modules/@playwright/test",
    "node_modules/zod",
    "node_modules/oauth4webapi",
    "node_modules/pngjs",
  ];
  const reports = resolve("test-results/docker");
  mkdirSync(reports, { recursive: true });
  console.log("Running isolated Chromium tests with " + image);
  return run("docker", [
    ...host,
    "run",
    "--rm",
    "--init",
    "--network=none",
    "--pull=never",
    "--user",
    "pwuser",
    "--security-opt=no-new-privileges",
    "--cap-drop=ALL",
    "--shm-size=1g",
    "--tmpfs",
    root + "/.data:rw,nosuid,nodev,size=32m,mode=1777",
    "-e",
    "HOME=/tmp",
    "-w",
    root,
    ...inputs.flatMap((path) => [
      "--mount",
      "type=bind,source=" +
        resolve(path) +
        ",target=" +
        root +
        "/" +
        path +
        ",readonly",
    ]),
    "--mount",
    "type=bind,source=" + reports + ",target=/tmp/reports",
    image,
    "node",
    "node_modules/playwright/cli.js",
    "test",
    "--output=/tmp/reports/results",
    ...args,
  ]);
}
if (import.meta.main) {
  const args = process.argv.slice(2);
  // Chromium registers a Mach service during startup, even when headless.
  const session =
    process.platform !== "darwin" ||
    spawnSync("/bin/launchctl", ["managername"], { stdio: "ignore" }).status ===
      0;
  const runtime = browserRuntime(process.platform, session, process.env);
  if (runtime === "docker" && !session)
    console.log(
      "macOS launchd is unavailable to this shell. Using local Docker Desktop.",
    );
  process.exitCode =
    runtime === "docker"
      ? dockerTest(args)
      : run(process.execPath, [
          "node_modules/playwright/cli.js",
          "test",
          ...args,
        ]);
}
