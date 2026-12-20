export function splitCsv(rawValue: string | undefined): string[] {
  if (!rawValue) {
    return [];
  }
  return rawValue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}
