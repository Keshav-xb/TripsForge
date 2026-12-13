/** TripsForge app shell: editorial route navigation, client trip state, and account routes. */
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import RouteScrollRestoration from "./components/RouteScrollRestoration";
import { ThemeProvider } from "./contexts/ThemeContext";
import { TripProvider } from "./contexts/TripContext";
import Explore from "./pages/Explore";
import Flights from "./pages/Flights";
import Hotels from "./pages/Hotels";
import TransportSearch from "./pages/TransportSearch";
import TransportOptions from "./pages/TransportOptions";
import Transportation from "./pages/Transportation";
import DestinationDetail from "./pages/DestinationDetail";
import Account from "./pages/Account";
import MyAccount from "./pages/MyAccount";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsAndConditions from "./pages/TermsAndConditions";
import Home from "./pages/Home";
import Itinerary from "./pages/Itinerary";
import JourneyStudio from "./pages/JourneyStudio";
import CustomBudget from "./pages/CustomBudget";
import Guardian from "./pages/Guardian";
import MyTrips from "./pages/MyTrips";
import NotFound from "./pages/NotFound";
import RouteDetail from "./pages/RouteDetail";
import Routes from "./pages/Routes";
import SharedTrip from "./pages/SharedTrip";
import Simulator from "./pages/Simulator";
import Blog from "./pages/Blog";
import TravelGuides from "./pages/TravelGuides";
import Admin from "./pages/Admin";
import About from "./pages/About";
import Pricing from "./pages/Pricing";
import Contact from "./pages/Contact";
import CityHandbook from "./pages/CityHandbook";

function Router() {
  return <><RouteScrollRestoration /><Switch>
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
  </Switch></>;
}

function SupabaseConfigurationNotice() {
  return <main className="min-h-screen bg-[#f7f3e9] px-5 py-12 text-[#123f38] sm:px-8"><section className="mx-auto flex min-h-[70vh] max-w-xl items-center"><div className="w-full rounded-[2rem] border border-[#d9d3c4] bg-white p-8 shadow-[0_20px_60px_rgba(16,62,55,0.12)] sm:p-10"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e96b24]">TripsForge setup</p><h1 className="mt-3 font-serif text-4xl leading-tight">Finish the Supabase connection.</h1><p className="mt-4 leading-7 text-[#52706b]">TripsForge could not start because its Supabase browser configuration is missing in this deployment. Add the required values in Vercel, then redeploy.</p><div className="mt-6 rounded-2xl bg-[#f4f0e6] p-5 font-mono text-sm leading-7 text-[#123f38]"><p>VITE_SUPABASE_URL</p><p>VITE_SUPABASE_PUBLISHABLE_KEY</p><p>VITE_APP_URL</p></div><p className="mt-5 text-sm leading-6 text-[#52706b]">Use the project’s Supabase URL and publishable key. Set <code className="rounded bg-[#edf2ec] px-1.5 py-0.5">VITE_APP_URL</code> to this deployed site’s public URL. Do not add a service-role key to browser variables.</p></div></section></main>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider>{!isSupabaseConfigured ? <SupabaseConfigurationNotice /> : <TripProvider><Toaster richColors position="top-center" /><Router /></TripProvider>}</TooltipProvider></ThemeProvider></ErrorBoundary>;
}
