import { connect } from "node:net";
import { createInterface } from "node:readline";
const role = process.argv[2],
  sock = connect("/tmp/table.sock");
const rl = createInterface({ input: process.stdin });
let sent = 0,
  done = false;
createInterface({ input: sock }).on("line", (line) => {
  process.stdout.write(line + "\n");
  if (line === ".") sent--;
  if (done && sent === 0) sock.end();
});
rl.on("line", (line) => {
  sent++;
  sock.write(role + " " + line + "\n");
});
rl.on("close", () => {
  done = true;
  if (!sent) sock.end();
});
