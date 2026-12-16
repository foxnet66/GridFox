import { mulberry32 } from "../../shared/grid.mjs";
import { getRadialRingCounts } from "../../shared/layouts.mjs";
import { clamp, clampDecimal } from "./numbers.mjs";

export function getMixedGeometry() {
  const pattern = [
    58, 48, 70, 52, 62, 50,
    54, 66, 48, 58, 56, 72,
    68, 54, 62, 50, 76, 58,
    52, 72, 50, 66, 58, 48,
    62, 56, 70, 54, 58, 50,
    48, 62, 52, 76, 58, 68,
  ];

  return pattern.map((fontSize) => ({
    fontSize,
    fontWeight: fontSize >= 60 ? 950 : 900,
  }));
}

export function getHexGeometry() {
  const rows = 6;
  const cols = 5;
  const radius = 8.9;
  const xStep = Math.sqrt(3) * radius;
  const yStep = 1.5 * radius;
  const rawCells = Array.from({ length: rows * cols }, (_, index) => {
    const row = Math.floor(index / cols);
    const col = index % cols;
    return {
      centerX: radius + col * xStep + (row % 2 === 1 ? xStep / 2 : 0),
      centerY: radius + row * yStep,
    };
  });
  const allPoints = rawCells.flatMap((cell) => getHexPoints(cell.centerX, cell.centerY, radius));
  const minX = Math.min(...allPoints.map((point) => point.x));
  const maxX = Math.max(...allPoints.map((point) => point.x));
  const minY = Math.min(...allPoints.map((point) => point.y));
  const maxY = Math.max(...allPoints.map((point) => point.y));
  const scale = Math.min(94 / (maxX - minX), 96 / (maxY - minY));
  const offsetX = (100 - (maxX - minX) * scale) / 2;
  const offsetY = (104 - (maxY - minY) * scale) / 2;

  return rawCells.map((cell) => {
    const points = getHexPoints(cell.centerX, cell.centerY, radius).map((point) => ({
      x: offsetX + (point.x - minX) * scale,
      y: offsetY + (point.y - minY) * scale,
    }));
    return {
      points: points.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`).join(" "),
      labelX: offsetX + (cell.centerX - minX) * scale,
      labelY: offsetY + (cell.centerY - minY) * scale + 0.45,
    };
  });
}

function getHexPoints(centerX, centerY, radius) {
  return Array.from({ length: 6 }, (_, index) => {
    const angle = (Math.PI / 180) * (60 * index - 90);
    return {
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
    };
  });
}

export function getMosaicGeometry(total = 30, cols = 5) {
  const rows = Math.ceil(total / cols);
  const jitter = [
    [0, 0],
    [-1.4, 1.2],
    [1.1, -0.8],
    [-0.8, 1.4],
    [1.2, -1.1],
    [0, 0],
    [0, 0],
    [1.5, -1.2],
    [-1.2, 1.3],
    [1.4, 0.9],
    [-1.1, -1.4],
    [0, 0],
    [0, 0],
    [-1.1, 1.5],
    [1.6, -1.1],
    [-1.5, 0.8],
    [1.1, 1.4],
    [0, 0],
    [0, 0],
    [1.3, 1.1],
    [-1.4, -1.3],
    [1.2, 1.5],
    [-1.6, -0.9],
    [0, 0],
    [0, 0],
    [-1.5, -1.1],
    [1.1, 1.4],
    [-1.2, -1.5],
    [1.5, 1.1],
    [0, 0],
    [0, 0],
    [1.2, -1.4],
    [-1.6, 1.1],
    [1.5, -0.8],
    [-1.1, 1.5],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ];

  const points = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: cols + 1 }, (_, col) => {
      const baseX = 2.5 + (95 / cols) * col;
      const baseY = 3.5 + (97 / rows) * row;
      const isEdge = row === 0 || row === rows || col === 0 || col === cols;
      const [dx, dy] = isEdge ? [0, 0] : jitter[row * (cols + 1) + col] ?? [0, 0];
      return { x: baseX + dx * 1.75, y: baseY + dy * 1.75 };
    }),
  );

  return Array.from({ length: rows * cols }, (_, index) => {
    const row = Math.floor(index / cols);
    const col = index % cols;
    const corners = [
      points[row][col],
      points[row][col + 1],
      points[row + 1][col + 1],
      points[row + 1][col],
    ];
    const labelX = corners.reduce((sum, point) => sum + point.x, 0) / corners.length;
    const labelY = corners.reduce((sum, point) => sum + point.y, 0) / corners.length + 0.55;
    return {
      points: corners.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`).join(" "),
      labelX,
      labelY,
    };
  });
}

