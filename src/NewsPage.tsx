import { useCallback, useEffect, useState } from "react";
import { ExternalLink, ImageOff, Newspaper, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { supabase } from "./data/repository";
import "./news.css";

type NewsArticle = {
  title: string;
  url: string;
  summary: string;
  publisher: string;
  publishedAt: string | null;
  imageUrl: string | null;
};

type NewsResponse = { articles?: NewsArticle[]; error?: string; updatedAt?: string };

const NEWS_ENDPOINT = `${String(import.meta.env.VITE_SUPABASE_URL ?? "").replace(/\/$/, "")}/functions/v1/news-feed`;

const TOPICS = ["Kenya", "Economics", "Technology", "Health", "Education", "Sports", "World"];
const VERIFIED_HOSTS = [
  "nation.africa", "standardmedia.co.ke", "citizen.digital", "the-star.co.ke", "businessdailyafrica.com", "capitalfm.co.ke", "kbc.co.ke", "ntvkenya.co.ke", "ktnnews.com", "theeastafrican.co.ke", "peopledaily.digital", "tuko.co.ke", "kenyans.co.ke", "theelephant.info", "thekenyatimes.com", "kenyanwallstreet.com", "mwakilishi.com", "mpasho.co.ke", "pulselive.co.ke", "nairobinews.nation.africa", "theexchange.africa", "reuters.com", "apnews.com", "bbc.com", "bbc.co.uk", "aljazeera.com", "dw.com", "france24.com", "rfi.fr", "voanews.com", "africanews.com", "allafrica.com", "theafricareport.com", "euronews.com", "sky.com", "theconversation.com", "afro.who.int", "who.int", "ilo.org", "theguardian.com", "nytimes.com", "washingtonpost.com", "cnn.com", "npr.org", "pbs.org", "abcnews.go.com", "cbsnews.com", "nbcnews.com", "cnbc.com", "ft.com", "bloomberg.com", "time.com", "politico.com", "economist.com", "forbes.com", "fortune.com", "marketwatch.com", "businessinsider.com", "investing.com", "techcrunch.com", "theverge.com", "wired.com", "arstechnica.com", "zdnet.com", "engadget.com", "technologyreview.com", "sciencemag.org", "nature.com", "scientificamerican.com", "statnews.com", "medicalnewstoday.com", "espn.com", "skysports.com", "theathletic.com", "olympics.com", "fifa.com", "insidehighered.com", "chronicle.com", "edweek.org", "educationweek.org", "health.go.ke", "education.go.ke", "mod.go.ke", "parliament.go.ke", "president.go.ke", "judiciary.go.ke", "knbs.or.ke", "centralbank.go.ke", "mmust.ac.ke",
];

function isSafePublisherUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (url.protocol === "https:" && host === "news.google.com" && url.pathname.startsWith("/rss/articles/")) return true;
    return url.protocol === "https:" && !url.username && !url.password && !url.port && VERIFIED_HOSTS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch { return false; }
}

