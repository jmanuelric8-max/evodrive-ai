/**
 * EvoDrive AI — Generador de circuitos cerrados, paredes y checkpoints
 */

const TRACK_BLUEPRINTS = {
  oval: {
    halfWidth: 52,
    points: [
      [0.2, 0.24], [0.5, 0.2], [0.8, 0.24],
      [0.88, 0.5], [0.8, 0.76], [0.5, 0.8],
      [0.2, 0.76], [0.12, 0.5]
    ]
  },
  technical: {
    halfWidth: 42,
    points: [
      [0.16, 0.22], [0.42, 0.16], [0.55, 0.36],
      [0.72, 0.18], [0.87, 0.32], [0.84, 0.65],
      [0.64, 0.84], [0.46, 0.64], [0.28, 0.82],
      [0.12, 0.62]
    ]
  },
  gp: {
    halfWidth: 40,
    points: [
      [0.15, 0.2], [0.52, 0.16], [0.84, 0.22],
      [0.88, 0.44], [0.66, 0.46], [0.66, 0.64],
      [0.86, 0.72], [0.76, 0.88], [0.42, 0.84],
      [0.34, 0.56], [0.14, 0.72], [0.1, 0.42]
    ]
  }
};

function smoothClosedLoop(points, subdivisions = 4) {
  const n = points.length;
  const result = [];

  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];

    for (let s = 0; s < subdivisions; s++) {
      const t = s / subdivisions;
      const t2 = t * t;
      const t3 = t2 * t;

      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);

      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);

      result.push({ x, y });
    }
  }
  return result;
}

function assembleTrackFromCenter(center, hw) {
  const outer = [];
  const inner = [];
  const checkpoints = [];
  const n = center.length;

  for (let i = 0; i < n; i++) {
    const prev = center[(i - 1 + n) % n];
    const next = center[(i + 1) % n];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    const pOut = { x: center[i].x + nx * hw, y: center[i].y + ny * hw };
    const pIn = { x: center[i].x - nx * hw, y: center[i].y - ny * hw };
    outer.push(pOut);
    inner.push(pIn);
    checkpoints.push({
      a: pIn,
      b: pOut,
      cx: center[i].x,
      cy: center[i].y
    });
  }

  const walls = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    walls.push({ a: outer[i], b: outer[j] });
    walls.push({ a: inner[i], b: inner[j] });
  }

  const spawnAngle = Math.atan2(center[1].y - center[0].y, center[1].x - center[0].x);

  return {
    center,
    outer,
    inner,
    walls,
    checkpoints,
    spawn: { x: center[0].x, y: center[0].y, angle: spawnAngle }
  };
}

export function buildTrack(presetKey, width, height) {
  const blueprint = TRACK_BLUEPRINTS[presetKey] || TRACK_BLUEPRINTS.technical;
  const scaled = blueprint.points.map(([nx, ny]) => [nx * width, ny * height]);
  const center = smoothClosedLoop(scaled, 4);
  const scaleFactor = Math.min(width / 820, height / 500);
  const hw = Math.max(26, blueprint.halfWidth * scaleFactor);

  return assembleTrackFromCenter(center, hw);
}

export function buildCustomTrack(rawPoints, width, height) {
  if (rawPoints.length < 4) {
    throw new Error('Coloca al menos 4 puntos para cerrar un circuito.');
  }
  const pts = rawPoints.map((p) => [p.x, p.y]);
  const center = smoothClosedLoop(pts, 5);
  const hw = Math.max(28, Math.min(width, height) * 0.055);

  return assembleTrackFromCenter(center, hw);
}

export function intersectSegments(ax, ay, bx, by, cx, cy, dx, dy) {
  const tTop = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
  const uTop = (cy - ay) * (ax - bx) - (cx - ax) * (ay - by);
  const bottom = (dy - cy) * (bx - ax) - (dx - cx) * (by - ay);

  if (Math.abs(bottom) < 1e-9) return null;
  const t = tTop / bottom;
  const u = uTop / bottom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return {
      x: ax + t * (bx - ax),
      y: ay + t * (by - ay),
      offset: t
    };
  }
  return null;
}