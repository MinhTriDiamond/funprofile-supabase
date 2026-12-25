import { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, CheckCircle, XCircle, Mail } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";

type State = "loading" | "success" | "error";
type ResendState = "idle" | "sending" | "sent" | "error";

// supabase-js để thân lỗi của Edge Function (non-2xx) ở error.context (một
// Response), còn data là null. Đọc thân lỗi để hiện đúng lý do, không bao giờ
// hiện dòng tiếng Anh chung chung "Edge Function returned a non-2xx...".
async function readFunctionError(error: any, data: any): Promise<{ message?: string; code?: string; status?: number }> {
  if (data?.error) return { message: data.error, code: data.code };
  const ctx = error?.context;
  if (ctx && typeof ctx.json === "function") {
    try {
      const body = await ctx.clone().json();
      return { message: body?.error, code: body?.code, status: ctx.status };
    } catch {
      return { status: ctx.status };
    }
  }
  return {};
}

export default function ConfirmEmail() {
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token");
  const [state, setState] = useState<State>("loading");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState<string | null>(null);
  const invokedTokenRef = useRef<string | null>(null);

  const [resendEmail, setResendEmail] = useState("");
  const [resendState, setResendState] = useState<ResendState>("idle");
  const [resendMessage, setResendMessage] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  useEffect(() => {
    if (!token) {
      setState("error");
      setMessage(t("cemMissingToken"));
      return;
    }
    // Liên kết chỉ dùng được 1 lần: chỉ gọi xác nhận đúng 1 lần cho mỗi token,
    // tránh gọi trùng khi trang vẽ lại / đổi ngôn ngữ làm token bị coi là đã dùng.
    if (invokedTokenRef.current === token) return;
    invokedTokenRef.current = token;
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke("auth-signup-confirm", { body: { token } });
        if (cancelled) return;
        if (error || (data as any)?.error) {
          const parsed = await readFunctionError(error, data);
          if (cancelled) return;
          const byCode: Record<string, string> = {
            invalid: t("cemInvalidLink"),
            used: t("cemUsedLink"),
            expired: t("cemExpiredLink"),
            server: t("cemSystemError"),
          };
          setState("error");
          setMessage((parsed.code && byCode[parsed.code]) || parsed.message || t("cemFailed"));
          return;
        }
        setEmail((data as any)?.email || null);
        setState("success");
      } catch {
        if (cancelled) return;
        setState("error");
        setMessage(t("cemSystemError"));
      }
    })();
    return () => { cancelled = true; };
    // t cố ý không nằm trong deps: đổi ngôn ngữ không được gọi lại token 1 lần.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleResend = async () => {
    const normalized = resendEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setResendState("error");
      setResendMessage(t("cemResendInvalidEmail"));
      return;
    }
    setResendState("sending");
    setResendMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("auth-signup-resend-confirm", { body: { email: normalized } });
      if (error || (data as any)?.error) {
        const parsed = await readFunctionError(error, data);
        setResendState("error");
        setResendMessage(parsed.status === 429 ? (parsed.message || t("cemResendTooMany")) : t("cemResendFailed"));
        return;
      }
      setResendState("sent");
      setResendMessage(t("cemResendSent"));
      setCooldown(60);
    } catch {
      setResendState("error");
      setResendMessage(t("cemResendFailed"));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Mail className="w-6 h-6 text-primary" />
          </div>
          <CardTitle>{t("cemTitle")}</CardTitle>
          <CardDescription>
            {state === "loading" && t("cemLoading")}
            {state === "success" && t("cemSuccess")}
            {state === "error" && t("cemLinkBad")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {state === "loading" && (
            <div className="flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
          )}
          {state === "success" && (
            <div className="text-center space-y-3">
              <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
              <p className="text-sm text-muted-foreground">{email ? `${t("cemEmailConfirmedA")}${email}${t("cemEmailConfirmedB")}` : t("cemEmailConfirmedPlain")}{t("cemLoginNow")}</p>
              <Button className="w-full" onClick={() => navigate("/auth")}>{t("cemLoginBtn")}</Button>
            </div>
          )}
          {state === "error" && (
            <div className="text-center space-y-3">
              <XCircle className="w-12 h-12 text-destructive mx-auto" />
              <p className="text-sm text-muted-foreground">{message}</p>
              <div className="space-y-2 pt-1 text-left">
                <p className="text-sm text-muted-foreground text-center">{t("cemResendHint")}</p>
                <Input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder={t("cemResendEmailPlaceholder")}
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  disabled={resendState === "sending" || cooldown > 0}
                />
                <Button
                  className="w-full"
                  onClick={handleResend}
                  disabled={resendState === "sending" || cooldown > 0}
                >
                  {resendState === "sending"
                    ? t("cemResendSending")
                    : cooldown > 0
                      ? `${t("cemResendCooldown")} (${cooldown}s)`
                      : t("cemResendBtn")}
                </Button>
                {resendMessage && (
                  <p className={`text-sm text-center ${resendState === "sent" ? "text-emerald-600" : "text-destructive"}`}>
                    {resendMessage}
                  </p>
                )}
              </div>
              <Button asChild variant="outline" className="w-full"><Link to="/auth">{t("cemBackToLogin")}</Link></Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
