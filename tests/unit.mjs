import { load } from "./load.mjs";
const T = new Date("2026-10-28T09:00:00-05:00").getTime();
Date.now = () => T;
const D = load();
let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log((ok ? "  ok   " : "  FAIL ") + name + (detail ? "  — " + detail : "")); };

console.log("article excerpts");
const title = "A new night train crosses the Alps";
const detail = "The overnight route links three cities and carries bicycles.";
const body = "Passengers can book a berth from next month. " + detail.repeat(4);
function excerpt(description, content) {
  const xml = `<item><title>${title}</title><link>https://example.org/rail</link>
    <description>${description}</description><content:encoded>${content}</content:encoded></item>`;
  return D.parseFeed(xml, "Travel")[0].summary;
}
check("uses the publisher's synopsis before long body copy", excerpt(detail, body) === detail);
check("falls back from a repeated headline to a complete sentence", excerpt(title, body).endsWith("."));
check("removes a headline repeated before the synopsis", excerpt(title + ". " + detail, "") === detail);
check("keeps paragraph boundaries readable", excerpt("<p>Tickets go on sale.</p><p>Bookings open Friday.</p>", "") === "Tickets go on sale. Bookings open Friday.");

console.log("lead report selection");
const report = (source, hour, summary, extra = {}) => ({
  source, title, url: "https://example.org/" + source, summary,
  publishedAt: new Date(T - (12 - hour) * 3600000).toISOString(), topicId: "world", ...extra,
});
const early = report("First", 1, "");
const repeat = report("Echo", 2, title);
const fuller = report("Rail", 3, detail, { title: title + " tonight", paywall: true });
const [lead] = D.rank([early, repeat, fuller]);
check("the informative report supplies every part of its preview",
  lead.url === fuller.url && lead.title === fuller.title && lead.summary === detail && lead.source === fuller.source && lead.paywall);
check("equally informative reports favor the first to publish",
  D.rank([report("Later", 4, detail), fuller])[0].url === fuller.url);
const recap = report("Recap", 2, detail, { lowValue: true });
const primary = D.rank([early, recap])[0];
check("a recap cannot supply the lead or lend its excerpt", primary.url === early.url && !primary.summary);
const packed = D.rank([...Array.from({ length: 6 }, (_, i) => report("Desk" + i, i, "")), fuller])[0];
check("later leads remain in capped outlet coverage", packed.coverage.length === 5 && packed.coverage.some((r) => r.url === fuller.url));

console.log("source affinity");
const none = D.sourceAffinity({ sources: { A: { s: 30, o: 3 }, B: { s: 30, o: 3 } } });
check("too few opens overall → no opinion", Object.keys(none).length === 0);
const stats = { sources: {
  Loved:  { s: 40, o: 24 }, Ignored: { s: 40, o: 1 }, Average: { s: 40, o: 8 },
  Rare:   { s: 3, o: 3 },   Middle: { s: 40, o: 7 } } };
const aff = D.sourceAffinity(stats);
console.log("     ", JSON.stringify(aff));
check("an outlet you open far more gets a bonus", aff.Loved > 0.8, "" + aff.Loved);
check("an outlet you skip gets a drag", aff.Ignored < -0.8, "" + aff.Ignored);
check("an average outlet is left alone", Math.abs(aff.Average) < 0.4, "" + aff.Average);
check("three opens of a rarely shown outlet is not devotion", aff.Rare === undefined);
check("never beyond the cap", Object.values(aff).every((v) => Math.abs(v) <= D.AFFINITY_CAP));
const lots = D.sourceAffinity({ sources: { X: { s: 70, o: 70 }, Y: { s: 70, o: 0 }, Z: { s: 70, o: 5 } } });
check("a perfect record is held under the cap", lots.X > 1 && lots.X <= D.AFFINITY_CAP && lots.Y === -D.AFFINITY_CAP, JSON.stringify(lots));

console.log("\nordering");
const mk = (source, score) => ({ source, score, title: source });
const ordered = D.orderByAffinity([mk("Ignored", 8), mk("Loved", 7.2), mk("Average", 7.5)], aff);
check("preferred outlet moves up a place", ordered[0].source === "Loved", ordered.map((s) => s.source).join(" > "));
check("it never changes the scores themselves", ordered.every((s) => [8, 7.2, 7.5].includes(s.score)));

