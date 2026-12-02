import { Link } from "wouter";
import { useEffect } from "react";
import { setPageSEO } from "@/lib/seo";
import { BrandMark } from "@/components/SiteHeader";

export default function TermsAndConditions() {
  useEffect(() => setPageSEO({ title: "Terms and Conditions | TripsForge", description: "Terms for using TripsForge travel planning.", path: "/terms", indexable: true }), []);
  return <div className="min-h-screen bg-[#f7f2e7] px-4 py-6 text-[#123a35] sm:px-6">
    <header className="mx-auto flex max-w-4xl items-center justify-between gap-4"><Link href="/" className="flex items-center gap-2.5"><BrandMark /><span className="brand-wordmark">TripsForge</span></Link><Link href="/account" className="text-sm font-semibold text-[#55716a] hover:text-[#e6651b]">Account</Link></header>
    <main className="mx-auto mt-8 max-w-4xl rounded-3xl border border-[#123a35]/10 bg-[#fffdf8] p-6 sm:mt-12 sm:p-10">
      <p className="atlas-label text-[#e6651b]">Last updated: 2 December 2026</p>
      <h1 className="mt-3 font-display text-4xl tracking-[-.06em] sm:text-5xl">Terms and Conditions</h1>
      <p className="mt-5 leading-7 text-[#617b74]">These terms apply when you access or use TripsForge. By creating an account or using the service, you agree to them.</p>
      <div className="mt-8 grid gap-7 text-sm leading-7 text-[#355752]">
        <section><h2 className="font-display text-2xl text-[#123a35]">What TripsForge provides</h2><p className="mt-2">TripsForge is a travel discovery and planning product. It helps you organise destinations, itineraries, and transport information. TripsForge is not an airline, carrier, hotel, travel insurer, or booking agency unless a specific feature expressly states otherwise.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Search results and bookings</h2><p className="mt-2">Travel schedules, fares, availability, route details, and estimates may change or contain errors. Search results are provided for planning and comparison. A booking is made only with the relevant provider, and its confirmation, terms, cancellation rules, and fees control that booking. Check all details directly with the provider before paying or travelling.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Your account</h2><p className="mt-2">Provide accurate account information and keep your login credentials secure. You are responsible for activity performed through your account. Contact us promptly if you believe your account has been accessed without permission.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Your content and shared routes</h2><p className="mt-2">You remain responsible for the trip details and other content you submit. Do not upload unlawful, harmful, or confidential information you are not authorised to share. If you create a public or shareable route, anyone with access to its link may view the information included in it.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Acceptable use</h2><p className="mt-2">Do not misuse the service, interfere with its operation, attempt to access another person's account or private information, bypass security controls, or use TripsForge for unlawful activity.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Availability and responsibility</h2><p className="mt-2">TripsForge is provided on an availability basis and may be changed, suspended, or discontinued. To the extent permitted by applicable law, TripsForge is not responsible for decisions made solely on the basis of estimates or third-party information, or for services supplied by external travel providers. Nothing in these terms limits rights or liabilities that cannot legally be limited.</p></section>
        <section><h2 className="font-display text-2xl text-[#123a35]">Changes and contact</h2><p className="mt-2">We may update these terms as the product evolves. Continued use after an update means you accept the revised terms. Questions can be sent to <a className="font-semibold underline underline-offset-2" href="mailto:contact@tripsforge.com">contact@tripsforge.com</a>.</p></section>
      </div>
      <div className="mt-9 border-t border-[#123a35]/10 pt-5 text-sm"><Link href="/privacy" className="font-semibold text-[#e6651b] hover:underline">Read Privacy Policy →</Link></div>
    </main>
  </div>;
}
