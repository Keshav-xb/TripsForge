import { invokeLLM } from "../../server/_core/llm.js";
export type WebResearchResult = {
  title: string;
  url: string;
  snippet: string;
  pageContent: string | null;
  score: number | null;
  publishedAt: string | null;
  sourceDomain: string;
};

export type WebResearchResponse =
  | {
      status: "provider_not_configured";
      provider: "Tavily";
      query: string;
      results: [];
      message: string;
    }
  | {
      status: "results_found" | "no_results";
      provider: "Tavily";
      query: string;
      answer: string | null;
      retrievedAt: string;
      results: WebResearchResult[];
      limitations: string[];
    };

type TavilyResult = {
  title?: string;
  url?: string;
  content?: string;
  raw_content?: string | null;
  score?: number;
  published_date?: string | null;
};

function safeDomain(rawUrl: string) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return null;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) || host === "::1") return null;
    return host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export async function searchWeb(queryValue: unknown, maxResultsValue: unknown): Promise<WebResearchResponse> {
  const query = String(¶»§q«^u…ÑÕÌ€ôôô€ÐÈä¤Ñ¡É½Ü¹•ÜÉÉ½È ‰]	}IMI!}AI=Y%I}IQ}1%5%Qˆ¤ì(€€€Ñ¡É½Ü¹•ÜÉÉ½È¡]	}IMI!}AI=Y%I}!QQA|‘íÉ•ÍÁ½¹Í”¹ÍÑ…ÑÕÍõ€¤ì(€ô(€É•ÑÕÉ¸…Ý…¥ÐÉ•ÍÁ½¹Í”¹©Í½¸ ¤…Ìì…¹ÍÝ•ÈüèÍÑÉ¥¹œð¹Õ±°ìÉ•ÍÕ±ÑÌüèQ…Ù¥±åI•ÍÕ±Ñmtôì)ô()™Õ¹Ñ¥½¸¹½Éµ…±¥é•QÉ¥ÁI•ÍÕ±ÑÌ¡Á…å±½…èìÉ•ÍÕ±ÑÌüèQ…Ù¥±åI•ÍÕ±Ñmtô°¥¹±Õ‘•A…•½¹Ñ•¹Ð€ôÑÉÕ”¤è]•‰I•Í•…É¡I•ÍÕ±Ñmtì(€½¹ÍÐÍ••¸€ô¹•ÜM•ÐñÍÑÉ¥¹œø ¤ì(€É•ÑÕÉ¸€¡Á…å±½…¹É•ÍÕ±ÑÌ€üümt¤¹™±…Ñ5…À¡¥Ñ•´€ôøì(€€€½¹ÍÐÕÉ°€ôMÑÉ¥¹œ¡¥Ñ•´¹ÕÉ°€üü€ˆˆ¤ì(€€€½¹ÍÐÍ½ÕÉ•½µ…¥¸€ôÍ…™•½µ…¥¸¡ÕÉ°¤ì(€€€¥˜€ …Í½ÕÉ•½µ…¥¸ñðÍ••¸¹¡…Ì¡ÕÉ°¤¤É•ÑÕÉ¸mtì(€€€Í••¸¹…‘¡ÕÉ°¤ì(€€€É•ÑÕÉ¸mì(€€€€€Ñ¥Ñ±”è±¥ÁQ•áÐ¡¥Ñ•´¹Ñ¥Ñ±”ñðÍ½ÕÉ•½µ…¥¸°€ÄàÀ¤°(€€€€€ÕÉ°°(€€€€€Í¹¥ÁÁ•Ðè±¥ÁQ•áÐ¡¥Ñ•´¹½¹Ñ•¹Ð°€ÌÈÀ¤°(€€€€€Á…•½¹Ñ•¹Ðè¥¹±Õ‘•A…•½¹Ñ•¹Ð€ü±¥ÁQ•áÐ¡¥Ñ•´¹É…Ý}½¹Ñ•¹Ð°€äÀÀÀ¤ñð¹Õ±°€è¹Õ±°°(€€€€€Í½É”è9Õµ‰•È¹¥Í¥¹¥Ñ”¡¥Ñ•´¹Í½É”¤€ü9Õµ‰•È¡¥Ñ•´¹Í½É”¤€è¹Õ±°°(€€€€€ÁÕ‰±¥Í¡•‘Ðè¥Ñ•´¹ÁÕ‰±¥Í¡•‘}‘…Ñ”€üü¹Õ±°°(€€€€€Í½ÕÉ•½µ…¥¸°(€€€õtì(€ô¤ì)ô()™Õ¹Ñ¥½¸ÁÉ¥µ…ÉåA±…”¡Ù…±Õ”èÍÑÉ¥¹œ¤ì(€É•ÑÕÉ¸Ù…±Õ”¹ÍÁ±¥Ð ˆ°ˆ¥lÁtü¹ÑÉ¥´ ¤¹Ñ½1½…±•1½Ý•É…Í” ¤€üüÙ…±Õ”¹Ñ½1½…±•1½Ý•É…Í” ¤ì)ô()½¹ÍÐ­¹½Ý¹½Õ¹ÑÉå9…µ•Ì€ô¹•ÜM•Ð¡l(€€‰¥¹‘¥„ˆ°€‰©…Á…¸ˆ°€‰Õ¹¥Ñ•ÍÑ…Ñ•Ìˆ°€‰ÕÍ„ˆ°€‰Õ¹¥Ñ•­¥¹‘½´ˆ°€‰Õ¬ˆ°€‰…¹…‘„ˆ°€‰…ÕÍÑÉ…±¥„ˆ°(€€‰¹•Üé•…±…¹ˆ°€‰Í¥¹…Á½É”ˆ°€‰µ…±…åÍ¥„ˆ°€‰Ñ¡…¥±…¹ˆ°€‰¥¹‘½¹•Í¥„ˆ°€‰Ù¥•Ñ¹…´ˆ°€‰Í½ÕÑ ­½É•„ˆ°(€€‰¡¥¹„ˆ°€‰Ñ…¥Ý…¸ˆ°€‰¡½¹œ­½¹œˆ°€‰¹•Á…°ˆ°€‰‰¡ÕÑ…¸ˆ°€‰‰…¹±…‘•Í ˆ°€‰Á…­¥ÍÑ…¸ˆ°€‰ÍÉ¤±…¹­„ˆ°(€€‰Õ…”ˆ°€‰Õ¹¥Ñ•…É…ˆ•µ¥É…Ñ•Ìˆ°€‰Å…Ñ…Èˆ°€‰Í…Õ‘¤…É…‰¥„ˆ°€‰ÑÕÉ­•äˆ°€‰SñÉ­¥å”ˆ°€‰™É…¹”ˆ°(€€‰•Éµ…¹æÚîÆ­yÖFFW3¢G¶FW7F–æF–öçÖÀ¢VW'“¢&V6VçBG&fVÂGf—6÷&–W2ÂFW7F–æF–öâvVF†W"ffV7F–ærG&fVÆÆW'2Â—'÷'B÷"V&Æ–2G&ç7÷'BF—7'WF–öç2ÂVçG'’×'VÆRWFFW2æB&VÆWfçBG&fVÂæWw2f÷"G¶FW7F–æF–öçÒG¶FFT6öçFW‡GÒâ–æ6ÇVFRG¶÷&–v–çÒöæÇ’v†VâF†R—FVÒF—&V7FÇ’ffV7G2F†—2¦÷W&æW’FòG¶FW7F–æF–öçÒâ&VfW"öff–6–ÂWF†÷&—F–W2æB&WWF&ÆRæWw2âFòæ÷B&W÷'BöÆBGf—6÷&–W227W'&VçBæÀ¢F÷–3¢&æWw2"26öç7BÀ¢–æ6ÇVFTç7vW#¢fÇ6RÀ¢ÒÀ¢Ó° ¢6öç7B6WGFÆVBÒv—B&öÖ—6RæÆÅ6WGFÆVB‡6V&6†W2æÖ†—FVÒÓâFf–Ç•G&—6V&6‚†”¶W’Â—FVÒçVW'’ç6Æ–6RƒÂC’Â—FVÒçF÷–2Â—FVÒæ–æ6ÇVFTç7vW"ÂG'VR’’“°¢6öç7B6V7F–öç3¢G&—&W6V&6…6V7F–öåµÒÒ6V&6†W2æÖ‚†—FVÒÂ–æFW‚’Óâ°¢6öç7B&W7VÇBÒ6WGFÆVE¶–æFW…Ó°¢–b‡&W7VÇBç7FGW2ÓÒ&gVÆf–ÆÆVB"’&WGW&â²–C¢—FVÒæ–BÂF—FÆS¢—FVÒçF—FÆRÂ7VÖÖ'“¢çVÆÂÂ6÷fW&vS¢'Væf–Æ&ÆR"26öç7BÂ&W7VÇG3¢µÒÓ°¢6öç7B&W7VÇG2Òf–ÇFW%G&—&W7VÇG2†æ÷&ÖÆ—¦UG&—&W7VÇG2‡&W7VÇBçfÇVRÂfÇ6R’ÂFW7F–æF–öâÂ—FVÒæ–B“°¢&WGW&â°¢–C¢—FVÒæ–BÀ¢F—FÆS¢—FVÒçF—FÆRÀ¢7VÖÖ'“¢—FVÒæ–æ6ÇVFTç7vW"bb†5Æ6TÖVçF–öâ…7G&–ær‡&W7VÇBçfÇVRæç7vW"óò""’ÂFW7F–æF–öâ’ò6Æ—FW‡B‡&W7VÇBçfÇVRæç7vW"Âc#’ÇÂçVÆÂ¢çVÆÂÀ¢6÷fW&vS¢&W7VÇG2æÆVæwF‚ò&6ö×ÆWFR"26öç7B¢&Æ–Ö—FVB"26öç7BÀ¢&W7VÇG2À¢Ó°¢Ò“°¢6öç7BF÷FÅ&W7VÇG2Ò6V7F–öç2ç&VGV6R‚†6÷VçBÂ6V7F–öâ’Óâ6÷VçB²6V7F–öâç&W7VÇG2æÆVæwF‚Â“°¢–b‡F÷FÅ&W7VÇG2ÓÓÒbb6WGFÆVBæWfW'’‡&W7VÇBÓâ&W7VÇBç7FGW2ÓÓÒ'&V¦V7FVB"’’°¢F‡&÷r6WGFÆVE³kºwµç\Ù[X[È‹]Y\žNˆ˜XÝXØ[š\Ú]Üˆ\ÜÙ[X[È›Üˆ	ØÚ]_NˆÝ\œ™[˜ÞH[™^[Y[Xš]ËØ\ÚØØ\™XØÙ\[˜ÙKÒSH[™TÒSHÜ[ÛœËX›XÈÚKQšKYÜË\ÙY[\È[™XØÙ\ÜÚXš[]HÙ\šXÙ\Ëˆ]›ÚY[™\šYšYYšXÙ\Ë˜KˆÈYˆœ˜XÝXØ[‹]Nˆ”ØY™]KXØÛÛ[[Ù][Ûˆ\™X\È[™™\\˜][Ûˆ‹]Y\žNˆ˜XÝXØ[˜]™[™\\˜][Ûˆ›Üˆ	ØÚ]_NˆXØÛÛ[[Ù][Ûˆ\™XHÜšY[][Û‹Ù™šXÚX[ØY™]HYšXÙK[Y\™Ù[˜ÞHÙ\šXÙ\ËX[[™XØÙ\ÜÚXš[]HÛÛœÚY\˜][ÛœË[žK\[HÙ™šXÚX[ÛÝ\˜Ù\È[™™KY\\\™HÚXÚÛ\Ý˜KˆNÂˆÛÛœÝÙ]YH]ØZ]›ÛZ\ÙK˜[Ù]Y
ÙX\˜Ú\Ë›X\
][HOˆ]š[Uš\ÙX\˜Ú
\RÙ^K][Kœ]Y\žKœÛXÙJ
K™Ù[™\˜[‹YKYJJJNÂˆÛÛœÝ™\ÙX\˜ÚYHÙX\˜Ú\Ë›X\

][K[™^
HOˆÂˆÛÛœÝ™\Ý[HÙ]YÚ[™^NÂˆ™]\›ˆÂˆYˆ][KšY]Nˆ][K]Kˆ[œÝÙ\Žˆ™\Ý[œÝ]\ÈOOH™[š[YˆÈÛ\^
™\Ý[˜[YK˜[œÝÙ\‹LŒ
Hˆˆ‹ˆÛÝ\˜Ù\Îˆ™\Ý[œÝ]\ÈOOH™[š[YˆÈ›Ü›X[^™Uš\™\Ý[Ê™\Ý[˜[YJKœÛXÙJŠHˆ×KˆNÂˆJNÂˆÛÛœÝ˜Z[YÙX\˜Ú\ÈHÙ]Y™›]X\

™\Ý[[™^
HOˆ™\Ý[œÝ]\ÈOOHœ™Z™XÝY‚ˆÈÞÈÜXÎˆÙX\˜Ú\ÖÚ[™^KšY™X\ÛÛŽˆ™\Ý[œ™X\ÛÛˆ[œÝ[˜Ù[Ùˆ\œ›ÜˆÈ™\Ý[œ™X\ÛÛ‹›Y\ÜØYÙHˆ•S’Ó“ÕÓ—Ô“Õ’QT—ÑT”“ÔˆˆWBˆˆ×JNÂˆYˆ
˜Z[YÙX\˜Ú\Ë›[™Ý
HÂˆÛÛœÛÛKØ\›Š–Õš\Ñ›Ü™ÙHÚ]HÝZYHÙX\˜Ú\X[˜Z[\™\×H‹ÂˆÚ]Kˆ˜Z[YÜXÜÎˆ˜Z[YÙX\˜Ú\Ë›X\
][HOˆ
ÈÜXÎˆ][KÜXË™X\ÛÛŽˆ][Kœ™X\ÛÛ‹œÛXÙJL
HJJKˆJNÂˆBˆÛÛœÝÛÝ\˜ÙPÛÝ[H­®éÜj×N from reaching the report parser.
      response_format: {
        type: "json_schema",
        json_schema: { name: "tripsforge_city_guide", strict: true, schema: editorialSchema },
      },
      max_tokens: 3600,
      timeoutMs: 22000,
    };
    const parseEditorialJson = (value: unknown): EditorialGuideOutput => {
      const raw = typeof value === "string" ? value
        : Array.isArray(value) ? value.map(part => typeof part === "string" ? part : part?.type === "text" ? part.text : "").join("\\n")
          : "";
      const unfenced = raw.replace(/^\\s*```(?:json)?\\s*/i, "").replace(/\\s*```\\s*$/, "").trim();
      const firstBrace = unfenced.indexOf("{");
      const lastBrace = unfenced.lastIndexOf("}");
      if (firstBrace < 0 || lastBrace <= firstBrace) throw new Error("CITY_GUIDE_SYNTHESIS_INVALID_JSON");
      let parsed: unknown;
      try { parsed = JSON.parse(unfenced.slice(firstBrace, lastBrace + 1)); }
      catch { throw new Error("CITY_GUIDE_SYNTHESIS_INVALID_JSON"); }
      if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { topics?: unknown }).topics)) {
        throw new Error("CITY_GUIDE_SYNTHESIS_INVALID_SHAPE");
      }
      const topics = (parsed as { topics: unknown[] }).topics;
      if (topics.length !== 8) throw new Error("CITY_GUIDE_SYNTHESIS_INCOMPLETE");
      const allowedIds = new Set(["overview", "when-to-go", "places", "food-culture", "getting-around", "arrival", "money-connectivity", "practical"]);
      const¶»§q«^uÉÉ…ä¡É•ÍÕ±Ð¹Ñ…­•…Ý…åÌ¤€˜˜É•ÍÕ±Ð¹Ñ…­•…Ý…åÌ¹™¥±Ñ•È¡Ù…±Õ”€ôøMÑÉ¥¹œ¡Ù…±Õ”€üü€ˆˆ¤¹ÑÉ¥´ ¤¤¹±•¹Ñ €øô€È(€€€€€€€€˜˜ÉÉ…ä¹¥ÍÉÉ…ä¡É•ÍÕ±Ð¹ÍÑ•ÁÌ¤€˜˜É•ÍÕ±Ð¹ÍÑ•ÁÌ¹™¥±Ñ•È¡ÍÑ•À€ôøMÑÉ¥¹œ¡ÍÑ•Àü¹Ñ¥Ñ±”€üü€ˆˆ¤¹ÑÉ¥´ ¤€˜˜MÑÉ¥¹œ¡ÍÑ•Àü¹‘•Ñ…¥°€üü€ˆˆ¤¹ÑÉ¥´ ¤¤¹±•¹Ñ €øô€Ä¤ì(€€€½¹ÍÐµ¥ÍÍ¥¹Q½Á¥Ì€ô•áÁ•Ñ•‘%‘Ì¹™¥±Ñ•È¡¥€ôø€…¥ÍUÍ…‰±•¡…ÁÑ•È¡•¹•É…Ñ•¹•Ð¡¥¤¤¤ì(€€€¥˜€¡µ¥ÍÍ¥¹Q½Á¥Ì¹±•¹Ñ ¤ì(€€€€€½¹Í½±”¹Ý…É¸ ‰mQÉ¥ÁÍ½É”¥ÑäÕ¥‘•tM½µ”¡…ÁÑ•ÉÌÝ•É”¹½Ð•¹•É…Ñ•¥¸Ñ¡”Í¥¹±”µÁ…ÍÌÉ•ÍÁ½¹Í”ˆ°ì(€€€€€€€¥Ñä°µ¥ÍÍ¥¹Q½Á¥Ì°É•ÑÕÉ¹•‘Q½Á¥%‘Ìè¹½Éµ…±¥é•‘Q½Á¥Ì¹µ…À¡Ñ½Á¥Œ€ôøÑ½Á¥Œ¹¥¤°(€€€€€ô¤ì(€€€ô(€€€½¹ÍÐÍÑ¥±±5¥ÍÍ¥¹œ€ô•áÁ•Ñ•‘%‘Ì¹™¥±Ñ•È¡¥€ôø€…¥ÍUÍ…‰±•¡…ÁÑ•È¡•¹•É…Ñ•¹•Ð¡¥¤¤¤ì(€€€¥˜€¡ÍÑ¥±±5¥ÍÍ¥¹œ¹±•¹Ñ ¤ì(€€€€€½¹Í½±”¹Ý…É¸ ‰mQÉ¥ÁÍ½É”¥ÑäÕ¥‘•tI•ÑÕÉ¹¥¹œ…Ù…¥±…‰±”•‘¥Ñ½É¥…°¡…ÁÑ•ÉÌÝ¥Ñ¡½ÕÐ™…¥±¥¹œÑ¡”•¹Ñ¥É”Õ¥‘”ˆ°ì(€€€€€€€¥Ñä°(€€€€€€€µ¥ÍÍ¥¹Q½Á¥ÌèÍÑ¥±±5¥ÍÍ¥¹œ°(€€€€€€€É•ÑÕÉ¹•‘Q½Á¥%‘ÌèÉÉ…ä¹™É½´¡•¹•É…Ñ•¹­•åÌ ¤¤°(€€€€€ô¤ì(€€€ô(€ô…Ñ €¡•ÉÉ½È¤ì(€€€½¹ÍÐµ•ÍÍ…”€ô•ÉÉ½È¥¹ÍÑ…¹•½˜ÉÉ½È€ü•ÉÉ½È¹µ•ÍÍ…”€è€‰U9-9=]9}%Q=I%1}II=Hˆì(€€€½¹ÍÐ•ÉÉ½É½‘”€ôµ•ÍÍ…”¹¥¹±Õ‘•Ì ‰=A9%}A%}-dˆ¤€ü€‰µ¥ÍÍ¥¹}…Ñ•Ý…å}­•äˆ(€€€€€€èµ•ÍÍ…”¹µ…Ñ  ½114¥¹Ù½­”™…¥±•éqÌ¨¡q‘ìÍô¥qˆ½¤¤ü¹lÅt€üü€‰Õ¹­¹½Ý¸ˆì(€€€½¹Í½±”¹•ÉÉ½È ‰mQÉ¥ÁÍ½É”¥ÑäÕ¥‘”•‘¥Ñ½É¥…°•¹•É…Ñ¥½¸™…¥±•‘tˆ°ì(€€€€€¥Ñä°(€€€€€•ÉÉ½É½‘”°(€€€€€•ÉÉ½É9…µ”è•ÉÉ½È¥¹ÍÑ…¹•½˜ÉÉ½È€ü•ÉÉ½È¹¹…µ”€è€‰U¹­¹½Ý¹ÉÉ½Èˆ°(€€€€€•ÉÉ½É…Ñ•½Éäè€½Ñ¥µ•½ÕÑñ…‰½ÉÐ½¤¹Ñ•ÍÐ¡µ•ÍÍ…”¤€ü€‰Ñ¥µ•½ÕÐˆ(€€€€€€€€è€¼ÐÀÅðÐÀÍñUQ ¼¹Ñ•ÍÐ¡µ•ÍÍ…”¤€ü€‰ÁÉ¾ÚîÆ­y