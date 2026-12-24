import { connect } from "node:net";
import { createInterface } from "node:readline";
const role = process.argv[2],
  dir = process.env.TALLYCLOAK_PLAYTEST_DIR,
  sock = connect(dir ? dir + "/table.sock" : "/tmp/table.sock");
const rl = createInterface({ input: process.stdin });
let sent = 0,
  continued = "",
  done = false;
createInterface({ input: sock }).on("line", (line) => {
  process.stdout.write(line + "\n");
  if (line === ".") sent--;
  if (done && sent === 0) sock.end();
});
rl.on("line", (line) => {
  if (line.endsWith("\\")) {
    continued += line.slice(0, -1).trimEnd() + " ";
    return;
  }
  sent++;
  sock.write(role + " " + continued + line + "\n");
  continued = "";
});
rl.on("close", () => {
  if (continued) {
    console.error("Unfinished continuation. The last command was not sent.");
    process.exitCode = 1;
  }
  done = true;
  if (!sent) sock.end();
});
