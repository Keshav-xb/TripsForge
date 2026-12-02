import { Link } from "wouter";
import { useEffect } from "react";
import { setPageSEO } from "@/lib/seo";
import { BrandMark } from "@/components/SiteHeader";

export default function PrivacyPolicy() {
  useEffect(() => setPageSEO({ title: "Privacy Policy | TripsForge", description: "How TripsForge handles account and trip information.", path: "/privacy", indexable: true }), []);
  return <div className="min-h-screen bg-[#f7f2e7] px-4 py-6 text-[#123a35] sm:px-6">
    <header className="mx-auto flex max-w-4xl items-center justify-between gap-4"><Link href="/" className="flex items-center gap-2.5"><BrandMark /><span className="brand-wordmark">TripsForge</span></Link><Link href="/account" className="text-sm font-semibold text-[#55716a] hover:text-[#e6651b]">Account</Link></header>
    <main className="mx-auto mt-8 max-w-4xl rounded-3xl border border-[#123a35]/10 bg-[#fffdf8] p-6 sm:mt-12 sm:p-10">
      <p className="atlas-label text-[#e6651b]">Last updated: 2 December 2026</p>
      <h1 className="mt-3 font-display text-4xl tracking-[-.06em] sm:text-5xl">Privacy Policy</h1>
      <p className="mt-5 leading-7 text-[#617b74]">TripsForge helps people discover destinations and organise travel plans. This policy explains the information used to provide the account and trip-planning features.</p>
      <div className="mt-8 grid gap-7 text-sm leading-7 text-[#355752]">
        <section><h2 className="font-display text-2xl text-[#123a35]">Information we handle</h2><p className="mt-2">When you create an account, we receive the name and email address you provide. If you save a trip, the itinerary details and any transport selections you save may be stored with your account so you can return to them.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Authentication and storage</h2><p className="mt-2">TripsForge uses Supabase Auth for account authentication. Account and saved-trip information is stored using the application's configured Supabase services. Your password is handled by the authentication provider and is not stored as readable text by TripsForge.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Travel search and external providers</h2><p className="mt-2">To return travel search results, TripsForge may send search details such as origin, destination, travel dates, passenger counts, or selected transport mode to the relevant search or booking provider. When you follow an external booking link, that provider's privacy policy and terms apply to the information you submit there.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Sharing and public links</h2><p className="mt-2">Your saved trips are intended for your account. If you use a feature that creates a shareable route or public link, people who have that link may be able to view the information included in that shared route. Do not include information you do not want shared.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Retention and your choices</h2><p className="mt-2">We keep account and saved-trip information while it is needed to provide the service. To request access, correction, or deletion of account information, contact <a className="font-semibold underline underline-offset-2" href="mailto:contact@tripsforge.com">contact@tripsforge.com</a>. Some records may need to be retained where required by law or for legitimate security purposes.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Security and updates</h2><p className="mt-2">We use access controls and the security features of our service providers to protect information. No online service can promise absolute security. We may update this policy as TripsForge changes; the date above indicates the latest revision.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Contact</h2><p className="mt-2">Questions about this policy can be sent to <a className="font-semibold underline underline-offset-2" href="mailto:contact@tripsforge.com">contact@tripsforge.com</a>.</p></section>
      </div>
      <div className="mt-9 border-t border-[#123a35]/10 pt-5 text-sm"><Link href="/terms" className="font-semibold text-[#e6651b] hover:underline">Read Terms and Conditions →</Link></div>
    </main>
  </div>;
}
