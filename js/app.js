import { NeuralNetwork } from './neuralNet.js';
import { buildTrack, buildCustomTrack } from './track.js';
import { EvoCar } from './car.js';

const POP_SIZE = 40;
const STORAGE_KEY = 'evodrive_best_brain_v1';

const trackCanvas = document.getElementById('track-canvas');
const trackCtx = trackCanvas.getContext('2d');
const brainCanvas = document.getElementById('brain-canvas');
const brainCtx = brainCanvas.getContext('2d');
const chartCanvas = document.getElementById('chart-canvas');
const chartCtx = chartCanvas.getContext('2d');

const statGen = document.getElementById('stat-gen');
const statAlive = document.getElementById('stat-alive');
const statBest = document.getElementById('stat-best');
const statLaps = document.getElementById('stat-laps');
const statusMsg = document.getElementById('status-msg');

const trackSelect = document.getElementById('track-select');
const speedSelect = document.getElementById('speed-select');
const btnDrawMode = document.getElementById('btn-draw-mode');
const btnHumanMode = document.getElementById('btn-human-mode');
const btnNextGen = document.getElementById('btn-next-gen');
const btnSaveBrain = document.getElementById('btn-save-brain');
const btnLoadBrain = document.getElementById('btn-load-brain');
const btnReset = document.getElementById('btn-reset');

const drawBanner = document.getElementById('draw-banner');
const btnFinishTrack = document.getElementById('btn-finish-track');
const btnCancelTrack = document.getElementById('btn-cancel-track');

let track = null;
let cars = [];
let humanCar = null;
let generation = 1;
let bestScoreAllTime = 0;
let bestBrainAllTime = null;
const scoreHistory = [];

let isDrawingMode = false;
let userDrawnPoints = [];

const humanInput = {
  forward: false,
  left: false,
  right: false,
  brake: false
};

window.addEventListener('keydown', (e) => {
  if (['INPUT', 'SELECT'].includes(document.activeElement?.tagName)) return;
  if (e.code === 'KeyW' || e.code === 'ArrowUp') humanInput.forward = true;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') humanInput.left = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') humanInput.right = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') humanInput.brake = true;
  if (e.code === 'KeyR' && humanCar) {
    humanCar = new EvoCar(track.spawn, null, true);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') humanInput.forward = false;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') humanInput.left = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') humanInput.right = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') humanInput.brake = false;
});

function resizeTrackCanvas() {
  const wrap = trackCanvas.parentElement;
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  trackCanvas.style.width = `${w}px`;
  trackCanvas.style.height = `${h}px`;
  trackCanvas.width = Math.floor(w * dpr);
  trackCanvas.height = Math.floor(h * dpr);
  trackCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (!isDrawingMode && (!track || trackSelect.value !== 'custom')) {
    track = buildTrack(trackSelect.value, w, h);
  }
}

function spawnGeneration(seedBrain = null) {
  cars = [];
  for (let i = 0; i < POP_SIZE; i++) {
    let brain = null;
    if (seedBrain) {
      brain = seedBrain.clone();
      if (i > 0) {
        const rate = i < 15 ? 0.08 : i < 30 ? 0.18 : 0.32;
        brain.mutate(rate);
      }
    }
    cars.push(new EvoCar(track.spawn, brain, false));
  }
  if (btnHumanMode.getAttribute('aria-pressed') === 'true') {
    humanCar = new EvoCar(track.spawn, null, true);
  } else {
    humanCar = null;
  }
  statGen.textContent = String(generation);
}

function evolveNextGeneration() {
  const sorted = [...cars].sort((a, b) => b.score - a.score);
  const genBest = sorted[0];

  if (genBest && genBest.score >= bestScoreAllTime) {
    bestScoreAllTime = genBest.score;
    bestBrainAllTime = genBest.brain.clone();
  }

  scoreHistory.push(Math.round(genBest ? genBest.score : 0));
  if (scoreHistory.length > 35) scoreHistory.shift();

  generation++;
  spawnGeneration(bestBrainAllTime || genBest?.brain || null);
  statusMsg.textContent = `Generación ${generation} en marcha (mejor histórico: ${Math.round(bestScoreAllTime)})`;
  drawChart();
}