export function getVoronoiGeometry(total, seed) {
  const sites = getVoronoiSites(total, seed);
  const boundary = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];

  return sites.map((site, siteIndex) => {
    const polygon = sites.reduce(
      (currentPolygon, otherSite, otherIndex) =>
        otherIndex === siteIndex || currentPolygon.length === 0
          ? currentPolygon
          : clipPolygonToVoronoiHalfPlane(currentPolygon, site, otherSite),
      boundary,
    );

    return {
      points: polygon.map((point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`).join(" "),
      labelX: site.x,
      labelY: site.y,
    };
  });
}

export function getPebbleGeometry(total, seed, elapsedMs = 0) {
  const sites = getPebbleSites(total, seed);
  const boundary = [
    { x: 1.5, y: 1.5 },
    { x: 98.5, y: 1.5 },
    { x: 98.5, y: 98.5 },
    { x: 1.5, y: 98.5 },
  ];

  return sites.map((site, siteIndex) => {
    const polygon = sites.reduce(
      (current, other, otherIndex) =>
        otherIndex === siteIndex || current.length === 0
          ? current
          : clipPolygonToVoronoiHalfPlane(current, site, other),
      boundary,
    );
    const center = polygon.reduce(
      (result, point) => ({ x: result.x + point.x / polygon.length, y: result.y + point.y / polygon.length }),
      { x: 0, y: 0 },
    );
    return {
      path: describeFluidPolygon(polygon, elapsedMs),
      labelX: center.x,
      labelY: center.y,
    };
  });
}

// Apply one continuous deformation to the entire tessellation. Shared edges use
// identical samples in either direction, so adjacent cells remain joined.
function describeFluidPolygon(polygon, elapsedMs) {
  const seconds = elapsedMs / 1000;
  const warp = ({ x, y }) => {
    const envelope = Math.sin(Math.PI * (x - 1.5) / 97) * Math.sin(Math.PI * (y - 1.5) / 97);
    return {
      x: x + 1.65 * envelope * Math.sin(seconds * 0.65 + y * 0.085),
      y: y + 1.65 * envelope * Math.sin(seconds * 0.53 + x * 0.085 + 1.2),
    };
  };
  return polygon.flatMap((point, index) => {
    const next = polygon[(index + 1) % polygon.length];
    return Array.from({ length: 12 }, (_, step) => {
      const t = step / 12;
      const moved = warp({ x: point.x + (next.x - point.x) * t, y: point.y + (next.y - point.y) * t });
      return `${index === 0 && step === 0 ? "M" : "L"} ${moved.x.toFixed(4)} ${moved.y.toFixed(4)}`;
    });
  }).join(" ") + " Z";
}

function getPebbleSites(total, seed) {
  const random = mulberry32(Math.trunc(seed) ^ 0x50454242);
  const columns = Math.round(Math.sqrt(total));
  const rows = Math.ceil(total / columns);
  const stepX = 98 / columns;
  const stepY = 98 / rows;
  return Array.from({ length: total }, (_, index) => {
    const row = Math.floor(index / columns);
    const col = index % columns;
    return {
      x: 1 + stepX * (col + 0.5) + (random() - 0.5) * stepX * 0.32,
      y: 1 + stepY * (row + 0.5) + (random() - 0.5) * stepY * 0.32,
    };
  });
}

function describeRoundedPolygon(points, radius) {
  const rounded = points.map((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length];
    const next = points[(index + 1) % points.length];
    const beforeDistance = Math.hypot(point.x - previous.x, point.y - previous.y);
    const afterDistance = Math.hypot(next.x - point.x, next.y - point.y);
    const beforeOffset = Math.min(radius, beforeDistance * 0.24);
    const afterOffset = Math.min(radius, afterDistance * 0.24);
    return {
      point,
      before: {
        x: point.x + ((previous.x - point.x) / beforeDistance) * beforeOffset,
        y: point.y + ((previous.y - point.y) / beforeDistance) * beforeOffset,
      },
      after: {
        x: point.x + ((next.x - point.x) / afterDistance) * afterOffset,
        y: point.y + ((next.y - point.y) / afterDistance) * afterOffset,
      },
    };
  });
  return `${rounded
    .map(
      (corner, index) =>
        `${index === 0 ? `M ${corner.before.x.toFixed(3)} ${corner.before.y.toFixed(3)}` : `L ${corner.before.x.toFixed(3)} ${corner.before.y.toFixed(3)}`} Q ${corner.point.x.toFixed(3)} ${corner.point.y.toFixed(3)} ${corner.after.x.toFixed(3)} ${corner.after.y.toFixed(3)}`,
    )
    .join(" ")} Z`;
}

function getVoronoiSites(total, seed) {
  const random = mulberry32(Math.trunc(seed) ^ 0x564f524f);
  const ringCounts = total === 36 ? [1, 7, 11, 17] : getRadialRingCounts(total);
  const radii = ringCounts.length === 4 ? [0, 14, 27, 40] : ringCounts.map((_, index) => 8 + index * 16);

  return ringCounts
    .flatMap((count, ringIndex) => {
      if (ringIndex === 0 && count === 1) {
        return [{ x: 50 + (random() - 0.5) * 3, y: 50 + (random() - 0.5) * 3 }];
      }

      const angleStep = (Math.PI * 2) / count;
      const ringOffset = random() * angleStep;
      const radiusJitter = ringIndex === ringCounts.length - 1 ? 2.1 : 3.2;
      return Array.from({ length: count }, (_, index) => {
        const angleJitter = (random() - 0.5) * angleStep * 0.42;
        const angle = ringOffset + index * angleStep + angleJitter;
        const radius = radii[ringIndex] + (random() - 0.5) * radiusJitter * 2;
        return {
          x: 50 + Math.cos(angle) * radius,
          y: 50 + Math.sin(angle) * radius,
        };
      });
    })
    .slice(0, total);
}

function clipPolygonToVoronoiHalfPlane(polygon, site, otherSite) {
  const normalX = otherSite.x - site.x;
  const normalY = otherSite.y - site.y;
  const threshold =
    (otherSite.x * otherSite.x + otherSite.y * otherSite.y - site.x * site.x - site.y * site.y) / 2;
  const signedDistance = (point) => normalX * point.x + normalY * point.y - threshold;
  const clipped = [];

  for (let index = 0; index < polygon.length; index += 1) {
    const start = polygon[index];
    const end = polygon[(index + 1) % polygon.length];
    const startDistance = signedDistance(start);
    const endDistance = signedDistance(end);
    const startInside = startDistance <= 0.000001;
    const endInside = endDistance <= 0.000001;

    if (startInside && endInside) {
      clipped.push(end);
      continue;
    }

    if (startInside !== endInside) {
      const denominator = startDistance - endDistance;
      const ratio = Math.abs(denominator) < 0.000001 ? 0 : startDistance / denominator;
      clipped.push({
        x: start.x + (end.x - start.x) * ratio,
        y: start.y + (end.y - start.y) * ratio,
      });
    }

    if (!startInside && endInside) clipped.push(end);
  }

  return clipped;
}

export function getBubbleGeometry(elapsedMs = 0, total = 25) {
  const t = elapsedMs / 1000;
  const columns = Math.ceil(Math.sqrt(total));
  const radius = 7;
  const points = Array.from({ length: total }, (_, i) => ({
    x: 10 + (i % columns) * 20 + Math.sin(t * (0.26 + i % 3 * .025) + i * 1.7) * 3,
    y: 10 + Math.floor(i / columns) * 20 + Math.cos(t * (0.24 + i % 4 * .018) + i * 1.3) * 3,
    radius,
  }));
  // Continuous, deterministic separation preserves smooth movement across captures.
  for (let pass = 0; pass < 16; pass++) {
    for (let i = 0; i < total; i++) for (let j = 0; j < i; j++) {
      const dx = points[i].x - points[j].x, dy = points[i].y - points[j].y;
      const distance = Math.hypot(dx, dy);
      const spacing = radius * 2 + 2;
      if (distance < spacing && distance > 0) {
        const push = (spacing - distance) / 2;
        points[i].x += dx / distance * push; points[i].y += dy / distance * push;
        points[j].x -= dx / distance * push; points[j].y -= dy / distance * push;
      }
    }
    for (const p of points) { p.x = clampDecimal(p.x, 7.5, 92.5); p.y = clampDecimal(p.y, 7.5, 92.5); }
  }
  return points;
}

export function getFloatGeometry(elapsedMs = 0) {
  const positions = [
    [15, 12],
    [22, 20],
    [31, 16],
    [39, 20],
    [53, 12],
    [63, 9],
    [85, 13],
    [92, 9],
    [18, 29],
    [27, 31],
    [36, 28],
    [48, 34],
    [59, 31],
    [72, 28],
    [84, 30],
    [10, 44],
    [24, 42],
    [36, 39],
    [54, 45],
    [67, 41],
    [81, 43],
    [92, 41],
    [15, 55],
    [28, 54],
    [42, 51],
    [57, 56],
    [73, 54],
    [88, 55],
    [9, 63],
    [20, 63],
    [34, 64],
    [49, 63],
    [63, 62],
    [77, 63],
    [89, 64],
    [95, 34],
  ];
  const time = elapsedMs / 1000;

  return positions.map(([baseX, baseY], index) => {
    const amplitudeX = 0.42 + (index % 5) * 0.08;
    const amplitudeY = 0.34 + (index % 4) * 0.07;
    const speed = 0.82 + (index % 6) * 0.06;
    const phase = index * 0.71;
    const x = 50 + (baseX - 50) * 0.9;
    const y = 43 + (baseY - 36) * 1.14;
    return {
      x: x + Math.sin(time * speed + phase) * amplitudeX,
      y: y + Math.cos(time * (speed * 0.9) + phase) * amplitudeY,
      radius: 4.15,
    };
  });
}

export function getSpiralGeometry(total = 36, seed = 0) {
  const innerRadius = total <= 25 ? 12 : 8;
  const outerRadius = 45.8;
  const radiusStep = total > 1 ? (outerRadius - innerRadius) / (total - 1) : 0;
  const cellRadius = total <= 25 ? 4.75 : 3.95;
  const angleStep = 0.82;
  const isOrganic = total <= 25;
  const random = mulberry32(Math.trunc(seed) ^ 0x53504952);
  const geometry = [];

  for (let index = 0; index < total; index += 1) {
    const angleJitter = isOrganic ? Math.sin(index * 1.37) * 0.05 + (random() - 0.5) * 0.08 : 0;
    const radialJitter = isOrganic
      ? Math.sin(index * 2.03) * 0.4 + (random() - 0.5) * 0.5
      : Math.sin(index * 1.7) * 0.55;
    const baseAngle = -Math.PI / 2 + index * angleStep + angleJitter;
    const baseRadius = innerRadius + index * radiusStep + radialJitter;
    let point;

    for (let attempt = 0; attempt < 80; attempt += 1) {
      const direction = attempt % 2 === 0 ? 1 : -1;
      const angleOffset = attempt === 0 ? 0 : direction * Math.ceil(attempt / 2) * 0.035;
      const adjustedRadius = isOrganic ? clamp(baseRadius + attempt * 0.035, 10, 45.5) : baseRadius;
      const angle = baseAngle + angleOffset;
      const candidate = {
        x: 50 + Math.cos(angle) * adjustedRadius,
        y: 50 + Math.sin(angle) * adjustedRadius,
        radius: cellRadius,
      };
      const hasClearance =
        !isOrganic ||
        geometry.every(
          (existing) => Math.hypot(existing.x - candidate.x, existing.y - candidate.y) >= cellRadius * 2 + 0.7,
        );
      point = candidate;
      if (hasClearance) break;
    }

    geometry.push(point);
  }

  return geometry;
}

export function rotateSpiralGeometry(geometry, degrees) {
  if (!degrees) return geometry;
  const radians = (degrees * Math.PI) / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  return geometry.map((point) => {
    const offsetX = point.x - 50;
    const offsetY = point.y - 50;
    return {
      ...point,
      x: 50 + offsetX * cosine - offsetY * sine,
      y: 50 + offsetX * sine + offsetY * cosine,
    };
  });
}

export function describeSpiralGuide(geometry = getSpiralGeometry(), smooth = false) {
  if (!smooth) {
    return geometry
      .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(3)} ${point.y.toFixed(3)}`)
      .join(" ");
  }

  return geometry.slice(0, -1).reduce((path, point, index) => {
    const previous = geometry[Math.max(0, index - 1)];
    const next = geometry[index + 1];
    const following = geometry[Math.min(geometry.length - 1, index + 2)];
    const control1X = point.x + (next.x - previous.x) / 6;
    const control1Y = point.y + (next.y - previous.y) / 6;
    const control2X = next.x - (following.x - point.x) / 6;
    const control2Y = next.y - (following.y - point.y) / 6;
    return `${path} C ${control1X.toFixed(3)} ${control1Y.toFixed(3)} ${control2X.toFixed(
      3,
    )} ${control2Y.toFixed(3)} ${next.x.toFixed(3)} ${next.y.toFixed(3)}`;
  }, `M ${geometry[0].x.toFixed(3)} ${geometry[0].y.toFixed(3)}`);
}

export function getWaveGeometry(total = 36) {
  const side = Math.sqrt(total);
  const columns = Array.from({ length: side }, (_, index) => 10 + index * 80 / (side - 1));
  const rows = Array.from({ length: side }, (_, index) => 14 + index * 70 / (side - 1));
  return rows.flatMap((baseY, row) =>
    columns.map((x, col) => ({
      x,
      y: baseY + Math.sin((col / (columns.length - 1)) * Math.PI * 2 + row * 0.72) * 3.8,
      radius: Math.min(5, 24.3 / side),
      row,
    })),
  );
}

export function describeWaveGuides(total = 36) {
  const geometry = getWaveGeometry(total);
  return Array.from({ length: Math.sqrt(total) }, (_, row) =>
    geometry
      .filter((point) => point.row === row)
      .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(3)} ${point.y.toFixed(3)}`)
      .join(" "),
  );
}

export function getDualGeometry() {
  const cellWidth = 14;
  const cellHeight = 14.67;
  const top = 6;
  const leftX = 4;
  const rightX = 54;
  const buildZone = (zone, offsetX, colOffset) =>
    Array.from({ length: 18 }, (_, index) => {
      const row = Math.floor(index / 3);
      const col = index % 3;
      const x = offsetX + col * cellWidth;
      const y = top + row * cellHeight;
      return {
        row,
        col: col + colOffset,
        x,
        y,
        width: cellWidth,
        height: cellHeight,
        labelX: x + cellWidth / 2,
        labelY: y + cellHeight / 2 + 0.4,
        zone,
      };
    });

  return [...buildZone("left", leftX, 0), ...buildZone("right", rightX, 3)];
}

export function getBreatheGeometry(elapsedMs = 0) {
  const left = 4;
  const top = 6;
  const cellWidth = 92 / 6;
  const cellHeight = 88 / 6;
  const time = elapsedMs / 1000;

  return Array.from({ length: 36 }, (_, index) => {
    const row = Math.floor(index / 6);
    const col = index % 6;
    const speed = 1.75 + (index % 5) * 0.12;
    const phase = index * 0.56;
    const pulse = 1 + Math.sin(time * speed + phase) * 0.1;
    return {
      x: left + cellWidth * (col + 0.5),
      y: top + cellHeight * (row + 0.5),
      radius: 4.35 * pulse,
    };
  });
}

export function getStarGeometry(total = 36) {
  const armCount = total <= 25 ? 5 : 6;
  const stepsPerArm = Math.ceil(total / armCount);
  const radii = stepsPerArm === 5 ? [11, 19, 27, 35, 42] : [10, 17, 24, 31, 38, 42];
  const angleStep = stepsPerArm === 5 ? 16 : 13.5;
  return Array.from({ length: total }, (_, index) => {
    const arm = Math.floor(index / stepsPerArm);
    const step = index % stepsPerArm;
    const angle = ((arm * (360 / armCount) - 96 + step * angleStep + Math.sin(arm * 1.7) * 5) * Math.PI) / 180;
    const radius = radii[step];
    return {
      x: 50 + Math.cos(angle) * radius,
      y: 50 + Math.sin(angle) * radius,
      radius: 3.35,
    };
  });
}

export function describeStarPaths(total = 36) {
  const armCount = total <= 25 ? 5 : 6;
  const stepsPerArm = Math.ceil(total / armCount);
  const radii = stepsPerArm === 5 ? [10, 19, 27, 35, 43] : [9, 17, 24, 31, 38, 43];
  const angleStep = stepsPerArm === 5 ? 16 : 13.5;
  return Array.from({ length: armCount }, (_, arm) =>
    radii
      .map((radius, step) => {
        const angle = ((arm * (360 / armCount) - 96 + step * angleStep + Math.sin(arm * 1.7) * 5) * Math.PI) / 180;
        const x = 50 + Math.cos(angle) * radius;
        const y = 50 + Math.sin(angle) * radius;
        return `${step === 0 ? "M" : "L"} ${x.toFixed(3)} ${y.toFixed(3)}`;
      })
      .join(" "),
  );
}

export function describeStarGuides() {
  return [
    { rx: 19, ry: 12, rotate: -18 },
    { rx: 32, ry: 22, rotate: 24 },
    { rx: 43, ry: 32, rotate: -28 },
  ];
}
