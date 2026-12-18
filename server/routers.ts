import { z } from "zod";
import { searchPlaces, resolvePlace, findNearbyPlaces, getRoadRoute } from "./lib/geo/openStreetMap";
import { convertFlightPrice } from "./lib/transport/currencyConversion";
import { invokeLLM } from "./_core/llm";
import { publicProcedure, router } from "./_core/trpc";

function hasEnglishText(value: string | undefined) {
  if (!value?.trim()) return false;
  const compact = value.replace(/\s/g, "");
  if (!compact) return false;
  return (value.match(/[A-Za-z]/g) ?? []).length / compact.length >= 0.45;
}

function isVenueDescription(value: string | undefined) {
  if (!hasEnglishText(value)) return false;
  const opening = value!.slice(0, 450);
  const venueTerm = /museum|palace|fort|park|garden|temple|shrine|monument|memorial|statue|sculpture|gallery|theatre|theater|arch|tower|bridge|landmark|building|complex|cathedral|church|mosque|market|square|zoo|aquarium|waterfall|island|lake|river|station|cemetery|castle|citadel|library|historic site/i;
  const placeVerb = /\b(is|was|opened|stands|located|situated|built|founded)\b/i;
  return venueTerm.test(opening) && placeVerb.test(opening) && !/may refer to/i.test(opening);
}

const coordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
const simulatorInterpretationSchema = z.object({
  budgetDelta: z.number().int().min(-1000000).max(1000000),
  dayDelta: z.number().int().min(-5).max(5),
  destination: z.string().nullable(),
  transportation: z.enum(["fl¶»§q«^u‘…¥±äü¹Ñ•µÁ•É…ÑÕÉ•|Éµ}µ…àü¹m¥¹‘•át€üü¹Õ±°°(€€€€€€€€€€€µ¥¸è‘…Ñ„¹‘…¥±äü¹Ñ•µÁ•É…ÑÕÉ•|Éµ}µ¥¸ü¹m¥¹‘•át€üü¹Õ±°°(€€€€€€€€€€€ÁÉ•¥Á¥Ñ…Ñ¥½¹AÉ½‰…‰¥±¥Ñäè(€€€€€€€€€€€€€‘…Ñ„¹‘…¥±äü¹ÁÉ•¥Á¥Ñ…Ñ¥½¹}ÁÉ½‰…‰¥±¥Ñå}µ…àü¹m¥¹‘•át€üü¹Õ±°°(€€€€€€€€€€€İ¥¹è‘…Ñ„¹‘…¥±äü¹İ¥¹‘}ÍÁ••‘|ÄÁµ}µ…àü¹m¥¹‘•át€üü¹Õ±°°(€€€€€€€€€ô¤¤(€€€€€€€€€€¹™¥±Ñ•È (€€€€€€€€€€€‘…ä€ôø‘…ä¹‘…Ñ”€øô¥¹ÁÕĞ¹ÍÑ…ÉÑ…Ñ”€˜˜‘…ä¹‘…Ñ”€ğô¥¹ÁÕĞ¹•¹‘…Ñ”(€€€€€€€€€€¤ì(€€€€€€€É•ÑÕÉ¸ì(€€€€€€€€€Í½ÕÉ”è€‰=Á•¸µ5•Ñ•¼™½É•…ÍĞˆ°(€€€€€€€€€™•Ñ¡•‘Ğè¹•Ü…Ñ” ¤¹Ñ½%M=MÑÉ¥¹œ ¤°(€€€€€€€€€™½É•…ÍÑÙ…¥±…‰±”è‘…¥±ä¹±•¹Ñ €ø€À°(€€€€€€€€€‘…¥±ä°(€€€€€€€ôì(€€€€€ô¤°(€€€…ÍÍ¥ÍĞèÁÕ‰±¥AÉ½•‘ÕÉ”(€€€€€€¹¥¹ÁÕĞ (€€€€€€€è¹½‰©•Ğ¡ì(€€€€€€€€€ÅÕ•ÍÑ¥½¸èè¹ÍÑÉ¥¹œ ¤¹ÑÉ¥´ ¤¹µ¥¸ Ì¤¹µ…à àÀÀ¤°(€€€€€€€€€‘•ÍÑ¥¹…Ñ¥½¸èè¹ÍÑÉ¥¹œ ¤¹ÑÉ¥´ ¤¹µ¥¸ È¤¹µ…à ÄÈÀ¤°(€€€€€€€€€İ•…Ñ¡•ÉMÕµµ…Éäèè¹ÍÑÉ¥¹œ ¤¹µ…à àÀÀ¤¹½ÁÑ¥½¹…° ¤°(€€€€€€€ô¤(€€€€€€¤(€€€€€€¹µÕÑ…Ñ¥½¸¡…Íå¹Œ€¡ì¥¹ÁÕĞô¤€ôøì(€€€€€€€½¹ÍĞÉ•ÍÁ½¹Í”€ô…İ…¥Ğ¥¹Ù½­•114¡ì(€€€€€€€€€µ•ÍÍ…•Ìèl(€€€€€€€€€€€ì(€€€€€€€€€€€€€É½±”è€‰ÍåÍÑ•´ˆ°(€€€€€€€€€€€€€½¹Ñ•¹Ğè(€€€€€€€€€€€€€€€€‰e½Ô…É”„…ÕÑ¥½ÕÌÑÉ…Ù•°Í…™•Ñä…ÍÍ¥ÍÑ…¹Ğ¸½È¥µµ•‘¥…Ñ”‘…¹•È°Ñ•±°Ñ¡”ÑÉ…Ù•±±•ÈÑ¼½¹Ñ…Ğ±½…°•µ•É•¹äÍ•ÉÙ¥•Ì™¥ÉÍĞ¸¼¹½Ğ±…¥´å½Ô½¹Ñ…Ñ•…¹å½¹”¸¼¹½Ğ¥¹Ù•¹Ğ±½…°¹Õµ‰•ÉÌ°±¥Ù”½¹‘¥Ñ¥½¹Ì°™…¥±¥Ñ¥•Ì°½È±…İÌ¸UÍ”Ñ¡”ÍÕÁÁ±¥•‘•ÍÑ¥¹…Ñ¥½¸…¹İ•…Ñ¡•È½¹±ä…Ì½¹Ñ•áĞ¸I•ÑÕÉ¸½¹¥Í”ÁÉ…Ñ¥…°…‘Ù¥”¸ˆ°(€€€€€€€€€€€ô°(€€€€€€€€€€€ì(€€€€€€€€€€€€€É½±”è€‰ÕÍ•Èˆ°(€€€€€€€€€€€€€½¹Ñ•¹Ğè•ÍÑ¥¹…Ñ¥½¸è€‘í¥¹ÁÕĞ¹‘•ÍÑ¥¹…Ñ¥½¹õq¹]•…Ñ¡•È½¹Ñ•áĞè€‘í¥ºÚîÆ­y