export function sameSitePath(value: string | null | undefined, fallback = "/app") {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
