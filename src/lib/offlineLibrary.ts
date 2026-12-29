import type { Material } from "../data/types";

const DB_NAME = "lawhub-private-library";
const STORE_NAME = "books";
const DB_VERSION = 1;

export type OfflineBook = {
  material: Material;
  blob: Blob;
  savedAt: string;
};

export function isLawHubAndroidApp() {
  if (typeof window === "undefined") return false;
  const capacitor = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor;
  return Boolean(capacitor?.isNativePlatform?.() && capacitor.getPlatform?.() === "android");
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: "material.id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the private offline library."));
  });
}

export async function saveOfflineBook(material: Material, blob: Blob) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).put({ material, blob, savedAt: new Date().toISOString() } satisfies OfflineBook);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("Could not save this book offline."));
  });
  db.close();
}

export async function listOfflineBooks(): Promise<OfflineBook[]> {
  const db = await openDatabase();
  const books = await new Promise<OfflineBook[]>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve((request.result as OfflineBook[]).sort((a, b) => b.savedAt.localeCompare(a.savedAt)));
    request.onerror = () => reject(request.error ?? new Error("Could not load saved books."));
  });
  db.close();
  return books;
}

export async function getOfflineBookUrl(id: string) {
  const db = await openDatabase();
  const book = await new Promise<OfflineBook | undefined>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result as OfflineBook | undefined);
    request.onerror = () => reject(request.error ?? new Error("Could not open the saved book."));
  });
  db.close();
  return book ? URL.createObjectURL(book.blob) : null;
}

export async function removeOfflineBook(id: string) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("Could not remove this saved book."));
  });
  db.close();
}
