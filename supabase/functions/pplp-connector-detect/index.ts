// Connector – First On-chain Giver detector
// Luật ghi nhận nằm ở ../_shared/connectorDetect.ts (dùng chung với
// record-donation, các bộ quét và connector-backfill-7d) để mọi đường
// ghi quà không bao giờ lệch luật/idempotency/điểm.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { detectConnector } from "../_shared/connectorDetect.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface DetectInput {
  tx_hash: string;
  chain: string; // 'BSC' | 'BTC' | other
  token_symbol: string;
  amount: number | string;
  amount_usd?: number | null;
  from_address: string;
  to_address: string;
  block_number?: number;
  tx_index?: number;
  log_index?: number;
  occurred_at?: string | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SUPABASE_SECRET_KEY") ??
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
      { auth: { persistSession: false } },
    );

    const body = (await req.json()) as DetectInput;
    if (
      !body?.tx_hash || !body?.from_address || !body?.to_address ||
      !body?.token_symbol
    ) {
      return json({ ok: false, reason: "missing_fields" }, 400);
    }

    const result = await detectConnector(supabase, {
      ...body,
      source: "pplp-connector-detect",
    });
    const status = result.reason === "insert_error" ||
        result.reason === "insert_no_row"
      ? 500
      : 200;
    return json(result, status);
  } catch (e) {
    return json({ ok: false, reason: "exception", error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
