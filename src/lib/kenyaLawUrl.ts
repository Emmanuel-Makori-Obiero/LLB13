export function legacyKenyaLawUrl(value: string): string {
  try {
    const url = new URL(value);
    if (
      (url.protocol === "https:" || url.protocol === "http:")
      && url.hostname.toLowerCase() === "new.kenyalaw.org"
    ) {
      url.hostname = "kenyalaw.org";
      return url.toString();
    }
  } catch {
    return value;
  }
  return value;
}
