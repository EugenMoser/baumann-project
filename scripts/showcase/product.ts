// The product the capture shows (spec D3). The capture never picks a product
// at run time; `pnpm showcase:explore` helps choose one and the constant is
// edited by hand. SHOWCASE_PRODUCT overrides it for trial runs.
import type { ShowcaseEnv } from "./env";

export type ShowcaseProduct = {
  category: string;
  slug: string;
  adminId: number;
};

// Until the preview product is chosen this is the seed product of the local
// stack (supabase/seed.sql).
export const SHOWCASE_PRODUCT: ShowcaseProduct = {
  category: "moebelteile",
  slug: "testkeil-mit-daempfung",
  adminId: 1,
};

export function resolveProduct(env: ShowcaseEnv): ShowcaseProduct {
  return env.product ?? SHOWCASE_PRODUCT;
}