function drawTrackAndCars(leader) {
  const w = trackCanvas.parentElement.clientWidth;
  const h = trackCanvas.parentElement.clientHeight;
  trackCtx.clearRect(0, 0, w, h);

  if (isDrawingMode) {
    // Modo diseño: dibujar puntos y línea temporal del usuario
    trackCtx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    trackCtx.lineWidth = 2;
    trackCtx.setLineDash([4, 4]);
    trackCtx.beginPath();
    userDrawnPoints.forEach((p, i) => (i === 0 ? trackCtx.moveTo(p.x, p.y) : trackCtx.lineTo(p.x, p.y)));
    trackCtx.stroke();
    trackCtx.setLineDash([]);

    for (const p of userDrawnPoints) {
      trackCtx.beginPath();
      trackCtx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      trackCtx.fillStyle = '#facc15';
      trackCtx.fill();
    }
    return;
  }

  // Fondo del asfalto
  trackCtx.save();
  trackCtx.beginPath();
  track.outer.forEach((p, i) => (i === 0 ? trackCtx.moveTo(p.x, p.y) : trackCtx.lineTo(p.x, p.y)));
  trackCtx.closePath();

  track.inner.forEach((p, i) => (i === 0 ? trackCtx.moveTo(p.x, p.y) : trackCtx.lineTo(p.x, p.y)));
  trackCtx.closePath();
  trackCtx.fillStyle = '#0f172a';
  trackCtx.fill('evenodd');

  // Línea central discontinua
  trackCtx.beginPath();
  trackCtx.setLineDash([8, 10]);
  track.center.forEach((p, i) => (i === 0 ? trackCtx.moveTo(p.x, p.y) : trackCtx.lineTo(p.x, p.y)));
  trackCtx.closePath();
  trackCtx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  trackCtx.lineWidth = 1.5;
  trackCtx.stroke();
  trackCtx.restore();

  // Muros iluminados
  const drawWallLoop = (pts) => {
    trackCtx.beginPath();
    pts.forEach((p, i) => (i === 0 ? trackCtx.moveTo(p.x, p.y) : trackCtx.lineTo(p.x, p.y)));
    trackCtx.closePath();
    trackCtx.strokeStyle = '#38bdf8';
    trackCtx.lineWidth = 2.2;
    trackCtx.stroke();
  };
  drawWallLoop(track.outer);
  drawWallLoop(track.inner);

  // Meta
  const startCp = track.checkpoints[0];
  trackCtx.beginPath();
  trackCtx.moveTo(startCp.a.x, startCp.a.y);
  trackCtx.lineTo(startCp.b.x, startCp.b.y);
  trackCtx.strokeStyle = '#10b981';
  trackCtx.lineWidth = 3;
  trackCtx.stroke();

  // Dibujar autos de la IA
  for (const c of cars) {
    if (c !== leader) c.draw(trackCtx, false);
  }
  if (leader) leader.draw(trackCtx, true);

  // Dibujar auto del humano encima
  if (humanCar) humanCar.draw(trackCtx, false);
}

