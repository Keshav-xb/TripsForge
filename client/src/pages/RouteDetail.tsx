import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useRoute } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { formatRouteBudget, type RouteRecord } from "@/lib/routeData";
import { getExploreRoute } from "@/lib/supabaseRoutes";
import { setPageSEO } from "@/lib/seo";
import { getPreferredCurrency, type SupportedCurrency } from "@/lib/currency";
import { trpc } from "@/lib/trpc";

const imageFallback = (route: RouteRecord) => {
  const key = `${route.slug} ${route.country}`.toLowerCase();
  if (key.includes("canada") || key.includes("rockies")) return "https://images.unsplash.com/photo-1503614472-8c93d56cdccf?auto=format&fit=crop&w=2200&q=88";
  if (key.includes("japan")) return "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=2200&q=88";
  if (key.includes("portugal")) return "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?auto=format&fit=crop&w=2200&q=88";
  if (key.includes("patagonia") || key.includes("chile") || key.includes("argentina")) return "https://images.unsplash.com/photo-1530789253388-582c481c54b0?auto=format&fit=crop&w=2200&q=88";
  if (key.includes("new-zealand")) return "https://images.unsplash.com/photo-1469521669194-babb45599def?auto=format&fit=crop&w=2200&q=88";
  return "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2200&q=88";
};

expo¶»§q«^tíÉ½ÕÑ”¹•¹‘•ÍÑ¥¹…Ñ¥½¹ôð½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€ñÍÁ…¸ùíÉ½ÕÑ”¹‘ÕÉ…Ñ¥½¹…åÍô‘…åÌð½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€ñÍÁ…¸ùíÉ½ÕÑ”¹ÑÉ…Ù•±…Ñ•½Éåôð½ÍÁ…¸ø(€€€€€€€€€€€€€€€€ð½‘¥Øø(€€€€€€€€€€€€€€ð½‘¥Øø(€€€€€€€€€€€€ð½Í•Ñ¥½¸ø((€€€€€€€€€€€€ñÍ•Ñ¥½¸±…ÍÍ9…µ”ô‰µàµ…ÕÑ¼É¥µ…àµÜµlÄÈÐÁÁát…À´ÄÈÁà´ÔÁä´ÄÈÍ´éÁà´à±œéÉ¥µ½±ÌµlÄ¸ÈÕ™É|¸ÜÕ™Ét±œé…À´ÈÀ±œéÁà´ÄÀ±œéÁä´ÄØˆø(€€€€€€€€€€€€€€ñ‘¥Øø(€€€€€€€€€€€€€€€€ñÀ±…ÍÍ9…µ”ô‰…Ñ±…Ìµ±…‰•°Ñ•áÐµl„àÑŒÅ‰tˆùQ¡”É½ÕÑ”ð½Àø(€€€€€€€€€€€€€€€€ñ È±…ÍÍ9…µ”ô‰µÐ´Ì™½¹Ðµ‘¥ÍÁ±…äÑ•áÐ´Íá°ÑÉ…­¥¹œµl´¸ÀÕ•µtÍ´éÑ•áÐ´Ñá°ˆù=¹”©½ÕÉ¹•ä°íÍÑ½ÁÌ¹±•¹Ñ¡ôÍÑ½ÁÌ¸ð½ Èø(€€€€€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µÐ´à‰½É‘•ÈµÐ‰½É‘•ÈµlŒÄÈÍ„ÌÕt¼ÈÀˆø(€€€€€€€€€€€€€€€€€íÍÑ½ÁÌ¹µ…À ¡ÍÑ½À°¥¹‘•à¤€ôø€ (€€€€€€€€€€€€€€€€€€€€ñ‘¥Ø­•äõí€‘íÍÑ½Áô´‘í¥¹‘•áõô±…ÍÍ9…µ”ô‰É¥É¥µ½±ÌµlÐÑÁá|Å™Ét…À´Ì‰½É‘•Èµˆ‰½É‘•ÈµlŒÄÈÍ„ÌÕt¼ÄÔÁä´ÐÍ´éÉ¥µ½±ÌµlÔÙÁá|Å™ÉtÍ´éÁä´Ôˆø(€€€€€€€€€€€€€€€€€€€€€€ñÍÁ…¸±…ÍÍ9…µ”ô‰ÁÐ´Ä™½¹Ðµ‘¥ÍÁ±…äÑ•áÐµá°Ñ•áÐµl„àÑŒÅ‰tˆùíMÑÉ¥¹œ¡¥¹‘•à€¬€Ä¤¹Á…‘MÑ…ÉÐ È°€ˆÀˆ¥ôð½ÍÁ…¸ø(€€€€€€€€€€€€€€€€€€€€€€ñ‘¥Øøñ Ì±…ÍÍ9…µ”ô‰™½¹Ðµ‘¥ÍÁ±…äÑ•áÐµá°ÑÉ…­¥¹œµl´¸ÀÈÕ•µtÍ´éÑ•áÐ´Éá°ˆùíÍÑ½Áôð½ ÌøñÀ±…ÍÍ9…µ”ô‰µÐ´ÄÑ•áÐµáÌÑ•áÐµlŒÜÄàÔÝ•tˆùí¥¹‘•à€ôôô€À€ü€‰	•¥¸å½ÕÈ©½ÕÉ¹•äˆ€è¥¹‘•à€ôôôÍÑ½ÁÌ¹±•¹Ñ €´€Ä€ü€‰¥¹…°ÍÑ½Àˆ€è€‰±½¹œÑ¡”Ý…ä‰ôð½Àøð½‘¥Øø(€€€€€€€€€€€€€€€€€€€€ð½‘¥Øø(€€€€€€€€€€€€€€€€€€¤¥ô(€€€€€€€€€€€€€€€€ð½‘¥Øø(€€€€€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µÐ´ÄÈˆø(€€€€€€€€€€€€€€€€€€ñÀ±…ÍÍ9…µ”ô‰…Ñ±…Ìµ±…‰•°Ñ•áÐµl„àÑŒÅ‰tˆù]½ÉÑ Ñ¡”‘•Ñ½ÕÈð½Àø(€€€€€€€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µÐ´ÔÉ¥…Àµà´àÍ´éÉ¥µ½±Ì´Èˆø(€€‚ÚîÆ­yÒÂöF—cà¢ÂöF—cà¢Â÷6V7F–öãà¢Âóà¢—Ð¢ÂöÖ–ãà¢Å6—FTfö÷FW"óà¢ÂöF—cà¢“°§Ð