export function memoryRecordFor(path, records) {
  if (typeof path !== "string" || path.length === 0 || !Array.isArray(records)) {
    return null;
  }
  return records.find((record) => record?.locator === path) ?? null;
}

export function canAcknowledge(record) {
  return record?.stale === true && record?.orphan === false;
}
