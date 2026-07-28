# Linear Algebra Visualizer: PCA & SVD

**TL;DR:** An interactive, in-browser tool for building intuition around PCA and SVD. Drag sliders to reshape a dataset and watch the principal components move in real time, or edit a matrix by hand and watch its singular value decomposition update live.

🔗 **[Try the live app](https://heartfelt-zabaione-dd5864.netlify.app/)**

---

## Why This Project Exists

PCA and SVD are usually taught as formulas and matrix algebra, which makes it easy to compute the answer without ever seeing *why* it's the answer. This project strips that away: every number on screen is tied to something you can drag, edit, or toggle, so the connection between the math and the geometry is immediate instead of abstract.

## What It Does

Three linked panels, each targeting a different piece of the same underlying linear algebra:

- **PCA Explorer** — generates 2D point clouds (Gaussian blobs, elongated clusters, rings, half-moons) and overlays the principal component vectors directly on the data, with live toggles for raw data, projection onto PC1, and reconstruction
- **SVD Decomposition** — an editable 3×3 matrix that decomposes into U, Σ, and Vᵀ in real time, with heat-mapped cells, condition number / rank / Frobenius norm readouts, and a low-rank approximation slider showing reconstruction error as you drop components
- **Variance Explained** — a scree plot and variance bar chart showing how much information each principal component carries, along with cumulative variance, components needed for 95% variance, and effective rank

## Key Features

- **From-scratch linear algebra** — PCA (analytic 2×2 eigendecomposition) and full SVD (Jacobi eigenvalue iteration on AᵀA) implemented directly, no external math library
- **Real-time interactivity** — every slider, dataset choice, and matrix edit triggers immediate recomputation and redraw, no page reloads
- **Custom canvas rendering** — hand-built 2D visualizations (vector arrows, projection drop-lines, heat-mapped matrices, scree plots) rather than a charting library
- **Multiple synthetic datasets** — blobs, elongated clusters, correlated rings, and half-moons, letting you see how PCA behaves differently across data shapes
- **Low-rank approximation explorer** — pick how many singular values to keep and see the reconstructed matrix and relative error update live

## How It Works

1. **Generate or input data** — either a 2D synthetic dataset (PCA/Variance panels) or a hand-edited 3×3 matrix (SVD panel)
2. **Decompose** — compute PCA via covariance matrix eigendecomposition, or full SVD via Jacobi rotation on AᵀA
3. **Render** — draw the results onto an HTML canvas: vectors scaled by their eigenvalues, projected points, heat-mapped decomposition matrices, or a scree plot with cumulative variance
4. **Interact** — every control (sliders for point count/noise/components, dataset selector, matrix cell inputs, view-mode buttons) re-runs the decomposition and redraws instantly

## Tech Stack

- **Vanilla JavaScript** — no framework; each panel is a self-contained IIFE module
- **HTML5 Canvas API** — all visualizations (scatter plots, vector overlays, scree plots) are hand-drawn, not chart-library output
- **CSS custom properties** — shared design tokens across panels
- **ResizeObserver API** — canvases redraw responsively on container resize

## Next Steps

Actively extending the visualizer with more panels and interaction modes. More to come.

## AI Transparency Note: 

Anthropic Claude was used extensively to accelerate frontend development, UI implementation, visual design, and graphics rendering for the interactive interface. All core mathematical logic, including the PCA eigendecomposition, SVD implementation (Jacobi eigenvalue iteration), numerical algorithms, linear algebra research, algorithm design, and computational implementation were independently designed, implemented, and validated by me. AI assisted with interface development and code organization, while the underlying mathematical models, decomposition algorithms, and educational content reflect my own work.
