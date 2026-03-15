/**
 * Standard unit-of-measure conversion factors.
 *
 * These are universal physical conversions — they never change per material.
 * The system auto-computes batchToInventoryFactor from the UOM pair.
 * Users never see or manage these values.
 */

/** Conversion factors FROM a unit TO 1 base unit (lbs for weight, fl_oz for volume). */
const toBase: Record<string, number> = {
  // Weight → lbs
  lbs: 1,
  oz: 0.0625,          // 1 oz = 1/16 lb
  tons: 2000,          // 1 ton = 2000 lbs
  bags: 94,            // 1 bag cement = 94 lbs (industry standard)

  // Volume → fl_oz
  fl_oz: 1,
  gal: 128,            // 1 gal = 128 fl_oz
};

const weightUnits = new Set(["lbs", "oz", "tons", "bags"]);
const volumeUnits = new Set(["fl_oz", "gal"]);

/**
 * Known cross-dimensional conversion factors for common material UOM pairs.
 * These use well-known densities in the ready-mix industry.
 *
 * Key format: "fromUom->toUom"
 * Water density: 8.33 lbs/gal
 */
const crossDimensional: Record<string, number> = {
  // Water: 1 lb = 1/8.33 gal ≈ 0.12005 gal
  "lbs->gal": 1 / 8.33,
  "gal->lbs": 8.33,
  // Water: 1 oz = 1/16 lb → (1/16)/8.33 gal
  "oz->gal": (1 / 16) / 8.33,
  "gal->oz": 8.33 * 16,
  // Water: 1 ton = 2000 lbs → 2000/8.33 gal
  "tons->gal": 2000 / 8.33,
  "gal->tons": 8.33 / 2000,
  // fl_oz → weight
  "lbs->fl_oz": 128 / 8.33,
  "fl_oz->lbs": 8.33 / 128,
};

/**
 * Computes the conversion factor: multiply a value in `fromUom` to get `toUom`.
 *
 * Example: getUomConversionFactor("lbs", "tons") → 0.0005  (= 1/2000)
 * Example: getUomConversionFactor("fl_oz", "gal") → 0.0078125  (= 1/128)
 * Example: getUomConversionFactor("lbs", "gal") → ~0.12005  (water density)
 *
 * Returns `null` if the UOMs are unrecognized or have no conversion path.
 */
export function getUomConversionFactor(fromUom: string, toUom: string): number | null {
  if (fromUom === toUom) return 1;

  const fromBase = toBase[fromUom];
  const toBaseVal = toBase[toUom];

  if (fromBase == null || toBaseVal == null) return null;

  const fromIsWeight = weightUnits.has(fromUom);
  const toIsWeight = weightUnits.has(toUom);
  const fromIsVolume = volumeUnits.has(fromUom);
  const toIsVolume = volumeUnits.has(toUom);

  // Same dimension → simple ratio
  if ((fromIsWeight && toIsWeight) || (fromIsVolume && toIsVolume)) {
    return fromBase / toBaseVal;
  }

  // Cross-dimensional → use known conversion table
  const key = `${fromUom}->${toUom}`;
  return crossDimensional[key] ?? null;
}
