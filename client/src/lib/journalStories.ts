export type JournalSection = { heading: string; body: string; bullets?: string[]; image?: string; imageAlt?: string };
export type JournalStory = { slug: string; category: string; title: string; summary: string; image: string; imageAlt: string; minutes: number; sections: JournalSection[]; comparison?: { headers: string[]; rows: string[][] }; sources?: { label: string; url: string }[]; relatedSlug?: string };

export const JOURNAL_STORIES: JournalStory[] = [
  {
    slug: "tokyo-to-kanazawa", category: "Japan routes",
    title: "Tokyo to Kanazawa: Shinkansen, Bus or Flight?",
    summary: "Compare the Hokuriku Shinkansen, overnight highway bus and Haneda–Komatsu flight, including realistic door-to-door journey times, fares and transfer details.",
    image: "https://upload.wikimedia.org/wikipedia/commons/7/76/Tsuzumi-mon,_Kanazawa_Station_-_Kanazawa,_Japan_-_DSC09640.jpg",
    imageAlt: "The wooden Tsuzumi-mon drum gate outside Kanazawa Station in Ishikawa Prefecture, Japan.",
    minutes: 8,
    comparison: {
      headers: ["Option", "Time in transit", "Door to door", "Indicative one-way fare"],
      rows: [
        ["Hokuriku Shinkansen, Kagayaki", "2h 24m–2h 34m", "2h 54m–3h 04m", "About ¥14,600 reserved"],
        ["Hokuriku Shinkansen, Hakutaka", "2h 53m–3h 13m", "3h 23m–3h 43m", "Check JR fare by train and seat"],
        ["Overnight highway bus", "8–10 hours", "8h 30m–10h 30m", "Sample fares vary; check operator"],
        ["Haneda–Komatsu flight + bus", "About 1h 05m in air", "3h 15m–3h 45m", "Airfare + about ¥1,400 airport bus"]
      ]
    },
    relatedSlug: "kanazawa-to-kyoto",
    sources: [
      { label: "JR East: Hokuriku Shinkansen route information", url: "https://www.jreast.co.jp/en/multi/routemaps/hokurikushinkansen.html" },
      { label: "JR East: 2026 Fact Book (route frequency and fares)", url: "https://www.jreast.co.jp/company/ir/library/factbook/pdf/data.pdf#page=19" },
      { label: "JR East: Tokyo–Kanazawa train timetable", url: "https://timetables.jreast.co.jp/en/2701/train/035/039301.html" },
      { label: "Visit Kanazawa: Getting to Kanazawa", url: "https://visitkanazawa.jp/en/getting-to-kanazawa" },
      { label: "Hokutetsu: Komatsu Airport limousine bus", url: "https://www.hokutetsu.co.jp/en/airport/kanazawa/" },
      { label: "WILLER: Tokyo–Kanazawa highway bus listings", url: "https://willer-travel.com/en/bus_search/tokyo/tokyo/ishikawa/kanazawa/" }
    ],
    sections: [
      { heading: "Take the Shinkansen for the quickest central-city journey", body: "If you are already in central Tokyo, the Hokuriku Shinkansen is usually the simplest choice. Kagayaki services make fewer stops and cover Tokyo Station to Kanazawa Station in about 2 hours 24 minutes to 2 hours 34 minutes. Hakutaka services take longer, but include non-reserved seating. The guide's December 2026 timetable reference lists about 27 direct trains a day; check the current JR timetable before travelling.", bullets: ["Kagayaki: all ordinary-class seats are reserved.", "Hakutaka: non-reserved cars are available on applicable services.", "Indicative ordinary reserved fare: about ¥14,400; non-reserved Hakutaka: about ¥13,870."] , image:"https://upload.wikimedia.org/wikipedia/commons/e/e4/Series-E5-U4_Yamabiko-Tsubasa-122.jpg", imageAlt:"JR East E5 series Shinkansen train approaching Omiya Station." },
      { heading: "An overnight bus costs less, but uses most of a night", body: "Direct night coaches connect Tokyo with Kanazawa Station West Exit. Common departure hubs include Busta Shinjuku, Bus Terminal Tokyo Yaesu and the Tokyo Station JR Highway Bus Terminal. Sample services in the source guide leave around 21:50–23:35 and arrive around 07:00–07:50. Sample Tokyo–Kanazawa listings on WILLER show fares that vary by date and seat type; some services that stop at Kanazawa may be cheaper than direct listings. Treat all fares as date-specific and check the operator before planning around a low advertised price.", bullets:["Arriving early can leave several hours before hotel check-in.", "Use station lockers or luggage storage if you want to explore before check-in.", "Compare seat layout, baggage rules and cancellation terms with the operator."] , image:"https://upload.wikimedia.org/wikipedia/commons/c/c7/Bus_Terminal_Tokyo_Yaesu_A_02.jpg", imageAlt:"Information counter inside Bus Terminal Tokyo Yaesu near Tokyo Station." },
      { heading: "Flying via Komatsu rarely wins door to door", body: "Kanazawa does not have a commercial airport. ANA and Japan Airlines operate flights between Haneda and Komatsu, with an air time of about 1 hour 5 minutes. Add the journey to Haneda, airport arrival time, security, baggage collection and the bus from Komatsu to Kanazawa and the complete trip is usually around 3 hours 15 minutes to 3 hours 45 minutes. The Hokutetsu airport limousine bus takes about 40 minutes; Hokutetsu lists the Kanazawa Station–Komatsu Airport fare at ¥1,400 for an adult. Check current services and fares before relying on these estimates.", bullets:["Flying may make sense if you are already at Haneda or connecting from another flight.", "For a city-centre departure, include airport access and waiting time in the comparison."], image:"https://upload.wikimedia.org/wikipedia/commons/c/ce/Airplanes_in_Haneda.jpg", imageAlt:"Commercial passenger aircraft parked at Tokyo Haneda Airport." },
      { heading: "Check the full route before buying a rail pass", body: "The source guide lists a seven-day nationwide JR Pass at ¥50,000 and a seven-day Hokuriku Arch Pass at ¥35,000. Its illustrative estimate for individual tickets on a one-way Tokyo–Kanazawa journey followed by onward travel to Kyoto is about ¥22,120. That means the Arch Pass does not pay off for this one-way corridor alone. Recalculate using every rail journey in your itinerary, current official prices and your eligibility before purchasing.", image:"https://upload.wikimedia.org/wikipedia/commons/2/2d/Exterior_-_Tokyo_Station_Marunouchi_Building_-_DSC09850.JPG", imageAlt:"Tokyo Station Marunouchi red-brick station building." },
      { heading: "What to do after arriving in Kanazawa", body: "Kanazawa Station is the arrival point for both the Shinkansen and many highway coaches. From there, plan local transport around the places you want to visit. Kenroku-en is one of the city's best-known garden visits, while Omicho Market is a practical stop if you arrive early and need to fill time before hotel check-in.", image:"https://upload.wikimedia.org/wikipedia/commons/b/bb/Kotoji_Toro_(lantern)_-_Kenroku-en_-_Kanazawa,_Japan_-_DSC09657.jpg", imageAlt:"Kotoji Toro stone lantern beside the pond at Kenroku-en Garden in Kanazawa." }
    ]
  },
  {
    slug: "kanazawa-to-kyoto", category: "Japan routes",
    title: "Kanazawa to Kyoto: Tsuruga Transfer Explained",
    summary: "Understand the Shinkansen-to-Thunderbird change at Tsuruga, compare direct highway buses and plan the onward journey to Kyoto.",
    image: "https://upload.wikimedia.org/wikipedia/commons/4/4b/Kyoto-STA_Central.jpg",
    imageAlt: "Exterior of JR Kyoto Station's Central side in Kyoto, Japan.",
    minutes: 6,
    comparison: {
      headers: ["Option", "Transfers", "Indicative duration", "Indicative adult fare"],
      rows: [
        ["Hokuriku Shinkansen + Thunderbird", "1 at Tsuruga", "1h 45m–2h 20m", "About ¥7,720"],
        ["HOKURIKU one-way ticket", "1 at Tsuruga", "1h 45m–2h 20m", "About ¥6,500, eligibility applies"],
        ["Daytime highway bus", "0", "About 4h 26m", "Varies by date"],
        ["Overnight highway bus", "0", "Around 6 hours", "Sample three-row fare about ¥6,400"]
      ]
    },
    relatedSlug: "tokyo-to-kanazawa",
    sources: [
      { label: "JR West: Transfers at Tsuruga Station", url: "https://www.westjr.co.jp/global/en/howto/tsuruga_change/" },
      { label: "WILLER: Kanazawa–Kyoto highway bus listings", url: "https://willer-travel.com/en/bus_search/ishikawa/kanazawa/kyoto/kyoto/" }
    ],
    sections: [
      { heading: "Why the train journey now changes at Tsuruga", body: "Since the Hokuriku Shinkansen extension to Tsuruga opened in March 2024, there has not been a direct train from Kanazawa to Kyoto. The rail journey combines two services: take the Hokuriku Shinkansen from Kanazawa to Tsuruga, then change to the Osaka-bound Limited Express Thunderbird for Kyoto. The transfer is a change of train, not a through service.", image:"https://upload.wikimedia.org/wikipedia/commons/f/f9/Tsuruga_Station_Shinkansen_platform.jpg", imageAlt:"Hokuriku Shinkansen platform at Tsuruga Station in Fukui Prefecture." },
      { heading: "How to make the Tsuruga transfer", body: "At Tsuruga, follow the station signs for the Limited Express Thunderbird and pass through the dedicated transfer gate to the Osaka-bound platform. Keep your tickets together and follow the gate instructions. If you have several paper tickets or are unsure which ticket to insert, ask station staff before entering. Allow enough time for the platform change, especially with large luggage or reduced mobility.", bullets:["Board a Tsuruga-bound Hokuriku Shinkansen at Kanazawa.", "At Tsuruga, follow the transfer signs and use the dedicated transfer gate.", "Board the Limited Express Thunderbird towards Kyoto and Osaka.", "Check your exact train numbers and connection time on the day you travel."] },
      { heading: "Take a direct highway bus to avoid changing trains", body: "Highway coaches connect Kanazawa and Kyoto without a transfer. The source guide lists daytime journeys of about 4 hours 26 minutes and overnight journeys around 6 hours. Schedules, seat layouts and fares vary by date. A bus can suit travellers who prefer a single vehicle or want to avoid the Tsuruga interchange, but compare the arrival point and local transfer needed at the Kyoto end.", bullets:["Daytime services are listed around 4h 26m in the source guide.", "Overnight services are listed around 6 hours, with a sample three-row fare near ¥6,400.", "Confirm current timetable, fare, luggage rules and arrival terminal with the operator."] },
      { heading: "Continue west from Tokyo through Kanazawa", body: "If Kyoto is the next stop after Tokyo, Kanazawa can form part of a westbound Japan itinerary. First compare the Tokyo–Kanazawa leg, then choose between the Tsuruga rail transfer and a direct coach for Kanazawa–Kyoto. Leave enough time for the transfer and avoid treating separate tickets as a protected connection unless the operator explicitly confirms that protection." }
    ]
  },
  {
    slug: "build-a-realistic-multi-city-route", category: "Route planning", title: "How to build a multi-city route that actually works", summary: "A practical way to order destinations, compare transfer days and avoid backtracking.", image: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=85", imageAlt: "Mountain lake and travel landscape.", minutes: 6,
    sections: [
      { heading: "Start with the places, not the transport", body: "Write down the places you genuinely want to visit and group them by region. Before choosing dates, put them in a sensible geographic order. A route that repeatedly crosses the same region can quietly consume days and money." },
      { heading: "Treat transfer days as part of the trip", body: "A journey between two cities is rarely just the time shown for the train or flight. Include the trip to the station or airport, check-in, waiting, arrival transfer and the time needed to settle in. If the day is mostly travel, don't plan it as a full sightseeing day." },
      { heading: "Compare the whole connection", body: "A cheap ticket can become an expensive choice when it requires an overnight stay, a long taxi ride or a risky self-transfer. Compare door-to-door time, total cost and the consequences of a delay, not just the headline fare." },
      { heading: "Leave room to change your mind", body: "Avoid filling every hour. Keep one flexible block where possible, and don't build a tight connection around separate tickets unless you understand the risk. Confirm schedules and ticket conditions with the operator before paying." }
    ]
  },
  {
    slug: "choose-the-right-place-to-stay-longer", category: "Trip design", title: "How many nights should you spend in each place?", summary: "Decide where to slow down by looking at travel time, priorities and the shape of each stop.", image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85", imageAlt: "A scenic destination landscape.", minutes: 5,
    sections: [
      { heading: "Count usable time, not calendar days", body: "Arrival and departure days are often only partly usable. A late arrival may leave time for dinner, not a full day of sightseeing. Plan around the hours you will actually have on the ground." },
      { heading: "Give each stop a reason", body: "A city with several neighbourhoods or day trips may deserve more time than a stop chosen only for one quick photograph. List the experiences that matter to you, then check whether the available time allows them without rushing." },
      { heading: "Account for the next move", body: "A one-night stop can look efficient on paper but become tiring when packing, checkout and transfers repeat every day. Fewer hotel changes often make a multi-stop trip easier." },
      { heading: "Make the plan adjustable", body: "Book fixed-date essentials first. Where cancellation terms allow, keep some flexibility until transport times and the pace of the route are clear." }
    ]
  },
  {
    slug: "compare-transport-door-to-door", category: "Getting around", title: "Compare transport by the whole journey, not the ticket", summary: "A useful checklist for comparing flights, trains, buses and driving between two stops.", image: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1200&q=85", imageAlt: "Passenger aircraft in flight above the clouds.", minutes: 7,
    sections: [
      { heading: "Measure door to door", body: "Add the journey to the departure point, required arrival buffer, time in transit and the final transfer. This gives a more honest comparison than the timetable alone." },
      { heading: "Check what the fare includes", body: "Look for baggage, seat selection, station or airport transfers, change fees and refund conditions. A low base fare may not represent the cost you will actually pay." },
      { heading: "Understand connection risk", body: "Separate tickets usually provide less protection if an earlier leg is delayed. Check whether the operator guarantees the connection and leave a sensible buffer when you are responsible for making it." },
      { heading: "Choose for the route you have", body: "A train may be convenient between central stations; a flight may make sense over a long distance; a car may help where stops are spread out. Compare the available services for your actual dates before deciding." }
    ]
  }
];
