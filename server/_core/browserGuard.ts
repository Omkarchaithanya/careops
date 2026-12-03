import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { parse } from "cookie";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import type { TrpcContext } from "./context";
import { ENV } from "./env";

export function requirePrincipal(ctx: TrpcContext) {
  if (!ctx.user || ctx.user.id <= 0 || ctx.user.openId.startsWith("cron_")) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in with Manus to use research and durable planning." });
  return ctx.user;
}
export function canSpend(ctx: TrpcContext): boolean {
  const user = ctx.user;
  return Boolean(user && user.id > 0 && !user.openId.startsWith("cron_") && (user.role === "admin" || (ENV.ownerOpenId && user.openId === ENV.ownerOpenId)));
}
function deny(): never { throw new TRPCError({ code: "FORBIDDEN", message: "A same-origin signed-in browser with a valid session-bound request token is required." }); }
function browserOrigin(ctx: TrpcContext, mutation: boolean): string {
  const h = ctx.req.headers;
  if (h["sec-fetch-site"] !== "same-origin" || !["cors", "same-origin"].includes(String(h["sec-fetch-mode"])) || h["sec-fetch-dest"] !== "empty") deny();
  const raw = mutation ? h.origin : h.origin ?? h.referer;
  if (typeof raw !== "string") deny();
  try {
    const url = new URL(raw);
    if (url.username || url.password || !["https:", "http:"].includes(url.protocol)) deny();
    // Browser Host is not caller-controlled by JavaScript; Manus may forward public Host separately.
    const hosts = [h.host, h["x-forwarded-host"]].filter((v): v is string => typeof v === "string" && !v.includes(","));
    if (!hosts.includes(url.host)) deny();
    if (url.protocol === "http:" && !["localhost", "127.0.0.1"].includes(url.hostname)) deny();
    return url.origin;
  } catch { return deny(); }
}
function sessionBinding(ctx: TrpcContext): string {
  const cookie = parse(ctx.req.headers.cookie ?? "")[COOKIE_NAME];
  const auth = ctx.req.headers.authorization;
  const session = cookie || (typeof auth === "string" && auth.startsWith("Bearer ") ? auth.slice(7) : "");
  if (!session || !ENV.cookieSecret || !ENV.appId) deny();
  return createHash("sha256").update(session).digest("hex");
}
function signature(ctx: TrpcContext, origin: string, value: string): string {
  const user = requirePrincipal(ctx);
  return createHmac("sha256", ENV.cookieSecret).update(JSON.stringify(["careops-browser-csrf-v1", ENV.appId, user.id, user.openId, sessionBinding(ctx), origin, value])).digest("base64url");
}
export function issueBrowserToken(ctx: TrpcContext): string {
  requirePrincipal(ctx);
  const origin = browserOrigin(ctx, false);
  const value = `${Date.now() + 15 * 60_000}.${randomBytes(24).toString("base64url")}`;
  return `${value}.${signature(ctx, origin, value)}`;
}
export function requireBrowserMutation(ctx: TrpcContext): void {
  requirePrincipal(ctx);
  const origin = browserOrigin(ctx, true);
  const token = ctx.req.headers["x-careops-csrf"];
  if (typeof token !== "string" || token.length > 256) deny();
  const parts = token.split(".");
  if (parts.length !== 3 || !/^\d{13}$/.test(parts[0]) || !/^[A-Za-z0-9_-]{32}$/.test(parts[1])) deny();
  const expiry = Number(parts[0]);
  if (expiry <= Date.now() || expiry > Date.now() + 15 * 60_000) deny();
  const expected = Buffer.from(signature(ctx, origin, `${parts[0]}.${parts[1]}`));
  const actual = Buffer.from(parts[2]);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) deny();
}
export function requireSpendPermission(ctx: TrpcContext): void {
  if (!canSpend(ctx)) throw new TRPCError({ code: "FORBIDDEN", message: "Paid web search requires an explicit owner or administrator grant. No allowance was spent. Signed-in direct-source inspection is available." });
}
