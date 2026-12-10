import { z } from "zod";

const num = z.union([z.number(), z.string()]).transform((v) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
});

const optStr = z.union([z.string(), z.null()]).optional();

/** OnchainNewToken G4. Keys may arrive in any order. tn/tsy/pa can be null. t is unix seconds. */
export const g4Schema = z
  .object({
    c: z.literal("G4").optional(),
    ty: z.string(),
    n: z.string().optional(),
    ta: z.string(),
    tn: optStr,
    tsy: optStr,
    pa: optStr,
    fpa: optStr,
    t: num,
  })
  .passthrough();

export type G4Payload = z.infer<typeof g4Schema>;

/** OnchainTrade G2. t is milliseconds. ty b=buy/inflow, s=sell/outflow. */
export const g2Schema = z
  .object({
    c: z.literal("G2").optional(),
    n: z.string().optional(),
    pa: z.string(),
    ta: z.string().optional(),
    ty: z.string(),
    pu: num.optional(),
    vo: num,
    t: num,
    tx: z.string().optional(),
    va: z.string().optional(),
  })
  .passthrough();

export type G2Payload = z.infer<typeof g2Schema>;

const windowSchema = z
  .object({
    bvo: num.optional(),
    svo: num.optional(),
    by: num.optional(),
    sy: num.optional(),
  })
  .passthrough();

/** OnchainPoolStats G5. t is unix seconds. */
export const g5Schema = z
  .object({
    c: z.union([z.literal("G5"), z.string()]).optional(),
    n: z.string().optional(),
    pa: z.string(),
    t: num,
    m5: windowSchema.optional(),
    m15: windowSchema.optional(),
    m30: windowSchema.optional(),
    h1: windowSchema.optional(),
  })
  .passthrough();

export type G5Payload = z.infer<typeof g5Schema>;

/** OHLCV WS uses `ch` instead of `c`. */
export const g3Schema = z
  .object({
    ch: z.string().optional(),
    c: z.string().optional(),
    pa: z.string().optional(),
    t: num.optional(),
  })
  .passthrough();

export const poolRestSchema = z
  .object({
    data: z
      .object({
        id: z.string().optional(),
        attributes: z
          .object({
            reserve_in_usd: z.union([z.string(), z.number(), z.null()]).optional(),
            base_token_price_usd: z.union([z.string(), z.number(), z.null()]).optional(),
            fdv_usd: z.union([z.string(), z.number(), z.null()]).optional(),
            pool_created_at: z.string().nullable().optional(),
            volume_usd: z.record(z.union([z.string(), z.number(), z.null()])).optional(),
            name: z.string().optional(),
            address: z.string().optional(),
          })
          .passthrough()
          .optional(),
        relationships: z
          .object({
            dex: z
              .object({
                data: z.object({ id: z.string() }).passthrough().optional(),
              })
              .passthrough()
              .optional(),
            base_token: z
              .object({
                data: z.object({ id: z.string() }).passthrough().optional(),
              })
              .passthrough()
              .optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough(),
  })
  .passthrough();

export const tokenInfoRestSchema = z
  .object({
    data: z
      .object({
        attributes: z
          .object({
            name: z.string().nullable().optional(),
            symbol: z.string().nullable().optional(),
            gt_score: z.number().nullable().optional(),
            mint_authority: z.union([z.string(), z.null()]).optional(),
            freeze_authority: z.union([z.string(), z.null()]).optional(),
            holders: z
              .object({
                count: z.number().nullable().optional(),
                distribution_percentage: z
                  .object({
                    top_10: z.union([z.string(), z.number()]).nullable().optional(),
                  })
                  .passthrough()
                  .optional(),
              })
              .passthrough()
              .optional(),
            launchpad_details: z
              .object({
                migrated_destination_pool_address: z.string().nullable().optional(),
                completed: z.boolean().optional(),
                completed_at: z.string().nullable().optional(),
              })
              .passthrough()
              .optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough(),
  })
  .passthrough();

export function parseG4(payload: unknown): G4Payload | null {
  const r = g4Schema.safeParse(payload);
  return r.success ? r.data : null;
}

export function parseG2(payload: unknown): G2Payload | null {
  const r = g2Schema.safeParse(payload);
  return r.success ? r.data : null;
}

export function parseG5(payload: unknown): G5Payload | null {
  const r = g5Schema.safeParse(payload);
  return r.success ? r.data : null;
}
