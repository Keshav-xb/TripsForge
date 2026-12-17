import { useState } from "react";
import { ExternalLink, Globe2, MapPin, Newspaper, Route, Search, ChevronDown } from "lucide-react";
import { userFacingError } from "@/lib/userFacingError";

type ResearchSource = {
  title: string;
  url: string;
  snippet: string;
  publishedAt: string | null;
  sourceDomain: string;
};

type ResearchSection = {
  id: "destination" | "stops" | "updates";
  title: string;
  summary: string | null;
  coverage: "complete" | "limited" | "unavailable";
  results: ResearchSource[];
};

type ResearchResponse =
  | { status: "provider_not_configured"; provider: string; sections: []; message: string }
  | { status: "results_found" | "no_results"; provider: string; retrievedAt: string; route: string; travelDate: string; sections: ResearchSection[]; limitations: string[] };

function safeSourceUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
}

const sectionIcons = { destination: MapPin, stops: Route, updates: Newspaper };
const sectionLabels = { destination: "Destination", stops: "Journey logistics", updates: "Travel updates" };

export default function WebResearchPanel({ origin, destination, travelDate }: { origin: string; destination: string; travelDate: string }) {
  const [response, setResponse] = useState<ResearchResponse | null>(null);
  const [activeSectionId, setActiveSectio¶»§q«^u…ÑÕÌ€ôôô€‰¹½}É•ÍÕ±ÑÌˆ€˜˜€ñ‘¥Ø±…ÍÍ9…µ”ô‰É½Õ¹‘•µá°‰œµİ¡¥Ñ”À´ĞˆøñÀ±…ÍÍ9…µ”ô‰Ñ•áĞµÍ´™½¹ĞµÍ•µ¥‰½±Ñ•áĞµlŒÌÄÕˆÔÁtˆù9¼ÕÍ•™Õ°Í½ÕÉ•Ì™½Õ¹ğ½ÀøñÀ±…ÍÍ9…µ”ô‰µĞ´ÄÑ•áĞµáÌ±•…‘¥¹œ´ÔÑ•áĞµlŒàÈäÄá…tˆùQÉä……¥¸±…Ñ•È½È¡•¬Ñ¡”Á±…”¹…µ•Ì¸ğ½Àøğ½‘¥Øùô(€€€€€íÉ•ÍÁ½¹Í”ü¹ÍÑ…ÑÕÌ€ôôô€‰É•ÍÕ±ÑÍ}™½Õ¹ˆ€˜˜€ğø(€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µˆ´Ì™±•à¥Ñ•µÌµ•¹Ñ•È©ÕÍÑ¥™äµ‰•Ñİ••¸…À´ÈÁà´Äˆø(€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µ¥¸µÜ´ÀˆøñÀ±…ÍÍ9…µ”ô‰Ñ•áĞµlÄÁÁát™½¹Ğµ‰½±ÕÁÁ•É…Í”ÑÉ…­¥¹œµl¸ÄÑ•µtÑ•áĞµl‰ØÌÉ•tˆùe½ÕÈÑÉ¥ÀÉ•Í•…É ğ½ÀøñÀ±…ÍÍ9…µ”ô‰µĞ´Ä‰É•…¬µİ½É‘ÌÑ•áĞµáÌ™½¹ĞµÍ•µ¥‰½±±•…‘¥¹œ´ÔÑ•áĞµlŒÌÄÕˆÔÁtˆùíÉ•ÍÁ½¹Í”¹É½ÕÑ•ôğ½Àøğ½‘¥Øø(€€€€€€€€€€ñÀ±…ÍÍ9…µ”ô‰Í¡É¥¹¬´ÀÑ•áĞµÉ¥¡ĞÑ•áĞµlÄÁÁát±•…‘¥¹œ´ĞÑ•áĞµlŒàÈäÄá…tˆùUÁ‘…Ñ•ñ‰È€¼ùí¹•Ü…Ñ”¡É•ÍÁ½¹Í”¹É•ÑÉ¥•Ù•‘Ğ¤¹Ñ½1½…±•Q¥µ•MÑÉ¥¹œ¡mt°ì¡½ÕÈè€ˆÈµ‘¥¥Ğˆ°µ¥¹ÕÑ”è€ˆÈµ‘¥¥Ğˆô¥ôğ½Àø(€€€€€€€€ğ½‘¥Øø(€€€€€€€€ñ‘¥ØÉ½±”ô‰Ñ…‰±¥ÍĞˆ…É¥„µ±…‰•°ô‰QÉ¥ÀÉ•Í•…É Ñ½Á¥Ìˆ±…ÍÍ9…µ”ô‰É¥É¥µ½±Ì´Ì…À´Ä¸ÔÉ½Õ¹‘•µá°‰œµl”å••”İtÀ´Äˆø(€€€€€€€€€íÍ•Ñ¥½¹Ì¹µ…À¡Í•Ñ¥½¸€ôøì(€€€€€€€€€€€½¹ÍĞ%½¸€ôÍ•Ñ¥½¹%½¹ÍmÍ•Ñ¥½¸¹¥‘tì(€€€€€€€€€€€½¹ÍĞÍ•±•Ñ•€ô…Ñ¥Ù•M•Ñ¥½¸ü¹¥€ôôôÍ•Ñ¥½¸¹¥ì(€€€€€€€€€€€É•ÑÕÉ¸€ñ‰ÕÑÑ½¸­•äõíÍ•Ñ¥½¸¹¥‘ôÑåÁ”ô‰‰ÕÑÑ½¸ˆÉ½±”ô‰Ñ…ˆˆ…É¥„µÍ•±•Ñ•õíÍ•±•Ñ•‘ô½¹±¥¬õì ¤€ôøìÍ•ÑÑ¥Ù•M•Ñ¥½¹%¡Í•Ñ¥½¸¹¥¤ìÍ•ÑM¡½İ±±M½ÕÉ•Ì¡™…±Í”¤ìõô±…ÍÍ9…µ”õí™±•àµ¥¸µÜ´À™±•àµ½°¥Ñ•µÌµ•¹Ñ•È©ÕÍÑ¥™äµ•¹Ñ•È…À´Ä¸ÔÉ½Õ¹‘•µ±œÁà´Ä¸ÔÁä´È¸ÔÑ•áĞµ•¹Ñ•ÈÑÉ…¹Í¥Ñ¥½¸µ½±½ÉÌ€‘íÍ•±•Ñ•€ü€‰‰œµİ¡¥Ñ”Ñ•áĞµlŒÄÈÍ„ÌÕtÍ¡…‘½ÜµÍ´ˆ€è€‰Ñ•áĞµlŒÙ”àÄÜåt¡½Ù•Èé‰œµİ¡¥Ñ”¼ØÀ‰õôø(€€€€‚ÚîÆ­yĞ¢Ç6Æ74æÖSÒ&×BÓ2‚ÓFW‡BÕ³…ÒÆVF–ærÓBFW‡BÕ²3ƒ#“†Ò#åvV"&W6V&6‚†VÇ2Æâ–÷W"G&—â—BFöW2æ÷B6öæf—&ÒÆ—fR&öB7FGW2ÂG&ç7÷'B66†VGVÆW2Âf&W2÷"f–Æ&–Æ—G’ãÂ÷à¢ÂóçĞ¢ÂöF—cà¢Â÷6V7F–öãã°§Ğ