function formatDate(value: string | null): string {
  if (!value) return "Recent";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recent" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function NewsPage() {
  const [topic, setTopic] = useState("Kenya");
  const [customTopic, setCustomTopic] = useState("");
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const loadNews = useCallback(async (requestedTopic = topic) => {
    setLoading(true);
    setError("");
    if (!supabase) {
      setError("The verified news service is not configured yet.");
      setLoading(false);
      return;
    }
    let data: NewsResponse | null = null;
    let requestError = "";
    const { data: invokedData, error: invokeError } = await supabase.functions.invoke<NewsResponse>("news-feed", { body: { topic: requestedTopic } });
    data = invokedData;
    requestError = invokeError?.message ?? data?.error ?? "";

    // Mobile browsers can keep a stale function invocation connection open. Retry
    // the same public endpoint with GET so current stories still render.
    if (!data?.articles?.length && NEWS_ENDPOINT) {
      try {
        const response = await fetch(`${NEWS_ENDPOINT}?topic=${encodeURIComponent(requestedTopic)}`, { headers: { Accept: "application/json" } });
        const fallbackData = await response.json() as NewsResponse;
        if (response.ok) { data = fallbackData; requestError = fallbackData.error ?? ""; }
      } catch { /* Keep the clearer original error below. */ }
    }

    const safeArticles = data?.articles?.filter((article) => isSafePublisherUrl(article.url)) ?? [];
    if (safeArticles.length) {
      setArticles(safeArticles);
      setUpdatedAt(data?.updatedAt ?? new Date().toISOString());
    } else {
      setError(requestError || "No verified news articles are available right now. Please try again shortly.");
      setArticles([]);
    }
    setLoading(false);
  }, [topic]);

  useEffect(() => { void loadNews("Kenya"); }, [loadNews]);

  const submitCustomTopic = (event: React.FormEvent) => {
    event.preventDefault();
    const value = customTopic.trim();
    if (!value) return;
    setTopic(value);
    void loadNews(value);
  };

  return (
    <div className="news-page">
      <section className="news-hero">
        <div className="news-hero-icon"><Newspaper size={24} /></div>
        <div>
          <p className="news-eyebrow">LAWHUB NEWS DESK</p>
          <h1>Verified news, in one place</h1>
          <p className="news-intro">Read current stories from established publishers. Every article keeps its original source link so you can check the full report yourself.</p>
        </div>
        <button type="button" className="news-refresh" onClick={() => void loadNews(topic)} disabled={loading} aria-label="Refresh news">
          <RefreshCw size={16} className={loading ? "news-spin" : ""} /> Refresh
        </button>
      </section>

      <section className="news-controls" aria-label="Choose a news topic">
        <div className="news-topic-list">
          {TOPICS.map((item) => <button key={item} type="button" className={topic === item ? "active" : ""} onClick={() => { setTopic(item); void loadNews(item); }}>{item}</button>)}
        </div>
        <form className="news-search" onSubmit={submitCustomTopic}>
          <Search size={16} aria-hidden="true" />
          <input value={customTopic} onChange={(event) => setCustomTopic(event.target.value)} placeholder="Search another topic" aria-label="Search another news topic" />
          <button type="submit">Search</button>
        </form>
      </section>

      <div className="news-trust-note"><ShieldCheck size={16} /><span>Sources are restricted to known publishers over HTTPS. LawHub does not alter the original reports.</span></div>

      {loading && <div className="news-state"><RefreshCw size={22} className="news-spin" /><p>Finding recent verified stories…</p></div>}
      {!loading && error && <div className="news-state news-state-error"><h2>News could not be refreshed</h2><p>{error}</p><button type="button" onClick={() => void loadNews(topic)}>Try again</button></div>}
      {!loading && !error && <>
        <div className="news-results-heading"><div><p className="news-eyebrow">{topic.toUpperCase()}</p><h2>Latest stories</h2></div>{updatedAt && <span>Updated {formatDate(updatedAt)}</span>}</div>
        <div className="news-grid">
          {articles.map((article) => <article className="news-card" key={article.url}>
            <div className="news-card-image">
              {article.imageUrl ? <img src={article.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = "none"; event.currentTarget.nextElementSibling?.classList.add("visible"); }} /> : null}
              <div className={`news-image-fallback ${article.imageUrl ? "" : "visible"}`}><ImageOff size={24} /><span>Image unavailable</span></div>
            </div>
            <div className="news-card-body">
              <div className="news-card-meta"><span>{article.publisher}</span><time dateTime={article.publishedAt ?? undefined}>{formatDate(article.publishedAt)}</time></div>
              <h3>{article.title}</h3>
              <p>{article.summary || "Open the original report for the full story."}</p>
              <a href={article.url} target="_blank" rel="noreferrer noopener">Read original report <ExternalLink size={14} /></a>
            </div>
          </article>)}
        </div>
      </>}
    </div>
  );
}
