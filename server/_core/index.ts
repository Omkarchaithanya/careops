import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { getReadiness } from "../research/readiness";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.disable("x-powered-by");
  // Bounded JSON planning import only; no documents or general upload endpoint.
  const smallJson = express.json({ limit: "16kb" });
  const planningJson = express.json({ limit: "3mb" });
  app.use((req, res, next) => {
    const procedures = req.path.startsWith("/api/trpc/")
      ? req.path.slice("/api/trpc/".length).split(",") : [];
    const planningOnly = req.method === "POST" && procedures.length > 0 &&
      procedures.length <= 10 && procedures.every(name => name === "planning.command");
    return (planningOnly ? planningJson : smallJson)(req, res, next);
  });
  app.use(express.urlencoded({ limit: "16kb", extended: true }));
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    next();
  });
  app.get("/api/health", async (_req, res) => {
    const readiness = await getReadiness();
    res.status(readiness.status === "ok" ? 200 : 503).json(readiness);
  });
  app.get("/api/platform/config.js", (_req, res) => {
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send(publicPlatformScript());
  });
  // Existing OAuth is preserved, not bypassed or automatically provisioned.
  registerOAuthRoutes(app);
  app.use(
    "/api/trpc",
    createExpressMiddleware({ router: appRouter, createContext })
  );
  app.use((error: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!req.path.startsWith("/api/")) return next(error);
    const type = (error as { type?: string })?.type;
    res.set("Cache-Control", "no-store").status(type === "entity.too.large" ? 413 : 400)
      .json({ error: type === "entity.too.large" ? "Request exceeds the bounded JSON size limit" : "Invalid API request" });
  });
  if (process.env.NODE_ENV === "development") await setupVite(app, server);
  else serveStatic(app);

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid PORT");
  server.on("error", error => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () =>
    console.log(`Server listening on port ${port}; live public research only`)
  );
}

startServer().catch(() => {
  console.error("Server startup failed");
  process.exit(1);
});
