export const MIN_CAROUSEL_IMAGES = 2;
export const MAX_CAROUSEL_IMAGES = 10;
export const MAX_CAROUSEL_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_CAROUSEL_TOTAL_BYTES = 50 * 1024 * 1024;

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const IMAGE_EXTENSIONS = /\.(?:jpe?g|png|webp)$/i;
const HEIC_EXTENSIONS = /\.(?:heic|heif)$/i;

function isHeicImage(file: File): boolean {
  return HEIC_EXTENSIONS.test(file.name) || ["image/heic", "image/heif", "image/heic-sequence", "image/heif-sequence"].includes(file.type.toLowerCase());
}

export function validateCarouselImages(files: readonly File[]): string | null {
  if (files.length < MIN_CAROUSEL_IMAGES || files.length > MAX_CAROUSEL_IMAGES) {
    return `Choose between ${MIN_CAROUSEL_IMAGES} and ${MAX_CAROUSEL_IMAGES} images for a carousel.`;
  }
  for (const file of files) {
    const supportedStandardImage = IMAGE_TYPES.has(file.type.toLowerCase()) && IMAGE_EXTENSIONS.test(file.name);
    if (!supportedStandardImage && !isHeicImage(file)) {
      return `${file.name || "Each image"} must be a JPEG, PNG, WebP, HEIC, or HEIF image.`;
    }
    if (!file.size) return `${file.name} is empty. Choose a readable image.`;
    if (file.size > MAX_CAROUSEL_IMAGE_BYTES) {
      return `${file.name} is larger than 10 MB. Choose a smaller image.`;
    }
  }
  if (files.reduce((total, file) => total + file.size, 0) > MAX_CAROUSEL_TOTAL_BYTES) {
    return "Carousel images must total 50 MB or less.";
  }
  return null;
}

export async function normalizeCarouselImages(files: readonly File[]): Promise<File[]> {
  const validationError = validateCarouselImages(files);
  if (validationError) throw new Error(validationError);
  const normalized: File[] = [];
  for (const file of files) {
    if (!isHeicImage(file)) {
      normalized.push(file);
      continue;
    }
    try {
      const { default: convertHeic } = await import("heic2any");
      const result = await convertHeic({ blob: file, toType: "image/jpeg", quality: 0.9 });
      const jpeg = Array.isArray(result) ? result[0] : result;
      if (!(jpeg instanceof Blob) || !jpeg.size) throw new Error("The converted image was empty.");
      const baseName = file.name.replace(/\.(?:heic|heif)$/i, "").replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80) || "carousel-image";
      normalized.push(new File([jpeg], `${baseName}.jpg`, { type: "image/jpeg" }));
    } catch {
      throw new Error(`Could not convert ${file.name} to a shareable image. Try exporting it as JPEG and select it again.`);
    }
  }
  const convertedValidationError = validateCarouselImages(normalized);
  if (convertedValidationError) throw new Error(convertedValidationError);
  return normalized;
}

function waitForVideoEvent(video: HTMLVideoElement, eventName: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error("Timed out reading video frame")), 12_000);
    video.addEventListener(eventName, () => { window.clearTimeout(timeout); resolve(); }, { once: true });
    video.addEventListener("error", () => { window.clearTimeout(timeout); reject(new Error("Could not read video frame")); }, { once: true });
  });
}

async function captureVideoPoster(video: HTMLVideoElement, sourceName: string): Promise<File | null> {
  await waitForVideoEvent(video, "loadeddata");
  if (Number.isFinite(video.duration) && video.duration > 0.25) {
    const seeked = waitForVideoEvent(video, "seeked");
    video.currentTime = Math.min(1, video.duration / 3);
    await seeked;
  }
  const scale = Math.min(1, 1200 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const context = canvas.getContext("2d");
  if (!context || !video.videoWidth || !video.videoHeight) return null;
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.84));
  if (!blob?.size) return null;
  const baseName = sourceName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80) || "law-reel";
  return new File([blob], `${baseName}-poster.jpg`, { type: "image/jpeg" });
}

export async function createVideoPoster(videoFile: File): Promise<File | null> {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return null;
  const objectUrl = URL.createObjectURL(videoFile);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    video.src = objectUrl;
    return await captureVideoPoster(video, videoFile.name);
  } catch {
    return null;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

export async function createVideoPosterFromUrl(videoUrl: string, sourceName: string): Promise<File | null> {
  if (typeof document === "undefined") return null;
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    video.src = videoUrl;
    return await captureVideoPoster(video, sourceName);
  } catch {
    return null;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}
