/* ── Helpers ────────────────────────────────────────────────── */
function $(id) { return document.getElementById(id); }

function showError(msg) {
  const el = $('errorMsg');
  el.textContent = msg;
  el.style.display = 'block';
}

function hideError() {
  $('errorMsg').style.display = 'none';
}

function setLoading(on) {
  const btn = $('predictBtn');
  $('btnText').style.display   = on ? 'none' : 'inline';
  $('btnArrow').style.display  = on ? 'none' : 'inline';
  $('btnSpinner').style.display = on ? 'inline-block' : 'none';
  btn.disabled = on;
}

/* ── Main predict function ─────────────────────────────────── */
async function runPredict() {
  hideError();

  const position = $('position').value;
  const feet     = parseInt($('feet').value, 10);
  const inchesIn = parseInt($('inches-in').value, 10);
  const weight   = parseFloat($('weight').value);

  if (!position)             return showError('Please select a position.');
  if (isNaN(feet))           return showError('Please enter feet for height.');
  if (isNaN(inchesIn))       return showError('Please enter inches for height.');
  if (inchesIn < 0 || inchesIn > 11) return showError('Inches must be between 0 and 11.');
  if (isNaN(weight) || weight <= 0)  return showError('Please enter a valid weight.');

  const totalInches = feet * 12 + inchesIn;
  setLoading(true);

  try {
    const resp = await fetch('/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ position, height: totalInches, weight }),
    });

    if (!resp.ok) throw new Error(`Server error: ${resp.status}`);
    const data = await resp.json();
    if (data.error) throw new Error(data.error);

    renderResults(data, feet, inchesIn, weight);
  } catch (err) {
    showError(err.message || 'Something went wrong. Please try again.');
  } finally {
    setLoading(false);
  }
}

/* ── Render results ────────────────────────────────────────── */
function renderResults(data, feet, inchesIn, weight) {
  const { position, stats } = data;

  // Prospect pill
  $('prospectPill').textContent =
    `${position}  ·  ${feet}'${inchesIn}"  ·  ${weight} lbs`;

  // Stat cards
  fillStat('fg',  stats['FG%'], '%');
  fillStat('trb', stats['TRB'], '');
  fillStat('ast', stats['AST'], '');

  // Show results section
  const section = $('results');
  section.style.display = 'block';
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Draw charts (defer slightly so DOM is visible first)
  setTimeout(() => {
    drawChart('fg',  stats['FG%'], 'Field Goal %', position);
    drawChart('trb', stats['TRB'], 'Rebounds / Game', position);
    drawChart('ast', stats['AST'], 'Assists / Game', position);
  }, 80);
}

function fillStat(key, info, suffix) {
  $(key + 'Val').textContent = info.prediction + suffix;

  const r2 = Math.max(0, info.r2);
  $(key + 'R2').textContent  = `R² = ${r2.toFixed(4)}`;
  $(key + 'Fill').style.width = `${Math.min(r2 * 100, 100)}%`;
}

/* ── Plotly 3D chart ───────────────────────────────────────── */
function drawChart(key, info, statLabel, position) {
  const scatter = info.scatter;
  const hVals   = scatter.map(p => p.Height);
  const wVals   = scatter.map(p => p.Weight);
  const zVals   = scatter.map(p => p.z);

  // Build regression plane grid
  const hMin = info.h_range[0], hMax = info.h_range[1];
  const wMin = info.w_range[0], wMax = info.w_range[1];
  const STEPS = 20;
  const hGrid = Array.from({ length: STEPS }, (_, i) => hMin + i * (hMax - hMin) / (STEPS - 1));
  const wGrid = Array.from({ length: STEPS }, (_, i) => wMin + i * (wMax - wMin) / (STEPS - 1));

  const { intercept, coef_h, coef_w, prediction } = info;

  // z[i][j] where i=w row, j=h col (Plotly surface expects z[row][col])
  const zSurface = wGrid.map(w => hGrid.map(h => intercept + coef_h * h + coef_w * w));

  const scatterTrace = {
    type: 'scatter3d',
    mode: 'markers',
    x: hVals,
    y: wVals,
    z: zVals,
    name: `${position}s (historical)`,
    marker: {
      size: 3,
      color: '#3b82f6',
      opacity: 0.55,
    },
  };

  const planeTrace = {
    type: 'surface',
    x: hGrid,
    y: wGrid,
    z: zSurface,
    name: 'Regression plane',
    opacity: 0.45,
    colorscale: [[0, '#f97316'], [1, '#fbbf24']],
    showscale: false,
  };

  // Predicted point for this prospect
  const predHeight = scatter.length > 0
    ? hVals[Math.floor(hVals.length / 2)]   // fallback
    : 0;

  const predictedTrace = {
    type: 'scatter3d',
    mode: 'markers+text',
    x: [info.h_range ? (info.h_range[0] + info.h_range[1]) / 2 : 75],
    y: [info.w_range ? (info.w_range[0] + info.w_range[1]) / 2 : 220],
    z: [prediction],
    text: [`▶ ${prediction}`],
    textposition: 'top center',
    name: 'Your prospect',
    marker: { size: 8, color: '#f97316', symbol: 'diamond' },
  };

  const layout = {
    paper_bgcolor: '#111827',
    plot_bgcolor:  '#111827',
    font: { color: '#94a3b8', family: 'Segoe UI, system-ui, sans-serif', size: 11 },
    scene: {
      xaxis: { title: 'Height (in)', gridcolor: '#1f2d45', zerolinecolor: '#1f2d45', backgroundcolor: '#111827' },
      yaxis: { title: 'Weight (lbs)', gridcolor: '#1f2d45', zerolinecolor: '#1f2d45', backgroundcolor: '#111827' },
      zaxis: { title: statLabel, gridcolor: '#1f2d45', zerolinecolor: '#1f2d45', backgroundcolor: '#111827' },
      bgcolor: '#111827',
    },
    margin: { l: 0, r: 0, t: 20, b: 0 },
    legend: {
      x: 0, y: 1,
      bgcolor: 'rgba(17,24,39,.8)',
      bordercolor: '#1f2d45',
      borderwidth: 1,
      font: { size: 10 },
    },
  };

  Plotly.newPlot(`chart-${key}`, [scatterTrace, planeTrace, predictedTrace], layout, {
    responsive: true,
    displayModeBar: false,
  });
}

/* ── Tab switching ─────────────────────────────────────────── */
function switchTab(key, btn) {
  ['fg', 'trb', 'ast'].forEach(k => {
    $(`panel-${k}`).style.display = k === key ? 'block' : 'none';
  });

  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');

  // Force Plotly to resize now that panel is visible
  const chartEl = $(`chart-${key}`);
  if (chartEl && chartEl.data) Plotly.relayout(chartEl, {});
}

/* ── Allow Enter key to submit ─────────────────────────────── */
document.addEventListener('keydown', e => {
  if (e.key === 'Enter') runPredict();
});
