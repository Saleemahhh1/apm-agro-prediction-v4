const CRITERIA_MARKER = "Resolution criteria:";
const SNAPSHOT_MARKER = "Reference snapshot (context only; not a guaranteed live quote):";

function normalizeQuestion(value) {
  return String(value || "")
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim();
}

export function parseMarketQuestion(value) {
  const normalized = normalizeQuestion(value);
  const criteriaIndex = normalized.indexOf(CRITERIA_MARKER);

  if (criteriaIndex < 0) {
    return { title: normalized, criteria: "", snapshot: {} };
  }

  const title = normalized.slice(0, criteriaIndex).trim();
  const afterCriteria = normalized.slice(criteriaIndex + CRITERIA_MARKER.length).trim();
  const snapshotIndex = afterCriteria.indexOf(SNAPSHOT_MARKER);
  const criteria = (snapshotIndex < 0
    ? afterCriteria
    : afterCriteria.slice(0, snapshotIndex)).trim();
  const snapshotText = snapshotIndex < 0
    ? ""
    : afterCriteria.slice(snapshotIndex + SNAPSHOT_MARKER.length).trim();

  const snapshot = {};
  for (const line of snapshotText.split("\n")) {
    const separator = line.indexOf(":");
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim();
    const entryValue = line.slice(separator + 1).trim();
    if (key && entryValue) snapshot[key] = entryValue;
  }

  return { title, criteria, snapshot };
}
