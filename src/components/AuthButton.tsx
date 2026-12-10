"use client";
import { useEffect, useState } from "react";
import { useEscape } from "@/lib/useEscape";
import { Cloud, CloudOff, HardDrive, LogOut, Loader2 } from "lucide-react";
import { folderState, onFolderChange } from "@/lib/folder";
import { getSupabase, supabaseEnabled } from "@/lib/supabase";

export default function AuthButton({ onChange, compact }: { onChange?: () => void; compact?: boolean }) {
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEscape(open, () => setOpen(false));
  const [form, setForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [folder, setFolder] = useState<string | null>(null);

  useEffect(() => {
    const load = () =>
      folderState().then((s) => setFolder(s.kind === "desktop" ? s.path : s.kind === "connected" ? s.name : null));
    load();
    return onFolderChange(load);
  }, []);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data } = sb.auth.onAuthStateChange((_e, s) => {
      setEmail(s?.user.email ?? null);
      onChange?.();
    });
    return () => data.subscription.unsubscribe();
  }, [onChange]);

  if (!supabaseEnabled && folder)
    return (
      <span title={`Designs save as files in ${folder}`} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 text-xs text-white/80 ${compact ? "p-2" : "px-3 py-1.5"}`}>
        <HardDrive size={14} /> {compact ? null : "Saved to Lumen folder"}
      </span>
    );

  if (!supabaseEnabled)
    return (
      <span title="Designs are saved in this browser on this device." className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 text-xs text-white/80 ${compact ? "p-2" : "px-3 py-1.5"}`}>
        <CloudOff size={14} /> {compact ? null : "Saved on this device"}
      </span>
    );

  const submit = async (mode: "in" | "up") => {
    const sb = getSupabase()!;
    setBusy(true);
    setMsg("");
    const { error } =
      mode === "in"
        ? await sb.auth.signInWithPassword(form)
        : await sb.auth.signUp({ ...form, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (mode === "up") setMsg("Check your email to confirm, then sign in.");
    else setOpen(false);
  };

  if (email)
    return (
      <div className="flex items-center gap-2 text-xs text-white/90">
        <Cloud size={14} /> <span className="hidden max-w-[160px] truncate sm:inline">{email}</span>
        <button title="Sign out" onClick={() => getSupabase()!.auth.signOut()} className="rounded-full bg-white/10 p-1.5 hover:bg-white/20">
          <LogOut size={14} />
        </button>
      </div>
    );

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#1d1b33] hover:bg-white/90">
        Sign in to sync
      </button>
      {open && (
        <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-[#e7e5ef] bg-white p-4 text-[#1d1b33] shadow-xl">
          <p className="mb-3 text-sm font-semibold">Sign in to save designs to the cloud</p>
          <input
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="mb-2 w-full rounded-md border border-[#e7e5ef] px-3 py-2 text-sm outline-none focus:border-[#7c5cff]"
          />
          <input
            placeholder="Password"
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && submit("in")}
            className="mb-3 w-full rounded-md border border-[#e7e5ef] px-3 py-2 text-sm outline-none focus:border-[#7c5cff]"
          />
          <div className="flex gap-2">
            <button disabled={busy} onClick={() => submit("in")} className="flex flex-1 items-center justify-center rounded-md bg-[#7c5cff] py-2 text-sm font-semibold text-white">
              {busy ? <Loader2 size={14} className="animate-spin" /> : "Sign in"}
            </button>
            <button disabled={busy} onClick={() => submit("up")} className="flex-1 rounded-md border border-[#e7e5ef] py-2 text-sm font-semibold">
              Sign up
            </button>
          </div>
          {msg && <p className="mt-2 text-xs text-[#6b6785]">{msg}</p>}
        </div>
      )}
    </div>
  );
}
