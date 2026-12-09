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

async function decodeImageAsJpeg(file: File): Promise<Blob> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not create an image canvas.");
      context.drawImage(bitmap, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob?.size) throw new Error("The browser returned an empty image.");
      return blob;
    } finally {
      bitmap.close();
    }
  }
  if (typeof URL.createObjectURL !== "function") throw new Error("This browser cannot decode HEIC images.");
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("The browser could not decode this HEIC image."));
      element.src = objectUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not create an image canvas.");
    context.drawImage(image, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob?.size) throw new Error("The browser returned an empty image.");
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function validateImages(files: readonly File[], minimum: number, label: string): string | null {
  if (files.length < minimum || files.length > MAX_CAROUSEL_IMAGES) {
    return minimum === 1
      ? `Choose one image for ${label}.`
      : `Choose between ${minimum} and ${MAX_CAROUSEL_IMAGES} images for ${label}.`;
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
    return `${label[0].toUpperCase()}${label.slice(1)} must total 50 MB or less.`;
  }
  return null;
}

export function validateCarouselImages(files: readonly File[]): string | null {
  return validateImages(files, MIN_CAROUSEL_IMAGES, "a carousel");
}

export function validateSinglePhotoImage(file: File): string | null {
  return validateImages([file], 1, "a photo post");
}

async function normalizeImages(files: readonly File[], validate: (items: readonly File[]) => string | null): Promise<File[]> {
  const validationError = validate(files);
  if (validationError) throw new Error(validationError);
  const normalized: File[] = [];
  for (const file of files) {
    if (!isHeicImage(file)) {
      normalized.push(file);
      continue;
    }
    try {
      let jpeg: Blob;
      try {
        try {
          const { heicTo } = await import("heic-to");
          jpeg = await heicTo({ blob: file, type: "image/jpeg", quality: 0.92 }) as Blob;
        } catch {
          const { default: convertHeic } = await import("heic2any");
          const result = await convertHeic({ blob: file, toType: "image/jpeg", quality: 0.9 });
          jpeg = (Array.isArray(result) ? result[0] : result) as Blob;
        }
        if (!(jpeg instanceof Blob) || !jpeg.size) throw new Error("The converter returned an empty image.");
      } catch {
        jpeg = await decodeImageAsJpeg(file);
      }
      if (!(jpeg instanceof Blob) || !jpeg.size) throw new Error("The converted image was empty.");
      const baseName = file.name.replace(/\.(?:heic|heif)$/i, "").replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80) || "photo";
      normalized.push(new File([jpeg], `${baseName}.jpg`, { type: "image/jpeg" }));
    } catch {
      throw new Error(`Could not convert ${file.name} to a shareable image. Try exporting it as JPEG and select it again.`);
    }
  }
  const convertedValidationError = validate(normalized);
  if (convertedValidationError) throw new Error(convertedValidationError);
  return normalized;
}

export function normalizeCarouselImages(files: readonly File[]): Promise<File[]> {
  return normalizeImages(files, validateCarouselImages);
}

export async function normalizeSinglePhotoImage(file: File): Promise<File> {
  const [normalized] = await normalizeImages([file], (files) => files.length === 1 ? validateSinglePhotoImage(files[0]) : "Choose one image for a photo post.");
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
