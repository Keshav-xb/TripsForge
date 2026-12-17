import { ArrowRight, ChevronDown } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { formatRouteBudget, type RouteRecord } from "@/lib/routeData";
import { getBudgetBands, getPreferredCurrency, type SupportedCurrency } from "@/lib/currency";
import { trpc } from "@/lib/trpc";
import { listExploreRoutes } from "@/lib/supabaseRoutes";
import { setPageSEO } from "@/lib/seo";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const selectTriggerClass = "h-11 w-full rounded-none border-0 border-b border-[#123a35]/25 bg-transparent px-0 text-sm font-medium text-[#355752] shadow-none focus:ring-0 focus-visible:ring-0";

function values(routes: RouteRecord[], key: "continent" | "country" | "region") {
  return Array.from(new Set(routes.map((route) => route[key]))).sort();
}

export default function Routes() {
  const [routes, setRoutes] = useState<RouteRecord[]>([]);
  const [source, setSource] = useState<"supabase" | "empty" | "error">("empty");
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [continent, setContinent] = useState("All continents");
  const [country, setCountry] = useState("All countries");
  const [region, setRegion] = useState("All regions");
  const [budget, setBudget] = useState("Any b¶»§q«^uíÍ½ÕÉ”€ôôô€‰ÍÕÁ…‰…Í”ˆ€ü€‰AÕ‰±¥Í¡•…Ñ…±½Õ”ˆ€èÍ½ÕÉ”€ôôô€‰•ÉÉ½Èˆ€ü€‰…Ñ…±½Õ”Õ¹…Ù…¥±…‰±”ˆ€è€‰9¼ÁÕ‰±¥Í¡•É½ÕÑ•Ì‰ôð½Àø(€€€€€€€€€€€€€€ð½‘¥Øø(€€€€€€€€€€€€ð½‘¥Øø(€€€€€€€€€€ð½‘¥Øø(€€€€€€€€ð½Í•Ñ¥½¸ø((€€€€€€€€ñÍ•Ñ¥½¸±…ÍÍ9…µ”ô‰Áà´ÔÁä´àÍ´éÁà´à±œéÁà´ÄÀˆø(€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µàµ…ÕÑ¼µ…àµÜµlÄÈÐÁÁátˆø(€€€€€€€€€€€ì…±½…‘¥¹œ€˜˜É½ÕÑ•Ì¹±•¹Ñ €ôôô€À€˜˜€ñ‘¥ØÉ½±”ô‰ÍÑ…ÑÕÌˆ±…ÍÍ9…µ”ô‰‰½É‘•Èµˆ‰½É‘•ÈµlŒÄÈÍ„ÌÕt¼ÄÔÁä´ÄÈˆøñ È±…ÍÍ9…µ”ô‰™½¹Ðµ‘¥ÍÁ±…äÑ•áÐ´Éá°ˆùíÍ½ÕÉ”€ôôô€‰•ÉÉ½Èˆ€ü€‰Q¡”É½ÕÑ”…Ñ…±½Õ”½Õ±¹½Ð‰”É•…¡•¸ˆ€è€‰9•Ü©½ÕÉ¹•åÌ…É”‰•¥¹œµ…ÁÁ•¸‰ôð½ ÈøñÀ±…ÍÍ9…µ”ô‰µÐ´Èµ…àµÜµá°Ñ•áÐµÍ´±•…‘¥¹œ´ØÑ•áÐµlŒÕÜÜÜÅtˆùíÍ½ÕÉ”€ôôô€‰•ÉÉ½Èˆ€ü€‰QÉä……¥¸¥¸„µ½µ•¹Ð¸]”Ý¥±°¹½ÐÍÕ‰ÍÑ¥ÑÕÑ”Í…µÁ±”É½ÕÑ•Ì™½È±¥Ù”ÁÕ‰±¥Í¡•©½ÕÉ¹•åÌ¸ˆ€è€‰Q¡•É”…É”¹¼ÁÕ‰±¥Í¡•É½ÕÑ•Ì…Ù…¥±…‰±”É¥¡Ð¹½Ü¸áÁ±½É”„‘•ÍÑ¥¹…Ñ¥½¸¥¸)½ÕÉ¹•äMÑÕ‘¥¼Ñ¼ÍÑ…ÉÐÁ±…¹¹¥¹œ¸‰ôð½Àøñ1¥¹¬¡É•˜ôˆ½©½ÕÉ¹•äˆ±…ÍÍ9…µ”ô‰µÐ´Ô¥¹±¥¹”µ™±•à¥Ñ•µÌµ•¹Ñ•È…À´ÈÑ•áÐµÍ´™½¹Ðµ‰½±Ñ•áÐµl„àÑŒÅ‰tˆù=Á•¸)½ÕÉ¹•äMÑÕ‘¥¼€ñÉÉ½ÝI¥¡Ð±…ÍÍ9…µ”ô‰ ´ÐÜ´Ðˆ€¼øð½1¥¹¬øð½‘¥Øùô(€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰™±•à™±•àµÝÉ…À¥Ñ•µÌµ•¹Ñ•È©ÕÍÑ¥™äµ‰•ÑÝ••¸…À´Ð‰½É‘•Èµˆ‰½É‘•ÈµlŒÄÈÍ„ÌÕt¼ÈÀÁˆ´Ðˆø(€€€€€€€€€€€€€€ñ‘¥Øø(€€€€€€€€€€€€€€€€ñÀ±…ÍÍ9…µ”ô‰Ñ•áÐµáÌ™½¹Ðµ‰½±ÕÁÁ•É…Í”ÑÉ…­¥¹œµl¸ÄÕ•µtÑ•áÐµl„àÑŒÅ‰tˆù¥Í½Ù•Èð½Àø(€€€€€€€€€€€€€€€€ñ È±…ÍÍ9…µ”ô‰µÐ´Ä™½¹Ðµ‘¥ÍÁ±…äÑ•áÐ´Éá°ÑÉ…­¥¹œµl´¸ÀÑ•µtˆùí±½…‘¥¹œ€ü€‰¥¹‘¥¹œÉ½ÕÑ•Ìˆ€è€‘í™¥±Ñ•É•¹±•¹Ñ¡ô©½ÕÉ¹•åÌÑ¼•áÁ±½É•ôð½ Èø(€€€€€€€€€€€€€€ð½‘¥Øø(€€€€€€€€€€€€€€ñ‰ÕÑÑ½¸ÑåÁ”ô‰‰ÕÑÑ½¸ˆ…É¥„µ•áÁ…¹‘•õí™¥±Ñ–ÚîÆ­y×câ¢f–ÇFW&VBæÆVæwF‚ò€¢ÆF—b6Æ74æÖSÒ&F—f–FR×’F—f–FRÕ²3#63UÒóR#à¢¶f–ÇFW&VBæÖ‚‡&÷WFRÂ–æFW‚’Óâ²6öç7B6öçfW'FVBÒ6öçfW'FVD'VFvWG2ævWB‡&÷WFRæ–B“²6öç7BW6&ÆRÒ6öçfW'FVBbb6öçfW'FVBæ7W'&Væ7’ÓÓÒ7W'&Væ7“²&WGW&âÅ&÷WFU&÷r¶W“×·&÷WFRç6ÇVwÒ&÷WFS×·&÷WFWÒ–æFWƒ×¶–æFW‡Ò'VFvWDÖ–ã×·W6&ÆRò6öçfW'FVBæÖ–â¢&÷WFRæ'VFvWDÖ–çÒ'VFvWDÖƒ×·W6&ÆRò6öçfW'FVBæÖ‚¢&÷WFRæ'VFvWDÖ‡Ò'VFvWD7W'&Væ7“×·W6&ÆRò6öçfW'FVBæ7W'&Væ7’¢&÷WFRæ'VFvWD7W'&Væ7—ÒF—7Æ”7W'&Væ7“×¶7W'&Væ7—Ò6÷W&6T7W'&Væ7“×·&÷WFRæ'VFvWD7W'&Væ7—Òóã²Ò—Ð¢ÂöF—cà¢’¢€¢ÆF—b6Æ74æÖSÒ&&÷&FW"Ö"&÷&FW"Õ²3#63UÒóR’Ób#à¢Ç6Æ74æÖSÒ&FÆ2ÖÆ&VÂFW‡BÕ²6ƒF3%Ò#äæòÖF6†–ær&÷WFW3Â÷à¢Æƒ26Æ74æÖSÒ&×BÓ2föçBÖF—7Æ’FW‡BÓ7†Â#åG'’v–FW"6V&6‚ãÂöƒ3à¢Æ'WGFöâöä6Æ–6³×·&W6WGÒ6Æ74æÖSÒ&×BÓBFW‡B×6ÒföçBÖ&öÆBFW‡BÕ²6ƒF3%ÒVæFW&Æ–æRVæFW&Æ–æRÖöfg6WBÓB#ä6ÆV"f–ÇFW'3Âö'WGFöãà¢ÂöF—cà¢—Ð¢ÂöF—cà¢Â÷6V7F–öãà ¢Ç6V7F–öâ6Æ74æÖSÒ&&÷&FW"×B&÷&FW"Õ²3#63UÒóR&rÕ²6cFcSeÒ‚ÓR’Ó"6Ó§‚Ó‚Æs§‚ÓÆs§’Ób#à¢ÆF—b6Æ74æÖSÒ&×‚ÖWFòw&–BÖ‚×rÕ³#C…ÒvÓbÖC¦w&–BÖ6öÇ2Õ²ãvg%óã6g%Ò#à¢ÆF—cãÇ6Æ74æÖSÒ&FÆ2ÖÆ&VÂFW‡BÕ²6ƒF3%Ò#ä&WGFW"v’FòG&fVÃÂ÷ãÆƒ"6Æ74æÖSÒ&×BÓ2Ö‚×r×6ÒföçBÖF—7Æ’FW‡BÓ7†ÂÆVF–ær×F–v‡BG&6¶–ærÕ²ÒãVVÕÒ6Ó§FW‡BÓG†Â#äÖ¶RF†R¦÷W&æW’'BöbF†R7F÷'’ãÂöƒ#ãÂöF—cà¢Ç6Æ74æÖSÒ&Ö‚×rÓ+kºwµç