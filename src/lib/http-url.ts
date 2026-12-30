/** Lien affichable : http(s) uniquement. Tout autre protocole est ignoré au rendu. */
export function httpUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}
