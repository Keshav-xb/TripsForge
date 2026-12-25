import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({ transformer: superjson });
export const router = t.router;
export const publicProcedure = t.procedure;
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user || !ctx.supabase) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in to access this trip." });
  }
  return next({ ctx: { ...ctx, user: ctx.user, supabase: ctx.supabase } });
});
