import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { File } from "node:buffer";
import { validateCarouselImages, validateSinglePhotoImage, MAX_CAROUSEL_IMAGE_BYTES } from "../src/lib/lawReels.ts";
import shareHandler from "../api/reel-share.ts";

const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const uuid = "12345678-1234-4234-8234-123456789abc";
const image = (name = "slide.jpg", type = "image/jpeg", size = 10) => new File([new Uint8Array(size)], name, { type });

test("carousel image validation requires 2–10 supported, nonempty files within per-file and total limits", () => {
  assert.match(validateCarouselImages([image()]), /between 2 and 10/i);
  assert.equal(validateCarouselImages([image("one.jpg"), image("two.png", "image/png")]), null);
  assert.match(validateCarouselImages([image("one.svg", "image/svg+xml"), image("two.jpg")]), /JPEG, PNG, WebP, HEIC, or HEIF/i);
  assert.match(validateCarouselImages([image("one.jpg", "image/jpeg", 0), image("two.jpg")]), /empty/i);
  assert.match(validateCarouselImages([image("one.jpg", "image/jpeg", MAX_CAROUSEL_IMAGE_BYTES + 1), image("two.jpg")]), /larger than 10 MB/i);
  assert.equal(validateCarouselImages([image("photo.HEIC", "image/heic"), image("second.heif", "application/octet-stream")]), null);
  assert.equal(validateSinglePhotoImage(image("portrait.jpg")), null);
  assert.equal(validateSinglePhotoImage(image("photo.HEIC", "image/heic")), null);
  assert.match(validateSinglePhotoImage(image("photo.svg", "image/svg+xml")), /JPEG, PNG, WebP, HEIC, or HEIF/i);
  assert.match(validateSinglePhotoImage(image("large.jpg", "image/jpeg", MAX_CAROUSEL_IMAGE_BYTES + 1)), /larger than 10 MB/i);
  assert.match(validateCarouselImages([image("photo.heic", "image/heic", 0), image("second.jpg")]), /empty/i);
  const tooMany = Array.from({ length: 11 }, (_, index) => image(`${index}.jpg`));
  assert.match(validateCarouselImages(tooMany), /between 2 and 10/i);
  const tooLargeTotal = Array.from({ length: 6 }, (_, index) => image(`${index}.jpg`, "image/jpeg", 9 * 1024 * 1024));
  assert.match(validateCarouselImages(tooLargeTotal), /50 MB or less/i);
  const normalizer = source("../src/lib/lawReels.ts");
  assert.match(normalizer, /await import\("heic2any"\)/);
  assert.match(normalizer, /toType: "image\/jpeg"/);
  assert.match(source("../src/data/repository.ts"), /normalizeCarouselImages\(input\.images\)/);
  assert.match(source("../src/LawReelsPage.tsx"), /image\/heic,image\/heif,\.heic,\.heif/);
  assert.match(source("../src/AdminLawReels.tsx"), /image\/heic,image\/heif,\.heic,\.heif/);
  const viewer = source("../src/LawReelsPage.tsx");
  const carouselPicker = viewer.match(/Carousel images<input type="file"[^>]+>/)?.[0] ?? "";
  assert.doesNotMatch(carouselPicker, /\brequired\b/);
  assert.match(viewer, /validateCarouselImages\(uploadImages\)/);
});

test("viewer supports both media types, keeps Reel-level engagement, and exposes horizontal carousel navigation", () => {
  const viewer = source("../src/LawReelsPage.tsx");
  assert.match(viewer, /reel\.media_type === "carousel"/);
  assert.match(viewer, /reel\.media_type === "image" \? <img className="law-reel-single-image"/);
  assert.match(viewer, /reel\.image_url/);
  assert.match(viewer, /onPointerUp/);
  assert.match(viewer, /changeCarouselImage\(reel, dx < 0 \? 1 : -1\)/);
  assert.match(viewer, /aria-label="Previous image"/);
  assert.match(viewer, /aria-label="Next image"/);
  assert.match(viewer, /law-carousel-dots/);
  assert.match(viewer, /reel\.media_type === "video"/);
  assert.match(viewer, /setShareImageIndex\(carouselIndexes\[reel\.id\] \?\? 0\)/);
  assert.match(viewer, /params\.set\("slide", String\(imageIndex \+ 1\)\)/);
  assert.match(viewer, /reelLink\(shareReel, shareImageIndex\)/);
  assert.match(viewer, /sharedReelSlide/);
  assert.match(viewer, /toggleEngagement\("like"\)/);
  assert.match(viewer, /setCommentsOpen\(true\)/);
  assert.match(viewer, /reelLink/);
});

