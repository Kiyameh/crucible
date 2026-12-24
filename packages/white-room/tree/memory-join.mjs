export function memoryRecordFor(path, records) {
  if (typeof path !== "string" || path.length === 0 || !Array.isArray(records)) {
    return null;
  }
  return records.find((record) => record?.locator === path) ?? null;
}

export function canAcknowledge(record) {
  return record?.stale === true && record?.orphan === false;
}

export function scoreListsByLocator(records) {
  if (!Array.isArray(records)) {
    return {};
  }
  const votes = {};
  for (const record of records) {
    if (typeof record?.locator === "string" && record.locator.length > 0 && Array.isArray(record.scores)) {
      votes[record.locator] = record.scores;
    }
  }
  return votes;
}
