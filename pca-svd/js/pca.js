/**
 * pca.js — PCA Explorer panel.
 *
 * Responsibilities:
 *   - Build the sidebar controls + canvas DOM inside #pca-root
 *   - Generate / recompute PCA on user interaction
 *   - Draw the scatter plot, PC vectors, and optional projections
 *   - Update metric cards
 */

const PCAPanel = (() => {
  /* ── State ──────────────────────────────────────────────── */
  let pts    = [];   // raw points
  let result = {};   // { mean, vectors, values, centered }
  let mode   = 'both';

  /* ── DOM refs (set in init) ─────────────────────────────── */
  let canvas, ctx;

  /* ── Colour palette (matches base.css vars, hardcoded for canvas) ── */
  const C = {
    bg:       '#09090f',
    grid:     'rgba(140,140,220,0.07)',
    axis:     'rgba(140,140,220,0.18)',
    point:    'rgba(79,142,247,0.72)',
    pointStr: 'rgba(79,142,247,0.9)',
    pc1:      '#f7654f',
    pc2:      '#3fd68a',
    proj:     '#f5c842',
    projLine: 'rgba(245,200,66,0.22)',
    mean:     'rgba(200,200,255,0.6)'
  };

  /* ── DOM builders ───────────────────────────────────────── */

  function buildSidebar() {
    return `
      <div class="ctrl-group">
        <div class="ctrl-label">Dataset</div>
        <select id="pca-dataset">
          <option value="blob">Gaussian blobs</option>
          <option value="elongated">Elongated cluster</option>
          <option value="two_blobs">Two clusters</option>
          <option value="ring">Correlated ring</option>
          <option value="moon">Half-moon</option>
        </select>
      </div>

      <div class="ctrl-group">
        <div class="ctrl-label">Points <span class="val" id="pca-n-val">80</span></div>
        <input type="range" id="pca-n" min="20" max="300" value="80" step="1" />
      </div>

      <div class="ctrl-group">
        <div class="ctrl-label">Noise <span class="val" id="pca-noise-val">0.35</span></div>
        <input type="range" id="pca-noise" min="0.05" max="2.0" value="0.35" step="0.05" />
      </div>

      <div class="divider"></div>

      <div class="section-title">Legend</div>
      <div class="legend">
        <div class="legend-row">
          <div class="legend-dot" style="background:#4f8ef7"></div>Data points
        </div>
        <div class="legend-row">
          <div class="legend-line" style="background:#f7654f"></div>PC1 vector
        </div>
        <div class="legend-row">
          <div class="legend-line" style="background:#3fd68a"></div>PC2 vector
        </div>
        <div class="legend-row" id="pca-proj-legend" style="display:none">
          <div class="legend-dot" style="background:#f5c842"></div>Projected
        </div>
      </div>

      <div class="divider"></div>

      <div class="section-title" style="margin-bottom:6px">Metrics</div>
      <div class="metric-grid">
        <div class="metric-card">
          <span class="m-label">PC1 variance</span>
          <span class="m-value" id="pca-m-v1">—</span>
        </div>
        <div class="metric-card">
          <span class="m-label">PC2 variance</span>
          <span class="m-value" id="pca-m-v2">—</span>
        </div>
        <div class="metric-card">
          <span class="m-label">PC1 angle</span>
          <span class="m-value" id="pca-m-ang">—</span>
        </div>
        <div class="metric-card">
          <span class="m-label">Recon. error (1 PC)</span>
          <span class="m-value" id="pca-m-err">—</span>
        </div>
      </div>
    `;
  }

  function buildMainArea() {
    return `
      <div class="canvas-wrap">
        <canvas id="pca-canvas"></canvas>
      </div>
      <div class="bottom-bar">
        <span class="bottom-label">View</span>
        <button class="btn active" data-mode="both">Data + vectors</button>
        <button class="btn" data-mode="projected">Project onto PC1</button>
        <button class="btn" data-mode="reconstruction">Reconstruction</button>
      </div>
    `;
  }

  /* ── Rendering ──────────────────────────────────────────── */

  function draw() {
    if (!pts.length || !ctx) return;
    const W = canvas.width  = canvas.offsetWidth;
    const H = canvas.height = canvas.offsetHeight;
    ctx.clearRect(0, 0, W, H);

    const { mean, vectors, values } = result;

    // Compute display scale
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const span = Math.max(
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
      0.5
    ) * 0.6;
    const scale = MathUtils.autoScale(span * 2, Math.min(W, H), 0.78);

    function toC(wx, wy) {
      return MathUtils.worldToCanvas(wx, wy, mean, scale, W, H);
    }

    // Grid lines
    drawGrid(ctx, mean, scale, W, H, span);

    // Mode-specific overlays
    if (mode === 'projected' || mode === 'reconstruction') {
      drawProjections(ctx, pts, mean, vectors[0], scale, W, H, toC);
    }

    // Data points
    pts.forEach(p => {
      const [cx, cy] = toC(p[0], p[1]);
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = C.point;
      ctx.fill();
      ctx.strokeStyle = C.pointStr;
      ctx.lineWidth = 0.5;
      ctx.stroke();
    });

    // PC vectors (scaled by sqrt of eigenvalue for visual clarity)
    drawVector(ctx, toC, mean, vectors[0], Math.sqrt(values[0]) * 1.5, C.pc1, 'PC1');
    drawVector(ctx, toC, mean, vectors[1], Math.sqrt(values[1]) * 1.5, C.pc2, 'PC2');

    // Mean dot
    const [mx, my] = toC(mean[0], mean[1]);
    ctx.beginPath();
    ctx.arc(mx, my, 4, 0, Math.PI * 2);
    ctx.fillStyle = C.mean;
    ctx.fill();
  }

  function drawGrid(ctx, origin, scale, W, H, span) {
    const step = niceTick(span / 3);
    const xMin = origin[0] - W / (2 * scale);
    const xMax = origin[0] + W / (2 * scale);
    const yMin = origin[1] - H / (2 * scale);
    const yMax = origin[1] + H / (2 * scale);

    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;

    for (let v = Math.ceil(xMin / step) * step; v <= xMax; v += step) {
      const cx = W / 2 + (v - origin[0]) * scale;
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, H); ctx.stroke();
    }
    for (let v = Math.ceil(yMin / step) * step; v <= yMax; v += step) {
      const cy = H / 2 - (v - origin[1]) * scale;
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1;
    const cx0 = W / 2 + (0 - origin[0]) * scale;
    const cy0 = H / 2 + (0 - origin[1]) * scale;
    ctx.beginPath(); ctx.moveTo(cx0, 0); ctx.lineTo(cx0, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, cy0); ctx.lineTo(W, cy0); ctx.stroke();
  }

  function drawVector(ctx, toC, origin, dir, len, color, label) {
    const ex = origin[0] + dir[0] * len;
    const ey = origin[1] + dir[1] * len;
    const [ox, oy] = toC(origin[0], origin[1]);
    const [tx, ty] = toC(ex, ey);

    // Line
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(tx, ty);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Arrowhead
    const angle = Math.atan2(ty - oy, tx - ox);
    const hs = 9;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - hs * Math.cos(angle - 0.38), ty - hs * Math.sin(angle - 0.38));
    ctx.lineTo(tx - hs * Math.cos(angle + 0.38), ty - hs * Math.sin(angle + 0.38));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Label
    const lx = tx + 14 * Math.cos(angle);
    const ly = ty + 14 * Math.sin(angle);
    ctx.fillStyle = color;
    ctx.font = '500 12px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly);
  }

  function drawProjections(ctx, pts, mean, pc1, scale, W, H, toC) {
    const { vecDot, vecSub } = MathUtils;

    pts.forEach(p => {
      const centered = [p[0] - mean[0], p[1] - mean[1]];
      const t = vecDot(centered, pc1);
      const proj = [mean[0] + t * pc1[0], mean[1] + t * pc1[1]];

      const [px0, py0] = toC(p[0], p[1]);
      const [px1, py1] = toC(proj[0], proj[1]);

      // Projection drop-line
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.strokeStyle = C.projLine;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Projected point
      ctx.beginPath();
      ctx.arc(px1, py1, 3, 0, Math.PI * 2);
      ctx.fillStyle = C.proj;
      ctx.fill();
    });

    document.getElementById('pca-proj-legend').style.display = '';
  }

  /* ── Metrics update ─────────────────────────────────────── */

  function updateMetrics() {
    const { values, vectors, mean } = result;
    const total = (values[0] + values[1]) || 1;

    document.getElementById('pca-m-v1').textContent =
      (values[0] / total * 100).toFixed(1) + '%';
    document.getElementById('pca-m-v2').textContent =
      (values[1] / total * 100).toFixed(1) + '%';

    const ang = Math.atan2(vectors[0][1], vectors[0][0]) * 180 / Math.PI;
    document.getElementById('pca-m-ang').textContent = ang.toFixed(1) + '°';

    // Reconstruction error projecting onto PC1 only
    const pc1 = vectors[0];
    let err = 0;
    pts.forEach(p => {
      const dx = p[0] - mean[0], dy = p[1] - mean[1];
      const t  = dx * pc1[0] + dy * pc1[1];
      err += (dx - t * pc1[0]) ** 2 + (dy - t * pc1[1]) ** 2;
    });
    document.getElementById('pca-m-err').textContent =
      (err / pts.length).toFixed(4);
  }

  /* ── Data pipeline ──────────────────────────────────────── */

  function regenerate() {
    const type  = document.getElementById('pca-dataset').value;
    const n     = +document.getElementById('pca-n').value;
    const noise = +document.getElementById('pca-noise').value;
    pts    = DataGen.generate(type, n, noise);
    result = MathUtils.pca2d(pts);

    // Reset proj legend visibility when mode switches
    if (mode === 'both') {
      const leg = document.getElementById('pca-proj-legend');
      if (leg) leg.style.display = 'none';
    }

    updateMetrics();
    draw();
  }

  /* ── Resize observer ────────────────────────────────────── */

  function onResize() { draw(); }

  /* ── Public init ────────────────────────────────────────── */

  function init() {
    const root = document.getElementById('pca-root');
    root.innerHTML = `
      <div class="panel-layout">
        <aside class="sidebar">${buildSidebar()}</aside>
        <div class="main-area">${buildMainArea()}</div>
      </div>
    `;

    canvas = document.getElementById('pca-canvas');
    ctx    = canvas.getContext('2d');

    // Controls
    document.getElementById('pca-n').addEventListener('input', e => {
      document.getElementById('pca-n-val').textContent = e.target.value;
      regenerate();
    });
    document.getElementById('pca-noise').addEventListener('input', e => {
      document.getElementById('pca-noise-val').textContent =
        (+e.target.value).toFixed(2);
      regenerate();
    });
    document.getElementById('pca-dataset').addEventListener('change', regenerate);

    // View mode buttons
    root.querySelectorAll('.btn[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        root.querySelectorAll('.btn[data-mode]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        mode = btn.dataset.mode;
        if (mode === 'both') {
          const leg = document.getElementById('pca-proj-legend');
          if (leg) leg.style.display = 'none';
        }
        draw();
      });
    });

    new ResizeObserver(onResize).observe(canvas);
    regenerate();
  }

  /* ── Helpers ────────────────────────────────────────────── */

  function niceTick(approx) {
    const exp = Math.floor(Math.log10(approx || 1));
    const frac = approx / Math.pow(10, exp);
    return (frac < 1.5 ? 1 : frac < 3.5 ? 2 : frac < 7.5 ? 5 : 10) * Math.pow(10, exp);
  }

  return { init };
})();
