import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Ái Vân 29/12/2026: user LoveHUB đời đầu chưa có Connector được tự
 * chọn 1 Connector cho mình, hoặc chọn bé Camly (@camly_duong).
 * Chọn một lần, không đổi được sau khi chọn (RPC choose_connector
 * kiểm tra điều kiện ở phía máy chủ).
 */
export const CAMLY_USERNAME = "camly_duong";

interface Candidate {
  id: string;
  username: string;
  display_name: string | null;
  full_name: string | null;
  avatar_url: string | null;
}

export const ChooseConnectorDialog = ({
  open,
  onOpenChange,
  myUserId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  myUserId: string;
}) => {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Candidate[]>([]);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setSelected(null);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim().replace(/^@/, "");
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const safe = q.replace(/[%_,()]/g, "");
      const { data } = await supabase
        .from("public_profiles")
        .select("id,username,display_name,full_name,avatar_url")
        .or(`username.ilike.%${safe}%,full_name.ilike.%${safe}%`)
        .neq("id", myUserId)
        .limit(8);
      setResults((data as Candidate[]) ?? []);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, myUserId]);

  const pickCamly = async () => {
    const { data } = await supabase
      .from("public_profiles")
      .select("id,username,display_name,full_name,avatar_url")
      .eq("username", CAMLY_USERNAME)
      .maybeSingle();
    if (data) setSelected(data as Candidate);
    else toast.error("Chưa tìm thấy tài khoản bé Camly, bé thử lại nhé");
  };

  const confirm = async () => {
    if (!selected || saving) return;
    setSaving(true);
    const { error } = await supabase.rpc(
      "choose_connector" as never,
      { p_connector_id: selected.id } as never
    );
    setSaving(false);
    if (error) {
      toast.error(error.message || "Chưa chọn được Connector, bé thử lại nhé");
      return;
    }
    toast.success(`Đã chọn @${selected.username} làm Connector của bé ❤️`);
    queryClient.invalidateQueries({ queryKey: ["profile-connector-stats", myUserId] });
    queryClient.invalidateQueries({ queryKey: ["my-connector", myUserId] });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Chọn Connector của bé</DialogTitle>
          <DialogDescription>
            Bé được chọn một lần và không đổi được sau khi chọn. Bé có thể
            chọn bất kỳ ai, hoặc chọn bé Camly làm Connector.
          </DialogDescription>
        </DialogHeader>

        <Button type="button" variant="outline" onClick={pickCamly}>
          Chọn bé Camly (@{CAMLY_USERNAME}) làm Connector
        </Button>

        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Hoặc tìm theo @username / tên…"
          aria-label="Tìm người làm Connector"
        />
        <div className="max-h-56 space-y-1 overflow-y-auto">
          {results.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelected(c)}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-muted ${
                selected?.id === c.id ? "bg-muted ring-1 ring-primary" : ""
              }`}
            >
              {c.avatar_url ? (
                <img src={c.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted font-bold">
                  {(c.display_name || c.username || "?").charAt(0).toUpperCase()}
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate font-medium">
                  {c.display_name || c.full_name || c.username}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  @{c.username}
                </span>
              </span>
            </button>
          ))}
        </div>

        {selected && (
          <p className="text-sm">
            Bé sắp chọn <strong>@{selected.username}</strong> làm Connector
            chính thức của mình.
          </p>
        )}
        <Button type="button" disabled={!selected || saving} onClick={confirm}>
          {saving ? "Đang chọn…" : "Xác nhận chọn Connector"}
        </Button>
      </DialogContent>
    </Dialog>
  );
};
