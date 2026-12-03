import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import type {
  CareCommand,
  CareSnapshot,
  CommandResult,
  Membership,
  WorkItem,
} from "@shared/careops";

const fail = (): never => {
  throw new TRPCError({
    code: "FORBIDDEN",
    message:
      "Operational workflows are paused. Use public live-source research.",
  });
};
const paused = publicProcedure.use(fail);
const tenantInput = z.object({ tenantId: z.string() });

// Preserve type compatibility for reference UI code, without importing seeds,
// the mock workflow engine, workers, repositories or patient records at runtime.
export const pausedOperationsRouter = router({
  bootstrap: paused.query(
    async (): Promise<{
      user: { id: number; name: string };
      memberships: Membership[];
    }> => fail()
  ),
  snapshot: paused
    .input(tenantInput)
    .query(async (): Promise<CareSnapshot> => fail()),
  detail: paused
    .input(z.object({ tenantId: z.string(), itemId: z.string() }))
    .query(async (): Promise<WorkItem> => fail()),
  command: paused
    .input(z.custom<CareCommand>())
    .mutation(async (): Promise<CommandResult> => fail()),
  export: paused
    .input(tenantInput)
    .mutation(
      async (): Promise<{
        filename: string;
        content: string;
        exportId: string;
        contentType: string;
        expiresAt: string;
      }> => fail()
    ),
});