console.log("\nalert selection");
const story = (event, outlets, recent, extra = {}) => ({ event, eventOutlets: outlets, eventRecent: recent, url: "https://x/" + event, source: "S", title: "T" + event, score: 10, ...extra });
const hour = (h) => new Date(`2026-10-28T${String(h).padStart(2, "0")}:00:00-05:00`).getTime();
const ranked = [story(1, 12, 6), story(2, 9, 8), story(3, 14, 2), story(4, 11, 7, { lowValue: true })];
check("a big, moving event is picked", D.pickAlert(ranked, [], {}, hour(10), 6)?.story.event === 1);
check("9 outlets is not enough", D.pickAlert([story(2, 9, 8)], [], {}, hour(10), 6) === null);
check("14 outlets that stopped filing is not breaking", D.pickAlert([story(3, 14, 2)], [], {}, hour(10), 6) === null);
check("a live blog never alerts", D.pickAlert([story(4, 11, 7, { lowValue: true })], [], {}, hour(10), 6) === null);
check("not before your day starts", D.pickAlert(ranked, [], {}, hour(4), 6) === null);
check("not late at night", D.pickAlert(ranked, [], {}, hour(23), 6) === null);
const sentToday = [{ t: hour(8), urls: ["https://x/zzz"], title: "earlier" }];
check("one a day", D.pickAlert(ranked, sentToday, {}, hour(10), 6) === null);
const sentYesterday = [{ t: hour(10) - 24 * 3.6e6, urls: ["https://x/1"], title: "same event" }];
check("never the same event twice, even a day later", D.pickAlert(ranked, sentYesterday, {}, hour(10), 6) === null);
check("not something you already read", D.pickAlert(ranked, [], { "https://x/1": { t: 1 } }, hour(10), 6) === null);
const two = D.pickAlert([story(1, 12, 6), story(5, 16, 9)], [], {}, hour(10), 6);
check("when two qualify, the bigger goes first", two?.story.event === 5);

console.log("\ntabs");
const stories = (n) => Array.from({ length: n }, (_, i) => ({ url: "https://x/" + i }));
const TR = D.TRENDING_ID;
const topics = ["ai", "world"];
check("Trending is a tab even when it is empty", D.tabOrder(topics, { [TR]: [], ai: stories(2), world: [] })[0] === TR);
check("an old cache with no Trending entry stays without it", D.tabOrder(topics, { ai: stories(2), world: [] })[0] === "ai");
check("it opens on Trending when Trending has stories", D.startTab([TR, ...topics], TR, { [TR]: stories(3), ai: stories(2) }) === TR);
check("not onto an empty Trending when another tab has stories", D.startTab([TR, ...topics], TR, { [TR]: [], ai: stories(2) }) === "ai");
check("a re-render keeps the tab you are reading, so a refresh doesn't move you", D.startTab([TR, ...topics], "world", { [TR]: stories(3), ai: stories(2), world: stories(1) }) === "world");
check("opening fresh (nothing saved) goes to Trending", D.startTab([TR, ...topics], null, { [TR]: stories(3), ai: stories(2), world: stories(1) }) === TR);
check("an empty Trending says what that means", /Nothing is big/.test(D.quietMessage(TR)) && /Quiet in AI/.test(D.quietMessage("ai")));

console.log("\ntop stories");
const H = D.HEADLINES_ID;
const clusters = [
  { title: "only top stories", topics: [H, H, H] },
  { title: "followed and top", topics: ["world", H] },
  { title: "followed only", topics: ["ai"] },
];
const placed = D.assignToTopics(clusters, ["ai", "world"]);
check("a story only the top-stories feeds carried belongs to no tab", !Object.values(placed).flat().some((c) => c.title === "only top stories"));
check("one a followed topic also carried is still placed there", placed.world.some((c) => c.title === "followed and top"));
const order3 = ["ai", "startups", "design"];
check("a story outside your topics gets the middle weight, not the lowest",
  Math.abs(D.topicWeight({ topics: [H] }, order3, undefined) - 0.7) < 1e-9);
check("its tag says it's a top story", D.getTopic(H).short === "Top story");
check("Top stories adds no new hosts beyond World's outlets",
  D.originsForTopStories().every((o) => D.originsForTopics(["world"]).includes(o)), D.originsForTopStories().length + " origins");
check("and is not a topic you can pick", !D.NEWSLETTER_TOPICS.some((t) => t.id === H));

console.log("\n" + (bad ? bad + " FAILED" : "all passed"));
process.exit(bad ? 1 : 0);
