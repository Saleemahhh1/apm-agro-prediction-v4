import test from "node:test";
import assert from "node:assert/strict";
import { getCommodityScopeLabel, getScopedCommodityRecords } from "./commodityPriceScope.js";

test("countrywide scope selects only countrywide observations", () => {
  const stateRecord = { market: "Gombe Market" };
  const countryRecords = [{ market: "Kano Market" }, { market: "Lagos Market" }];
  const item = { records: [stateRecord], countrywideRecords: countryRecords };

  assert.deepEqual(getScopedCommodityRecords(item, "country", true), countryRecords);
  assert.notDeepEqual(getScopedCommodityRecords(item, "country", true), item.records);
});

test("state scope selects only the user's state observations", () => {
  const stateRecords = [{ market: "Gombe Market" }];
  const item = { records: stateRecords, countrywideRecords: [{ market: "Kano Market" }] };

  assert.deepEqual(getScopedCommodityRecords(item, "state", true), stateRecords);
});

test("state scope never falls back to another country's market list when no state is set", () => {
  const item = { records: [{ market: "Unscoped" }], countrywideRecords: [{ market: "National market" }] };

  assert.deepEqual(getScopedCommodityRecords(item, "state", false), []);
});

test("scope labels identify the selected countrywide or state coverage", () => {
  assert.equal(
    getCommodityScopeLabel({ scope: "country", country: "Nigeria", state: "Gombe", source: "Verified FAO market observations" }),
    "Nigeria · Countrywide markets · Verified FAO market observations"
  );
  assert.equal(
    getCommodityScopeLabel({ scope: "state", country: "Nigeria", state: "Gombe", source: "Verified FAO market observations" }),
    "Gombe, Nigeria · State markets · Verified FAO market observations"
  );
});
