import { useMemo, useState } from "react";
import { ArrowUpRight, Clock3, Compass, MapPin, Plus, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";

type Category = "attraction" | "culture" | "nature" | "food" | "family" | "heritage" | "adventure";
export type AttractionPlace = {
  id: string;
  name: string;
  category: string;
  kind?: string;
  address?: string;
  description?: string;
  location: { lat: number; lng: number };
  image?: string;
  website?: string;
  openingHours?: string;
  phone?: string;
  wikipedia?: string;
  wikipediaUrl?: string;
  source?: string;
  sourceUrl?: string;
  priceStatus?: string;
};
type Place = AttractionPlace;
type DayOption = { day: number; title: string };
const categories: Array<{ id: Category; label: string }> = [
  { id: "attraction", label: "Attractions" },
  { id: "culture", label: "Culture" },
  { id: "nature", label: "Nature" },
  { id: "heritage", label: "Heritage" },
  { id: "food", label: "Food" },
  { id: "family", label: "Family" },
  { id: "adventure", label: "Adventure" },
];

export default function AttractionDiscovery({
  destination,
  location,
  days,
  onAdd,
}: {
  destination: string;
  location: { lat: number; lng: number };
  days: DayOption[];
  onAdd: (place: Place, dayIndex: number) => void;
}) {
  const [category, setCategory] = useState<Category>("attraction");
  const [radius, setRadius] = useState(5000);
  const [targetDay, setTargetDay] = useState(0);
  const [added, setAdded] = useSt¶»§q«^u¥Øùô(€€€€€€€€€€€€€€€€ğ½‘¥Øø(€€€€€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µ¥¸µÜ´Àˆø(€€€€€€€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰™±•à™±•àµİÉ…À¥Ñ•µÌµ•¹Ñ•È…Àµà´Ì…Àµä´Äˆø(€€€€€€€€€€€€€€€€€€€€ñÀ±…ÍÍ9…µ”ô‰Ñ•áĞµlÄÁÁát™½¹Ğµ‰½±ÕÁÁ•É…Í”ÑÉ…­¥¹œµl¸ÄÕ•µtÑ•áĞµl„àÑŒÅ‰tˆùì¡Á±…”¹­¥¹€üüÁ±…”¹…Ñ•½Éä¤¹É•Á±…•±° ‰|ˆ°€ˆ€ˆ¥ôğ½Àø(€€€€€€€€€€€€€€€€€€€€ñÍÁ…¸±…ÍÍ9…µ”ô‰Ñ•áĞµáÌÑ•áĞµlŒàÜäÔá™tˆù=Á•¹MÑÉ••Ñ5…À±¥ÍÑ¥¹œğ½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€ğ½‘¥Øø(€€€€€€€€€€€€€€€€€€ñ Ì±…ÍÍ9…µ”ô‰µĞ´Ä™½¹Ğµ‘¥ÍÁ±…äÑ•áĞ´Éá°ÑÉ…­¥¹œµl´¸ÀÑ•µtÑ•áĞµlŒÄÈÍ„ÌÕtˆùíÁ±…”¹¹…µ•ôğ½ Ìø(€€€€€€€€€€€€€€€€€€ñÀ±…ÍÍ9…µ”ô‰µĞ´ÈÑ•áĞµÍ´±•…‘¥¹œ´ØÑ•áĞµlŒÕ”ÜØÙ•tˆùíÁ±…”¹‘•ÍÉ¥ÁÑ¥½¸ñğ=Á•¹MÑÉ••Ñ5…À±¥ÍÑÌÑ¡¥ÌÁ±…”…Ì„€‘ì¡Á±…”¹­¥¹€üüÁ±…”¹…Ñ•½Éä¤¹É•Á±…•±° ‰|ˆ°€ˆ€ˆ¥ô¸™Õ±±•È•‘¥Ñ½É¥…°‘•ÍÉ¥ÁÑ¥½¸¥Ì¹½Ğ…Ù…¥±…‰±”™É½´Ñ¡”Í½ÕÉ”å•Ğ¹ôğ½Àø(€€€€€€€€€€€€€€€€€íÁ±…”¹…‘‘É•ÍÌ€˜˜€ñÀ±…ÍÍ9…µ”ô‰µĞ´È™±•à¥Ñ•µÌµÍÑ…ÉĞ…À´ÈÑ•áĞµáÌÑ•áĞµlŒÜÄàÔİ•tˆøñ5…ÁA¥¸±…ÍÍ9…µ”ô‰µĞ´À¸Ô ´Ì¸ÔÜ´Ì¸ÔÍ¡É¥¹¬´Àˆ€¼ùíÁ±…”¹…‘‘É•ÍÍôğ½Àùô(€€€€€€€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µĞ´Ì™±•à™±•àµİÉ…À…Àµà´Ğ…Àµä´ÈÑ•áĞµáÌÑ•áĞµlŒÜÄàÔİ•tˆø(€€€€€€€€€€€€€€€€€€€€ñÍÁ…¸±…ÍÍ9…µ”ô‰¥¹±¥¹”µ™±•à¥Ñ•µÌµ•¹Ñ•È…À´Äˆøñ±½¬Ì±…ÍÍ9…µ”ô‰ ´Ì¸ÔÜ´Ì¸Ôˆ€¼ùíÁ±…”¹½Á•¹¥¹!½ÕÉÌñğ€‰!½ÕÉÌ¹½Ğ±¥ÍÑ•‰ôğ½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€€€ñÍÁ…¸ùíÁ±…”¹ÁÉ¥•MÑ…ÑÕÌ€ôôô€‰¹½Ñ}±¥ÍÑ•ˆ€ü€‰AÉ¥”¹½Ğ±¥ÍÑ•ˆ€è€ˆ‰ôğ½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€ğ½‘¥Øø(€€€€€€€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µĞ´Ğ™±•à™±•àµİÉ…À¥Ñ•µÌµ•¹Ñ•È…Àµà´Ô…Àµä´Ìˆø(€€€€€€€€€€€€€€€€€€€€ñ„¡É•˜õí‘¥É•Ñ¥½¹ÍôÑ…É•Ğô‰}‰±…¹¬ˆÉ•°ô‰¹½É•™•ÉÉ•Èˆ±…ÎÚîÆ­y