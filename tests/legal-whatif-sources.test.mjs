import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLegalWhatIfSearchTargets,
  googleMapsDirectionsUrl,
  isAllowedLegalWhatIfUrl,
  normalizeLegalProcessExtras,
  parseLegalWhatIfSearchResults,
  replaceVerifiedOfficeMapMarkers,
  retrieveLegalWhatIfSources,
  topicOnlySearchQuery,
} from "../supabase/functions/ai/legalWhatIfSources.ts";

const officialService = {
  tag: "S1",
  title: "Huduma Kenya service centres",
  ref: "https://hudumakenya.go.ke/huduma-centres",
  content: "Huduma Centre Nairobi. The National Registration Bureau service desk is available at Huduma Centre Nairobi for identity registration services.",
  kind: "official_service",
  retrievedAt: "2026-12-09",
};
const experience = {
  tag: "S2",
  title: "Kenya applicant reports waiting at Huduma Centre for a national identity card",
  ref: "https://www.reddit.com/r/Kenya/comments/example/id_process/",
  content: "One applicant shared a personal report: the applicant waited at Huduma Centre to apply for a national identity card. The post describes their own visit and does not establish official rules, fees or service times.",
  kind: "public_experience",
  retrievedAt: "2026-12-09",
  publishedAt: "2024-05-06",
};

const anchor = (url, title) => `<a href="${url}"><h3>${title}</h3></a>`;

function mockFetcher() {
  let searchRequests = 0;
  let pageRequests = 0;
  const pages = new Map([
    ["https://kenyalaw.org/akn/ke/act/2010/constitution", `<html><title>Constitution of Kenya</title><body>Constitution of Kenya. The official legal text addresses Kenyan citizenship and rights. This retrieved official legal source contains legal provisions and context for public identity documentation. The source must be checked for the relevant provision and current procedure.</body></html>`],
    ["https://hudumakenya.go.ke/huduma-centres", `<html><title>Huduma Kenya service centres</title><time datetime="2025-04-03"></time><body>Huduma Centre Nairobi. The National Registration Bureau service desk is available at Huduma Centre Nairobi for identity registration services. This page lists services and public-service locations. Check the official service page for current availability and any requirements before travelling.</body></html>`],
    ["https://www.reddit.com/r/Kenya/comments/example/id_process/", `<html><title>Kenya applicant reports waiting at Huduma Centre for a national identity card</title><time datetime="2024-05-06T10:00:00Z"></time><body>One applicant shared a personal report: the applicant waited at Huduma Centre to apply for a national identity card. The post describes their own visit and does not establish official rules, fees or service times. It is a community account, not an official source.</body></html>`],
  ]);
  const fetcher = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "www.google.com" && url.pathname === "/search") {
      searchRequests += 1;
      const query = url.searchParams.get("q") ?? "";
      const found = query.includes("site:kenyalaw.org")
        ? anchor("https://kenyalaw.org/akn/ke/act/2010/constitution", "Constitution of Kenya")
        : query.includes("site:reddit.com")
          ? anchor("https://www.reddit.com/r/Kenya/comments/example/id_process/", "Kenya applicant reports waiting at Huduma Centre for a national identity card")
          : query.includes("site:go.ke")
            ? anchor("https://hudumakenya.go.ke/huduma-centres", "Huduma Kenya service centres")
            : "";
      return new Response(`<html>${found}</html>`, { status: 200, headers: { "content-type": "text/html" } });
    }
    if (url.hostname === "www.bing.com" && url.pathname === "/search") {
      searchRequests += 1;
      return new Response("<html></html>", { status: 200, headers: { "content-type": "text/html" } });
    }
    pageRequests += 1;
    assert.equal(init.redirect, "manual");
    const html = pages.get(url.toString());
    return html
      ? new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } })
      : new Response("not found", { status: 404, headers: { "content-type": "text/plain" } });
  };
  return { fetcher, stats: () => ({ searchRequests, pageRequests }) };
}

test("search queries retain only the topic and remove names, contact details and identifiers", () => {
  const query = topicOnlySearchQuery("My name is Akinyi. My phone is +254 712 345 678. My national ID number is AB12345678. I want to apply for an ID card in Nairobi.");
  assert.match(query, /Nairobi/);
  assert.match(query, /Kenya/);
  assert.doesNotMatch(query, /Akinyi|254|712|345|678|AB12345678/);
  assert.deepEqual(buildLegalWhatIfSearchTargets("What can LawHub do for me?"), []);
  assert.equal(buildLegalWhatIfSearchTargets("I want to apply for an ID card").length, 3);
});