function drawBrain(network) {
  const w = brainCanvas.width;
  const h = brainCanvas.height;
  brainCtx.clearRect(0, 0, w, h);
  if (!network) return;

  const levels = network.levels;
  const layerSizes = [levels[0].inputs.length, ...levels.map((l) => l.outputs.length)];
  const padX = 36;
  const padY = 26;
  const colStep = (w - padX * 2) / (layerSizes.length - 1);

  const coords = layerSizes.map((count, colIdx) => {
    const x = padX + colIdx * colStep;
    const span = h - padY * 2;
    return Array.from({ length: count }, (_, rowIdx) => ({
      x,
      y: count === 1 ? h / 2 : padY + (rowIdx / (count - 1)) * span
    }));
  });

  for (let l = 0; l < levels.length; l++) {
    const lvl = levels[l];
    for (let i = 0; i < lvl.inputs.length; i++) {
      for (let j = 0; j < lvl.outputs.length; j++) {
        const weight = lvl.weights[i][j];
        const alpha = Math.min(0.9, Math.abs(weight) * 0.75 + 0.08);
        brainCtx.beginPath();
        brainCtx.moveTo(coords[l][i].x, coords[l][i].y);
        brainCtx.lineTo(coords[l + 1][j].x, coords[l + 1][j].y);
        brainCtx.strokeStyle = weight >= 0
          ? `rgba(56, 189, 248, ${alpha})`
          : `rgba(244, 63, 94, ${alpha})`;
        brainCtx.lineWidth = 1.4;
        brainCtx.stroke();
      }
    }
  }

  const outLabels = ['↑', '←', '→', '■'];
  coords.forEach((col, colIdx) => {
    col.forEach((pt, rowIdx) => {
      const val = colIdx === 0
        ? levels[0].inputs[rowIdx]
        : levels[colIdx - 1].outputs[rowIdx];

      brainCtx.beginPath();
      brainCtx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
      brainCtx.fillStyle = '#060911';
      brainCtx.fill();

      brainCtx.beginPath();
      brainCtx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
      const act = Math.min(1, Math.abs(val));
      brainCtx.fillStyle = val >= 0
        ? `rgba(250, 204, 21, ${0.2 + act * 0.8})`
        : `rgba(244, 63, 94, ${0.2 + act * 0.8})`;
      brainCtx.fill();

      if (colIdx === coords.length - 1) {
        brainCtx.fillStyle = '#f8fafc';
        brainCtx.font = '700 10px "JetBrains Mono", monospace';
        brainCtx.textAlign = 'left';
        brainCtx.textBaseline = 'middle';
        brainCtx.fillText(outLabels[rowIdx], pt.x + 13, pt.y);
      }
    });
  });
}

function drawChart() {
  const w = chartCanvas.width;
  const h = chartCanvas.height;
  chartCtx.clearRect(0, 0, w, h);

  if (scoreHistory.length < 2) {
    chartCtx.fillStyle = '#64748b';
    chartCtx.font = '11px "JetBrains Mono", monospace';
    chartCtx.fillText('Esperando datos de generaciones...', 16, h / 2);
    return;
  }

  const maxVal = Math.max(100, ...scoreHistory);
  const pad = 16;

  chartCtx.beginPath();
  scoreHistory.forEach((val, idx) => {
    const x = pad + (idx / (scoreHistory.length - 1)) * (w - pad * 2);
    const y = h - pad - (val / maxVal) * (h - pad * 2);
    if (idx === 0) chartCtx.moveTo(x, y);
    else chartCtx.lineTo(x, y);
  });
  chartCtx.strokeStyle = '#10b981';
  chartCtx.lineWidth = 2.2;
  chartCtx.stroke();
}

// Clics para diseñar circuito propio
trackCanvas.addEventListener('click', (e) => {
  if (!isDrawingMode) return;
  const rect = trackCanvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  userDrawnPoints.push({ x, y });
  drawTrackAndCars(null);
});

btnDrawMode.addEventListener('click', () => {
  isDrawingMode = true;
  userDrawnPoints = [];
  trackCanvas.classList.add('drawing');
  drawBanner.classList.remove('hidden');
  statusMsg.textContent = 'Modo Diseño: haz clic para marcar curvas del circuito.';
  drawTrackAndCars(null);
});

btnFinishTrack.addEventListener('click', () => {
  if (userDrawnPoints.length < 5) {
    statusMsg.textContent = '⚠ Coloca al menos 5 puntos para armar una pista cerrada.';
    return;
  }

  try {
    const w = trackCanvas.parentElement.clientWidth;
    const h = trackCanvas.parentElement.clientHeight;
    track = buildCustomTrack(userDrawnPoints, w, h);

    isDrawingMode = false;
    trackCanvas.classList.remove('drawing');
    drawBanner.classList.add('hidden');

    // Activar opción custom en el selector
    const opt = trackSelect.querySelector('option[value="custom"]');
    opt.disabled = false;
    opt.selected = true;

    generation = 1;
    bestScoreAllTime = 0;
    bestBrainAllTime = null;
    scoreHistory.length = 0;
    spawnGeneration();
    drawChart();
    statusMsg.textContent = '¡Circuito personalizado creado! La IA comenzará a entrenar aquí.';
  } catch (err) {
    statusMsg.textContent = `⚠ ${err.message}`;
  }
});

