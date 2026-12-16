// @ts-check
/** @param {number} size */
export function createGrid(size) {
  return createNumbers(size * size);
}

/** @param {number} total */
export function createNumbers(total, random = Math.random) {
  const values = Array.from({ length: total }, (_, index) => index + 1);
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
  }
  return values;
}

/**
 * @param {number} total
 * @param {number} seed
 */
export function createSeededGrid(total, seed) {
  return createNumbers(total, mulberry32(seed));
}

/**
 * @param {number} seed
 */
export function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
