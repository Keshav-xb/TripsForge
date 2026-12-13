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
const JourneyStudio = lazy(() => import("./pages/JourneyStudio"));
const CustomBudget = lazy(() => import("./pages/CustomBudget"));
const Guardian = lazy(() => import("./pages/Guardian"));
const MyTrips = lazy(() => import("./pages/MyTrips"));
const NotFound = lazy(() => import("./pages/NotFound"));
const RouteDetail = lazy(() => import("./pages/RouteDetail"));
const Routes = lazy(() => import("./pages/Routes"));
const SharedTrip = lazy(() => import("./pages/SharedTrip"));
const Simulator = lazy(() => import("./pages/Simulator"));
const Blog = lazy(() => import("./pages/Blog"));
const TravelGuides = lazy(() => import("./pages/TravelGuides"));
const Admin = lazy(() => import("./pages/Admin"));
const About = lazy(() => import("./pages/About"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Contact = lazy(() => import("./pages/Contact"));
const CityHandbook = lazy(() => import("./pages/CityHandbook"));

function RouteLoadingFallback() {
  return (
    <main
      className="flex min-h-[55vh] items-center justify-center bg-[#faf7f0] px-6 text-[#123a35]"
      role="status"
      aria-live="polite"
    >
      <span className="text-sm tracking-wide">Loading your journey…</span>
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
          <Route path="/itinerary" component={Itinerary} />
          <Route path="/simulator" component={Simulator} />
          <Route path="/guardian" component={Guardian} />
          <Route path="/explore" component={Explore} />
          <Route path="/flights" component={Flights} />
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
  return <main className="min-h-screen bg-[#f7f3e9] px-5 py-12 text-[#123f38] sm:px-8"><section className="mx-auto flex min-h-[70vh] max-w-xl items-center"><div className="w-full rounded-[2rem] border border-[#d9d3c4] bg-white p-8 shadow-[0_20px_60px_rgba(16,62,55,0.12)] sm:p-10"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e96b24]">TripsForge setup</p><h1 className="mt-3 font-serif text-4xl leading-tight">Finish the Supabase connection.</h1><p className="mt-4 leading-7 text-[#52706b]">TripsForge could not start because its Supabase browser configuration is missing in this deployment. Add the required values in Vercel, then redeploy.</p><div className="mt-6 rounded-2xl bg-[#f4f0e6] p-5 font-mono text-sm leading-7 text-[#123f38]"><p>VITE_SUPABASE_URL</p><p>VITE_SUPABASE_PUBLISHABLE_KEY</p><p>VITE_APP_URL</p></div><p className="mt-5 text-sm leading-6 text-[#52706b]">Use the project’s Supabase URL and publishable key. Set <code className="rounded bg-[#edf2ec] px-1.5 py-0.5">VITE_APP_URL</code> to this deployed site’s public URL. Do not add a service-role key to browser variables.</p></div></section></main>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider>{!isSupabaseConfigured ? <SupabaseConfigurationNotice /> : <TripProvider><Toaster richColors position="top-center" /><Router /></TripProvider>}</TooltipProvider></ThemeProvider></ErrorBoundary>;
}
