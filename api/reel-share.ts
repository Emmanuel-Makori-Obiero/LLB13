const env = (globalThis as typeof globalThis & {
  process?: { env?: Record<string, string | undefined> };
}).process?.env ?? {};

const htmlEscape = (value: string) => value
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

function shareHtml(origin: string, reelId: string, title: string, description: string, imageUrl: string, videoUrl?: string, previewVersion?: string) {
  const previewQuery = previewVersion ? `?preview=${encodeURIComponent(previewVersion)}` : "";
  const canonical = `${origin}/share/reel/${encodeURIComponent(reelId)}${previewQuery}`;
  const appUrl = `${origin}/reels?reel=${encodeURIComponent(reelId)}`;
  const videoMetadata = videoUrl
    ? `<meta property="og:video" content="${htmlEscape(videoUrl)}"><meta property="og:video:secure_url" content="${htmlEscape(videoUrl)}"><meta property="og:video:type" content="video/mp4">`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta property="og:type" content="website"><meta property="og:url" content="${htmlEscape(canonical)}"><meta property="og:site_name" content="LawHub"><meta property="og:title" content="${htmlEscape(title)}"><meta property="og:description" content="${htmlEscape(description)}"><meta property="og:image" content="${htmlEscape(imageUrl)}"><meta property="og:image:secure_url" content="${htmlEscape(imageUrl)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${htmlEscape(title)}"><meta name="twitter:description" content="${htmlEscape(description)}"><meta name="twitter:image" content="${htmlEscape(imageUrl)}">${videoMetadata}<meta http-equiv="refresh" content="0;url=${htmlEscape(appUrl)}"><title>${htmlEscape(title)} · LawHub</title></head><body><p>Opening this LawHub Reel… <a href="${htmlEscape(appUrl)}">Continue</a></p><script>location.replace(${JSON.stringify(appUrl)})</script></body></html>`;
}

async function signObject(supabaseUrl: string, anonKey: string, path: string): Promise<string | null> {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/sign/media/${encodedPath}`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ expiresIn: 3600 }),
  });
  if (!response.ok) return null;
  const data = await response.json() as { signedURL?: unknown };
  if (typeof data.signedURL !== "string" || !data.signedURL) return null;
  if (/^https?:\/\//i.test(data.signedURL)) return data.signedURL;
  return new URL(data.signedURL.replace(/^\/+/, ""), `${supabaseUrl.replace(/\/$/, "")}/storage/v1/`).toString();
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

  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reelId) && supabaseUrl && anonKey) {
    try {
      const params = new URLSearchParams({
        select: "id,title,caption,topic,media_type,video_path,cover_path,carousel_image_paths,is_published",
        id: `eq.${reelId}`,
        is_published: "eq.true",
        limit: "1",
      });
      const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/law_reels?${params}`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      });
      const rows = response.ok ? await response.json() as Array<{
        title?: string; caption?: string; topic?: string; media_type?: string;
        video_path?: string | null; cover_path?: string | null; carousel_image_paths?: string[] | null;
      }> : [];
      const reel = rows[0];
      if (reel) {
        title = reel.title?.trim() || title;
        description = reel.caption?.trim() || reel.topic?.trim() || description;
        const previewPath = reel.media_type === "carousel"
          ? reel.carousel_image_paths?.[0]
          : reel.cover_path;
        if (previewPath) imageUrl = await signObject(supabaseUrl, anonKey, previewPath) ?? imageUrl;
        if (reel.media_type === "video" && reel.video_path) {
          videoUrl = await signObject(supabaseUrl, anonKey, reel.video_path) ?? undefined;
        }
      }
    } catch {
      // The share route still redirects with a safe generic card if Supabase is unavailable.
    }
  }

  return new Response(shareHtml(origin, reelId, title, description, imageUrl, videoUrl, requestUrl.searchParams.get("preview") ?? undefined), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