test("only HTTPS Kenya legal/government and public-experience hosts are accepted", () => {
  assert.equal(isAllowedLegalWhatIfUrl("https://kenyalaw.org/akn/ke/act/2010/constitution", "legal_authority"), true);
  assert.equal(isAllowedLegalWhatIfUrl("https://judiciary.go.ke/courts", "legal_authority"), true);
  assert.equal(isAllowedLegalWhatIfUrl("https://hudumakenya.go.ke/services", "official_service"), true);
  assert.equal(isAllowedLegalWhatIfUrl("http://hudumakenya.go.ke/services", "official_service"), false);
  assert.equal(isAllowedLegalWhatIfUrl("https://hudumakenya.go.ke.evil.example/services", "official_service"), false);
  assert.equal(isAllowedLegalWhatIfUrl("https://www.reddit.com/r/Kenya", "public_experience"), true);
  assert.equal(isAllowedLegalWhatIfUrl("https://evil.example/reddit.com", "public_experience"), false);
});

test("search-result parsing discards non-allowlisted URLs and unwraps only trusted result links", () => {
  const html = [
    anchor("https://kenyalaw.org/akn/ke/act/2010/constitution", "Constitution of Kenya"),
    anchor("https://example.org/fake", "Fake legal page"),
    anchor("http://kenyalaw.org/akn/ke/act/2010/constitution", "Insecure legal page"),
  ].join("");
  const results = parseLegalWhatIfSearchResults(html, "legal_authority", "google");
  assert.equal(results.length, 1);
  assert.equal(results[0].url, "https://kenyalaw.org/akn/ke/act/2010/constitution");
});

test("retrieval reads bounded page text, classifies sources, and extracts source-posted dates", async () => {
  const mock = mockFetcher();
  const sources = await retrieveLegalWhatIfSources("I want to apply for a national ID in Nairobi", mock.fetcher);
  const stats = mock.stats();
  assert.equal(stats.searchRequests, 6);
  assert.ok(stats.pageRequests <= 7);
  assert.ok(sources.length <= 7);
  assert.ok(sources.some((source) => source.kind === "legal_authority"));
  assert.ok(sources.some((source) => source.kind === "official_service" && source.publishedAt === "2025-04-03"));
  assert.ok(sources.some((source) => source.kind === "public_experience" && source.publishedAt === "2024-05-06"));
  assert.ok(sources.every((source) => source.content.length <= 2_800 && source.content.length >= 160));
});

test("public experiences stay separate from legal authority and office maps require official evidence", () => {
  const official = { ...officialService, tag: "S1" };
  const report = { ...experience, tag: "S2" };
  const normalized = normalizeLegalProcessExtras({
    steps: [{ authority: ["Forum report [S2]", "Official legal source [S1]"], requirements: ["Anecdotal checklist [S2]", "Official form [S1]"] }],
    experiences: [
      { summary: "The applicant waited at Huduma Centre to apply for a national identity card.", reportedWhen: "2099-01-01", source: "[S2]" },
      { summary: "The service costs KSh 100 and always takes one day.", source: "[S2]" },
      { summary: "Official requirement invented from a forum", source: "[S1]" },
    ],
    offices: [
      { name: "Huduma Centre", locality: "Nairobi", reason: "Identity services", source: "[S1]" },
      { name: "Invented Government Office", locality: "Mombasa", source: "[S1]" },
      { name: "Huduma Centre", locality: "Nairobi", source: "[S2]" },
    ],
  }, [official, report]);
  const experiences = normalized.experiences;
  const offices = normalized.offices;
  assert.equal(experiences.length, 1);
  assert.match(experiences[0].summary, /unverified personal account/i);
  assert.equal(experiences[0].reportedWhen, "2024-05-06");
  assert.deepEqual(normalized.steps[0].authority, ["Official legal source [S1]"]);
  assert.deepEqual(normalized.steps[0].requirements, ["Official form [S1]"]);
  assert.equal(offices.length, 1);
  assert.match(offices[0].mapUrl, /^https:\/\/www\.google\.com\/maps\/dir\//);
  assert.equal(new URL(offices[0].mapUrl).searchParams.get("destination"), "Huduma Centre, Nairobi, Kenya");
  assert.equal(googleMapsDirectionsUrl("<script>"), null);
  const answer = replaceVerifiedOfficeMapMarkers("Go to [[KENYA_MAP: Huduma Centre | Nairobi | [S1]]].", [official]);
  assert.match(answer, /Google Maps/);
  assert.doesNotMatch(answer, /KENYA_MAP/);
  assert.match(replaceVerifiedOfficeMapMarkers("[[KENYA_MAP: Invented Office | Nairobi | [S1]]]", [official]), /Tell me your county or town/);
});
