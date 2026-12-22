import type { Server } from "node:http";
import { Readable } from "node:stream";
import { characterBackup } from "./roster-fixture.ts";

export async function restoreCharacter(
  player: ReturnType<typeof client>,
  raw = characterBackup(),
) {
  const { body } = await player.send("validate", { raw });
  const restored = await player.send("restore", {
    key: body.key,
    confirm: true,
  });
  if (restored.status !== 200) throw Error(restored.body.error);
  return restored.body.id as string;
}

export function client(server: Server, host: string) {
  const origin = "http://" + host;
  let cookie = "";
  let player: string | undefined;
  return {
    get cookie() {
      return cookie;
    },
    set cookie(value: string) {
      cookie = value;
    },
    async send(
      path: string,
      data?: object,
      extra: Record<string, string> = {},
    ) {
      const headers: Record<string, string> = {};
      return new Promise<{
        status: number;
        headers: typeof headers;
        body: any;
      }>((resolve) => {
        const req = Object.assign(
          Readable.from(data ? [Buffer.from(JSON.stringify(data))] : []),
          {
            url: "/v1/" + path,
            method: data ? "POST" : "GET",
            headers: {
              host,
              origin,
              cookie,
              "x-tallycloak-player": player,
              "content-type": "application/json",
              ...extra,
            },
          },
        );
        server.emit("request", req, {
          statusCode: 200,
          setHeader(name: string, value: string | string[]) {
            headers[name.toLowerCase()] = String(value);
            if (name.toLowerCase() === "set-cookie") {
              const jar = new Map(
                cookie
                  .split("; ")
                  .filter(Boolean)
                  .map((x) => x.split("=") as [string, string]),
              );
              for (const line of [value].flat()) {
                const [key, v] = line.split(";")[0].split("=");
                if (v) jar.set(key, v);
                else jar.delete(key);
              }
              cookie = [...jar].map(([k, v]) => k + "=" + v).join("; ");
            }
          },
          writeHead(status: number) {
            this.statusCode = status;
            return this;
          },
          end(message?: string | Buffer) {
            if (Buffer.isBuffer(message)) {
              resolve({ status: this.statusCode, headers, body: message });
              return;
            }
            const body = message ? JSON.parse(message) : null;
            if (body && "user" in body) player = body.user?.id;
            resolve({ status: this.statusCode, headers, body });
          },
        });
      });
    },
  };
}
