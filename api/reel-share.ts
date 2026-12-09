const env = (globalThis as typeof globalThis & {
  process?: { env?: Record<string, string | undefined> };
}).process?.env ?? {};

const htmlEscape = (value: string) => value
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

function publicObjectUrl(supabaseUrl: string, path: string): string {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/media/${encodedPath}`;
}

function shareHtml(origin: string, reelId: string, title: string, description: string, imageUrl: string, videoUrl?: string, previewVersion?: string, previewSlide?: number) {
  const previewParams = new URLSearchParams();
  if (previewVersion) previewParams.set("preview", previewVersion);
  if (previewSlide) previewParams.set("slide", String(previewSlide));
  const query = previewParams.toString();
  const previewQuery = query ? `?${query}` : "";
  const canonical = `${origin}/share/reel/${encodeURIComponent(reelId)}${previewQuery}`;
  const appParams = new URLSearchParams({ reel: reelId });
  if (previewSlide) appParams.set("slide", String(previewSlide));
  const appUrl = `${origin}/reels?${appParams.toString()}`;
  const videoMetadata = videoUrl
    ? `<meta property="og:video" content="${htmlEscape(videoUrl)}"><meta property="og:video:secure_url" content="${htmlEscape(videoUrl)}"><meta property="og:video:type" content="video/mp4">`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta property="og:type" content="website"><meta property="og:url" content="${htmlEscape(canonical)}"><meta property="og:site_name" content="LawHub"><meta property="og:title" content="${htmlEscape(title)}"><meta property="og:description" content="${htmlEscape(description)}"><meta property="og:image" content="${htmlEscape(imageUrl)}"><meta property="og:image:secure_url" content="${htmlEscape(imageUrl)}"><meta property="og:image:alt" content="${htmlEscape(title)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${htmlEscape(title)}"><meta name="twitter:description" content="${htmlEscape(description)}"><meta name="twitter:image" content="${htmlEscape(imageUrl)}">${videoMetadata}<meta http-equiv="refresh" content="0;url=${htmlEscape(appUrl)}"><title>${htmlEscape(title)} · LawHub</title></head><body><p>Opening this LawHub Reel… <a href="${htmlEscape(appUrl)}">Continue</a></p><script>location.replace(${JSON.stringify(appUrl)})</script></body></html>`;
}

export const config = { runtime: "edge" };

export default async function handler(request: Request): Promise<Response> {
  const requestUrl = new URL(request.url);
  const reelId = requestUrl.searchParams.get("id") ?? "";
  const origin = requestUrl.origin;
  const supabaseUrl = env.VITE_SUPABASE_URL;
  const anonKey = env.VITE_SUPABASE_ANON_KEY;
  let title = "A LawHub Reel";
  let description = "Watch a law lesson on LawHub.";
  let imageUrl = new URL("/brand/llb13-law-hub-logo.png", origin).toString();
  let videoUrl: string | undefined;
  let previewSlide: number | undefined;

  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reelId) && supabaseUrl && anonKey) {
    try {
      const params = new URLSearchParams({
        select: "id,title,caption,topic,media_type,image_path,video_path,cover_path,carousel_image_paths,is_published",
        id: `eq.${reelId}`,
        is_published: "eq.true",
        limit: "1",
      });
      const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/law_reels?${params}`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      });
      const rows = response.ok ? await response.json() as Array<{
        title?: string; caption?: string; topic?: string; media_type?: string;
        image_path?: string | null; video_path?: string | null; cover_path?: string | null; carousel_image_paths?: string[] | null;
      }> : [];
      const reel = rows[0];
      if (reel) {
        title = reel.title?.trim() || title;
        description = reel.caption?.trim() || reel.topic?.trim() || description;
        let previewPath: string | null | undefined;
        if (reel.media_type === "carousel") {
          const carouselPaths = reel.carousel_image_paths ?? [];
          const requestedSlide = Number(requestUrl.searchParams.get("slide") ?? "1");
          previewSlide = Number.isSafeInteger(requestedSlide) && requestedSlide > 0
            ? Math.min(requestedSlide, Math.max(carouselPaths.length, 1))
            : 1;
          previewPath = carouselPaths[previewSlide - 1] ?? carouselPaths[0];
        } else if (reel.media_type === "image") {
          previewPath = reel.image_path;
        } else {
          previewPath = reel.cover_path;
        }
        if (previewPath) imageUrl = publicObjectUrl(supabaseUrl, previewPath);
        if (reel.media_type === "video" && reel.video_path) {
          videoUrl = publicObjectUrl(supabaseUrl, reel.video_path);
        }
      }
    } catch {
      // The share route still redirects with a safe generic card if Supabase is unavailable.
    }
  }

  return new Response(shareHtml(origin, reelId, title, description, imageUrl, videoUrl, requestUrl.searchParams.get("preview") ?? undefined, previewSlide), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
