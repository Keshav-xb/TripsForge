/** Monsoon Atlas data layer: route-first Indian travel demo records with deterministic itinerary construction. */
export type Interest =
  | "Nature"
  | "Food"
  | "History"
  | "Adventure"
  | "Shopping"
  | "Nightlife"
  | "Photography"
  | "Culture"
  | "Beaches"
  | "Architecture"
  | "Family";

export type Activity = {
  id: string;
  time: string;
  title: string;
  description: string;
  category: Interest | "Local pick";
  cost: number;
  duration: string;
  distance: string;
  marker: number;
  location?: { lat: number; lng: number };
  sourceUrl?: string;
  image?: string;
  address?: string;
  kind?: string;
  openingHours?: string;
  website?: string;
  source?: string;
  wikipediaUrl?: string;
  directionsUrl?: string;
};

export type PlanInputs = {
  destination: string;
  startLocation: string;
  destinationLocation?: { lat: number; lng: number };
  startLocationPoint?: { lat: number; lng: number };
  startDate: string;
  endDate: string;
  adults: number;
  children: number;
  budget: number;
  currency: string;
  budgetLevel: "Budget" | "Balanced" | "Premium";
  interests: Interest[];
  travelStyle: "Relaxed" | "Balanced" | "Packed";
};

export type DayPlan = {
  day: number;
  title: string;
  subtitle: string;
  activities: Activity[];
};

