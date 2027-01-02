/** TripsForge app shell: editorial route navigation, client trip state, and account routes. */
import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import RouteScrollRestoration from "./components/RouteScrollRestoration";
import { ThemeProvider } from "./contexts/ThemeContext";
import { TripProvider } from "./contexts/TripContext";

// Keep route modules out of the initial bundle. Vite emits a separate chunk
// for each page and loads it only when that route is visited.
const Explore = lazy(() => import("./pages/Explore"));
const Flights = lazy(() => import("./pages/Flights"));
const Hotels = lazy(() => import("./pages/Hotels"));
const HotelDetail = lazy(() => import("./pages/HotelDetail"));
const TransportSearch = lazy(() => import("./pages/TransportSearch"));
const TransportOptions = lazy(() => import("./pages/TransportOptions"));
const Transportation = lazy(() => import("./pages/Transportation"));
const DestinationDetail = lazy(() => import("./pages/DestinationDetail"));
const Account = lazy(() => import("./pages/Account"));
const MyAccount = lazy(() => import("./pages/MyAccount"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const TermsAndConditions = lazy(() => import("./pages/TermsAndConditions"));
const Home = lazy(() => import("./pages/Home"));
const Itinerary = lazy(() => import("./pages/Itinerary"));
const Itineraries = lazy(() => import("./pages/Itineraries"));
const ItineraryDetail = lazy(() => import("./pages/ItineraryDetail"));
const JourneyStudio = lazy(() => import("./pages/JourneyStudio"));
const CustomBudget = lazy(() => import("./pages/CustomBudget"));
const Guardian = lazy(() => import("./pages/Guardian"));
const Wayfinder = lazy(() => import("./pages/Wayfinder"));
const MyTrips = lazy(() => import("./pages/MyTrips"));
const NotFound = lazy(() => import("./pages/NotFound"));
const RouteDetail = lazy(() => import("./pages/RouteDetail"));
const Routes = lazy(() => import("./pages/Routes"));
const SharedTrip = lazy(() => import("./pages/SharedTrip"));
const Simulator = lazy(() => import("./pages/Simulator"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogArticle = lazy(() => import("./pages/Blog").then((module) => ({ default: module.BlogArticle })));
const TravelGuides = lazy(() => import("./pages/TravelGuides"));
const Admin = lazy(() => import("./pages/Admin"));
const About = lazy(() => import("./pages/About"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Contact = lazy(() => import("./pages/Contact"));
const CityHandbook = lazy(() => import("./pages/CityHandbook"));

function RouteLoadingFallback() {
  return (
    <main
      className="relative grid min-h-[70vh] place-items-center overflow-hidden bg-[#faf7f0] px-6 py-16 text-[#123a35]"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-none absolute inset-0 opacity-[.34]" aria-hidden="true">
        <div className="absolute inset-x-0 top-1/2 h-px bg-[#d8dfd4]" />
        <div className="absolute left-1/2 top-0 h-full w-px bg-[#d8dfd4]" />
        <div className="absolute left-[14%] top-[22%] h-2 w-2 rounded-full bg-[#b9c9bc]" />
        <div className="absolute right-[17%] top-[31%] h-1.5 w-1.5 rounded-full bg-[#b9c9bc]" />
        <div className="absolute bottom-[19%] left-[27%] h-1.5 w-1.5 rounded-full bg-[#b9c9bc]" />
        <div className="absolute bottom-[24%] right-[23%] h-2 w-2 rounded-full bg-[#b9c9bc]" />
      </div>
      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <div className="relative mb-8 w-full max-w-[300px]">
          <svg viewBox="0 0 320 164" role="img" aria-label="A route being traced between two destinations" className="h-auto w-full overflow-visible">
            <path d="M38 118 C76 118 76 45 126 45 S190 128 238 91 S270 48 284 48" fill="none" stroke="#d5ddd3" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 8" />
            <path d="M38 118 C76 118 76 45 126 45 S190 128 238 91 S270 48 284 48" fill="none" stroke="#556b60" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="18 260" className="journey-route-draw" />
            <circle cx="38" cy="118" r="8" fill="#faf7f0" stroke="#123a35" strokeWidth="2.5" />
            <circle cx="38" cy="118" r="2.5" fill="#123a35" />
            <circle cx="284" cy="48" r="8" fill="#faf7f0" stroke="#123a35" strokeWidth="2.5" />
            <circle cx="284" cy="48" r="2.5" fill="#123a35" />
            <circle cx="126" cy="45" r="4" fill="#faf7f0" stroke="#9eaa9f" strokeWidth="2" />
            <circle cx="238" cy="91" r="4" fill="#faf7f0" stroke="#9eaa9f" strokeWidth="2" />
            <circle r="5" fill="#556b60" className="journey-route-marker">
              <animateMotion dur="3.2s" repeatCount="indefinite" path="M38 118 C76 118 76 45 126 45 S190 128 238 91 S270 48 284 48" />
            </circle>
          </svg>
        </div>
        <p className="font-display text-2xl tracking-tight text-[#123a35] sm:text-3xl">Finding your way</p>
        <p className="mt-2 max-w-xs text-sm leading-6 text-[#71857e]">Putting the details of your journey together.</p>
        <div className="mt-7 flex items-center gap-2" aria-hidden="true">
          <span className="h-1 w-1 rounded-full bg-[#17312b] animate-pulse" />
          <span className="h-1 w-1 rounded-full bg-[#17312b] animate-pulse [animation-delay:180ms]" />
          <span className="h-1 w-1 rounded-full bg-[#17312b] animate-pulse [animation-delay:360ms]" />
        </div>
      </div>
      <style>{`@keyframes journey-route-draw{0%{stroke-dasharray:0 320;stroke-dashoffset:0}70%,100%{stroke-dasharray:320 0;stroke-dashoffset:0}}.journey-route-draw{animation:journey-route-draw 2.8s ease-in-out infinite}@media(prefers-reduced-motion:reduce){.journey-route-draw,.journey-route-marker{animation:none!important}.journey-route-marker{display:none}}`}</style>
    </main>
  );
}

function Router() {
  return (
    <>
      <RouteScrollRestoration />
      <Suspense fallback={<RouteLoadingFallback />}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/admin" component={Admin} />
          <Route path="/blog/:slug" component={BlogArticle} />
          <Route path="/blog" component={Blog} />
          <Route path="/about" component={About} />
          <Route path="/pricing" component={Pricing} />
          <Route path="/contact" component={Contact} />
          <Route path="/guides/:citySlug" component={CityHandbook} />
          <Route path="/guides" component={TravelGuides} />
          <Route path="/account" component={Account} />
          <Route path="/my-account" component={MyAccount} />
          <Route path="/privacy" component={PrivacyPolicy} />
          <Route path="/terms" component={TermsAndConditions} />
          <Route path="/planner" component={JourneyStudio} />
          <Route path="/custom-budget" component={CustomBudget} />
          <Route path="/journey" component={JourneyStudio} />
          <Route path="/itineraries/:city/:slug" component={ItineraryDetail} />
          <Route path="/itineraries" component={Itineraries} />
          <Route path="/itinerary" component={Itinerary} />
          <Route path="/simulator" component={Simulator} />
          <Route path="/guardian" component={Guardian} />
          <Route path="/wayfinder" component={Wayfinder} />
          <Route path="/explore" component={Explore} />
          <Route path="/flights" component={Flights} />
          <Route path="/hotels/:slug" component={HotelDetail} />
          <Route path="/hotels" component={Hotels} />
          <Route path="/transport" component={TransportOptions} />
          <Route path="/transportation" component={Transportation} />
          <Route path="/transport/:mode" component={TransportSearch} />
          <Route path="/destination" component={DestinationDetail} />
          <Route path="/routes/:slug" component={RouteDetail} />
          <Route path="/routes" component={Routes} />
          <Route path="/trips" component={MyTrips} />
          <Route path="/trip/:shareCode" component={SharedTrip} />
          <Route path="/404" component={NotFound} />
          <Route component={NotFound} />
        </Switch>
      </Suspense>
    </>
  );
}

function SupabaseConfigurationNotice() {
  return <main className="min-h-screen bg-[#f7f3e9] px-5 py-12 text-[#123f38] sm:px-8"><section className="mx-auto flex min-h-[70vh] max-w-xl items-center"><div className="w-full rounded-[2rem] border border-[#d9d3c4] bg-white p-8 shadow-[0_20px_60px_rgba(16,62,55,0.12)] sm:p-10"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#52645b]">TripsForge setup</p><h1 className="mt-3 font-serif text-4xl leading-tight">Finish the Supabase connection.</h1><p className="mt-4 leading-7 text-[#52706b]">TripsForge could not start because its Supabase browser configuration is missing in this deployment. Add the required values in Vercel, then redeploy.</p><div className="mt-6 rounded-2xl bg-[#f4f0e6] p-5 font-mono text-sm leading-7 text-[#123f38]"><p>VITE_SUPABASE_URL</p><p>VITE_SUPABASE_PUBLISHABLE_KEY</p><p>VITE_APP_URL</p></div><p className="mt-5 text-sm leading-6 text-[#52706b]">Use the project’s Supabase URL and publishable key. Set <code className="rounded bg-[#edf2ec] px-1.5 py-0.5">VITE_APP_URL</code> to this deployed site’s public URL. Do not add a service-role key to browser variables.</p></div></section></main>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider>{!isSupabaseConfigured ? <SupabaseConfigurationNotice /> : <TripProvider><Toaster richColors position="top-center" /><Router /></TripProvider>}</TooltipProvider></ThemeProvider></ErrorBoundary>;
}