btnCancelTrack.addEventListener('click', () => {
  isDrawingMode = false;
  trackCanvas.classList.remove('drawing');
  drawBanner.classList.add('hidden');
  resizeTrackCanvas();
  spawnGeneration(bestBrainAllTime);
  statusMsg.textContent = 'Diseño cancelado. Pista restaurada.';
});

btnHumanMode.addEventListener('click', () => {
  const current = btnHumanMode.getAttribute('aria-pressed') === 'true';
  const next = !current;
  btnHumanMode.setAttribute('aria-pressed', String(next));
  btnHumanMode.classList.toggle('human-on', next);
  btnHumanMode.textContent = next ? 'Conducir Tú: ON' : 'Conducir Tú: OFF';

  if (next) {
    humanCar = new EvoCar(track.spawn, null, true);
    statusMsg.textContent = '¡Control humano activado! Usa WASD o Flechas (R para reiniciar auto).';
  } else {
    humanCar = null;
  }
});

trackSelect.addEventListener('change', () => {
  if (trackSelect.value === 'custom') return;
  resizeTrackCanvas();
  generation = 1;
  bestScoreAllTime = 0;
  bestBrainAllTime = null;
  scoreHistory.length = 0;
  spawnGeneration();
  drawChart();
});

btnNextGen.addEventListener('click', evolveNextGeneration);

btnSaveBrain.addEventListener('click', () => {
  const leader = [...cars].sort((a, b) => b.score - a.score)[0];
  const brain = bestBrainAllTime || leader?.brain;
  if (!brain) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(brain.toJSON()));
  statusMsg.textContent = 'Mejor cerebro guardado en localStorage.';
});

btnLoadBrain.addEventListener('click', () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      statusMsg.textContent = 'No hay ningún cerebro guardado todavía.';
      return;
    }
    const brain = NeuralNetwork.fromJSON(JSON.parse(raw));
    bestBrainAllTime = brain.clone();
    spawnGeneration(brain);
    statusMsg.textContent = 'Cerebro campeón cargado en la generación actual.';
  } catch {
    statusMsg.textContent = 'Error cargando cerebro guardado.';
  }
});

btnReset.addEventListener('click', () => {
  generation = 1;
  bestScoreAllTime = 0;
  bestBrainAllTime = null;
  scoreHistory.length = 0;
  spawnGeneration();
  drawChart();
  statusMsg.textContent = 'Población reiniciada desde cero.';
});

window.addEventListener('resize', () => {
  resizeTrackCanvas();
  spawnGeneration(bestBrainAllTime);
});

// Arranque
resizeTrackCanvas();
spawnGeneration();
drawChart();

function loop() {
  if (isDrawingMode) {
    requestAnimationFrame(loop);
    return;
  }

  const steps = Number(speedSelect.value);
  let aliveCount = 0;

  for (let s = 0; s < steps; s++) {
    aliveCount = 0;
    for (const c of cars) {
      c.update(track);
      if (!c.damaged) aliveCount++;
    }
    if (humanCar) humanCar.update(track, humanInput);

    if (aliveCount === 0) {
      evolveNextGeneration();
      break;
    }
  }

  let leader = cars[0];
  let aliveNow = 0;
  for (const c of cars) {
    if (!c.damaged) aliveNow++;
    if (c.score > leader.score || (leader.damaged && !c.damaged && c.score >= leader.score * 0.8)) {
      leader = c;
    }
  }

  statAlive.textContent = `${aliveNow}/${POP_SIZE}`;
  statBest.textContent = String(Math.round(Math.max(bestScoreAllTime, leader.score)));
  statLaps.textContent = String(leader.laps);

  drawTrackAndCars(leader);
  drawBrain(leader.brain);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);