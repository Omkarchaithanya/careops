import { afterEach, describe, expect, it, vi } from "vitest";
import type { User } from "../../drizzle/schema";
import { ensureSeeded, membershipsFor } from "./repository";

const ordinaryUser = { id: 991, openId: "oauth-ordinary", name: "Ordinary", email: "ordinary@example.invalid", loginMethod: "oauth", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() } as User;

afterEach(() => vi.unstubAllEnvs());
describe("CareOps repository failure boundary", () => {
  it("fails closed when the database is unavailable instead of using a process cache", async () => {
    vi.stubEnv("DATABASE_URL", "");
    await expect(ensureSeeded()).rejects.toThrow("Synthetic seeding is disabled");
    await expect(membershipsFor(ordinaryUser)).rejects.toThrow("database is unavailable");
  });
});