test("Instagram-style left swipes advance and right swipes go back without switching app features", () => {
  const viewer = source("../src/LawReelsPage.tsx");
  const app = source("../src/App.tsx");
  assert.match(viewer, /changeCarouselImage\(reel, dx < 0 \? 1 : -1\)/);
  assert.match(viewer, /setPointerCapture\(event\.pointerId\)/);
  assert.match(viewer, /start\.pointerId !== event\.pointerId/);
  assert.match(viewer, /closest\("button"\)/);
  assert.match(app, /closest\("\.law-reel-carousel"\)/);
  assert.match(app, /closest\("\.tabbar, \.law-reel-carousel"\)/);
});

test("carousel next-image arrow stays clear of the Like/Share action rail on desktop and mobile", () => {
  const styles = source("../src/law-reels.css");
  assert.match(styles, /\.law-carousel-arrow\{[^}]*top:45%/);
  assert.match(styles, /\.law-carousel-arrow\.next\{right:14px\}/);
  assert.match(styles, /@media\(max-width:700px\)[\s\S]*?\.law-carousel-arrow\.next\{right:9px\}/);
  assert.match(styles, /\.law-reel-actions\{position:absolute;right:18px/);
  assert.match(styles, /\.law-reel-actions\{right:12px/);
  assert.match(styles, /\.law-share-sheet\{[^}]*display:grid/);
  assert.match(styles, /safe-area-inset-bottom/);
  assert.match(styles, /\.law-reel-single-image\{[^}]*object-fit:contain/);
});

test("mobile Reels fill the viewport without reserving the hidden dock spacer", () => {
  const viewer = source("../src/App.tsx");
  const styles = source("../src/law-reels.css");
  assert.match(viewer, /mobile-dock-page mobile-dock-page-reels/);
  assert.match(styles, /\.mobile-dock-page\.mobile-dock-page-reels\{[^}]*height:100dvh[^}]*padding:0/);
  assert.match(styles, /\.law-reels-page\{height:100%;min-height:0;display:flex;flex-direction:column;overflow:hidden/);
  assert.match(styles, /\.law-reels-feed\{flex:1;min-height:0;height:auto/);
  assert.match(styles, /\.law-reel\{height:100%;min-height:0/);
});

test("carousel paths use public display URLs and are removed with the post", () => {
  const repository = source("../src/data/repository.ts");
  const migration = source("../supabase/migrations/20261207160920_law_reel_carousels.sql");
  assert.match(repository, /const imageUrls = \(reel\.carousel_image_paths \?\? \[\]\)\.map\(\(path\) => client\.storage\.from\("media"\)\.getPublicUrl\(path\)\.data\.publicUrl\);/);
  assert.doesNotMatch(repository, /createSignedUrl\(path, 60 \* 60\)/);
  assert.match(repository, /carousel_image_paths/);
  assert.match(repository, /\.remove\(paths\)/);
  assert.match(migration, /name = any\(r\.carousel_image_paths\)/);
  assert.match(migration, /image\/jpeg', 'image\/png', 'image\/webp/);
  assert.match(migration, /10485760/);
  assert.match(migration, /cardinality\(p_paths\) between 2 and 10/);
  assert.match(migration, /video_path drop not null/);
});

test("signed-in learners can publish photo carousels from the Reel composer", () => {
  const viewer = source("../src/LawReelsPage.tsx");
  const uploadPolicy = source("../supabase/migrations/048-open-law-reel-upload.sql");
  const carouselPolicy = source("../supabase/migrations/20261207160920_law_reel_carousels.sql");
  assert.match(viewer, /aria-label="Post video, single photo, or photo carousel"/);
  assert.match(viewer, /Single photo/);
  assert.match(viewer, /Photo carousel/);
  assert.match(viewer, /uploadMediaType === "image"/);
  assert.match(viewer, /law-upload-single-photo-preview/);
  assert.match(viewer, /multiple=\{uploadMediaType === "carousel"\}/);
  assert.match(viewer, /mediaType: "image"/);
  assert.match(viewer, /mediaType: "carousel"/);
  assert.match(source("../src/data/repository.ts"), /normalizeSinglePhotoImage\(input\.image\)/);
  assert.match(source("../src/data/repository.ts"), /image_path: imagePath/);
  assert.match(uploadPolicy, /for insert to authenticated with check \(created_by = auth\.uid\(\)\)/);
  assert.match(carouselPolicy, /create policy "Students upload law reel files"[\s\S]*?for insert to authenticated/);
  const photoMigration = source("../supabase/migrations/20261207174630_law_reel_individual_photos.sql");
  assert.match(photoMigration, /media_type in \('video', 'image', 'carousel'\)/);
  assert.match(photoMigration, /image_path = name/);
  assert.match(photoMigration, /image_path is not null/);
  assert.match(source("../src/data/repository.ts"), /reel\.image_path \? \[reel\.image_path\] : \[\]/);
});

test("admins can generate and save a cover for an existing video Reel without replacing its video", () => {
  const repository = source("../src/data/repository.ts");
  const admin = source("../src/AdminLawReels.tsx");
  const poster = source("../src/lib/lawReels.ts");
  assert.match(admin, /Generate preview/);
  assert.match(repository, /adminGenerateLawReelCover/);
  assert.match(repository, /createSignedUrl\(reel\.video_path, 10 \* 60\)/);
  assert.match(repository, /createVideoPosterFromUrl\(signed\.signedUrl/);
  assert.match(repository, /update\(\{ cover_path: coverPath, cover_url: coverUrl \}\)/);
  assert.match(poster, /video\.crossOrigin = "anonymous"/);
  assert.match(poster, /canvas\.toBlob\(resolve, "image\/jpeg"/);
});

test("WhatsApp share pages use stable public Open Graph image URLs for carousels and standalone photos", async () => {
  const env = process.env;
  const oldUrl = env.VITE_SUPABASE_URL;
  const oldKey = env.VITE_SUPABASE_ANON_KEY;
  const oldFetch = globalThis.fetch;
  env.VITE_SUPABASE_URL = "https://example-project.supabase.co";
  env.VITE_SUPABASE_ANON_KEY = "anon-key-must-not-appear-in-html";
  const requests = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.includes("/rest/v1/law_reels?")) return Response.json([{
      title: "Contract law carousel",
      caption: "Read slide one & then swipe.",
      topic: "Contract",
      media_type: "carousel",
      carousel_image_paths: [`law-reels/${uuid}/carousel/01-first.jpg`, `law-reels/${uuid}/carousel/02-second.jpg`],
    }]);
    return Response.json({ signedURL: `/object/sign/media/law-reels/${uuid}/carousel/01-first.jpg?token=short-lived` });
  };
  try {
    const response = await shareHandler(new Request(`https://lawhub.example/api/reel-share?id=${uuid}&preview=3&slide=2`));
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /property="og:type" content="website"/);
    assert.match(html, /property="og:image"/);
    assert.match(html, /storage\/v1\/object\/public\/media\/law-reels\/12345678-1234-4234-8234-123456789abc\/carousel\/02-second\.jpg/);
    assert.doesNotMatch(html, /storage\/v1\/object\/sign\/media/);
    assert.match(html, /Contract law carousel/);
    assert.match(html, /Read slide one &amp; then swipe\./);
    assert.match(html, new RegExp(`/share/reel/${uuid}\\?preview=3&amp;slide=2`));
    assert.match(html, new RegExp(`/reels\\?reel=${uuid}&amp;slide=2`));
    assert.doesNotMatch(html, /anon-key-must-not-appear-in-html/);
    assert.equal(requests.length, 1);
    assert.match(requests[0].url, /image_path/);
    assert.match(requests[0].init.headers.Authorization, /anon-key-must-not-appear-in-html/);

    const firstSlideResponse = await shareHandler(new Request(`https://lawhub.example/api/reel-share?id=${uuid}&preview=3&slide=1`));
    const firstSlideHtml = await firstSlideResponse.text();
    assert.match(firstSlideHtml, /storage\/v1\/object\/public\/media\/law-reels\/12345678-1234-4234-8234-123456789abc\/carousel\/01-first\.jpg/);
    assert.match(firstSlideHtml, new RegExp(`/reels\\?reel=${uuid}&amp;slide=1`));

    globalThis.fetch = async () => Response.json([{
      title: "Independent photo post", caption: "A standalone image.", topic: "Evidence",
      media_type: "image", image_path: `law-reels/${uuid}/image/study-photo.jpg`,
    }]);
    const photoResponse = await shareHandler(new Request(`https://lawhub.example/api/reel-share?id=${uuid}&preview=3`));
    const photoHtml = await photoResponse.text();
    assert.match(photoHtml, /storage\/v1\/object\/public\/media\/law-reels\/12345678-1234-4234-8234-123456789abc\/image\/study-photo\.jpg/);
    assert.match(photoHtml, /Independent photo post/);
    assert.doesNotMatch(photoHtml, /object\/sign\/media/);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUrl === undefined) delete env.VITE_SUPABASE_URL; else env.VITE_SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete env.VITE_SUPABASE_ANON_KEY; else env.VITE_SUPABASE_ANON_KEY = oldKey;
  }
});

test("Vercel handles Reel share URLs before the single-page app fallback", () => {
  const vercel = JSON.parse(source("../vercel.json"));
  assert.equal(vercel.rewrites[0].source, "/share/reel/:id");
  assert.match(vercel.rewrites[0].destination, /api\/reel-share/);
  assert.equal(vercel.rewrites.at(-1).destination, "/index.html");
});
