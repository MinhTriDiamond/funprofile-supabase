// Xác nhận token signup -> set email_confirm:true. Body: { token }
// Lỗi trả { error, code } với code: invalid | used | expired | server.
// Idempotent: token thuộc về tài khoản đã xác nhận rồi thì luôn trả thành
// công (already_confirmed), để bấm lại liên kết cũ / trình quét mail bấm
// trước không hiện lỗi sau khi đã xác nhận xong.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { token } = await req.json();
    if (!token || typeof token !== "string") {
      return json({ error: "Thiếu mã xác nhận trong liên kết.", code: "invalid" }, 400);
    }
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, (Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))!);

    const { data: row, error } = await admin.from("email_confirm_tokens").select("*").eq("token", token).maybeSingle();
    if (error) {
      console.error("[signup-confirm] token lookup:", error);
      return json({ error: "Lỗi hệ thống, vui lòng thử lại sau ít phút.", code: "server" }, 500);
    }
    if (!row) {
      return json({ error: "Liên kết không hợp lệ", code: "invalid" }, 400);
    }

    // Tài khoản đã xác nhận rồi -> thành công luôn, kể cả token đã dùng/hết hạn.
    const { data: userData } = await admin.auth.admin.getUserById(row.user_id);
    if (userData?.user?.email_confirmed_at) {
      return json({ success: true, already_confirmed: true, email: row.email });
    }

    if (row.used_at) {
      return json({ error: "Liên kết đã được sử dụng. Hãy yêu cầu gửi lại email xác nhận mới nhé.", code: "used" }, 400);
    }
    if (new Date(row.expires_at).getTime() < Date.now()) {
      return json({ error: "Liên kết đã hết hạn (30 phút). Hãy yêu cầu gửi lại email xác nhận mới nhé.", code: "expired" }, 400);
    }

    const { error: updErr } = await admin.auth.admin.updateUserById(row.user_id, { email_confirm: true });
    if (updErr) {
      console.error("[signup-confirm] updateUser:", updErr);
      return json({ error: "Không cập nhật được trạng thái email, vui lòng thử lại sau ít phút.", code: "server" }, 500);
    }
    await admin.from("email_confirm_tokens").update({ used_at: new Date().toISOString() }).eq("id", row.id);

    return json({ success: true, email: row.email });
  } catch (err) {
    console.error("[signup-confirm] error:", err);
    return json({ error: "Lỗi hệ thống, vui lòng thử lại sau ít phút.", code: "server" }, 500);
  }
});
