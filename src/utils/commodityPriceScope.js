export function getCommodityScopeLabel({ scope, country, state, source }) {
  const location = scope === "country"
    ? `${country || "Your country"} · Countrywide markets`
    : `${state || "Your state"}, ${country || ""} · State markets`;
  return `${location} · ${source}`;
}

export function getScopedCommodityRecords(item, scope, hasState) {
  if (scope === "country") {
    return Array.isArray(item?.countrywideRecords) ? item.countrywideRecords : [];
  }
  return hasState && Array.isArray(item?.records) ? item.records : [];
}
