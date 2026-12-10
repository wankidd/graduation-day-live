import Fastify from "fastify";
import cors from "@fastify/cors";
import { subscribe } from "./bus.js";
import { env, loadThresholds } from "./config.js";
import { getThresholds, setThresholds } from "./engine-runner.js";
import { watchToken } from "./runtime.js";
import { snapshot } from "./store.js";

export async function buildApp() {
  const app = Fastify({ logger: { level: "info" } });
  await app.register(cors, { origin: true });

  app.get("/api/health", async () => ({ ok: true, name: "graduation-day-live" }));

  app.get("/api/state", async () => snapshot());

  const streams = new Set<() => void>();
  app.addHook("onClose", async () => {
    for (const end of streams) end();
    streams.clear();
  });

  app.get("/api/stream", async (req, reply) => {
    reply.hijack();
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    });
    reply.raw.write(`event: status\ndata: ${JSON.stringify(snapshot())}\n\n`);
    const unsub = subscribe((name, data, id) => {
      reply.raw.write(`id: ${id}\nevent: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
    });
    const end = () => {
      unsub();
      try {
        reply.raw.end();
      } catch {
        /* already closed */
      }
    };
    streams.add(end);
    req.raw.on("close", () => {
      streams.delete(end);
      unsub();
    });
  });

  app.post("/api/admin/thresholds", async (req, reply) => {
    const token = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
    if (token !== env.adminToken) return reply.code(401).send({ error: { code: "unauthorized", message: "bad token" } });
    const body = (req.body ?? {}) as Record<string, number>;
    const next = setThresholds(body);
    return next;
  });

  app.get("/api/admin/thresholds", async () => getThresholds() ?? loadThresholds());

  app.post("/api/admin/watch", async (req, reply) => {
    const token = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
    if (token !== env.adminToken) return reply.code(401).send({ error: { code: "unauthorized", message: "bad token" } });
    const body = (req.body ?? {}) as { token?: string };
    const mint = body.token?.trim();
    if (!mint) return reply.code(400).send({ error: { code: "bad_request", message: "token required" } });
    await watchToken(mint);
    return { ok: true, token: mint };
  });

  return app;
}
