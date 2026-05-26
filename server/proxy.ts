/**
 * server/proxy.ts
 * ───────────────
 * Vite dev-server middleware that:
 *  1. Proxies /api/anthropic/* → https://api.anthropic.com/*
 *  2. Injects the ANTHROPIC_API_KEY server-side so the key is never
 *     exposed in the browser bundle or network requests.
 *
 * In production deploy this as a lightweight Node/Edge function
 * (e.g., Vercel serverless, Supabase Edge Function, Cloudflare Worker).
 */

import type { ViteDevServer } from "vite";

export function configureProxy(server: ViteDevServer) {
  server.middlewares.use("/api/anthropic", async (req, res) => {
    const apiKey = process.env.ANTHROPIC_API_KEY ?? process.env.VITE_ANTHROPIC_API_KEY ?? "";

    if (!apiKey) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "ANTHROPIC_API_KEY not set in environment." }));
      return;
    }

    // Build upstream URL
    const target = `https://api.anthropic.com${req.url?.replace(/^\/api\/anthropic/, "") ?? ""}`;

    // Collect request body
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks);

    const upstream = await fetch(target, {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        "anthropic-version": "2023-06-01",
        "x-api-key": apiKey,
      },
      body: body.length > 0 ? body : undefined,
    });

    res.writeHead(upstream.status, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    });
    const text = await upstream.text();
    res.end(text);
  });
}
