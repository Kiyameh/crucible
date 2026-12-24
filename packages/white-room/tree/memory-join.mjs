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

export function assignedTagsFor(tagIds, catalog) {
  if (!Array.isArray(tagIds) || !Array.isArray(catalog)) {
    return [];
  }
  const labelsById = new Map();
  for (const record of catalog) {
    if (typeof record?.id === "string" && typeof record.label === "string") {
      labelsById.set(record.id, record.label);
    }
  }
  const assigned = [];
  for (const id of tagIds) {
    if (typeof id !== "string" || !labelsById.has(id)) {
      continue;
    }
    assigned.push({ id, label: labelsById.get(id) });
  }
  return assigned;
}
