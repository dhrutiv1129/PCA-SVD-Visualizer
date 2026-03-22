/**
 * svd.js — SVD Decomposition panel.
 *
 * Responsibilities:
 *   - Build the editable 3×3 input matrix + preset buttons
 *   - Run SVD and render U, Σ, Vᵀ with heat-map cell coloring
 *   - Show numerical rank, condition number, Frobenius norm
 *   - Low-rank approximation slider with relative error
 */

const SVDPanel = (() => {
  /* ── State ──────────────────────────────────────────────── */
  let matrix = [
    [3, 1, 0],
    [1, 2, 1],
    [0, 1, 3]
  ];
  let cachedSVD = null;

  /* ── Presets ─────────────────────────────────────────────── */
  const PRESETS = {
    identity:  [[1,0,0],[0,1,0],[0,0,1]],
    rank1:     [[2,4,6],[1,2,3],[0.5,1,1.5]],
    symmetric: [[4,2,1],[2,3,2],[1,2,5]],
    random:    null   // generated dynamically
  };

  /* ── DOM builders ───────────────────────────────────────── */

  function buildHTML() {
    return `
      <div class="scroll-area" id="svd-scroll">

        <div>
          <div class="section-title" style="margin-bottom:10px">
            A = U Σ Vᵀ &nbsp;—&nbsp; edit any cell or pick a preset
          </div>
          <div class="matrix-editor">
            <div>
              <div class="matrix-label">Input matrix A</div>
              <div id="svd-input-grid"></div>
            </div>
            <div class="preset-btns">
              <button class="btn" data-preset="random">Random</button>
              <button class="btn" data-preset="identity">Identity</button>
              <button class="btn" data-preset="rank1">Rank-1</button>
              <button class="btn" data-preset="symmetric">Symmetric</button>
            </div>
          </div>
        </div>

        <div class="divider"></div>

        <div>
          <div class="section-title" style="margin-bottom:10px">Decomposition</div>
          <div class="decomp-row">
            <div class="decomp-col">
              <div class="matrix-label">U (left singular vectors)</div>
              <div id="svd-U"></div>
            </div>
            <div class="decomp-op">×</div>
            <div class="decomp-col">
              <div class="matrix-label">Σ (singular values)</div>
              <div id="svd-S"></div>
            </div>
            <div class="decomp-op">×</div>
            <div class="decomp-col">
              <div class="matrix-label">Vᵀ</div>
              <div id="svd-Vt"></div>
            </div>
          </div>
        </div>

        <div class="divider"></div>

        <div>
          <div class="section-title" style="margin-bottom:8px">Matrix properties</div>
          <div class="svd-metrics">
            <div class="metric-card">
              <span class="m-label">Numerical rank</span>
              <span class="m-value" id="svd-rank">—</span>
            </div>
            <div class="metric-card">
              <span class="m-label">Condition number</span>
              <span class="m-value" id="svd-cond">—</span>
            </div>
            <div class="metric-card">
              <span class="m-label">Frobenius norm</span>
              <span class="m-value" id="svd-frob">—</span>
            </div>
          </div>
        </div>

        <div class="divider"></div>

        <div>
          <div class="section-title" style="margin-bottom:8px">Low-rank approximation</div>
          <div class="lowrank-row">
            <span style="font-size:12px;color:var(--muted);">Keep top k =</span>
            <input type="range" id="svd-k" min="1" max="3" value="3" step="1" />
            <span class="k-label" id="svd-k-val">3</span>
          </div>
          <div style="margin-top:12px;">
            <div class="matrix-label">Approximation Aₖ</div>
            <div id="svd-approx" style="margin-top:6px;"></div>
            <div style="margin-top:8px;font-size:12px;color:var(--muted);">
              Relative error ‖A − Aₖ‖_F / ‖A‖_F :
              <span style="font-family:var(--mono);color:var(--text)" id="svd-approx-err">—</span>
            </div>
          </div>
        </div>

      </div>
    `;
  }

  /* ── Matrix cell heat-map ────────────────────────────────── */

  const PALETTE = {
    U:  { fill: 'rgba(79,142,247,',  text: 'rgba(160,200,255,0.9)' },
    S:  { fill: 'rgba(63,214,138,',  text: 'rgba(130,240,180,0.9)' },
    Vt: { fill: 'rgba(247,101,79,',  text: 'rgba(255,180,150,0.9)' },
    approx: { fill: 'rgba(167,139,250,', text: 'rgba(210,190,255,0.9)' }
  };

  function renderMatrixCells(containerId, M, type, diagonalOnly = false) {
    const div = document.getElementById(containerId);
    if (!div) return;
    div.innerHTML = '';
    const flat = M.flat();
    const maxAbs = Math.max(...flat.map(Math.abs), 0.001);
    const pal = PALETTE[type] || PALETTE.approx;
    const grid = document.createElement('div');
    grid.className = 'matrix-grid';

    M.forEach((row, i) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'matrix-row';
      row.forEach((v, j) => {
        const cell = document.createElement('div');
        cell.className = 'matrix-cell';
        const intensity = Math.abs(v) / maxAbs;
        const isDiag = (i === j);
        const show = !diagonalOnly || isDiag;
        const bg = show && Math.abs(v) > 0.001
          ? `${pal.fill}${(intensity * 0.35).toFixed(2)})`
          : 'transparent';
        cell.style.background = bg;
        cell.style.color = show && Math.abs(v) > 0.001
          ? pal.text
          : 'var(--faint)';
        cell.textContent = v.toFixed(2);
        rowEl.appendChild(cell);
      });
      grid.appendChild(rowEl);
    });
    div.appendChild(grid);
  }

  /* ── Input matrix grid ───────────────────────────────────── */

  function buildInputGrid() {
    const grid = document.getElementById('svd-input-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'matrix-grid';

    for (let i = 0; i < 3; i++) {
      const row = document.createElement('div');
      row.className = 'matrix-row';
      for (let j = 0; j < 3; j++) {
        const inp = document.createElement('input');
        inp.type = 'number';
        inp.step = '0.1';
        inp.value = matrix[i][j].toFixed(1);
        inp.className = 'matrix-input';
        inp.id = `svd-cell-${i}-${j}`;
        inp.addEventListener('input', () => {
          matrix[i][j] = parseFloat(inp.value) || 0;
          computeAndRender();
        });
        row.appendChild(inp);
      }
      wrapper.appendChild(row);
    }
    grid.appendChild(wrapper);
  }

  function syncInputGrid() {
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const el = document.getElementById(`svd-cell-${i}-${j}`);
        if (el) el.value = matrix[i][j].toFixed(1);
      }
  }

  /* ── Computation ─────────────────────────────────────────── */

  function computeAndRender() {
    const { U, S, Vt } = MathUtils.svd(matrix);
    cachedSVD = { U, S, Vt };

    // U
    renderMatrixCells('svd-U', U, 'U');

    // Σ (diagonal matrix)
    const Smat = [[S[0],0,0],[0,S[1],0],[0,0,S[2]]];
    renderMatrixCells('svd-S', Smat, 'S', true);

    // Vᵀ
    renderMatrixCells('svd-Vt', Vt, 'Vt');

    // Properties
    const rank = MathUtils.numericalRank(S);
    const cond = S[0] > 1e-10 ? S[0] / Math.max(S[rank - 1], 1e-10) : Infinity;
    const frob = Math.sqrt(S.reduce((s, x) => s + x * x, 0));

    document.getElementById('svd-rank').textContent = rank;
    document.getElementById('svd-cond').textContent =
      isFinite(cond) ? cond.toFixed(2) : '∞';
    document.getElementById('svd-frob').textContent = frob.toFixed(3);

    // Sync k-slider max
    const kSlider = document.getElementById('svd-k');
    if (kSlider) { kSlider.max = rank; if (+kSlider.value > rank) kSlider.value = rank; }

    updateLowRank();
  }

  function updateLowRank() {
    if (!cachedSVD) return;
    const { U, S, Vt } = cachedSVD;
    const k = +document.getElementById('svd-k').value;
    document.getElementById('svd-k-val').textContent = k;

    const Ak = MathUtils.lowRankApprox(U, S, Vt, k);
    renderMatrixCells('svd-approx', Ak, 'approx');

    const frobA = MathUtils.normFrob(matrix);
    const diff  = matrix.map((row, i) => row.map((x, j) => x - Ak[i][j]));
    const frobD = MathUtils.normFrob(diff);
    const rel   = frobA > 0 ? frobD / frobA : 0;
    document.getElementById('svd-approx-err').textContent =
      (rel * 100).toFixed(2) + '%';
  }

  /* ── Public init ────────────────────────────────────────── */

  function init() {
    const root = document.getElementById('svd-root');
    root.innerHTML = buildHTML();

    buildInputGrid();

    // Preset buttons
    root.querySelectorAll('.btn[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        if (key === 'random') {
          matrix = Array.from({ length: 3 }, () =>
            Array.from({ length: 3 }, () => Math.round((Math.random() * 8 - 4) * 10) / 10)
          );
        } else {
          matrix = PRESETS[key].map(r => r.slice());
        }
        syncInputGrid();
        computeAndRender();
      });
    });

    // k slider
    document.getElementById('svd-k').addEventListener('input', updateLowRank);

    computeAndRender();
  }

  return { init };
})();
