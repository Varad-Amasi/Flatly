import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import tailwind from "@tailwindcss/vite";
import type { Plugin } from "vite";

function flatlyJsonDb(): Plugin {
  const file = resolve("data/flatly.json");
  return {
    name: "flatly-json-db",
    configureServer(server) {
      server.middlewares.use("/__flatly_db", (req, res) => {
        if (req.method === "GET") {
          res.setHeader("Content-Type", "application/json");
          if (existsSync(file)) {
            res.end(readFileSync(file, "utf8"));
          } else {
            res.end("");
          }
          return;
        }
        if (req.method === "PUT") {
          let body = "";
          req.on("data", (chunk) => {
            body += chunk;
          });
          req.on("end", () => {
            try {
              const parsed = JSON.parse(body);
              mkdirSync(dirname(file), { recursive: true });
              writeFileSync(file, JSON.stringify(parsed, null, 2), "utf8");
              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end('{"ok":true}');
            } catch {
              res.statusCode = 400;
              res.end('{"error":"Invalid JSON"}');
            }
          });
          return;
        }
        res.statusCode = 405;
        res.end();
      });
    },
  };
}

export default {
  plugins: [tailwind(), flatlyJsonDb()],
  test: { include: ["tests/**/*.test.*"] },
};
