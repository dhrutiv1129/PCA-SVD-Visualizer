/**
 * data.js — synthetic 2-D dataset generators.
 *
 * Every generator returns number[][]  (array of [x, y] points).
 * All generators accept (n, noise) so callers have a uniform API.
 */

const DataGen = (() => {
  const { randn } = MathUtils;

  /* ── Individual generators ───────────────────────────────── */

  function blob(n, noise) {
    return Array.from({ length: n }, () => [
      randn() * noise,
      randn() * noise
    ]);
  }

  function elongated(n, noise) {
    return Array.from({ length: n }, () => {
      const t = randn() * 2.5;
      return [
        t + randn() * noise * 0.25,
        t * 0.45 + randn() * noise * 0.25
      ];
    });
  }

  function twoBlobs(n, noise) {
    return Array.from({ length: n }, (_, i) => {
      const cx = i < n / 2 ? -1.6 : 1.6;
      return [cx + randn() * noise * 0.6, randn() * noise * 0.6];
    });
  }

  function ring(n, noise) {
    return Array.from({ length: n }, () => {
      const t = randn() * 1.8;
      return [
        t + randn() * noise * 0.15,
        t * 0.85 + randn() * noise * 0.2
      ];
    });
  }

  function moon(n, noise) {
    return Array.from({ length: n }, (_, i) => {
      const angle = (i / n) * Math.PI;
      const r = 1.8;
      return [
        r * Math.cos(angle) + randn() * noise * 0.3,
        r * Math.sin(angle) + randn() * noise * 0.3
      ];
    });
  }

  /* ── Registry & dispatch ─────────────────────────────────── */

  const generators = { blob, elongated, two_blobs: twoBlobs, ring, moon };

  /**
   * Generate a named dataset.
   * @param {string} type  — key in generators map
   * @param {number} n     — number of points
   * @param {number} noise — noise scale
   * @returns {number[][]}
   */
  function generate(type, n, noise) {
    const fn = generators[type] || blob;
    return fn(n, noise);
  }

  return { generate, generators };
})();
