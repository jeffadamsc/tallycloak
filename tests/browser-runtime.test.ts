import test from "node:test";
import assert from "node:assert/strict";
import { browserRuntime, localDockerSocket } from "../tools/e2e.ts";

test("use local Chromium unless macOS has no launchd session", () => {
  assert.equal(browserRuntime("darwin", false, {}), "docker");
  assert.equal(browserRuntime("darwin", true, {}), "native");
  assert.equal(browserRuntime("linux", false, {}), "native");
  assert.equal(
    browserRuntime("darwin", false, { WAYFINDER_TEST_BROWSER: "chrome" }),
    "native",
  );
  assert.equal(
    browserRuntime("linux", true, { WAYFINDER_E2E_RUNTIME: "docker" }),
    "docker",
  );
  assert.equal(
    browserRuntime("darwin", false, { TALLYCLOAK_TEST_BROWSER: "chrome" }),
    "native",
  );
  assert.equal(
    browserRuntime("darwin", false, { TALLYCLOAK_E2E_RUNTIME: "native" }),
    "native",
  );
  assert.equal(
    browserRuntime("linux", true, { TALLYCLOAK_E2E_RUNTIME: "docker" }),
    "docker",
  );
  assert.throws(
    () => browserRuntime("darwin", true, { TALLYCLOAK_E2E_RUNTIME: "other" }),
    /TALLYCLOAK_E2E_RUNTIME/,
  );
});
test("the fallback never sends test inputs to a remote Docker host", () => {
  assert.equal(
    localDockerSocket("unix:///var/run/docker.sock\n"),
    "unix:///var/run/docker.sock",
  );
  for (const remote of ["ssh://example.org", "tcp://203.0.113.1:2376", ""])
    assert.throws(() => localDockerSocket(remote), /local Docker/);
});
