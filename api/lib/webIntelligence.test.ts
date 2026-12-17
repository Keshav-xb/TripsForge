import { afterEach, describe, expect, it, vi } from "vitest";
import { researchTrip, searchWeb } from "./webIntelligence";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.TAVILY_API_KEY;
});

describe("web intelligence search", () => {
  it("returns an honest unconfigured state when no provider key exists", async () => {
    const result = await searchWeb("Jammu to Delhi flights", 5);
    expect(result.status).toBe("provider_not_configured");
    if (result.status !== "provider_not_configured") throw new Error("Expected provider_not_configured");
    expect(result.results).toEqual([]);
    expect(result.message).toContain("No results have been fabricated");
  });

  it("rejects queries that are too short", async () => {
    await expect(searchWeb("  ", 5)).rejects.toThrow("WEB_RESEARCH_QUERY_TOO_SHORT");
  });

  it("normalizes provider results and excludes unsafe URL schemes", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      answer: "Plan a stopover and check road conditions.",
      results: [
        { title: "Airline timetable", url: "https://www.example.com/flights", content: "Published timetable", raw_content: "# Timetable", score: 0.91, published_date: "2026-11-18" },
        { title: "Unsafe", url: "javascript:alert(1)", content: "Ignore this" },
      ],
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobถปงqซ^tภ๔คค์(€€€ูคนอัีฑฝ…ฐ •ั ฐ•ัก5ฝฌค์(€€€ฝนอะษ•อีฑะ€๔…Ý…ฅะษ•อ•…ษกQษฅภก์(€€€€€ฝษฅฅธ่€)…ตติฐ%น‘ฅฐ(€€€€€‘•อัฅน…ัฅฝธ่€Qฝญๅผฐ)…ม…ธฐ(€€€€€ัษ…ู•ฑ…ั”่€••ต•ศ€ะฐ€ศภศุฐ(€€€๔ค์(€€€•แม•ะกษ•อีฑะนอั…ัีฬคนัฝ	” ษ•อีฑัอ}ฝีนค์(€€€ฅ€กษ•อีฑะนอั…ัีฬ€๔๔€ษ•อีฑัอ}ฝีนคษ•ัีษธ์(€€€•แม•ะกษ•อีฑะนอ•ัฅฝนอlลtนัฅัฑ”คนัฝ	” Qษ…นอฅะ…น…ษษฅู…ฐมฑ…นนฅนค์(€€€•แม•ะกษ•อีฑะนอ•ัฅฝนอlลtนษ•อีฑัฬนต…ภกฅั•ด€๔๘ฅั•ดนัฅัฑ”คคนัฝลี…ฐกlQฝญๅผ…ฅษมฝษะัษ…นอ•ศีฅ‘”tค์(€€€•แม•ะกษ•อีฑะนอ•ัฅฝนอlษtนษ•อีฑัฬนต…ภกฅั•ด€๔๘ฅั•ดนัฅัฑ”คคนัฝลี…ฐกlQฝญๅผัษ…นอฅะนฝัฅ”tค์(€€€ฝนอะฝ‘ฅ•ฬ€๔•ัก5ฝฌนตฝฌน…ฑฑฬนต…ภ ก…ฑฐ่mI•ลี•อั%นผ๐UI0ฐI•ลี•อั%นฅะýtค€๔๘)M=8นม…ษอ”กMัษฅนก…ฑฑlลtüนฝ‘ไคคค์(€€€•แม•ะกฝ‘ฅ•อlลtนลี•ษไคนัฝฝนั…ฅธ )…ตติค์(€€€•แม•ะกฝ‘ฅ•อlลtนลี•ษไคนัฝฝนั…ฅธ Qฝญๅผค์(€€€•แม•ะกฝ‘ฅ•อlลtนลี•ษไคนัฝฝนั…ฅธ ผนฝะษ•ฝตต•น…ััษ…ัฅฝนฬฝศอฅกัอ••ฅนฅธ)…ตติค์(€€€•แม•ะกฝ‘ฅ•อlลtนลี•ษไคนัฝฝนั…ฅธ …ฅษมฝษะ…ษษฅู…ฐฝมัฅฝนฬค์(€€€•แม•ะกฝ‘ฅ•อlลtนลี•ษไคนนฝะนัฝฝนั…ฅธ ษฝ…ฉฝีษน•ไค์(€€€•แม•ะกฝ‘ฅ•อlมtนลี•ษไคนนฝะนัฝฝนั…ฅธ %น‘ฅฝศัษ…ู•ฐค์(€๔ค์((€ฅะ ษ•มฝษัฬม…ษัฅ…ฐอ•ัฅฝธ…ฅฑีษ•ฬÝฅักฝีะกฅ‘ฅนอี•ออีฐัษฅภษ•อ•…ษ ฐ…อๅน€ ค€๔๘์(€€€มษฝ•อฬน•นุนQY%1e}A%}-d€๔€ั•อะตญ•ไ์(€€€ฝนอะ•ัก5ฝฌ€๔ูคนธ๑ัๅม•ฝ•ั ๘ ค(€€€€€€นตฝญI•อฝฑู•‘Y…ฑี•=น”กน•ÜI•อมฝนอ”ก)M=8นอัษฅนฅไก์…นอÝ•ศ่€5…น…ฑคูฅอฅัฝศฝู•ษูฅ•Üธฐษ•อีฑัฬ่m์ัฅัฑ”่€5…น…ฑคีฅ‘”ฐีษฐ่€กััมฬ่ผฝัฝีษฅอดน•แ…ตมฑ”ฝต…น…ฑคฐฝนั•นะ่€5…น…ฑคูฅอฅัฝศีฅ‘”…น…ััษ…ัฅฝนฬธ๕t๔คฐ์อาฺ๎ฦญy