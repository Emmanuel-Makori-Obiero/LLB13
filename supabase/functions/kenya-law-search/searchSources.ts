export type CaseSearchScope = "all" | "kenya" | "uk";

export type SearchSource = {
  name: string;
  url: string;
  format: "html" | "atom";
};

export function buildCaseSearchSources(query: string, scope: CaseSearchScope): SearchSource[] {
  const sources: SearchSource[] = [];
  if (scope !== "uk") {
    sources.push(
      { name: "Kenya Law public search", url: `https://kenyalaw.org/search/api/documents/?search=${encodeURIComponent(query)}&page=1&ordering=-score&mode=text`, format: "html" },
      { name: "Kenya Law", url: `https://www.google.com/search?gbv=1&num=10&q=${encodeURIComponent(`site:new.kenyalaw.org/akn/ke/judgment ${query}`)}`, format: "html" },
      { name: "Kenya Law related", url: `https://www.bing.com/search?count=10&q=${encodeURIComponent(`site:kenyalaw.org/akn/ke/judgment ${query}`)}`, format: "html" },
      { name: "Kenya Judiciary", url: `https://www.google.com/search?gbv=1&num=10&q=${encodeURIComponent(`site:supremecourt.judiciary.go.ke ${query}`)}`, format: "html" },
    );
  }
  if (scope !== "kenya") {
    const url = new URL("https://caselaw.nationalarchives.gov.uk/atom.xml");
    url.searchParams.set("query", query);
    url.searchParams.set("per_page", "15");
    url.searchParams.set("page", "1");
    sources.push({ name: "The National Archives Find Case Law", url: url.toString(), format: "atom" });
  }
  return sources;
}
