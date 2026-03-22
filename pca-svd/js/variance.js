/**
 * variance.js — Variance Explained panel.
 *
 * Responsibilities:
 *   - Generate datasets and run PCA
 *   - Render horizontal variance bars with active/inactive states
 *   - Draw scree plot (bars + cumulative line) on canvas
 *   - Compute cumulative variance, PCs for 95%, effective rank
 */

const VariancePanel = (() => {
  /* ── State ──────────────────────────────────────────────── */
  let varVals = [];   // eigenvalues (variances), descending
  let canvas, ctx;

  /* ── Colours (hardcoded for canvas API) ──────────────────── */
  const C = {
    barActive:   '#4f8ef7',
    barInactive: '#222230',
    cumLine:     '#f7654f',
    cumDot:      '#f7654f',
    text:        'rgba(104,104,160,0.9)',
    gridLine:    'rgba(140,140,220,0.07)'
  };

  /* ── DOM builders ───────────────────────────────────────── */

  function buildSidebar() {
    return `
      <div class="ctrl-group">
        <div class="ctrl-label">Dataset</div>
        <select id="var-dataset">
          <option value="blob">Gaussian blobs</option>
          <option value="elongated">Elongated cluster</option>
          <option value="two_blobs">Two clusters</option>
          <option value="ring">Correlated ring</option>
          <option value="moon">Half-moon</option>
        </select>
      </div>

      <div class="ctrl-group">
        <div class="ctrl-label">Points <span class="val" id="var-n-val">150</span></div>
        <input type="range" id="var-n" min="20" max="400" value="150" step="1" />
      </div>

      <div class="ctrl-group">
        <div class="ctrl-label">Noise <span class="val" id="var-noise-val">0.35</span></div>
        <input type="range" id="var-noise" min="0.05" max="2.0" value="0.35" step="0.05" />
      </div>

      <div class="ctrl-group">
        <div class="ctrl-label">Components to keep <span class="val" id="var-k-val">1</span></div>
        <input type="range" id="var-k" min="1" max="2" value="1" step="1" />
      </div>

      <div class="divider"></div>

      <div class="section-title" style="margin-bottom:6px">Legend</div>
      <div class="legend">
        <div class="legend-row">
          <div class="legend-dot" style="background:#4f8ef7"></div>Selected PCs
        </div>
        <div class="legend-row">
          <div class="legend-dot" style="background:#222230;border:1px solid var(--border2)"></div>Discarded PCs
        </div>
        <div class="legend-row">
          <div class="legend-line" style="background:#f7654f"></div>Cumulative variance
        </div>
      </div>
    `;
  }

  function buildMainArea() {
    return `
      <div class="scroll-area" id="var-scroll" style="flex:1;overflow-y:auto;padding:24px 28px;display:flex;flex-direction:column;gap:24px;">

        <div>
          <div class="section-title" style="margin-bottom:10px">Variance per principal component</div>
          <div id="var-bars"></div>
        </div>

        <div class="divider"></div>

        <div>
          <div class="section-title" style="margin-bottom:10px">Scree plot</div>
          <div class="scree-wrap">
            <canvas id="var-canvas"></canvas>
          </div>
        </div>

        <div class="divider"></div>

        <div>
          <div class="section-title" style="margin-bottom:10px">Summary statistics</div>
          <div class="var-metrics">
            <div class="metric-card">
              <span class="m-label">Cumulative var. (k PCs)</span>
              <span class="m-value" id="var-cum">—</span>
            </div>
            <div class="metric-card">
              <span class="m-label">PCs for 95% var.</span>
              <span class="m-value" id="var-n95">—</span>
            </div>
            <div class="metric-card">
              <span class="m-label">Effective rank</span>
              <span class="m-value" id="var-eff">—</span>
            </div>
          </div>
        </div>

      </div>
    `;
  }

  /* ── Variance bars ───────────────────────────────────────── */

  function renderBars(pcts, k) {
    const container = document.getElementById('var-bars');
    if (!container) return;
    container.innerHTML = '';
    pcts.forEach((p, i) => {
      const active = i < k;
      const row = document.createElement('div');
      row.className = 'var-bar-row';
      row.innerHTML = `
        <div class="var-pc-label">PC${i + 1}</div>
        <div class="var-track">
          <div class="var-fill${active ? '' : ' inactive'}" style="width:${p.toFixed(2)}%"></div>
        </div>
        <div class="var-pct">${p.toFixed(1)}%</div>
      `;
      container.appendChild(row);
    });
  }

  /* ── Scree plot canvas ───────────────────────────────────── */

  function drawScree(pcts, k) {
    if (!canvas || !ctx) return;
    const W = canvas.width  = canvas.offsetWidth;
    const H = canvas.height = canvas.offsetHeight;
    ctx.clearRect(0, 0, W, H);

    const n    = pcts.length;
    const padL = 40, padR = 20, padT = 24, padB = 36;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    // Grid
    [0, 25, 50, 75, 100].forEach(pct => {
      const y = padT + plotH * (1 - pct / 100);
      ctx.strokeStyle = C.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = C.text;
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(pct + '%', padL - 6, y);
    });

    // Bars
    const bw = Math.min(60, (plotW / n) * 0.55);
    const gap = plotW / n;

    pcts.forEach((p, i) => {
      const cx = padL + (i + 0.5) * gap;
      const bh = plotH * (p / 100);
      const bx = cx - bw / 2;
      const by = padT + plotH - bh;
      const active = i < k;

      ctx.fillStyle = active ? C.barActive : C.barInactive;
      const r = 4;
      ctx.beginPath();
      ctx.roundRect
        ? ctx.roundRect(bx, by, bw, bh, [r, r, 0, 0])
        : ctx.rect(bx, by, bw, bh);
      ctx.fill();

      // Bar label
      ctx.fillStyle = C.text;
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(p.toFixed(1) + '%', cx, by - 14);

      // X-axis label
      ctx.textBaseline = 'top';
      ctx.fillText('PC' + (i + 1), cx, padT + plotH + 8);
    });

    // Cumulative line
    let cum = 0;
    const cumPts = pcts.map(p => { cum += p; return cum; });
    const dotX = pcts.map((_, i) => padL + (i + 0.5) * gap);
    const dotY = cumPts.map(c => padT + plotH * (1 - c / 100));

    ctx.strokeStyle = C.cumLine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    dotX.forEach((x, i) => i === 0 ? ctx.moveTo(x, dotY[i]) : ctx.lineTo(x, dotY[i]));
    ctx.stroke();

    dotX.forEach((x, i) => {
      ctx.beginPath();
      ctx.arc(x, dotY[i], 4, 0, Math.PI * 2);
      ctx.fillStyle = C.cumDot;
      ctx.fill();

      // Cumulative label
      ctx.fillStyle = '#f7654f';
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(cumPts[i].toFixed(1) + '%', x, dotY[i] - 6);
    });
  }

  /* ── Statistics ──────────────────────────────────────────── */

  function updateStats(pcts, k) {
    const cum = pcts.slice(0, k).reduce((s, p) => s + p, 0);
    document.getElementById('var-cum').textContent = cum.toFixed(1) + '%';

    let acc = 0, n95 = 0;
    for (let i = 0; i < pcts.length; i++) {
      acc += pcts[i]; n95 = i + 1;
      if (acc >= 95) break;
    }
    document.getElementById('var-n95').textContent = n95;

    // Effective rank = exp(−Σ p_i log p_i)  where p_i = eigenval fraction
    const total = varVals.reduce((s, v) => s + v, 0) || 1;
    const eff = Math.exp(
      -varVals.reduce((s, v) => {
        const q = v / total;
        return s + (q > 0 ? q * Math.log(q) : 0);
      }, 0)
    );
    document.getElementById('var-eff').textContent = eff.toFixed(2);
  }

  /* ── Full redraw ─────────────────────────────────────────── */

  function update() {
    const k = +document.getElementById('var-k').value;
    const total = (varVals[0] + varVals[1]) || 1;
    const pcts  = varVals.map(v => (v / total) * 100);

    renderBars(pcts, k);
    drawScree(pcts, k);
    updateStats(pcts, k);
  }

  /* ── Data pipeline ───────────────────────────────────────── */

  function regenerate() {
    const type  = document.getElementById('var-dataset').value;
    const n     = +document.getElementById('var-n').value;
    const noise = +document.getElementById('var-noise').value;
    const pts   = DataGen.generate(type, n, noise);
    const res   = MathUtils.pca2d(pts);
    varVals = res.values;
    update();
  }

  /* ── Public init ─────────────────────────────────────────── */

  function init() {
    const root = document.getElementById('variance-root');
    root.innerHTML = `
      <div class="panel-layout">
        <aside class="sidebar">${buildSidebar()}</aside>
        <div class="main-area">${buildMainArea()}</div>
      </div>
    `;

    canvas = document.getElementById('var-canvas');
    ctx    = canvas.getContext('2d');

    document.getElementById('var-dataset').addEventListener('change', regenerate);
    document.getElementById('var-n').addEventListener('input', e => {
      document.getElementById('var-n-val').textContent = e.target.value;
      regenerate();
    });
    document.getElementById('var-noise').addEventListener('input', e => {
      document.getElementById('var-noise-val').textContent = (+e.target.value).toFixed(2);
      regenerate();
    });
    document.getElementById('var-k').addEventListener('input', e => {
      document.getElementById('var-k-val').textContent = e.target.value;
      update();
    });

    new ResizeObserver(() => update()).observe(canvas);
    regenerate();
  }

  return { init };
})();
