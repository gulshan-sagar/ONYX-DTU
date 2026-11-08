export function isValidSocialLinks(
  value: unknown,
): value is Record<string, string> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const links = value as Record<string, unknown>;

  if (Object.keys(links).length > 10) {
    return false;
  }

  return Object.entries(links).every(([key, urlValue]) => {
    if (
      !/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(key) ||
      typeof urlValue !== "string" ||
      urlValue.length > 500
    ) {
      return false;
    }

    try {
      const url = new URL(urlValue);

      return ["http:", "https:"].includes(url.protocol);
    } catch {
      return false;
    }
  });
}