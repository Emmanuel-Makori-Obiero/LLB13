import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { retrieveNews } from "./newsSources.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=120, stale-while-revalidate=300",
    },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "GET" && request.method !== "POST") {
    return response({ error: "Use GET or POST." }, 405);
  }

  let topic = "Kenya latest national news";
  try {
    if (request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      if (typeof body?.topic === "string" && body.topic.trim()) topic = body.topic.trim().slice(0, 160);
    } else {
      const value = new URL(request.url).searchParams.get("topic");
      if (value?.trim()) topic = value.trim().slice(0, 160);
    }

    const articles = await retrieveNews(topic);
    if (!articles.length) {
      return response({
        topic,
        updatedAt: new Date().toISOString(),
        articles: [],
        error: "No verified news articles are available right now. Please try again shortly.",
      });
    }
    return response({ topic, updatedAt: new Date().toISOString(), articles });
  } catch (error) {
    console.error("News feed retrieval failed", error instanceof Error ? error.message : "Unknown retrieval error");
    return response({
      topic,
      updatedAt: new Date().toISOString(),
      articles: [],
      error: "The verified news feed is temporarily unavailable. Please try again shortly.",
    });
  }
});
