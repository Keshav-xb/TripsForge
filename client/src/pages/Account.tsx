import { useEffect, useMemo, useRef, useState } from "react";
import { setPageSEO } from "@/lib/seo";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { getSupabaseErrorMessage, supabase } from "@/lib/supabase";
import { withAuthRequestTimeout } from "@/lib/authRequest";
import { accountRedirectUrl } from "@/lib/accountRedirects";
import { BrandMark } from "@/components/SiteHeader";

type View = "signUp" | "signIn" | "recovery" | "reset" | "change";
const safeDestination = (raw: string | null) => raw?.startsWith("/") && !raw.startsWith("//") ? raw : "/trips";

export default function Account() {
  useEffect(() => setPageSEO({ title: "Sign in or create account | TripsForge", description: "Access your TripsForge account.", path: "/account", indexable: false }), []);
  const [, navigate] = useLocation();
  const auth = useAuth();
  const initial = useMemo(() => new URLSearchParams(window.location.search), []);
  const [view, setView] = useState<View>(() => initial.get("mode") === "change" ? "change" : initial.get("mode") === "reset" || window.location.hash.includes("type=recovery") ? "reset" : "signUp");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const authRequestId = useRef(0);
  const destination = useMemo(() => safeDestination(initial.get("next")), [initial]);
  const signUpRedirectTo = accountRedirectUrl({ next: destination });

  useEffect(() => {
    if (auth.isAuthenticated && !initial.get("next") && view !== "reset" && view !== "change") navigate("/my-account");
    if (!auth.loading && !auth.isAuthenticated && view === "change") setView("signIn");
  }, [auth.isAuthenticated, auth.loading, initial, navigate, view]);

  const cancelPendingAuth = () => {
    authRequestId.current += 1;
    setSubmitting(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (view === "signUp" && !acceptedPolicies) {
      setNotice("Please agree to the Terms and Privacy Policy to create an account.");
      return;
    }
    const requestId = ++authRequestId.current;
    setSubmitting(true);
    setNotice(null);
    try {
      if (view === "signUp") {
        const { data, error } = await withAuthRequestTimeout(supabase.auth.signUp({
          email, password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: signUpRedirectTo },
        }));
        if (error) throw error;
        if (requestId !== authRequestId.current) return;
        if (data.session) {
          toast.success("Account created.");
          navigate(destination);
        } else {
          setNotice("Account created. Check your email to confirm, then sign in.");
        }
      } else if (view === "signIn") {
        const { error } = await withAuthRequestTimeout(supabase.auth.signInWithPassword({ email, password }));
        if (error) throw error;
        if (requestId !== authRequestId.current) return;
        toast.success("Signed in.");
        navigate(destination);
      } else if (view === "recovery") {
        const { error } = await withAuthRequestTimeout(supabase.auth.resetPasswordForEmail(email, { redirectTo: accountRedirectUrl({ mode: "reset" }) }));
        if (error) throw error;
        if (requestId !== authRequestId.current) return;
        setNotice("If an account exists for this email, a reset link has been sent.");
      } else if (view === "change") {
        const accountEmail = auth.user?.email?.trim();
        if (!accountEmail) throw new Error("Your account email is unavailable. Sign in again and retry.");
        if (!currentPassword) throw new Error("Enter your current password to continue.");
        const { error: verifyError } = await withAuthRequestTimeout(supabase.auth.signInWithPassword({ email: accountEmail, password: currentPassword }));
        if (verifyError) throw new Error("Your current password is incorrect. No changes were made.");
        if (requestId !== authRequestId.current) return;
        const { error } = await withAuthRequestTimeout(supabase.auth.updateUser({ password }));
        if (error) throw error;
        setCurrentPassword("");
      } else {
        const { error } = await withAuthRequestTimeout(supabase.auth.updateUser({ password }));
        if (error) throw error;
        if (requestId !== authRequestId.current) return;
        setPassword("");
        setNotice("Password updated.");
        toast.success("Password updated.");
      }
    } catch (error) {
      if (requestId === authRequestId.current) toast.error(getSupabaseErrorMessage(error));
    } finally {
      if (requestId === authRequestId.current) setSubmitting(false);
    }
  };

  const panelTitle = view === "signUp" ? "Create your account" : view === "signIn" ? "Sign in" : view === "recovery" ? "Reset your password" : view === "change" ? "Change your password" : "Choose a new password";
  const submitLabel = view === "signUp" ? "Create account" : view === "signIn" ? "Sign in" : view === "recovery" ? "Send reset link" : "Update password";

  return (
    <div className="min-h-screen bg-[#f7f2e7] px-4 py-6 text-[#123a35] sm:px-6">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4">
        <Link href="/" aria-label="TripsForge home" className="flex items-center gap-2.5"><BrandMark /><span className="brand-wordmark">TripsForge</span></Link>
        <Link href="/" className="text-sm font-semibold text-[#55716a] hover:text-[#e6651b]">Back to TripsForge</Link>
      </header>

      <main className="mx-auto mt-8 max-w-xl overflow-hidden rounded-3xl border border-[#123a35]/10 bg-[#fffdf8] shadow-[0_24px_60px_-40px_rgba(18,58,53,.45)] sm:mt-12">
        <div className="p-6 sm:p-10">
          <p className="atlas-label text-[#e6651b]">TripsForge account</p>
          <h1 className="mt-3 font-display text-4xl tracking-[-.06em] sm:text-5xl">{panelTitle}</h1>
          <p className="mt-3 text-sm leading-6 text-[#617b74]">{view === "signUp" ? "Save your trips and keep your plans in one place." : view === "signIn" ? "Continue to your saved trips and travel plans." : view === "recovery" ? "Enter the email address connected to your account." : "Set a new password for your account."}</p>

          {(view === "signUp" || view === "signIn") && (
            <div className="mt-6 grid grid-cols-2 border-b border-[#123a35]/10">
              <button type="button" onClick={() => { cancelPendingAuth(); setView("signUp"); setNotice(null); }} className={`border-b-2 px-3 py-3 text-sm font-semibold ${view === "signUp" ? "border-[#123a35] text-[#123a35]" : "border-transparent text-[#71877f]"}`}>Create account</button>
              <button type="button" onClick={() => { cancelPendingAuth(); setView("signIn"); setNotice(null); }} className={`border-b-2 px-3 py-3 text-sm font-semibold ${view === "signIn" ? "border-[#123a35] text-[#123a35]" : "border-transparent text-[#71877f]"}`}>Sign in</button>
            </div>
          )}

          <form onSubmit={submit} className="mt-6 grid gap-4">
            {view === "signUp" && <label className="grid gap-2 text-sm font-semibold">Name<input required minLength={2} maxLength={120} value={name} onChange={e => setName(e.target.value)} autoComplete="name" placeholder="Your name" className="w-full rounded-xl border border-[#123a35]/15 bg-white px-4 py-3 font-medium outline-none focus:border-[#e6651b] focus:ring-2 focus:ring-[#e6651b]/15" /></label>}
            {(view === "signUp" || view === "signIn" || view === "recovery") && <label className="grid gap-2 text-sm font-semibold">Email<input required type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" className="w-full rounded-xl border border-[#123a35]/15 bg-white px-4 py-3 font-medium outline-none focus:border-[#e6651b] focus:ring-2 focus:ring-[#e6651b]/15" /></label>}
            {view === "change" && <label className="grid gap-2 text-sm font-semibold">Current password
              <input required type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} autoComplete="current-password" placeholder="Enter current password" className="w-full rounded-xl border border-[#123a35]/15 bg-white px-4 py-3 font-medium outline-none focus:border-[#e6651b] focus:ring-2 focus:ring-[#e6651b]/15" />
            </label>}
            {view !== "recovery" && <label className="grid gap-2 text-sm font-semibold">{view === "change" ? "New password" : "Password"}
              <span className="text-xs font-medium text-[#71877f]">{view === "reset" || view === "change" ? "Choose a new password (at least 8 characters)" : "At least 8 characters"}</span>
              <span className="flex overflow-hidden rounded-xl border border-[#123a35]/15 bg-white focus-within:border-[#e6651b] focus-within:ring-2 focus-within:ring-[#e6651b]/15">
                <input required minLength={8} maxLength={72} type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} autoComplete={view === "signIn" ? "current-password" : "new-password"} placeholder="Enter password" className="min-w-0 flex-1 bg-transparent px-4 py-3 font-medium outline-none" />
                <button type="button" onClick={() => setShowPassword(v => !v)} className="px-4 text-xs font-semibold text-[#617b74] hover:text-[#e6651b]">{showPassword ? "Hide" : "Show"}</button>
              </span>
            </label>}
            {view === "signUp" && <label className="flex items-start gap-3 text-xs leading-5 text-[#617b74]"><input required type="checkbox" checked={acceptedPolicies} onChange={e => setAcceptedPolicies(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[#123a35]" /><span>I agree to the <Link href="/terms" className="font-semibold text-[#123a35] underline underline-offset-2">Terms and Conditions</Link> and <Link href="/privacy" className="font-semibold text-[#123a35] underline underline-offset-2">Privacy Policy</Link>.</span></label>}
            {notice && <p role="status" className="rounded-xl bg-[#e8f0e9] px-4 py-3 text-sm leading-6 text-[#355752]">{notice}</p>}
            <button disabled={submitting} className="mt-1 w-full rounded-full bg-[#123a35] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#1d514a] disabled:opacity-60">{submitting ? "Please wait…" : submitLabel}</button>
          </form>
          {view === "signIn" && <button type="button" onClick={() => { cancelPendingAuth(); setView("recovery"); setNotice(null); }} className="mt-4 text-sm font-semibold text-[#e6651b] hover:underline">Forgot password?</button>}
          {view === "recovery" && <button type="button" onClick={() => { cancelPendingAuth(); setView("signIn"); setNotice(null); }} className="mt-4 text-sm font-semibold text-[#e6651b] hover:underline">Back to sign in</button>}
        </div>
        <footer className="flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-[#123a35]/10 bg-[#f7f2e7] px-6 py-4 text-xs font-medium text-[#71877f]">
          <Link href="/privacy" className="hover:text-[#123a35]">Privacy Policy</Link>
          <Link href="/terms" className="hover:text-[#123a35]">Terms and Conditions</Link>
          <a href="mailto:contact@tripsforge.com" className="hover:text-[#123a35]">Contact</a>
        </footer>
      </main>
    </div>
  );
}
