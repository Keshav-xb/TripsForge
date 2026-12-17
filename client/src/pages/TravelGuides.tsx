import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ArrowDownToLine, ArrowUpRight, BookOpen, Check, Clock3, Compass, MapPin, PlaneLanding, Wallet, Utensils, TrainFront, ShieldCheck, CalendarDays } from "lucide-react";
import LocationSearch from "@/components/LocationSearch";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { useTrip } from "@/contexts/TripContext";
import { defaultPlan } from "@/lib/tripData";
import { setPageSEO } from "@/lib/seo";
import { userFacingError } from "@/lib/userFacingError";

type City = { label: string; lat: number; lng: number; placeId?: string; placeType?: string };
type TopicId = "overview" | "when-to-go" | "places" | "food-culture" | "getting-around" | "arrival" | "money-connectivity" | "practical";
type Topic = {
  id: TopicId;
  title: string;
  summary: string | null;
  takeaways: string[];
  steps: Array<{ title: string; detail: string }>;
  coverage: "complete" | "limited" | "unavailable";
  results: Array<{ title: string; url: string; snippet: string; sourceDomain: string; publishedAt: string | null }>;
};
type EditorialGuide = { status: "results_found"; city: string; retrievedAt: string; topics: Topic[]; limitations: string[] };
type GuideResponse =
  | { status: "provider_not_configured"; city: string; message: string; topics: [] }
  | EditorialGuide
  | { status: "no_results"; city: string; retrievedAt: string; topics: Topic[]¶»§q«^t¤¹É•Á±…” ½xµğ´½œ°€ˆˆ¤€¬€ˆµQÉ…Ù•°µÕ¥‘”¹¡Ñµ°ˆì(€‘½Õµ•¹Ğ¹‰½‘ä¹…ÁÁ•¹‘¡¥±¡…¹¡½È¤ì…¹¡½È¹±¥¬ ¤ì…¹¡½È¹É•µ½Ù” ¤ì(€İ¥¹‘½Ü¹Í•ÑQ¥µ•½ÕĞ  ¤€ôøUI0¹É•Ù½­•=‰©•ÑUI0¡ÕÉ°¤°€ÄÔÀÀ¤ì)ô)•áÁ½ÉĞ‘•™…Õ±Ğ™Õ¹Ñ¥½¸QÉ…Ù•±Õ¥‘•Ì ¤ì(€½¹ÍĞl°¹…Ù¥…Ñ•t€ôÕÍ•1½…Ñ¥½¸ ¤ì(€½¹ÍĞì™½É•QÉ¥Àô€ôÕÍ•QÉ¥À ¤ì(€½¹ÍĞmÅÕ•Éä°Í•ÑEÕ•Éåt€ôÕÍ•MÑ…Ñ” ˆˆ¤ì(€½¹ÍĞm¥Ñä°Í•Ñ¥Ñåt€ôÕÍ•MÑ…Ñ”ñ¥Ñäğ¹Õ±°ø¡¹Õ±°¤ì(€½¹ÍĞmÕ¥‘”°Í•ÑÕ¥‘•t€ôÕÍ•MÑ…Ñ”ñÕ¥‘•I•ÍÁ½¹Í”ğ¹Õ±°ø¡¹Õ±°¤ì(€½¹ÍĞm±½…‘¥¹œ°Í•Ñ1½…‘¥¹t€ôÕÍ•MÑ…Ñ”¡™…±Í”¤ì(€½¹ÍĞm•ÉÉ½È°Í•ÑÉÉ½Ét€ôÕÍ•MÑ…Ñ” ˆˆ¤ì(€½¹ÍĞm…Ñ¥Ù•Q½Á¥Œ°Í•ÑÑ¥Ù•Q½Á¥t€ôÕÍ•MÑ…Ñ”ñQ½Á¥%ø ‰½Ù•ÉÙ¥•Üˆ¤ì(€½¹ÍĞm¡•­•‘%Ñ•µÌ°Í•Ñ¡•­•‘%Ñ•µÍt€ôÕÍ•MÑ…Ñ”ñÍÑÉ¥¹mtø¡mt¤ì((€ÕÍ•™™•Ğ  ¤€ôøì(€€€Í•ÑA…•M<¡ìÑ¥Ñ±”è€‰¥ÑäQÉ…Ù•°Õ¥‘•ÌğQÉ¥ÁÍ½É”ˆ°‘•ÍÉ¥ÁÑ¥½¸è€‰•Ñ…¥±•¥Ñä¡…¹‘‰½½­Ì™½ÈÁ±…¹¹¥¹œ°…ÉÉ¥Ù…°°±½…°•áÁ•É¥•¹•Ì…¹ÁÉ…Ñ¥…°ÑÉ…Ù•°¸ˆ°Á…Ñ è€ˆ½Õ¥‘•Ìˆô¤ì(€ô°mt¤ì((€½¹ÍĞÍ•±•Ñ•‘Q½Á¥Œ€ôÕÍ•5•µ¼  ¤€ôøÕ¥‘”ü¹ÍÑ…ÑÕÌ€ôôô€‰É•ÍÕ±ÑÍ}™½Õ¹ˆ€üÕ¥‘”¹Ñ½Á¥Ì¹™¥¹¡Ñ½Á¥Œ€ôøÑ½Á¥Œ¹¥€ôôô…Ñ¥Ù•Q½Á¥Œ¤€üüÕ¥‘”¹Ñ½Á¥ÍlÁt€èÕ¹‘•™¥¹•°mÕ¥‘”°…Ñ¥Ù•Q½Á¥t¤ì((€…Íå¹Œ™Õ¹Ñ¥½¸±½…‘Õ¥‘” ¤ì(€€€¥˜€ …¥Ñäñğ±½…‘¥¹œ¤É•ÑÕÉ¸ì(€€€Í•Ñ1½…‘¥¹œ¡ÑÉÕ”¤ìÍ•ÑÉÉ½È ˆˆ¤ìÍ•ÑÕ¥‘”¡¹Õ±°¤ìÍ•Ñ¡•­•‘%Ñ•µÌ¡mt¤ì(€€€ÑÉäì(€€€€€½¹ÍĞ¥¹ÁÕĞ€ôì©Í½¸èì¥Ñäè¥Ñä¹±…‰•°°Á±…•QåÁ”è¥Ñä¹Á±…•QåÁ”ôôì(€€€€€½¹ÍĞÉ•ÍÁ½¹Í”€ô…İ…¥Ğ™•Ñ ¡€½…Á¤½ÑÉÁŒ½¥ÑåÕ¥‘”¹É•Í•…É ı¥¹ÁÕĞô‘í•¹½‘•UI%½µÁ½¹•¹Ğ¡)M=8¹ÍÑÉ¥¹¥™ä¡¥¹ÁÕĞ¤¥õ€¤ì(€€€€€½¹ÍĞÉ…Ü€ô…İ…¥ĞÉ•ÍÁ½¹Í”¹Ñ•áĞ ¤ì(€€€€€±•ĞÁ…å±½…èìÉ•ÍÕ±Ğüèì‚ÚîÆ­yÓÖf÷&ÖBff—CÖ7&÷gsÓƒgÓƒ'ÒÀ¢¶æÖS¢%&—6†–¶W6‚"Æ6÷VçG'“¢$–æF–"Ç6ÇVs¢'&—6†–¶W6‚Ö–æF–"Æ–ÖvS¢&‡GG3¢òö–ÖvW2çVç7Æ6‚æ6öÒ÷†÷FòÓs“3scS3#3rÓ“sSƒS†c6FVCöWFóÖf÷&ÖBff—CÖ7&÷gsÓƒgÓƒ'ÒÀ¢¶æÖS¢%Fö·–ò"Æ6÷VçG'“¢$¦â"Ç6ÇVs¢'Fö·–òÖ¦â"Æ–ÖvS¢&‡GG3¢òö–ÖvW2çVç7Æ6‚æ6öÒ÷†÷FòÓC“3“scC3sBÓƒV3†S&c3SöWFóÖf÷&ÖBff—CÖ7&÷gsÓƒgÓƒ'ÒÀ¢¶æÖS¢%&—2"Æ6÷VçG'“¢$g&æ6R"Ç6ÇVs¢'&—2Ög&æ6R"Æ–ÖvS¢&‡GG3¢òö–ÖvW2çVç7Æ6‚æ6öÒ÷†÷FòÓS#c#ƒ“ƒcSrÓ6S“sc6&#3CöWFóÖf÷&ÖBff—CÖ7&÷gsÓƒgÓƒ'Ğ¢ÒæÖ†—FVÓÓãÆ¶W“×¶—FVÒç6ÇVwÒ‡&Vc×²"öwV–FW2ò"¶—FVÒç6ÇVwÒ6Æ74æÖSÒ&w&÷W&VÆF—fRÖ–âÖ‚Ó3b÷fW&fÆ÷rÖ†–FFVâ&÷VæFVB×†Â&rÕ²3#63UÒ#ãÆ–Ör7&3×¶—FVÒæ–ÖvWÒÇC×¶—FVÒææÖR²"6—G’f–Wr'ÒÆöF–æsÒ&Æ§’"6Æ74æÖSÒ&'6öÇWFR–ç6WBÓ‚ÖgVÆÂrÖgVÆÂö&¦V7BÖ6÷fW"G&ç6—F–öâGW&F–öâÓSw&÷WÖ†÷fW#§66ÆRÓR"óãÇ7â6Æ74æÖSÒ&'6öÇWFR–ç6WBÓ&rÖw&F–VçB×Fò×Bg&öÒÕ²3&C#•Òó“f–×G&ç7&VçBFò×G&ç7&VçB"óãÇ7â6Æ74æÖSÒ&'6öÇWFR&÷GFöÒÓ2ÆVgBÓ2FW‡B×v†—FR#ãÇ7â6Æ74æÖSÒ&&Æö6²FW‡BÕ³…ÒföçB×6VÖ–&öÆBWW&66RG&6¶–ær×v–FW"FW‡B×v†—FRósR#ç¶—FVÒæ6÷VçG'—ÓÂ÷7ããÇ7â6Æ74æÖSÒ&×BÓãR&Æö6²föçBÖF—7Æ’FW‡B×†Â#ç¶—FVÒææÖWÓÂ÷7ããÂ÷7ããÂöâ—Ğ¢ÂöF—cà¢Âö6–FSà¢ÂöF—cà¢Â÷6V7F–öãà ¢Ç6V7F–öâ6Æ74æÖSÒ&×‚ÖWFòÖ‚×rÕ³#ƒ…Ò‚ÓR’Ó6Ó§‚Ó‚6Ó§’ÓBÆs§‚Ó#à¢²wV–FRbbÆöF–ærbbW'&÷"bbÆF—b6Æ74æÖSÒ&w&–BvÓ‚&÷&FW"Ö"&÷&FW"Õ²3#63UÒó""ÓÖC¦w&–BÖ6öÇ2Õ²ã†g%óã&g%ÒkºwµçHÛ\ÜÓ˜[YOH›X‹LÈ^VÌLH›ÛX›XÚÈ\\˜Ø\ÙH˜XÚÚ[™ËVËŒN[WH^VÈØNÌX—H’[ˆ\È[™›ÛÚÏÜ‚ˆ˜]ˆ\šXK[X™[H’[™›ÛÚÈÚ\\œÈˆÛ\ÜÓ˜[YOH™ÜšYÜšYXÛÛËLˆØ\^LÈ›Ü™\‹^H›Ü™\‹VÈÌLŒØLÍWKÌMHKLˆÎ™›^Î™›^XÛÛ‚ˆØÚ\\“Y]K›X\

Y]K[™^
HOˆÂˆÛÛœİXİ]™O\Ù[XİYÜXÏËšYOO[Y]KšYÂˆÛÛœİ^\İÏYİZYKÜXÜËœÛÛYJÜXÏOÜXËšYOO[Y]KšY
NÂˆ™]\›ˆ]ÛˆÙ^O^ÛY]KšYH\OH˜]Ûˆˆ\ØX›Y^ÈY^\İßHÛÛXÚÏ^Ê
OOœÙ]Xİ]™UÜXÊY]KšY
_H\šXKXİ\œ™[^ØXİ]™OÈœYÙH[™Yš[™YHÛ\ÜÓ˜[YO^Ø›^Z[‹ZLLˆ][\ËXÙ[\ˆØ\LÈ›Ü™\‹Xˆ›Ü™\‹]˜[œÜ\™[LˆKLˆ^[Y˜[œÚ][Ûˆ	ØXİ]™OÈ˜›Ü™\‹X‹VÈØÍÍ˜ŒÍWH™ËVÈÙYŒMWH^VÈÌLŒØLÍWHˆ^VÈÍÌÎÙWHİ™\^VÈÌLŒØLÍWHŸH\ØX›Y›ÜXÚ]KMOÜ[ˆÛ\ÜÓ˜[YOH^VÌLH›ÛX›Û^VÈØÍ˜LØ×HŒÚ[™^
Ì_OÜÜ[Ü[ˆÛ\ÜÓ˜[YOH^^È›Û\Ù[ZX›ÛXY[™ËMHÛY]K]_OÜÜ[Ø]ÛÂˆJ_BˆÛ˜]‚ˆ]ˆÛ\ÜÓ˜[YOH›]MˆY[ˆ›Ü™\‹[Lˆ›Ü™\‹VÈÙMÎ×HMÎ˜›ØÚÈÛ\ÜÓ˜[YOH^^È›Û\Ù[ZX›ÛØÚ\\“Y]K™š[™
Y]OO›Y]KšYOOXXİ]™UÜXÊOË™\ØÜš\[ÛŸOÜÛ\ÜÓ˜[YOH›]Lˆ^VÌL\HXY[™ËMH^VÈÎLNWH•ÛÜšÈ›İYÚHÚ\\œÈ[ˆÜ™\‹Üˆ[\\™XİHÈH[™›Ü›X][Ûˆ[İH™YYÜÙ]‚ˆØ\ÚYO‚‚ˆÜÙ[XİYÜXÈ	‰ˆ\XÛHYH˜Ú]KYİZYKXÚ\\ˆˆÛ\ÜÓ˜[YOH›Z[‹]ËLØÜ›Û[]L‚ˆ]ˆÛ\ÜÓ˜[YOH˜›Ü™m®éÜj×Name="text-right"><span className="block text-[9px] font-semibold uppercase tracking-widest text-[#ffbd70]">Next section</span><span className="block">{next.title}</span></span><span aria-hidden="true" className="text-xl">â†’</span></button> : <span className="text-xs font-bold uppercase tracking-widest text-[#a84c1b]">End of chapters</span>}
                </nav>;
              })()}
            </article>}
          </div>

          <section className="mt-14 grid gap-8 border-y border-[#123a35]/15 py-9 lg:grid-cols-[.8fr_1.2fr]"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#a84c1b]">Departure desk</p><h3 className="mt-2 font-display text-3xl tracking-[-.04em]">Your pre-trip checklist.</h3><p className="mt-3 text-sm leading-7 text-[#71857e]">Tick off the practical details as you prepare. Your selections stay on this page while you work through the guide.</p><p className="mt-5 text-xs font-bold text-[#a84c1b]">{checkedItems.length} OF {checklist.length} COMPLETED</p><div className="mt-2 h-1 bg-[#eee8dc]"><div className="h-full bg-[#d97843] transition-all" style={{width:`${checkedItems.length/checklist.length*100}%`}}/></div></div><div className="divide-y divide-[#123a35]/10 border-y border-[#123a35]/10">{checklist.map((item,index)=><label key={item} className="flex cursor-pointer items-start gap-4 py-4 text-sm leading-6 text-[#45645b]"><input type="checkbox" checked={checkedItems.includes(item)} onChange={event=>setCheckedItems(current=>event.t¶»§q«^