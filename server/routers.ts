import { planningRouter } from "./planning/router";
import { canSpend, issueBrowserToken } from "./_core/browserGuard";
import { getReadiness } from "./research/readiness";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { researchRouter } from "./research/router";
import { pausedOperationsRouter } from "./research/paused-operations";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

export const appRouter = router({
  system: systemRouter,
  research: researchRouter,
  planning: planningRouter,
  readiness: publicProcedure.query(() => getReadiness()),
  care: pausedOperationsRouter,
  auth: router({
    access: publicProcedure
      .input(
        z.object({ scope: z.number().int().positive() }).strict().optional()
      )
      .query(({ ctx, input }) => {
        if (input && input.scope !== ctx.user?.id)
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Access scope must match the signed-in user.",
          });
        if (
          !ctx.user ||
          ctx.user.id <= 0 ||
          ctx.user.openId.startsWith("cron_")
        )
          return { signedIn: false, canSpend: false, csrfToken: null };
        return {
          signedIn: true,
          canSpend: canSpend(ctx),
          csrfToken: issueBrowserToken(ctx),
        };
      }),
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
});

export type AppRouter = typeof appRouter;
