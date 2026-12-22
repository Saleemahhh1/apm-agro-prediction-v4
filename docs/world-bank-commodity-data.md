# World Bank commodity data integration

## Scope

This integration adds two separate World Bank data products to APM V4:

1. **Commodity Price Data (The Pink Sheet)** for global monthly commodity benchmarks.
2. **Real Time Food Prices (RTFP) / Monthly Food Price Estimates** for country, administrative-area and market-level monthly food-price estimates.

The existing FAO GIEWS / FPMA provider and its service implementation remain in place. These World Bank providers are additive and must not replace, rename, or silently alter FAO data.

## Pink Sheet

- Official landing page: https://www.worldbank.org/en/research/commodity-markets
- Monthly historical workbook: discovered from the official landing page and restricted to the official World Bank documents host.
- Frequency: monthly.
- Intended use in APM: global benchmark prices only.
- Units: preserve the exact unit published in the workbook; do not assume all series are USD per metric tonne.
- Coverage: series availability differs by commodity. APM must show No feed where the workbook has no matching series rather than inventing beans or potato prices.
- Attribution: World Bank, Commodity Price Data (The Pink Sheet), Monthly Historical Data.
- Licensing: apply the World Bank Data Access and Licensing terms and verify dataset/third-party restrictions. Do not imply World Bank endorsement or use its logo as an endorsement.

## Monthly Food Price Estimates / RTFP

- Global table API: https://microdata.worldbank.org/api/tables/data/fcv/wld_2021_rtfp_v02_m
- Dataset record: https://microdata.worldbank.org/index.php/catalog/study/WLD_2021_RTFP_v02_M
- Nigeria record: https://microdata.worldbank.org/index.php/catalog/4503
- DOI: https://doi.org/10.48529/2ZH0-JF55
- Frequency: monthly estimates; the dataset is maintained and refreshed weekly.
- Geography: country, administrative level 1/2, and georeferenced market fields where published. Country and state coverage is not universal.
- Values: the c_ fields are modelled monthly close-price estimates. The dataset combines direct public price observations with modelled estimates for missing data. APM must label all values as estimates and separately identify spatial interpolation.
- Units: read the commodity unit from the row's components metadata; do not convert units without a verified conversion rule.
- Attribution: Andrée, B. P. J. (2021). Monthly food price estimates by product and market. World Bank Microdata Library. DOI: 10.48529/2ZH0-JF55. Include the access date where the dataset is displayed or redistributed.
- Licensing: the World Bank Microdata Library terms permit copying, adaptation, distribution and inclusion in commercial and noncommercial products subject to attribution, no implied endorsement, and restricted-data/third-party limitations. Check the applicable restricted-data list before redistributing any source material.

## Data integrity requirements

- Preserve the source observation date, market, administrative area, currency and source unit.
- Do not label monthly estimates as live quotes or as direct observations.
- Keep modelled estimates, spatial interpolation and observed source values distinguishable.
- Never substitute one state or market's price for another.
- Never substitute a commodity's price for a different commodity.
- Do not combine duplicate observations from World Bank RTFP and FAO FPMA as independent corroborating sources; RTFP may incorporate FAO and WFP source information.
- Retain the original source price when FX conversion is unavailable. Record the FX provider/date when conversion succeeds.
- If a source request fails, use only a clearly labelled stale cache; otherwise return an unavailable state.
- No changes to the FAO GIEWS / FPMA adapter are part of this integration.

## Backend endpoints

- GET /api/world-bank/commodities/pink-sheet
- GET /api/world-bank/commodities/food-prices (authenticated; uses the signed-in user's country, state and display currency)

Both endpoints use bounded in-memory caching and stale-cache fallback. Neither endpoint writes to the database.

## Test coverage

Unit tests use generated workbook fixtures and mocked World Bank API responses. They verify date validation, source units, state filtering, no-data handling, provenance and upstream error handling. CI must pass before merge.
