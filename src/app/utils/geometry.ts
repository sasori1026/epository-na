export interface Point2D {
  x: number;
  y: number;
}

export interface Segment2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function rectToPolygon(x1: number, y1: number, x2: number, y2: number): Point2D[] {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  return [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ];
}

export function pointsToSvgAttr(pts: readonly Point2D[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

/** Shoelace formula for simple polygon area (px²). */
export function polygonAreaPx(pts: readonly Point2D[]): number {
  const n = pts.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

/** Closed perimeter length (px). */
export function polygonPerimeterPx(pts: readonly Point2D[]): number {
  const n = pts.length;
  if (n < 2) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    sum += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return sum;
}

export function polygonBounds(pts: readonly Point2D[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  if (pts.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

/** Area-weighted centroid (falls back to vertex average if degenerate). */
export function polygonCentroid(pts: readonly Point2D[]): Point2D {
  const n = pts.length;
  if (n === 0) return { x: 0, y: 0 };
  if (n < 3) {
    const sx = pts.reduce((a, p) => a + p.x, 0);
    const sy = pts.reduce((a, p) => a + p.y, 0);
    return { x: sx / n, y: sy / n };
  }
  let signed2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const cross = a.x * b.y - b.x * a.y;
    signed2 += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(signed2) < 1e-6) {
    const sx = pts.reduce((a, p) => a + p.x, 0);
    const sy = pts.reduce((a, p) => a + p.y, 0);
    return { x: sx / n, y: sy / n };
  }
  const f = 1 / (3 * signed2);
  return { x: cx * f, y: cy * f };
}

/** Ray-casting point-in-polygon check. */
export function pointInPolygon(px: number, py: number, pts: readonly Point2D[]): boolean {
  const n = pts.length;
  if (n < 3) return false;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Returns parameter t along segment A (a1->a2) if it intersects segment B (b1->b2). */
function segmentIntersectionT(
  a1x: number,
  a1y: number,
  a2x: number,
  a2y: number,
  b1x: number,
  b1y: number,
  b2x: number,
  b2y: number,
): number | null {
  const rX = a2x - a1x;
  const rY = a2y - a1y;
  const sX = b2x - b1x;
  const sY = b2y - b1y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-9) return null;
  const qpx = b1x - a1x;
  const qpy = b1y - a1y;
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;
  if (t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
    return Math.max(0, Math.min(1, t));
  }
  return null;
}

/**
 * Checks whether an axis-aligned rectangle overlaps a polygon.
 * `insetPx` shrinks the rectangle slightly so elements placed flush against a void border are allowed.
 */
export function rectOverlapsPolygon(
  left: number,
  top: number,
  right: number,
  bottom: number,
  poly: readonly Point2D[],
  insetPx = 0,
): boolean {
  if (poly.length < 3) return false;
  const w = right - left;
  const h = bottom - top;
  const ix = Math.min(Math.max(0, insetPx), Math.max(0, w * 0.45));
  const iy = Math.min(Math.max(0, insetPx), Math.max(0, h * 0.45));
  const l = left + ix;
  const r = right - ix;
  const t = top + iy;
  const b = bottom - iy;

  const pb = polygonBounds(poly);
  if (r < pb.minX || l > pb.maxX || b < pb.minY || t > pb.maxY) return false;

  const corners: Point2D[] = [
    { x: l, y: t },
    { x: r, y: t },
    { x: r, y: b },
    { x: l, y: b },
  ];
  const cx = (l + r) * 0.5;
  const cy = (t + b) * 0.5;

  if (pointInPolygon(cx, cy, poly)) return true;
  for (const c of corners) {
    if (pointInPolygon(c.x, c.y, poly)) return true;
  }
  for (const p of poly) {
    if (p.x > l && p.x < r && p.y > t && p.y < b) return true;
  }
  for (let i = 0; i < 4; i++) {
    const a1 = corners[i];
    const a2 = corners[(i + 1) % 4];
    for (let j = 0; j < poly.length; j++) {
      const b1 = poly[j];
      const b2 = poly[(j + 1) % poly.length];
      if (segmentIntersectionT(a1.x, a1.y, a2.x, a2.y, b1.x, b1.y, b2.x, b2.y) !== null) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Splits a segment (x1,y1)->(x2,y2) around a list of void polygons, returning only
 * the sub-segments lying outside all voids with length >= minLenPx.
 */
export function clipSegmentOutsidePolygons(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  voids: readonly (readonly Point2D[])[],
  minLenPx = 6,
): Segment2D[] {
  const totalLen = Math.hypot(x2 - x1, y2 - y1);
  if (totalLen < minLenPx) return [];
  if (voids.length === 0) return [{ x1, y1, x2, y2 }];

  const ts: number[] = [0, 1];
  for (const poly of voids) {
    const n = poly.length;
    if (n < 3) continue;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const t = segmentIntersectionT(x1, y1, x2, y2, a.x, a.y, b.x, b.y);
      if (t !== null) ts.push(t);
    }
  }

  ts.sort((a, b) => a - b);
  const unique: number[] = [];
  for (const t of ts) {
    if (unique.length === 0 || t - unique[unique.length - 1] > 1e-5) {
      unique.push(t);
    }
  }

  const out: Segment2D[] = [];
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (let i = 0; i < unique.length - 1; i++) {
    const t0 = unique[i];
    const t1 = unique[i + 1];
    if ((t1 - t0) * totalLen < minLenPx) continue;
    const tm = (t0 + t1) * 0.5;
    const mx = x1 + dx * tm;
    const my = y1 + dy * tm;
    let insideVoid = false;
    for (const poly of voids) {
      if (pointInPolygon(mx, my, poly)) {
        insideVoid = true;
        break;
      }
    }
    if (!insideVoid) {
      out.push({
        x1: x1 + dx * t0,
        y1: y1 + dy * t0,
        x2: x1 + dx * t1,
        y2: y1 + dy * t1,
      });
    }
  }
  return out;
}

/** Returns exact length (px) of segment (x1,y1)->(x2,y2) lying inside a polygon. */
export function segmentLengthInsidePolygon(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  poly: readonly Point2D[],
): number {
  const total = Math.hypot(x2 - x1, y2 - y1);
  if (total < 1e-4 || poly.length < 3) return 0;
  const outside = clipSegmentOutsidePolygons(x1, y1, x2, y2, [poly], 0.05);
  let outLen = 0;
  for (const s of outside) {
    outLen += Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
  }
  return Math.max(0, total - outLen);
}

/**
 * Clips any simple polygon (convex or concave) against an axis-aligned rectangle
 * using Sutherland-Hodgman half-plane clipping (valid because the clip window is convex).
 */
export function clipPolygonToRect(
  poly: readonly Point2D[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): Point2D[] {
  if (poly.length < 3) return [];

  const clipEdge = (
    input: readonly Point2D[],
    inside: (p: Point2D) => boolean,
    intersect: (a: Point2D, b: Point2D) => Point2D,
  ): Point2D[] => {
    const out: Point2D[] = [];
    const n = input.length;
    if (n === 0) return out;
    let prev = input[n - 1];
    let prevIn = inside(prev);
    for (let i = 0; i < n; i++) {
      const curr = input[i];
      const currIn = inside(curr);
      if (currIn) {
        if (!prevIn) out.push(intersect(prev, curr));
        out.push(curr);
      } else if (prevIn) {
        out.push(intersect(prev, curr));
      }
      prev = curr;
      prevIn = currIn;
    }
    return out;
  };

  let pts: Point2D[] = [...poly];
  pts = clipEdge(
    pts,
    (p) => p.x >= minX,
    (a, b) => {
      const t = (minX - a.x) / (b.x - a.x || 1e-12);
      return { x: minX, y: a.y + t * (b.y - a.y) };
    },
  );
  if (pts.length < 3) return [];
  pts = clipEdge(
    pts,
    (p) => p.x <= maxX,
    (a, b) => {
      const t = (maxX - a.x) / (b.x - a.x || 1e-12);
      return { x: maxX, y: a.y + t * (b.y - a.y) };
    },
  );
  if (pts.length < 3) return [];
  pts = clipEdge(
    pts,
    (p) => p.y >= minY,
    (a, b) => {
      const t = (minY - a.y) / (b.y - a.y || 1e-12);
      return { x: a.x + t * (b.x - a.x), y: minY };
    },
  );
  if (pts.length < 3) return [];
  pts = clipEdge(
    pts,
    (p) => p.y <= maxY,
    (a, b) => {
      const t = (maxY - a.y) / (b.y - a.y || 1e-12);
      return { x: a.x + t * (b.x - a.x), y: maxY };
    },
  );
  return pts;
}

export interface SheetGridCell {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  status: 'full' | 'cut';
  usablePct: number;
  usedWM: number;
  usedHM: number;
  usableAreaM2: number;
  clipCenterX: number;
  clipCenterY: number;
}

export interface SheetGridResult {
  cells: SheetGridCell[];
  fullCount: number;
  cutCount: number;
  purchaseCount: number;
  cutUsableAreaM2: number;
  usableTotalAreaM2: number;
  wastePct: number;
}

/**
 * Generates sheet grid cells covering a zone polygon minus voids, classifying
 * each sheet as 'full' or 'cut' using exact polygon-to-rect clipped area.
 */
export function computeZoneSheetGrid(
  zonePoly: readonly Point2D[],
  voidPolys: readonly (readonly Point2D[])[],
  ppm: number,
  shortM: number,
  longM: number,
  orientation: 'horizontal' | 'vertical',
  staggered: boolean,
  offsetXM: number,
  offsetYM: number,
  reuseCutoffs: boolean,
  includeCells = true,
): SheetGridResult {
  const empty: SheetGridResult = {
    cells: [],
    fullCount: 0,
    cutCount: 0,
    purchaseCount: 0,
    cutUsableAreaM2: 0,
    usableTotalAreaM2: 0,
    wastePct: 0,
  };
  if (zonePoly.length < 3 || ppm <= 0 || shortM <= 0.05 || longM <= 0.05) return empty;

  const cellWM = orientation === 'horizontal' ? Math.max(shortM, longM) : Math.min(shortM, longM);
  const cellHM = orientation === 'horizontal' ? Math.min(shortM, longM) : Math.max(shortM, longM);
  const cellW = cellWM * ppm;
  const cellH = cellHM * ppm;
  if (cellW < 2 || cellH < 2) return empty;

  const b = polygonBounds(zonePoly);
  const spanW = b.maxX - b.minX;
  const spanH = b.maxY - b.minY;
  // Guard against extreme cell counts (e.g. uncalibrated tiny scale)
  const estCols = Math.ceil(spanW / cellW) + 2;
  const estRows = Math.ceil(spanH / cellH) + 2;
  if (estCols * estRows > 1600) return empty;

  const modPos = (v: number, m: number) => ((v % m) + m) % m;
  const ox = modPos(offsetXM * ppm, cellW);
  const oy = modPos(offsetYM * ppm, cellH);

  const startY = b.minY - (oy > 0 ? cellH - oy : 0);
  const ppm2 = ppm * ppm;
  const rectAreaPx = cellW * cellH;
  const sheetAreaM2 = cellWM * cellHM;

  const activeVoids = voidPolys
    .filter((vp) => vp.length >= 3)
    .map((vp) => ({ poly: vp, bounds: polygonBounds(vp) }))
    .filter(
      (v) =>
        v.bounds.maxX > b.minX &&
        v.bounds.minX < b.maxX &&
        v.bounds.maxY > b.minY &&
        v.bounds.minY < b.maxY,
    );

  const cells: SheetGridCell[] = [];
  let fullCount = 0;
  let cutCount = 0;
  let cutUsableAreaPx = 0;
  let usableTotalAreaPx = 0;

  let rowIdx = 0;
  for (let y = startY; y < b.maxY - 0.1; y += cellH, rowIdx++) {
    const rowShift = staggered && rowIdx % 2 === 1 ? cellW * 0.5 : 0;
    const effOx = modPos(ox + rowShift, cellW);
    const startX = b.minX - (effOx > 0 ? cellW - effOx : 0);
    const y2 = y + cellH;

    let colIdx = 0;
    for (let x = startX; x < b.maxX - 0.1; x += cellW, colIdx++) {
      const x2 = x + cellW;
      const clippedZone = clipPolygonToRect(zonePoly, x, y, x2, y2);
      if (clippedZone.length < 3) continue;
      let areaPx = polygonAreaPx(clippedZone);
      if (areaPx < rectAreaPx * 0.015) continue;

      for (const v of activeVoids) {
        if (x2 <= v.bounds.minX || x >= v.bounds.maxX || y2 <= v.bounds.minY || y >= v.bounds.maxY) {
          continue;
        }
        const clippedVoid = clipPolygonToRect(v.poly, x, y, x2, y2);
        if (clippedVoid.length >= 3) {
          areaPx -= polygonAreaPx(clippedVoid);
        }
      }
      if (areaPx < rectAreaPx * 0.015) continue;

      const frac = Math.min(1, areaPx / rectAreaPx);
      usableTotalAreaPx += areaPx;
      const isFull = frac >= 0.985;
      if (isFull) {
        fullCount++;
      } else {
        cutCount++;
        cutUsableAreaPx += areaPx;
      }

      if (includeCells) {
        const cb = polygonBounds(clippedZone);
        const cc = polygonCentroid(clippedZone);
        const rawW = Math.max(0.05, Math.min(cellWM, (cb.maxX - cb.minX) / ppm));
        const rawH = Math.max(0.05, Math.min(cellHM, (cb.maxY - cb.minY) / ppm));
        cells.push({
          key: `${rowIdx}_${colIdx}`,
          x,
          y,
          w: cellW,
          h: cellH,
          status: isFull ? 'full' : 'cut',
          usablePct: isFull ? 100 : Math.max(1, Math.min(99, Math.round(frac * 100))),
          usedWM: isFull ? cellWM : Number(rawW.toFixed(2)),
          usedHM: isFull ? cellHM : Number(rawH.toFixed(2)),
          usableAreaM2: Number((areaPx / ppm2).toFixed(3)),
          clipCenterX: isFull ? x + cellW * 0.5 : cc.x,
          clipCenterY: isFull ? y + cellH * 0.5 : cc.y,
        });
      }
    }
  }

  const usableTotalAreaM2 = usableTotalAreaPx / ppm2;
  const cutUsableAreaM2 = cutUsableAreaPx / ppm2;

  let purchaseCount = fullCount + cutCount;
  if (reuseCutoffs) {
    // 85% realistic cutoff recovery factor (kerf + irregular scrap allowance)
    const cutEquiv =
      cutUsableAreaM2 > 0 ? Math.min(cutCount, Math.ceil(cutUsableAreaM2 / (sheetAreaM2 * 0.85))) : 0;
    purchaseCount = Math.max(Math.ceil(usableTotalAreaM2 / sheetAreaM2), fullCount + cutEquiv);
  }

  const wastePct =
    usableTotalAreaM2 > 0
      ? Math.max(0, ((purchaseCount * sheetAreaM2 - usableTotalAreaM2) / usableTotalAreaM2) * 100)
      : 0;

  return {
    cells,
    fullCount,
    cutCount,
    purchaseCount,
    cutUsableAreaM2,
    usableTotalAreaM2,
    wastePct,
  };
}

/**
 * Searches orientations, bond pattern (aligned vs 50% staggered) and fractional origin shifts
 * to minimize commercial sheets purchased and number of field cuts.
 */
export function optimizeZoneSheetParams(
  zonePoly: readonly Point2D[],
  voidPolys: readonly (readonly Point2D[])[],
  ppm: number,
  shortM: number,
  longM: number,
  reuseCutoffs: boolean,
): {
  orientation: 'horizontal' | 'vertical';
  staggered: boolean;
  offsetXM: number;
  offsetYM: number;
  result: SheetGridResult;
} {
  const orientations: ('horizontal' | 'vertical')[] = ['horizontal', 'vertical'];
  const patterns = [false, true];
  const fracs = [0, 0.25, 0.5, 0.75];

  let bestOrientation: 'horizontal' | 'vertical' = 'horizontal';
  let bestStaggered = false;
  let bestOffsetXM = 0;
  let bestOffsetYM = 0;
  let bestResult: SheetGridResult | null = null;

  for (const orientation of orientations) {
    const cellWM = orientation === 'horizontal' ? Math.max(shortM, longM) : Math.min(shortM, longM);
    const cellHM = orientation === 'horizontal' ? Math.min(shortM, longM) : Math.max(shortM, longM);
    for (const staggered of patterns) {
      for (const fx of fracs) {
        const ox = Number((fx * cellWM).toFixed(3));
        for (const fy of fracs) {
          const oy = Number((fy * cellHM).toFixed(3));
          const res = computeZoneSheetGrid(
            zonePoly,
            voidPolys,
            ppm,
            shortM,
            longM,
            orientation,
            staggered,
            ox,
            oy,
            reuseCutoffs,
            false,
          );
          if (res.usableTotalAreaM2 <= 0) continue;
          const isBetter =
            !bestResult ||
            res.purchaseCount < bestResult.purchaseCount ||
            (res.purchaseCount === bestResult.purchaseCount && res.cutCount < bestResult.cutCount) ||
            (res.purchaseCount === bestResult.purchaseCount &&
              res.cutCount === bestResult.cutCount &&
              res.fullCount > bestResult.fullCount);
          if (isBetter) {
            bestResult = res;
            bestOrientation = orientation;
            bestStaggered = staggered;
            bestOffsetXM = ox;
            bestOffsetYM = oy;
          }
        }
      }
    }
  }

  return {
    orientation: bestOrientation,
    staggered: bestStaggered,
    offsetXM: bestOffsetXM,
    offsetYM: bestOffsetYM,
    result:
      bestResult ??
      computeZoneSheetGrid(
        zonePoly,
        voidPolys,
        ppm,
        shortM,
        longM,
        'horizontal',
        false,
        0,
        0,
        reuseCutoffs,
        false,
      ),
  };
}

export interface PackableCutInput {
  id: string;
  zoneId: string;
  zoneLabel: string;
  zoneColor: string;
  cellKey: string;
  wM: number;
  hM: number;
  usableAreaM2: number;
  usablePct: number;
  planX: number;
  planY: number;
  planW: number;
  planH: number;
  planCenterX: number;
  planCenterY: number;
}

export interface PackedSheetPlacement {
  input: PackableCutInput;
  sheetXM: number;
  sheetYM: number;
  placedWM: number;
  placedHM: number;
  rotated: boolean;
}

export interface PackedMotherSheet {
  placements: PackedSheetPlacement[];
}

interface ShelfRow {
  y: number;
  height: number;
  usedX: number;
}

/**
 * 2D shelf-guillotine First-Fit Decreasing packer for straight circular-saw cuts
 * inside standard rectangular mother sheets (landscape: binW = longM, binH = shortM).
 */
export function packCutPieces2D(
  pieces: readonly PackableCutInput[],
  sheetLengthM: number,
  sheetWidthM: number,
  kerfM = 0.005,
): PackedMotherSheet[] {
  const binW = Math.max(sheetLengthM, sheetWidthM);
  const binH = Math.min(sheetLengthM, sheetWidthM);
  if (binW <= 0.05 || binH <= 0.05 || pieces.length === 0) return [];

  // Sort largest area first, then longest side
  const sorted = [...pieces].sort((a, b) => {
    const areaDiff = b.wM * b.hM - a.wM * a.hM;
    if (Math.abs(areaDiff) > 1e-4) return areaDiff;
    return Math.max(b.wM, b.hM) - Math.max(a.wM, a.hM);
  });

  const bins: { shelves: ShelfRow[]; placements: PackedSheetPlacement[] }[] = [];

  const clampPiece = (w: number, h: number): [number, number] => {
    const lo = Math.min(w, h);
    const hi = Math.max(w, h);
    return [Math.min(hi, binW), Math.min(lo, binH)];
  };

  for (const p of sorted) {
    // Prepare candidate orientations (w, h, rotated)
    const [fitHi, fitLo] = clampPiece(p.wM, p.hM);
    const baseIsLandscape = p.wM >= p.hM;
    const candidates: { w: number; h: number; rotated: boolean }[] = baseIsLandscape
      ? [
          { w: fitHi, h: fitLo, rotated: false },
          { w: fitLo, h: fitHi, rotated: true },
        ]
      : [
          { w: fitLo, h: fitHi, rotated: false },
          { w: fitHi, h: fitLo, rotated: true },
        ];
    const valid = candidates.filter((c) => c.w <= binW + 1e-4 && c.h <= binH + 1e-4);
    if (valid.length === 0) valid.push({ w: fitHi, h: fitLo, rotated: !baseIsLandscape });

    let placed = false;

    // 1. Try placing into an existing shelf with tightest height match
    let bestBinIdx = -1;
    let bestShelfIdx = -1;
    let bestCand: { w: number; h: number; rotated: boolean } | null = null;
    let bestSlack = Infinity;

    for (let bi = 0; bi < bins.length; bi++) {
      const bin = bins[bi];
      for (let si = 0; si < bin.shelves.length; si++) {
        const sh = bin.shelves[si];
        const gapX = sh.usedX > 0 ? kerfM : 0;
        for (const c of valid) {
          if (c.h <= sh.height + 1e-4 && sh.usedX + gapX + c.w <= binW + 1e-4) {
            const slack = sh.height - c.h;
            if (slack < bestSlack) {
              bestSlack = slack;
              bestBinIdx = bi;
              bestShelfIdx = si;
              bestCand = c;
            }
          }
        }
      }
    }

    if (bestBinIdx >= 0 && bestCand) {
      const bin = bins[bestBinIdx];
      const sh = bin.shelves[bestShelfIdx];
      const gapX = sh.usedX > 0 ? kerfM : 0;
      bin.placements.push({
        input: p,
        sheetXM: Number((sh.usedX + gapX).toFixed(3)),
        sheetYM: Number(sh.y.toFixed(3)),
        placedWM: Number(bestCand.w.toFixed(3)),
        placedHM: Number(bestCand.h.toFixed(3)),
        rotated: bestCand.rotated,
      });
      sh.usedX += gapX + bestCand.w;
      placed = true;
    }

    // 2. Try opening a new shelf in an existing bin
    if (!placed) {
      for (const bin of bins) {
        const last = bin.shelves[bin.shelves.length - 1];
        const nextY = last ? last.y + last.height + kerfM : 0;
        const availH = binH - nextY;
        // Prefer orientation with smallest height that fits width
        const fits = valid
          .filter((c) => c.h <= availH + 1e-4 && c.w <= binW + 1e-4)
          .sort((a, b) => a.h - b.h);
        if (fits.length > 0) {
          const c = fits[0];
          bin.shelves.push({ y: nextY, height: c.h, usedX: c.w });
          bin.placements.push({
            input: p,
            sheetXM: 0,
            sheetYM: Number(nextY.toFixed(3)),
            placedWM: Number(c.w.toFixed(3)),
            placedHM: Number(c.h.toFixed(3)),
            rotated: c.rotated,
          });
          placed = true;
          break;
        }
      }
    }

    // 3. Open a new mother sheet
    if (!placed) {
      const chosen = [...valid].sort((a, b) => a.h - b.h)[0];
      bins.push({
        shelves: [{ y: 0, height: chosen.h, usedX: chosen.w }],
        placements: [
          {
            input: p,
            sheetXM: 0,
            sheetYM: 0,
            placedWM: Number(chosen.w.toFixed(3)),
            placedHM: Number(chosen.h.toFixed(3)),
            rotated: chosen.rotated,
          },
        ],
      });
    }
  }

  return bins.map((b) => ({ placements: b.placements }));
}


