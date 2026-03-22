/**
 * math.js — linear algebra primitives used by every panel.
 *
 * All functions are pure (no side effects) and operate on plain JS arrays.
 *   Vector: number[]
 *   Matrix: number[][]  (row-major)
 */

const MathUtils = (() => {

  /* ── Basic RNG ──────────────────────────────────────────── */

  /** Box-Muller normal sample */
  function randn() {
    let u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* ── Vector ops ─────────────────────────────────────────── */

  function vecDot(a, b) {
    return a.reduce((s, x, i) => s + x * b[i], 0);
  }

  function vecNorm(v) {
    return Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  }

  function vecNormalize(v) {
    const n = vecNorm(v);
    return n > 0 ? v.map(x => x / n) : v.slice();
  }

  function vecScale(v, s) { return v.map(x => x * s); }
  function vecAdd(a, b)   { return a.map((x, i) => x + b[i]); }
  function vecSub(a, b)   { return a.map((x, i) => x - b[i]); }

  /* ── Matrix ops ─────────────────────────────────────────── */

  /** rows × cols zero matrix */
  function zeros(rows, cols) {
    return Array.from({ length: rows }, () => new Array(cols).fill(0));
  }

  /** n × n identity */
  function eye(n) {
    return Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
    );
  }

  function transpose(M) {
    return M[0].map((_, j) => M.map(row => row[j]));
  }

  function matmul(A, B) {
    const r = A.length, k = B.length, c = B[0].length;
    const R = zeros(r, c);
    for (let i = 0; i < r; i++)
      for (let l = 0; l < k; l++)
        for (let j = 0; j < c; j++)
          R[i][j] += A[i][l] * B[l][j];
    return R;
  }

  /** Matrix × column-vector */
  function matvec(M, v) {
    return M.map(row => vecDot(row, v));
  }

  /** Frobenius norm */
  function normFrob(M) {
    return Math.sqrt(M.flat().reduce((s, x) => s + x * x, 0));
  }

  /* ── 2-D PCA ────────────────────────────────────────────── */

  /**
   * Compute PCA from a 2-D point cloud.
   * Returns { mean, vectors, values, centered }
   *   mean    — centroid [mx, my]
   *   vectors — [PC1, PC2], each a unit 2-vector
   *   values  — [λ1, λ2] eigenvalues (variance along each PC)
   *   centered — points shifted to zero mean
   */
  function pca2d(pts) {
    const n = pts.length;
    const mx = pts.reduce((s, p) => s + p[0], 0) / n;
    const my = pts.reduce((s, p) => s + p[1], 0) / n;
    const centered = pts.map(p => [p[0] - mx, p[1] - my]);

    // 2×2 covariance
    let cxx = 0, cxy = 0, cyy = 0;
    for (const [x, y] of centered) { cxx += x * x; cxy += x * y; cyy += y * y; }
    cxx /= n; cxy /= n; cyy /= n;

    // Analytic eigendecomposition of symmetric 2×2
    const trace = cxx + cyy;
    const disc  = Math.sqrt(Math.max(0, ((cxx - cyy) / 2) ** 2 + cxy ** 2));
    const l1 = trace / 2 + disc;
    const l2 = trace / 2 - disc;

    let v1;
    if (Math.abs(cxy) < 1e-12) {
      v1 = cxx >= cyy ? [1, 0] : [0, 1];
    } else {
      v1 = vecNormalize([l1 - cyy, cxy]);
    }
    const v2 = [-v1[1], v1[0]];   // perpendicular

    return {
      mean: [mx, my],
      vectors: [v1, v2],
      values:  [l1, Math.max(0, l2)],
      centered
    };
  }

  /* ── SVD (Jacobi, up to 6×6) ────────────────────────────── */

  /**
   * Full SVD via Jacobi iterations on AᵀA.
   * Returns { U, S, Vt }
   *   U  — m×n left singular vectors (columns)
   *   S  — n singular values, descending
   *   Vt — n×n rows are right singular vectors
   */
  function svd(A) {
    const At = transpose(A);
    const AtA = matmul(At, A);
    const n = AtA.length;

    // Jacobi eigendecomposition of AtA
    let C = AtA.map(r => r.slice());
    let V = eye(n);

    for (let iter = 0; iter < 200; iter++) {
      // Find largest off-diagonal element
      let maxVal = 0, p = 0, q = 1;
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++)
          if (Math.abs(C[i][j]) > maxVal) { maxVal = Math.abs(C[i][j]); p = i; q = j; }
      if (maxVal < 1e-12) break;

      // Compute Jacobi rotation
      const theta = (C[q][q] - C[p][p]) / (2 * C[p][q]);
      const t = Math.sign(theta) / (Math.abs(theta) + Math.sqrt(1 + theta * theta));
      const c = 1 / Math.sqrt(1 + t * t);
      const s = t * c;

      // Apply rotation to C
      const newC = C.map(r => r.slice());
      for (let i = 0; i < n; i++) {
        newC[i][p] =  c * C[i][p] - s * C[i][q];
        newC[i][q] =  s * C[i][p] + c * C[i][q];
      }
      for (let j = 0; j < n; j++) {
        newC[p][j] =  c * newC[p][j] - s * newC[q][j];
        newC[q][j] =  s * newC[p][j] + c * newC[q][j];
      }
      newC[p][q] = 0; newC[q][p] = 0;
      C = newC;

      // Apply rotation to V
      for (let i = 0; i < n; i++) {
        const vip = V[i][p], viq = V[i][q];
        V[i][p] = c * vip - s * viq;
        V[i][q] = s * vip + c * viq;
      }
    }

    // Eigenvalues (diagonal of C), sort descending
    const eigenvals = C.map((r, i) => r[i]);
    const order = [...Array(n).keys()].sort((a, b) => eigenvals[b] - eigenvals[a]);

    const singularVals = order.map(i => Math.sqrt(Math.max(0, eigenvals[i])));
    // Vt: rows are right singular vectors
    const Vt = order.map(i => V.map(row => row[i]));

    // U = A * v_i / σ_i
    const Ucols = Vt.map((v, i) => {
      const av = matvec(A, v);
      const sigma = singularVals[i];
      return sigma > 1e-10 ? av.map(x => x / sigma) : av;
    });
    // Ucols is array of column vectors; convert to row-major matrix
    const m = A.length;
    const U = Array.from({ length: m }, (_, i) => Ucols.map(col => col[i]));

    return { U, S: singularVals, Vt };
  }

  /**
   * Low-rank reconstruction: A_k = sum_{i<k} σ_i * u_i * v_i^T
   */
  function lowRankApprox(U, S, Vt, k) {
    const m = U.length, n = Vt[0].length;
    const Ak = zeros(m, n);
    for (let r = 0; r < k; r++) {
      for (let i = 0; i < m; i++)
        for (let j = 0; j < n; j++)
          Ak[i][j] += U[i][r] * S[r] * Vt[r][j];
    }
    return Ak;
  }

  /**
   * Numerical rank: number of singular values above threshold.
   */
  function numericalRank(S, tol = 1e-8) {
    return S.filter(s => s > tol).length;
  }

  /* ── Canvas helpers ─────────────────────────────────────── */

  /**
   * Map a world point [wx, wy] to canvas pixel [cx, cy].
   * origin — world coords at canvas center
   * scale  — pixels per world unit
   */
  function worldToCanvas(wx, wy, origin, scale, W, H) {
    return [
      W / 2 + (wx - origin[0]) * scale,
      H / 2 - (wy - origin[1]) * scale
    ];
  }

  /**
   * Compute a nice scale so that `range` world units fill `pixels` pixels,
   * with a padding factor.
   */
  function autoScale(range, pixels, pad = 0.80) {
    return (pixels * pad) / (range || 1);
  }

  /* ── Public API ─────────────────────────────────────────── */
  return {
    randn,
    vecDot, vecNorm, vecNormalize, vecScale, vecAdd, vecSub,
    zeros, eye, transpose, matmul, matvec, normFrob,
    pca2d,
    svd, lowRankApprox, numericalRank,
    worldToCanvas, autoScale
  };
})();