export type ForgedTrip = {
  transportLegs?: import("./transportLegs").TransportLeg[];
  destination: Destination;
  plan: PlanInputs;
  days: DayPlan[];
  budget: {
    transportation: number;
    hotels: number;
    f¶»§q«^u”è€‰	•…¡Í¥‘”‰É•…­™…ÍÐˆ°(€€€€€€€‘•ÍÉ¥ÁÑ¥½¸è(€€€€€€€€€€‰A½•”°™ÉÕ¥Ð…¹ÍÑÉ½¹œ½™™•”Ý¡•É”Ñ¡”Á…±µÌµ••ÐÑ¡”Í…¹¸ˆ°(€€€€€€€…Ñ•½Éäè€‰½½ˆ°(€€€€€€€½ÍÐè€ÌÈÀ°(€€€€€€€‘ÕÉ…Ñ¥½¸è€ˆÔÀµ¥¸ˆ°(€€€€€€€‘¥ÍÑ…¹”è€ˆÀ­´ˆ°(€€€€€ô°(€€€€€ì(€€€€€€€Ñ¥µ”è€ˆÀäèÌÀˆ°(€€€€€€€Ñ¥Ñ±”è€‰-…å…¬Ñ¡”9•ÉÕ°‰…­Ý…Ñ•ÉÌˆ°(€€€€€€€‘•ÍÉ¥ÁÑ¥½¸è(€€€€€€€€€€‰A…‘‘±”ÅÕ¥•Ñ±ä‰•¹•…Ñ µ…¹É½Ù•ÌÝ¥Ñ „±½…°¹…ÑÕÉ…±¥ÍÐ¸ˆ°(€€€€€€€…Ñ•½Éäè€‰9…ÑÕÉ”ˆ°(€€€€€€€½ÍÐè€äÔÀ°(€€€€€€€‘ÕÉ…Ñ¥½¸è€ˆÄ¸Ô¡Èˆ°(€€€€€€€‘¥ÍÑ…¹”è€ˆÐ¸Ð­´ˆ°(€€€€€ô°(€€€€€ì(€€€€€€€Ñ¥µ”è€ˆÄÈèÀÀˆ°(€€€€€€€Ñ¥Ñ±”è€‰½¹Ñ…¥¹¡…Ì½±½ÕÈÝ…±¬ˆ°(€€€€€€€‘•ÍÉ¥ÁÑ¥½¸è(€€€€€€€€€€‰Á…ÍÑ•°µ±¥¹•Á½­•Ð½˜½±A…¹©¥´Ý¥Ñ Á¡½Ñ½•¹¥Œ‘½½ÉÌ¸ˆ°(€€€€€€€…Ñ•½Éäè€‰A¡½Ñ½É…Á¡äˆ°(€€€€€€€½ÍÐè€À°(€€€€€€€‘ÕÉ…Ñ¥½¸è€ˆÄ¸Ô¡Èˆ°(€€€€€€€‘¥ÍÑ…¹”è€ˆà¸à­´ˆ°(€€€€€ô°(€€€€€ì(€€€€€€€Ñ¥µ”è€ˆÄÐèÀÀˆ°(€€€€€€€Ñ¥Ñ±”è€‰-½¹­…¸Í•…™½½±Õ¹ ˆ°(€€€€€€€‘•ÍÉ¥ÁÑ¥½¸è(€€€€€€€€€€‰É•Í …Ñ °Í½°­…‘¡¤…¹„ÅÕ¥•ÐÙ¥•Ü½Ù•ÈÑ¡”•ÍÑÕ…Éä¸ˆ°(€€€€€€€…Ñ•½Éäè€‰½½ˆ°(€€€€€€€½ÍÐè€ÜàÀ°(€€€€€€€‘ÕÉ…Ñ¥½¸è€ˆÄ¡Èˆ°(€€€€€€€‘¥ÍÑ…¹”è€ˆÄ¸È­´ˆ°(€€€€€ô°(€€€€€ì(€€€€€€€Ñ¥µ”è€ˆÄØèÌÀˆ°(€€€€€€€Ñ¥Ñ±”è€‰!¥‘‘•¸½Ù”ÍÝ¥´ˆ°(€€€€€€€‘•ÍÉ¥ÁÑ¥½¸è(€€€€€€€€€€‰±½Üµ­•ä‰•… ÍÑÉ•Ñ Í•±•Ñ•™½Èå½ÕÈ…™Ñ•É¹½½¸Ñ¥‘”¸ˆ°(€€€€€€€…Ñ•½Éäè€‰	•…¡•Ìˆ°(€€€€€€€½ÍÐè€À°(€€€€€€€‘ÕÉ…Ñ¥½¸è€ˆÄ¸Ô¡Èˆ°(€€€€€€€‘¥ÍÑ…¹”è€ˆÄÈ¸Ø­´ˆ°(€€€€€ô°(€€€€€ì(€€€€€€€Ñ¥µ”è€ˆÄäèÀÀˆ°(€€€€€€€Ñ¥Ñ±”è€‰MÕ¹Í•Ð…Ð¡…Á½É„ˆ°(€€€€€€€‘•ÍÉ¥ÁÑ¥½¸è€‰]…Ñ Ñ¡”½…ÍÐÑÕÉ¸½ÁÁ•È™É½´Ñ¡”½±™½ÉÓŠeÌ•‘”¸ˆ°(€€€€€€€…Ñ•½Éäè€‰A¡½Ñ¾ÚîÆ­yÒÀ¢6FVv÷'“¢%†÷Föw&‡’"À¢6÷7C¢À¢GW&F–öã¢#‡""À¢F—7Fæ6S¢#Bãb¶Ò"À¢ÒÀ¢°¢F–ÖS¢#“£"À¢F—FÆS¢$—W'fVF–2v–æBÖF÷vâ"À¢FW67&—F–öã¢$6†÷'B&W7F÷&F—fRG&VFÖVçB'&ævVBæV"–÷W"7F’â"À¢6FVv÷'“¢$fÖ–Ç’"À¢6÷7C¢#À¢GW&F–öã¢#ãR‡""À¢F—7Fæ6S¢#ãR¶Ò"À¢ÒÀ¢°¢F–ÖS¢##£"À¢F—FÆS¢$6ö6öçWB7W''’F–ææW""À¢FW67&—F–öã¢$g&W6‚&Vv–öæÂÆFW2–âv&FVâÖf6–ærF–æ–ær&ööÒâ"À¢6FVv÷'“¢$fööB"À¢6÷7C¢cSÀ¢GW&F–öã¢#ãR‡""À¢F—7Fæ6S¢#ãB¶Ò"À¢ÒÀ¢ÒÀ¢ÒÀ¢°¢æÖS¢%VF—W""À¢&Vv–öã¢%&¦7F†â"À¢Æö6F–öã¢²ÆC¢#BãSƒSBÂÆæs¢s2ãs#RÒÀ¢–ÖvS ¢&‡GG3¢òö–ÖvW2çVç7Æ6‚æ6öÒ÷†÷FòÓSƒ““cCSsÖc–FScSSfS3öWFóÖf÷&ÖBff—CÖ7&÷gsÓgÓƒR"À¢&–6S¢#sÀ¢&W7EF–ÖS¢$ö7B(	BÖ""À¢6FVv÷'“¢%&öÖçF–2Æ¶W2"À¢ÖÆ&VÃ¢$Æ¶R6—G’Æö÷"À¢F†VÖW3¢²$&6†—FV7GW&R"Â$7VÇGW&R"Â$fööB"Â%†÷Föw&‡’%ÒÀ¢FW67&—F–öã ¢$Æ¶W6–FRÆ6W2æBv†—FWv6†VBÆÆW—2f÷"&öÖçF–2ÂVæ‡W'&–VB6—&7V—Bâ"À¢7F—f—F–W3¢µÒÀ¢ÒÀ¢°¢æÖS¢%&—6†–¶W6‚"À¢&Vv–öã¢%WGF&¶†æB"À¢Æö6F–öã¢²ÆC¢3ãƒc’ÂÆæs¢s‚ã#csbÒÀ¢–ÖvS ¢&‡GG3¢òö–ÖvW2çVç7Æ6‚æ6öÒ÷†÷FòÓSƒs“3sCSƒc"Ó“ž+8Þ*ãöWFóÖf÷&ÖBff—CÖ7&÷gsÓgÓƒR"À¢&–6S¢“ƒÀ¢&W7EF–ÖS¢%6W(	Bæ÷b"À¢6FVv÷'“¢$GfVçGW&RbæGW&R"À¢ÖÆ&VÃ¢$væv&—fW"Æ–æR"À¢F†VÖW3¢²+kºwµçYNˆØ\HÝÛˆ‹ˆ™YÚ[ÛŽˆ”ÛÝ]YœšXØH‹ˆØØ][ÛŽˆÈ]ˆLÌËŽLK™ÎˆNHKˆ[XYÙNˆšÎ‹ËÚ[XYÙ\Ë[œÜ\Ú˜ÛÛKÜÝËLMNŒÎLLÍMÍXMYYØL™NNOØ]]ÏY›Ü›X]	™š]XÜ›Ü	ÏLLŒ	œONH‹ˆšXÙNˆˆ™\Ý[YNˆ“›Ýˆ8 %X\ˆ‹ˆØ]YÛÜžNˆÛØ\Ý	ˆÝ]ÛÜœÈ‹ˆX\X™[ˆ”[š[œÝ[HÛØ\Ý[š]™H‹ˆ[Y\ÎˆÈ“˜]\™H‹Y™[\™H‹™XXÚ\È‹‘›ÛÙ‹”ÝÙÜ˜\H—Kˆ\ØÜš\[ÛŽˆ“ØÙX[‹Y˜XÚ[™È™ZYÚ›Ý\šÛÙË[Ý[Z[ˆ˜Z[Ëš[™^X\™È[™˜[X]XÈÛØ\Ý[ØÙ[™\žKˆ‹ˆXÝ]š]Y\Îˆ×KˆKˆÂˆ˜[YNˆ“™]È[ÜšÈÚ]H‹ˆ™YÚ[ÛŽˆ•[š]YÝ]\È‹ˆØØ][ÛŽˆÈ]ˆÌLŽ™ÎˆMÍŒŒKˆ[XYÙNˆšÎ‹ËÚ[XYÙ\Ë[œÜ\Ú˜ÛÛKÜÝËLMMŒŒ‹NMŒ™M™NOØ]]ÏY›Ü›X]	™š]XÜ›Ü	ÏLLŒ	œONH‹ˆšXÙNˆˆ™\Ý[YNˆ\ˆ8 %[ˆ0­ÈÙ\8 %›Ýˆ‹ˆØ]YÛÜžNˆ‘ÛØ˜[Ú]H‹ˆX\X™[ˆ“X[š][ˆ™ZYÚ›Ý\šÛÙ›Ý]H‹ˆ[Y\ÎˆÈ\˜Ú]XÝ\™H‹Ý[\™H‹‘›ÛÙ‹”ÚÜ[™È‹”ÝÙÜ˜\H—Kˆ\ØÜš\[ÛŽˆH™ZYÚ›Ý\šÛÙ[YÚ]Hœ™XZÈXÜ›ÜÜÈ]\Ù][\ËÚÞ[[™HšY]ÜË\šÜÈ[™[™\[™[›ÛÙÜÝËˆ‹ˆXÝ]š]Y\Îˆ×KˆKˆÂˆ˜[YNˆ“XXÚHXØÚH‹ˆ™YÚ[ÛŽˆ”\H‹ˆØØ][ÛŽˆÈ]ˆLLËŒMŒÌK™ÎˆMÌ‹MLKˆ[XYÙNˆšÎ‹ËÚ[XYÙ\Ë[œÜ\Ú˜ÛÛKÜÝËLMLŒÎLŒŒŒÍKNYŒNNÍÍÏØ]]ÏY›Ü›X]	™š]XÜ›Ü	ÏLLŒ	œONH‹ˆšXÙNˆˆ™\Ý[YNˆ“X^H8 %Ù\‹ˆØ]YÛÜžNˆ\˜ÚY[ÛÙÞH	ˆY™[\™H‹ˆX\X™[ˆ”ØXÜ™Y˜[^H[™XXÚHXØÚH‹ˆ[Y\ÎˆÈ’\ÝÜžH‹Y™[\™H‹“˜]\™H‹Ý[\™H‹”ÝÙÜ˜\H—Kˆ-®éÜj×],
      budget: { transportation: 0, hotels: 0, food: 0, activities: 0, miscellaneous: 0, total: 0 },
      totalDistance: 0,
      travelTime: "0h",
      score: 0,
    };
  }
  const knownDestination = EXPLORE_DESTINATIONS.find(
    destination =>
      destination.name.trim().toLocaleLowerCase() ===
      plan.destination.trim().toLocaleLowerCase()
  );
  // Never borrow another city's landmarks, route title, or coordinates for an
  // unlisted destination. Use neutral draft content until place discovery is
  // connected to itinerary generation.
  const destination: Destination = knownDestination
    ? {
        ...knownDestination,
        name: plan.destination,
        location: plan.destinationLocation ?? knownDestination.location,
      }
    : {
        name: plan.destination,
        region: "Selected destination",
        image: "",
        price: 0,
        bestTime: "Check local seasonal conditions",
        description: "A draft route ready to be personalized with verified local places.",
        category: "Explore",
        mapLabel: "local discovery route",
        themes: plan.interests,
        location: plan.destinationLocation ?? { lat: 0, lng: 0 },
        activities: [],
      };
  const dayCount = getTripDays(plan.startDate, plan.endDate);
  // Only use destination-authored activities. Generic fallback stops made
  // unrelated cities look identical and falsely implied local research.
  const templates = destination.activities;
  const selectedThemes ¶»§q«^