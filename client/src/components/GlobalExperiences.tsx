import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Compass } from "lucide-react";
import { useLocation } from "wouter";

type ExperienceCategory = "attraction" | "culture" | "heritage" | "nature" | "adventure" | "food" | "nightlife" | "shopping" | "family" | "beach" | "wellness" | "photo";
const categories: Array<{ id: ExperienceCategory; label: string; intro: string; image: string; count: string }> = [
  { id: "attraction", label: "Top attractions", intro: "Landmarks, signature sights and must-see places.", image: "https://images.unsplash.com/photo-1540959733332-eab4de8f0f1b?auto=format&fit=crop&w=1000&q=85", count: "Iconic places" },
  { id: "culture", label: "Culture & arts", intro: "Museums, galleries, performance and local creativity.", image: "https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=1000&q=85", count: "Art & culture" },
  { id: "heritage", label: "History & heritage", intro: "Historic districts, monuments and stories of the city.", image: "https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=1000&q=85", count: "Historic places" },
  { id: "nature", label: "Nature & outdoors", intro: "Gardens, trails, viewpoints and open-air escapes.", image: "https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1000&q=85", count: "Outdoor escapes" },
  { id: "adventure", label: "Adventure & sport", intro: "Active days, outdoor challenges and sport.", image: "https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1000&q=85", count: "Active experiences" },
  { id: "food", label: "Food experiences", intro: "Markets, food halls, local dining and culinary stops.", image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=85", count: "Local flavours" },
  { id: "nightlife", label: "Nightlife & music", intro: "Live music, evening districts and after-dark culture.", image: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1000&q=85", count: "After dark" },
  { id: "shopping", label: "Markets & shopping", intro: "Street markets, design stores and local makers.", image: "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1000&q=85", count: "Markets & design" },
  { id: "family", label: "Family activities", intro: "Easy-going attractions and activities for all ages.", image: "https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=1000&q=85", count: "All ages" },
  { id: "beach", label: "Beaches", intro: "Coastlines, waterfronts and places to slow down.", image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=85", count: "Coastal places" },
  { id: "wellness", label: "Wellness", intro: "Quiet spaces, spas and restorative experiences.", image: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1000&q=85", count: "Slow moments" },
  { id: "photo", label: "Photo spots", intro: "Scenic viewpoints and memorable city angles.", image: "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1000&q=85", count: "Scenic views" },
];
export default function GlobalExperiences({ destination, lat, lng }: { destination: string; lat: number; lng: number }) {
  const [, navigate] = useLocation();
  return <section className="border-y border-[#123a35]/10 bg-[#f7f7f4] px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
    <div className="mx-auto max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#b65e32]">Explore the city</p><h2 className="mt-2 font-display text-3xl tracking-[-.04em] text-[#173c34] sm:text-4xl">Find your kind of {destination}</h2><p className="mt-2 max-w-xl text-sm leading-6 text-[#667b73]">Choose an interest to explore real places, useful details and ideas for your days.</p></div><span className="flex items-center gap-2 text-xs font-semibold text-[#61766e]"><Compass className="h-4 w-4" /> 12 ways to explore</span></div>
      <div className="mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-4 [scrollbar-width:thin]">
        {categories.map(item => <button key={item.id} type="button" onClick={() => navigate(`/experiences/${item.id}?destination=${encodeURIComponent(destination)}&lat=${lat}&lng=${lng}`)} className="group relative min-h-[250px] w-[82vw] max-w-[360px] shrink-0 snap-start overflow-hidden rounded-[1.25rem] text-left shadow-sm transition duration-300 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b65e32] sm:w-[340px]">
          <img src={item.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = "none"; }} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071d19]/90 via-[#071d19]/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 text-white"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-white/75">{item.count}</p><h3 className="mt-2 font-display text-2xl tracking-[-.03em]">{item.label}</h3><p className="mt-1 max-w-[28ch] text-xs leading-5 text-white/80">{item.intro}</p><span className="mt-4 inline-flex items-center gap-2 text-xs font-bold">Explore category <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" /></span></div>
        </button>)}
      </div>
    </div>
  </section>;
}
