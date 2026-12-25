// Gửi lại email xác nhận đăng ký. Body: { email }
// Luôn trả { success: true } chung chung (trừ khi bị giới hạn tần suất 429)
// để không lộ email nào đã đăng ký / đã xác nhận hay chưa.
// Chỉ gửi mail thật khi email có token xác nhận trước đó và tài khoản
// chưa được xác nhận; token mới có hiệu lực 30 phút như lúc đăng ký.
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendBrandedEmail, APP_URL } from "../_shared/resendClient.ts";
import { signupConfirmHtml } from "../_shared/emailTemplates.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: Record<string, unknown>, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", ...extraHeaders },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { email } = await req.json().catch(() => ({}));
    const normalizedEmail = String(email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      // Vẫn trả chung chung, không lộ thông tin.
      return json({ success: true });
    }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, (Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!);

    // Giới hạn tần suất giống auth-signup-send-confirm (fail-open nếu RPC lỗi).
    const ipRaw = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    const checks: Array<{ key: string; limit: number; window: number }> = [
      { key: `signup_resend_email_hour:${normalizedEmail}`, limit: 3, window: 3_600_000 },
      { key: `signup_resend_ip_hour:${ipRaw}`, limit: 10, window: 3_600_000 },
    ];
    for (const c of checks) {
      try {
        const { data: rl, error: rlErr } = await admin.rpc("check_rate_limit", {
          p_key: c.key, p_limit: c.limit, p_window_ms: c.window,
        });
        if (rlErr) {
          console.warn("[signup-resend-confirm] rate limit RPC error (fail-open):", c.key, rlErr.message);
          continue;
        }
        if (rl && rl.allowed === false) {
          return json(
            { error: "Bạn đã yêu cầu gửi lại quá nhiều lần. Vui lòng đợi một lúc rồi thử lại nhé 💛", code: "rate_limited" },
            429,
            { "Retry-After": String(Math.ceil(c.window / 1000)) },
          );
        }
      } catch (e) {
        console.warn("[signup-resend-confirm] rate limit exception (fail-open):", c.key, e);
      }
    }

    // Tìm token xác nhận gần nhất của email này để biết tài khoản nào.
    const { data: row } = await admin
      .from("email_confirm_tokens")
      .select("*")
      .eq("email", normalizedEmail)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!row) return json({ success: true });

    const { data: userData } = await admin.auth.admin.getUserById(row.user_id);
    if (!userData?.user || userData.user.email_confirmed_at) {
      return json({ success: true });
    }

    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    await admin.from("email_confirm_tokens").delete().eq("user_id", row.user_id).is("used_at", null);
    const { error: insErr } = await admin.from("email_confirm_tokens").insert({
      user_id: row.user_id, email: normalizedEmail, token, expires_at: expiresAt,
      request_ip: req.headers.get("x-forwarded-for") || null,
    });
    if (insErr) {
      console.error("[signup-resend-confirm] token insert:", insErr);
      return json({ success: true });
    }

    const confirmUrl = `${APP_URL}/confirm-email?token=${token}`;
    const result = await sendBrandedEmail({
      to: normalizedEmail,
      subject: "Xác nhận tài khoản FUN Ecosystem 💖",
      html: signupConfirmHtml({ email: normalizedEmail, url: confirmUrl }),
      emailType: "signup_confirm_resend",
      redirectTo: confirmUrl,
      metadata: { flow: "auth-signup-resend-confirm" },
    });
    if (!result.ok) {
      console.error("[signup-resend-confirm] send email failed:", result.error);
    }
    return json({ success: true });
  } catch (err) {
    console.error("[signup-resend-confirm] error:", err);
    return json({ success: true });
  }
});
