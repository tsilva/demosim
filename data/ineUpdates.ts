// Statistics Portugal, releases of 18 December 2026. Use the resident columns
// in table 1, excluding events for people who live abroad.
// https://ine.pt/ngt_server/attachfileu.jsp?look_parentBoui=836418630&att_display=n&att_download=y
// Complete the preliminary year with the same months of the previous year.
export const ESTIMATED_BIRTHS_2026 = 72_736 + 7_464 + 7_469; // Jan-Oct + Nov, Dec 2025
export const ESTIMATED_DEATHS_2026 = 108_464 + 12_796; // Jan-Nov + Dec 2025

// Permanent arrivals less departures, excluding statistical adjustments.
// Eurostat PT totals for 2024, November 2026 vintage, both sexes, all ages.
// https://ec.europa.eu/eurostat/databrowser/view/migr_imm1ctz/default/table?lang=en
// https://ec.europa.eu/eurostat/databrowser/view/migr_emi1ctz/default/table?lang=en
export const NET_MIGRATION_2024 = 394_904 - 188_871;
// INE Demographic Statistics 2025, published in December 2026.
// https://ine.pt/ngt_server/attachfileu.jsp?look_parentBoui=836418288&att_display=n&att_download=y
export const NET_MIGRATION_2025 = 254_253 - 179_948;

// Median absolute annual change in Portugal's net migration over 2009–18.
// INE, Estatísticas Demográficas 2019, table 6.1.1. Only years before the
// 2020–25 backtest period contribute to the cap.
// https://oldwww.animar-dl.pt/site/assets/files/4089/ed2019.pdf
export const MIGRATION_TREND_CAP = 11_593;
// The recent flow estimate fades out by 2035, or by 2030 after a large
// swing. The separate adjustment for projected age groups continues.
export const MIGRATION_ANCHOR_YEAR = 2035;

// Rejoin Eurostat's fertility path at its mid-term year.
// https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Population_projections_in_the_EU_-_methodology
export const FERTILITY_ANCHOR_YEAR = 2034;
