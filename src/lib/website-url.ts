/** Normalize a user-entered public company website without making any network request. */
export function normalizeWebsite(value: string): string | null {
  const raw = value.trim();
  if (!raw) return "";
  if (raw.length > 250 || /[\s\\]/.test(raw) || raw.startsWith("//")) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:\/\//i.test(raw)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    const labels = url.hostname.replace(/\.$/, "").split(".");
    if (labels.length < 2 || labels.some(label=>!(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)))) return null;
    const normalized = url.toString();
    return normalized.length <= 250 ? normalized : null;
  } catch { return null; }
}
