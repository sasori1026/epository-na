import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import {
  ActiveView,
  AnchorAlign,
  AutoClearSpanSummary,
  AxisGrid,
  AxisIntersection,
  AxisLine,
  BOARD_SHEET_FORMATS,
  BeamElement,
  CATALOGOS,
  CLASS_EXAMPLE_INPUTS,
  CalculationResults,
  CanvasElement,
  CanvasLayerId,
  ClearSpanGap,
  CutoffPlacement,
  CutoffReusePlan,
  DEFAULT_ROTATION_CONFIG,
  DEFAULT_SHEET_LAYOUT_CONFIG,
  DeckResults,
  EMPTY_INPUTS,
  FRONT_PALETTE,
  FormworkAreaSummary,
  FormworkInputs,
  GaugeStatus,
  ManualVoidItem,
  MotherSheetPlan,
  ObstacleCategory,
  PROP_CATALOG,
  PlanBomSummary,
  PlanState,
  PropDesignMode,
  PropModulationCell,
  RotationComparisonRow,
  RotationConfig,
  RotationDashboardSummary,
  SLAB_700_IMAGE_URL,
  STANDARD_BOARD_SHEET_AREA_M2,
  SectorRotationRow,
  SheetLayoutConfig,
  SheetOrientation,
  SlabType,
  SvComparisonRow,
  TowerElement,
  ZoneBreakdownItem,
  ZoneElement,
  ZoneSheetLayout,
  ZoneSheetOverride,
  anchorFactor,
  getGaugeStatus,
  interpolatePropCapacity,
  lookupCommercialPropCapacity,
} from '../models/formwork';
import {
  PackableCutInput,
  clipSegmentOutsidePolygons,
  computeZoneSheetGrid,
  optimizeZoneSheetParams,
  packCutPieces2D,
  pointInPolygon,
  polygonAreaPx,
  polygonBounds,
  polygonCentroid,
  rectOverlapsPolygon,
  segmentLengthInsidePolygon,
} from '../utils/geometry';

const STORAGE_KEY_INPUTS = 'formalosa_inputs_v2';
const STORAGE_KEY_PLAN = 'formalosa_plan_v1';
const STORAGE_KEY_ROTATION = 'formalosa_rotation_v1';

const MOTHER_SHEET_COLORS = [
  '#2563EB',
  '#0F766E',
  '#D97706',
  '#7C3AED',
  '#DC2626',
  '#0284C7',
  '#059669',
  '#EA580C',
  '#4F46E5',
  '#BE123C',
  '#0D9488',
  '#B45309',
] as const;

const DEFAULT_AXIS_GRID: AxisGrid = {
  enabled: true,
  locked: false,
  showDimensions: true,
  originX: 200,
  originY: 180,
  xAxes: [
    { id: 'ax_1', label: '1', offsetM: 0 },
    { id: 'ax_2', label: '2', offsetM: 4.83 },
    { id: 'ax_3', label: '3', offsetM: 9.95 },
  ],
  yAxes: [
    { id: 'ay_ap', label: "A'", offsetM: 0 },
    { id: 'ay_b', label: 'B', offsetM: 5.27 },
  ],
};

function cloneAxisGrid(g: AxisGrid): AxisGrid {
  return {
    ...g,
    xAxes: g.xAxes.map((a) => ({ ...a })),
    yAxes: g.yAxes.map((a) => ({ ...a })),
  };
}

function cloneElement(el: CanvasElement): CanvasElement {
  if (el.kind === 'zone') {
    return { ...el, points: el.points.map((pt) => ({ ...pt })) };
  }
  return { ...el };
}

function getTowerBoxPx(
  t: TowerElement,
  ppm: number,
): { left: number; right: number; top: number; bottom: number; cx: number; cy: number; effWM: number; effHM: number } {
  const rawW = t.widthM * ppm;
  const rawH = t.heightM * ppm;
  const cx = t.x + rawW / 2;
  const cy = t.y + rawH / 2;
  const rotated = Math.abs(t.rotation % 180) === 90;
  const w = rotated ? rawH : rawW;
  const h = rotated ? rawW : rawH;
  return {
    left: cx - w / 2,
    right: cx + w / 2,
    top: cy - h / 2,
    bottom: cy + h / 2,
    cx,
    cy,
    effWM: rotated ? t.heightM : t.widthM,
    effHM: rotated ? t.widthM : t.heightM,
  };
}

function repositionLinkedElements(
  elements: CanvasElement[],
  grid: AxisGrid,
  ppm: number,
): CanvasElement[] {
  const xMap = new Map(grid.xAxes.map((a) => [a.id, grid.originX + a.offsetM * ppm]));
  const yMap = new Map(grid.yAxes.map((a) => [a.id, grid.originY + a.offsetM * ppm]));
  return elements.map((el) => {
    if (el.kind === 'tower' && (el.axisXId || el.axisYId)) {
      const ax = el.axisXId ? xMap.get(el.axisXId) : undefined;
      const ay = el.axisYId ? yMap.get(el.axisYId) : undefined;
      const wPx = el.widthM * ppm;
      const hPx = el.heightM * ppm;
      const fx = anchorFactor(el.anchorX);
      const fy = anchorFactor(el.anchorY);
      return {
        ...el,
        x: ax !== undefined ? ax - fx * wPx : el.x,
        y: ay !== undefined ? ay - fy * hPx : el.y,
        axisXId: ax !== undefined ? el.axisXId : null,
        axisYId: ay !== undefined ? el.axisYId : null,
      };
    }
    if (el.kind === 'prop' && (el.axisXId || el.axisYId)) {
      const ax = el.axisXId ? xMap.get(el.axisXId) : undefined;
      const ay = el.axisYId ? yMap.get(el.axisYId) : undefined;
      return {
        ...el,
        x: ax !== undefined ? ax : el.x,
        y: ay !== undefined ? ay : el.y,
        axisXId: ax !== undefined ? el.axisXId : null,
        axisYId: ay !== undefined ? el.axisYId : null,
      };
    }
    return el;
  });
}

interface PlanSnapshot {
  elements: CanvasElement[];
  axisGrid: AxisGrid;
  pixelsPerMeter: number;
  backgroundDataUrl?: string | null;
  backgroundName?: string;
  bgWidth?: number;
  bgHeight?: number;
  bgOpacity?: number;
}

const DEFAULT_PLAN_STATE: PlanState = {
  backgroundDataUrl: null,
  backgroundName: 'Sin plano cargado (Cuadrícula 1:50)',
  bgWidth: 1120,
  bgHeight: 720,
  bgOpacity: 0.9,
  bgInvert: false,
  pixelsPerMeter: 60,
  isCalibrated: true,
  snapToAxes: true,
  autoSyncSpanL: false,
  axisGrid: cloneAxisGrid(DEFAULT_AXIS_GRID),
  layersVisible: {
    zonas: true,
    laminas: true,
    ejes: true,
    torres: true,
    primarias: true,
    secundarias: true,
    mediciones: true,
  },
  sheetLayout: { ...DEFAULT_SHEET_LAYOUT_CONFIG, zoneOverrides: {} },
  ht20CommercialLengthM: 3.9,
  elements: [
    { id: 't1', kind: 'tower', layer: 'torres', label: 'T-01', x: 140, y: 120, widthM: 2.0, heightM: 2.0, rotation: 0, anchorX: 'center', anchorY: 'center', axisXId: 'ax_1', axisYId: 'ay_ap' },
    { id: 't2', kind: 'tower', layer: 'torres', label: 'T-02', x: 429.8, y: 120, widthM: 2.0, heightM: 2.0, rotation: 0, anchorX: 'center', anchorY: 'center', axisXId: 'ax_2', axisYId: 'ay_ap' },
    { id: 't3', kind: 'tower', layer: 'torres', label: 'T-03', x: 737, y: 120, widthM: 2.0, heightM: 2.0, rotation: 0, anchorX: 'center', anchorY: 'center', axisXId: 'ax_3', axisYId: 'ay_ap' },
    { id: 't4', kind: 'tower', layer: 'torres', label: 'T-04', x: 140, y: 436.2, widthM: 2.0, heightM: 2.0, rotation: 0, anchorX: 'center', anchorY: 'center', axisXId: 'ax_1', axisYId: 'ay_b' },
    { id: 't5', kind: 'tower', layer: 'torres', label: 'T-05', x: 429.8, y: 436.2, widthM: 2.0, heightM: 2.0, rotation: 0, anchorX: 'center', anchorY: 'center', axisXId: 'ax_2', axisYId: 'ay_b' },
    { id: 't6', kind: 'tower', layer: 'torres', label: 'T-06', x: 737, y: 436.2, widthM: 2.0, heightM: 2.0, rotation: 0, anchorX: 'center', anchorY: 'center', axisXId: 'ax_3', axisYId: 'ay_b' },
    { id: 'p1', kind: 'beam', layer: 'primarias', label: 'VP-1', x1: 140, y1: 120, x2: 857, y2: 120 },
    { id: 'p2', kind: 'beam', layer: 'primarias', label: 'VP-2', x1: 140, y1: 240, x2: 857, y2: 240 },
    { id: 'p3', kind: 'beam', layer: 'primarias', label: 'VP-3', x1: 140, y1: 436.2, x2: 857, y2: 436.2 },
    { id: 'p4', kind: 'beam', layer: 'primarias', label: 'VP-4', x1: 140, y1: 556.2, x2: 857, y2: 556.2 },
    { id: 's1', kind: 'beam', layer: 'secundarias', label: 'VS-1', x1: 164, y1: 112, x2: 164, y2: 564 },
    { id: 's2', kind: 'beam', layer: 'secundarias', label: 'VS-2', x1: 188, y1: 112, x2: 188, y2: 564 },
    { id: 's3', kind: 'beam', layer: 'secundarias', label: 'VS-3', x1: 212, y1: 112, x2: 212, y2: 564 },
    { id: 's4', kind: 'beam', layer: 'secundarias', label: 'VS-4', x1: 236, y1: 112, x2: 236, y2: 564 },
    { id: 's5', kind: 'beam', layer: 'secundarias', label: 'VS-5', x1: 260, y1: 112, x2: 260, y2: 564 },
    { id: 's6', kind: 'beam', layer: 'secundarias', label: 'VS-6', x1: 284, y1: 112, x2: 284, y2: 564 },
    { id: 'm1', kind: 'span', layer: 'mediciones', label: 'Svigas (máx)', x1: 892, y1: 240, x2: 892, y2: 436.2 },
    { id: 'a1', kind: 'tributary', layer: 'mediciones', label: 'Aaf crítica', x: 645, y: 180, widthPx: 155, heightPx: 127 },
  ],
};

function safeNum(v: number): number {
  return Number.isFinite(v) && v >= 0 ? v : 0;
}

@Injectable({ providedIn: 'root' })
export class FormworkState {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly activeView = signal<ActiveView>('calculator');
  readonly toastMessage = signal<string | null>(null);
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  readonly inputs = signal<FormworkInputs>(this.loadInitialInputs());
  readonly plan = signal<PlanState>(this.loadInitialPlan());
  readonly rotationConfig = signal<RotationConfig>(this.loadInitialRotationConfig());

  private readonly undoStack = signal<PlanSnapshot[]>([]);
  private readonly redoStack = signal<PlanSnapshot[]>([]);

  readonly canUndo = computed(() => this.undoStack().length > 0);
  readonly canRedo = computed(() => this.redoStack().length > 0);

  constructor() {
    if (this.isBrowser) {
      effect(() => {
        const data = this.inputs();
        try {
          localStorage.setItem(STORAGE_KEY_INPUTS, JSON.stringify(data));
        } catch {
          // Ignore quota errors
        }
      });

      effect(() => {
        const p = this.plan();
        try {
          const toSave: PlanState =
            p.backgroundDataUrl && p.backgroundDataUrl.length > 1_500_000
              ? { ...p, backgroundDataUrl: null }
              : p;
          localStorage.setItem(STORAGE_KEY_PLAN, JSON.stringify(toSave));
        } catch {
          // Ignore quota errors
        }
      });

      effect(() => {
        const rc = this.rotationConfig();
        try {
          localStorage.setItem(STORAGE_KEY_ROTATION, JSON.stringify(rc));
        } catch {
          // Ignore quota errors
        }
      });

      effect(() => {
        if (!this.plan().autoSyncSpanL) return;
        const crit = this.autoClearSpans().critical;
        if (!crit || crit.clearSpanM < 0.1) return;
        const rounded = Number(crit.clearSpanM.toFixed(2));
        if (Math.abs(this.inputs().lVigueta - rounded) >= 0.005) {
          this.inputs.update((curr) => ({ ...curr, lVigueta: rounded }));
        }
      });
    }
  }

  readonly selectedBoard = computed(() => {
    return CATALOGOS.tableros.find((b) => b.id === this.inputs().boardCatalogId) ?? CATALOGOS.tableros[1];
  });

  readonly selectedCommercialJoist = computed(() => {
    return CATALOGOS.viguetas.find((j) => j.id === this.inputs().joistCatalogId) ?? CATALOGOS.viguetas[0];
  });

  readonly selectedPrimaryBeam = computed(() => {
    return (
      CATALOGOS.viguetas.find((j) => j.id === this.inputs().primaryBeamCatalogId) ??
      CATALOGOS.viguetas[0]
    );
  });

  readonly activeSecondaryWeightKgM = computed(() => {
    const d = this.inputs();
    const cat = this.selectedCommercialJoist();
    return cat.isCustom ? safeNum(d.secondaryWeightKgM) : cat.weightKgM;
  });

  readonly activePrimaryWeightKgM = computed(() => {
    const d = this.inputs();
    const cat = this.selectedPrimaryBeam();
    return cat.isCustom ? safeNum(d.primaryWeightKgM) : cat.weightKgM;
  });

  readonly selectedCommercialProp = computed(() => {
    return CATALOGOS.parales.find((p) => p.id === this.inputs().propCatalogId) ?? CATALOGOS.parales[2];
  });

  readonly results = computed<CalculationResults>(() => {
    const d = this.inputs();
    const rho = safeNum(d.rho);
    const g = safeNum(d.g) || 9.8;
    const lc = safeNum(d.lc);
    const hL = safeNum(d.hL);
    const bw = safeNum(d.bw);
    const hn = safeNum(d.hn);
    const s = safeNum(d.s);
    const sy = safeNum(d.sy);
    const bv = safeNum(d.bv);
    const hv = safeNum(d.hv);
    const sumLvigas = safeNum(d.sumLvigas);
    const aTablero = safeNum(d.aTablero);
    const singleBeamL = safeNum(d.singleBeamL);
    const lVig = safeNum(d.lVigueta);
    const sv = safeNum(d.sv);
    const phiMn = safeNum(d.phiMn);
    const phiVn = safeNum(d.phiVn);
    const catalogRn = safeNum(d.joistCatalogRn);
    const aAfC = safeNum(d.aAfC);

    // Commercial prop lookup by height H
    const propLookup = lookupCommercialPropCapacity(
      d.propCatalogId,
      safeNum(d.clearHeight),
      safeNum(d.phiRn),
    );
    const effectivePhiRn = propLookup.outOfRange ? 0 : safeNum(propLookup.capacityKg);

    // Paso 1: Carga Muerta de Losa (Dc)
    const dLosetaKgf = d.includeLoseta ? (rho * g * hL) / 9.8 : 0;
    const dLosetaKn = (dLosetaKgf * 9.8) / 1000;

    let dNervioKgf = 0;
    if (d.includeNervios && (d.slabType === 'nervada' || d.slabType === 'nervada_2d')) {
      const ribX = s > 0 ? (rho * g * bw * hn) / (s * 9.8) : 0;
      if (d.slabType === 'nervada_2d' && sy > 0) {
        const ribY = (rho * g * bw * hn) / (sy * 9.8);
        const overlap = s > 0 ? (rho * g * bw * bw * hn) / (s * sy * 9.8) : 0;
        dNervioKgf = Math.max(0, ribX + ribY - overlap);
      } else {
        dNervioKgf = ribX;
      }
    }
    const dNervioKn = (dNervioKgf * 9.8) / 1000;

    const dcKgf = dLosetaKgf + dNervioKgf;
    const dcKn = (dcKgf * 9.8) / 1000;

    // Paso 2: Carga Total de Losa (WTCL)
    const wtclKgf = dcKgf + (d.includeLoseta || d.includeNervios || d.includeVigas ? lc : 0);
    const wtclKn = (wtclKgf * 9.8) / 1000;

    // Paso 3: Carga de Vigas (Dv y Dva)
    const dvKgfM = d.includeVigas ? (rho * g * bv * hv) / 9.8 : 0;
    const dvKnM = (dvKgfM * 9.8) / 1000;
    const dvPuntualKgf = dvKgfM * singleBeamL;
    const dvPuntualKn = (dvPuntualKgf * 9.8) / 1000;
    const dvaKgf = d.includeVigas && aTablero > 0 ? (dvKgfM * sumLvigas) / aTablero : 0;
    const dvaKn = (dvaKgf * 9.8) / 1000;

    // Paso 4: Carga Total del Sistema Base (WTC) + Cascada de Peso Propio de Vigas de Formaleta
    const wtcKgf = wtclKgf + dvaKgf;
    const wtcKn = (wtcKgf * 9.8) / 1000;

    const secondaryActive = d.useSecondaryBeams !== false;
    const secondaryMultiplier: 1 | 2 = d.secondaryBeamMultiplier === 2 ? 2 : 1;
    const secCat = CATALOGOS.viguetas.find((j) => j.id === d.joistCatalogId) ?? CATALOGOS.viguetas[0];
    const secUnitWeightKgM = secCat.isCustom ? safeNum(d.secondaryWeightKgM) : secCat.weightKgM;
    const secondaryEffWeightKgM = secondaryActive ? secUnitWeightKgM * secondaryMultiplier : 0;
    const dVsKgf = secondaryActive && sv > 0 ? secondaryEffWeightKgM / sv : 0;
    const dVsKn = (dVsKgf * 9.8) / 1000;
    const wtcAfterSecKgf = wtcKgf + dVsKgf;
    const wtcAfterSecKn = (wtcAfterSecKgf * 9.8) / 1000;

    const primaryActive = d.usePrimaryBeams !== false;
    const primaryMultiplier: 1 | 2 = d.primaryBeamMultiplier === 2 ? 2 : 1;
    const primCat =
      CATALOGOS.viguetas.find((j) => j.id === d.primaryBeamCatalogId) ?? CATALOGOS.viguetas[0];
    const primUnitWeightKgM = primCat.isCustom ? safeNum(d.primaryWeightKgM) : primCat.weightKgM;
    const primaryEffSpM =
      d.primarySyncSpacing !== false ? lVig : safeNum(d.primarySpacingM);
    const primarySpanM = safeNum(d.primarySpanM);
    const primaryEffWeightKgM = primaryActive ? primUnitWeightKgM * primaryMultiplier : 0;
    const dVpKgf = primaryActive && primaryEffSpM > 0 ? primaryEffWeightKgM / primaryEffSpM : 0;
    const dVpKn = (dVpKgf * 9.8) / 1000;

    const dBeamsTotalKgf = dVsKgf + dVpKgf;
    const dBeamsTotalKn = (dBeamsTotalKgf * 9.8) / 1000;
    const wtcAccumKgf = wtcKgf + dBeamsTotalKgf;
    const wtcAccumKn = (wtcAccumKgf * 9.8) / 1000;

    // Paso 5A: Chequeo de Viguetas Secundarias
    const secondaryEffPhiMn = phiMn * secondaryMultiplier;
    const secondaryEffPhiVn = phiVn * secondaryMultiplier;
    const secondaryEffCatalogRn = catalogRn * secondaryMultiplier;
    const wKgfM = secondaryActive ? wtcKgf * sv + secondaryEffWeightKgM : 0;
    const wKnM = wKgfM * (9.8 / 1000);
    const vuStandardKn = (wKnM * lVig) / 2;
    const vuConservativeKn = wKnM * lVig;
    const vuKn = d.shearCriterion === 'standard' ? vuStandardKn : vuConservativeKn;
    const muKnm = (wKnM * lVig * lVig) / 8;

    const shearUtilPct =
      secondaryActive && secondaryEffPhiVn > 0 ? (vuKn / secondaryEffPhiVn) * 100 : 0;
    const momentUtilPct =
      secondaryActive && secondaryEffPhiMn > 0 ? (muKnm / secondaryEffPhiMn) * 100 : 0;
    const catalogUtilPct =
      secondaryActive && secondaryEffCatalogRn > 0 ? (wKgfM / secondaryEffCatalogRn) * 100 : 0;

    const shearOk = !secondaryActive || (secondaryEffPhiVn > 0 && vuKn <= secondaryEffPhiVn);
    const momentOk = !secondaryActive || (secondaryEffPhiMn > 0 && muKnm <= secondaryEffPhiMn);
    const catalogOk = !secondaryActive || (secondaryEffCatalogRn > 0 && wKgfM <= secondaryEffCatalogRn);
    const joistOk = !secondaryActive || (d.joistCheckMode === 'strength' ? shearOk && momentOk : catalogOk);

    const shearStatus: GaugeStatus = secondaryActive
      ? getGaugeStatus(shearUtilPct, secondaryEffPhiVn > 0)
      : 'idle';
    const momentStatus: GaugeStatus = secondaryActive
      ? getGaugeStatus(momentUtilPct, secondaryEffPhiMn > 0)
      : 'idle';
    const catalogStatus: GaugeStatus = secondaryActive
      ? getGaugeStatus(catalogUtilPct, secondaryEffCatalogRn > 0)
      : 'idle';

    const shearFactor = d.shearCriterion === 'standard' ? 2 : 1;
    const secSelfKnM = secondaryEffWeightKgM * (9.8 / 1000);
    const wMaxShearSecKnM = lVig > 0 ? Math.max(0, (shearFactor * secondaryEffPhiVn) / lVig - secSelfKnM) : 0;
    const wMaxMomentSecKnM =
      lVig > 0 ? Math.max(0, (8 * secondaryEffPhiMn) / (lVig * lVig) - secSelfKnM) : 0;
    const svMaxShear = secondaryActive && wtcKn > 0 && lVig > 0 ? wMaxShearSecKnM / wtcKn : 0;
    const svMaxMoment = secondaryActive && wtcKn > 0 && lVig > 0 ? wMaxMomentSecKnM / wtcKn : 0;
    const svMaxCatalog =
      secondaryActive && wtcKgf > 0
        ? Math.max(0, secondaryEffCatalogRn - secondaryEffWeightKgM) / wtcKgf
        : 0;
    const svMaxRecommended = !secondaryActive
      ? 0
      : d.joistCheckMode === 'strength'
        ? Math.min(svMaxShear || Infinity, svMaxMoment || Infinity)
        : svMaxCatalog;

    // Paso 5B: Chequeo de Vigas Primarias (cargueras / sopandas)
    const primaryBasePhiMn = safeNum(d.primaryPhiMn);
    const primaryBasePhiVn = safeNum(d.primaryPhiVn);
    const primaryBaseCatalogRn = safeNum(d.primaryCatalogRn);
    const primaryEffPhiMn = primaryBasePhiMn * primaryMultiplier;
    const primaryEffPhiVn = primaryBasePhiVn * primaryMultiplier;
    const primaryEffCatalogRn = primaryBaseCatalogRn * primaryMultiplier;

    const primaryWKgfM = primaryActive
      ? wtcAfterSecKgf * primaryEffSpM + primaryEffWeightKgM
      : 0;
    const primaryWKnM = primaryWKgfM * (9.8 / 1000);
    const primaryVuStandardKn = (primaryWKnM * primarySpanM) / 2;
    const primaryVuConservativeKn = primaryWKnM * primarySpanM;
    const primaryVuKn =
      d.shearCriterion === 'standard' ? primaryVuStandardKn : primaryVuConservativeKn;
    const primaryMuKnm = (primaryWKnM * primarySpanM * primarySpanM) / 8;

    const primaryShearUtilPct =
      primaryActive && primaryEffPhiVn > 0 ? (primaryVuKn / primaryEffPhiVn) * 100 : 0;
    const primaryMomentUtilPct =
      primaryActive && primaryEffPhiMn > 0 ? (primaryMuKnm / primaryEffPhiMn) * 100 : 0;
    const primaryCatalogUtilPct =
      primaryActive && primaryEffCatalogRn > 0 ? (primaryWKgfM / primaryEffCatalogRn) * 100 : 0;

    const primaryShearOk =
      !primaryActive || (primaryEffPhiVn > 0 && primaryVuKn <= primaryEffPhiVn);
    const primaryMomentOk =
      !primaryActive || (primaryEffPhiMn > 0 && primaryMuKnm <= primaryEffPhiMn);
    const primaryCatalogOk =
      !primaryActive || (primaryEffCatalogRn > 0 && primaryWKgfM <= primaryEffCatalogRn);
    const primaryOk =
      !primaryActive ||
      (d.joistCheckMode === 'strength' ? primaryShearOk && primaryMomentOk : primaryCatalogOk);

    const primaryShearStatus: GaugeStatus = primaryActive
      ? getGaugeStatus(primaryShearUtilPct, primaryEffPhiVn > 0)
      : 'idle';
    const primaryMomentStatus: GaugeStatus = primaryActive
      ? getGaugeStatus(primaryMomentUtilPct, primaryEffPhiMn > 0)
      : 'idle';
    const primaryCatalogStatus: GaugeStatus = primaryActive
      ? getGaugeStatus(primaryCatalogUtilPct, primaryEffCatalogRn > 0)
      : 'idle';

    const primSelfKnM = primaryEffWeightKgM * (9.8 / 1000);
    const wMaxShearPrimKnM =
      primarySpanM > 0
        ? Math.max(0, (shearFactor * primaryEffPhiVn) / primarySpanM - primSelfKnM)
        : 0;
    const wMaxMomentPrimKnM =
      primarySpanM > 0
        ? Math.max(0, (8 * primaryEffPhiMn) / (primarySpanM * primarySpanM) - primSelfKnM)
        : 0;
    const primSpMaxShear =
      primaryActive && wtcAfterSecKn > 0 && primarySpanM > 0
        ? wMaxShearPrimKnM / wtcAfterSecKn
        : 0;
    const primSpMaxMoment =
      primaryActive && wtcAfterSecKn > 0 && primarySpanM > 0
        ? wMaxMomentPrimKnM / wtcAfterSecKn
        : 0;
    const primSpMaxCatalog =
      primaryActive && wtcAfterSecKgf > 0
        ? Math.max(0, primaryEffCatalogRn - primaryEffWeightKgM) / wtcAfterSecKgf
        : 0;
    const primarySpMaxRecommended = !primaryActive
      ? 0
      : d.joistCheckMode === 'strength'
        ? Math.min(primSpMaxShear || Infinity, primSpMaxMoment || Infinity)
        : primSpMaxCatalog;

    const lpMaxShear =
      primaryActive && primaryWKnM > 0 ? (shearFactor * primaryEffPhiVn) / primaryWKnM : 0;
    const lpMaxMoment =
      primaryActive && primaryWKnM > 0 ? Math.sqrt((8 * primaryEffPhiMn) / primaryWKnM) : 0;
    const primaryLpMaxRecommended =
      !primaryActive || primaryWKnM <= 0
        ? 0
        : Math.min(lpMaxShear || Infinity, lpMaxMoment || Infinity);

    // Paso 0: Tablero / Triplex (franja de 1 m bajo WTCL)
    const board = CATALOGOS.tableros.find((b) => b.id === d.boardCatalogId) ?? CATALOGOS.tableros[1];
    const wtKnM = wtclKn;
    let deck: DeckResults;
    if (wtKnM > 0) {
      const svFlex = Math.sqrt((10 * board.phiMn) / wtKnM);
      const svCort = board.phiVn / (0.6 * wtKnM);
      const svDef = Math.cbrt((145 * board.ei) / (270 * wtKnM));
      const svMax = Math.min(svFlex, svCort, svDef);
      const svCommercial = Math.max(0.15, Math.floor(svMax * 20) / 20);
      const governing: DeckResults['governing'] =
        svDef <= svFlex && svDef <= svCort
          ? 'Deflexión (L/270)'
          : svFlex <= svCort
            ? 'Flexión continua'
            : 'Cortante continuo';
      deck = { wtKnM, svFlex, svCort, svDef, svMax, svCommercial, governing };
    } else {
      deck = { wtKnM: 0, svFlex: 0, svCort: 0, svDef: 0, svMax: 0, svCommercial: 0, governing: 'Sin carga' };
    }

    // Paso 6: Chequeo de Parales / Puntales (Modo 1: Auditoría | Modo 2: Diseño Sx×Sy)
    let effectiveAaf = aAfC;
    if (d.propDesignMode === 'audit' && d.auditInputMode === 'distances') {
      effectiveAaf =
        (safeNum(d.lIzq) / 2 + safeNum(d.lDer) / 2) * (safeNum(d.lSup) / 2 + safeNum(d.lInf) / 2);
    } else if (d.propDesignMode === 'design') {
      effectiveAaf = safeNum(d.propSx) * safeNum(d.propSy);
    }

    const wParalKgf = wtcAccumKgf * effectiveAaf;
    const wParalKn = (wParalKgf * 9.8) / 1000;
    const propUtilPct =
      propLookup.outOfRange ? 999 : effectivePhiRn > 0 ? (wParalKgf / effectivePhiRn) * 100 : 0;
    const propOk = !propLookup.outOfRange && effectivePhiRn > 0 && wParalKgf <= effectivePhiRn;
    const propStatus = propLookup.outOfRange
      ? 'fail'
      : getGaugeStatus(propUtilPct, effectivePhiRn > 0);
    const aAfMax = !propLookup.outOfRange && wtcAccumKgf > 0 ? effectivePhiRn / wtcAccumKgf : 0;
    const squareSpacingMax = aAfMax > 0 ? Math.sqrt(aAfMax) : 0;

    const hasValidData = wtcKgf > 0 && (dcKgf > 0 || dvaKgf > 0);
    const allOk = hasValidData && joistOk && primaryOk && propOk;

    return {
      deck,
      dLosetaKgf,
      dLosetaKn,
      dNervioKgf,
      dNervioKn,
      dcKgf,
      dcKn,
      wtclKgf,
      wtclKn,
      dvKgfM,
      dvKnM,
      dvPuntualKgf,
      dvPuntualKn,
      dvaKgf,
      dvaKn,
      wtcKgf,
      wtcKn,
      dVsKgf,
      dVsKn,
      dVpKgf,
      dVpKn,
      dBeamsTotalKgf,
      dBeamsTotalKn,
      wtcAfterSecKgf,
      wtcAfterSecKn,
      wtcAccumKgf,
      wtcAccumKn,
      secondaryActive,
      secondaryMultiplier,
      secondaryEffWeightKgM,
      secondaryEffPhiMn,
      secondaryEffPhiVn,
      secondaryEffCatalogRn,
      wKgfM,
      wKnM,
      vuKn,
      vuConservativeKn,
      muKnm,
      shearUtilPct,
      momentUtilPct,
      catalogUtilPct,
      shearStatus,
      momentStatus,
      catalogStatus,
      shearOk,
      momentOk,
      catalogOk,
      joistOk,
      svMaxShear: Number.isFinite(svMaxShear) ? svMaxShear : 0,
      svMaxMoment: Number.isFinite(svMaxMoment) ? svMaxMoment : 0,
      svMaxCatalog: Number.isFinite(svMaxCatalog) ? svMaxCatalog : 0,
      svMaxRecommended: Number.isFinite(svMaxRecommended) ? svMaxRecommended : 0,
      primaryActive,
      primaryMultiplier,
      primaryEffSpM,
      primaryEffWeightKgM,
      primaryEffPhiMn,
      primaryEffPhiVn,
      primaryEffCatalogRn,
      primaryWKgfM,
      primaryWKnM,
      primaryVuKn,
      primaryVuConservativeKn,
      primaryMuKnm,
      primaryShearUtilPct,
      primaryMomentUtilPct,
      primaryCatalogUtilPct,
      primaryShearStatus,
      primaryMomentStatus,
      primaryCatalogStatus,
      primaryShearOk,
      primaryMomentOk,
      primaryCatalogOk,
      primaryOk,
      primarySpMaxRecommended: Number.isFinite(primarySpMaxRecommended)
        ? primarySpMaxRecommended
        : 0,
      primaryLpMaxRecommended: Number.isFinite(primaryLpMaxRecommended)
        ? primaryLpMaxRecommended
        : 0,
      effectiveAaf,
      wParalKgf,
      wParalKn,
      propUtilPct: propLookup.outOfRange ? 100 : propUtilPct,
      propOutOfRange: propLookup.outOfRange,
      propRangeMessage: propLookup.message,
      propStatus,
      propOk,
      aAfMax,
      squareSpacingMax,
      hasValidData,
      allOk,
    };
  });

  readonly propModulationMatrix = computed<PropModulationCell[][]>(() => {
    const d = this.inputs();
    const r = this.results();
    const lookup = lookupCommercialPropCapacity(
      d.propCatalogId,
      safeNum(d.clearHeight),
      safeNum(d.phiRn),
    );
    const cap = lookup.outOfRange ? 0 : safeNum(lookup.capacityKg);
    const mods = CATALOGOS.modulacionesParales;

    return mods.map((sy) =>
      mods.map((sx) => {
        const areaM2 = Number((sx * sy).toFixed(2));
        const loadKgf = r.wtcAccumKgf * areaM2;
        const utilPct = lookup.outOfRange ? 999 : cap > 0 ? (loadKgf / cap) * 100 : 0;
        const ok = !lookup.outOfRange && cap > 0 && loadKgf <= cap;
        const isSelected =
          Math.abs(d.propSx - sx) < 0.005 && Math.abs(d.propSy - sy) < 0.005;
        return { sx, sy, areaM2, loadKgf, utilPct, ok, isSelected };
      }),
    );
  });

  readonly svComparisonRows = computed<SvComparisonRow[]>(() => {
    const d = this.inputs();
    const r = this.results();
    const lVig = safeNum(d.lVigueta);
    const phiMn = r.secondaryEffPhiMn;
    const phiVn = r.secondaryEffPhiVn;
    const catalogRn = r.secondaryEffCatalogRn;
    const selfW = r.secondaryEffWeightKgM;

    return CATALOGOS.separacionesMatriz.map((sv) => {
      const wKgfM = r.secondaryActive ? r.wtcKgf * sv + selfW : 0;
      const wKnM = wKgfM * (9.8 / 1000);
      const vuKn = d.shearCriterion === 'standard' ? (wKnM * lVig) / 2 : wKnM * lVig;
      const muKnm = (wKnM * lVig * lVig) / 8;
      const shearPct = phiVn > 0 ? (vuKn / phiVn) * 100 : 0;
      const momentPct = phiMn > 0 ? (muKnm / phiMn) * 100 : 0;
      const catPct = catalogRn > 0 ? (wKgfM / catalogRn) * 100 : 0;
      const maxPct = d.joistCheckMode === 'strength' ? Math.max(shearPct, momentPct) : catPct;
      const validCap = d.joistCheckMode === 'strength' ? phiVn > 0 && phiMn > 0 : catalogRn > 0;
      const status = getGaugeStatus(maxPct, validCap);
      return {
        sv,
        wKgfM,
        wKnM,
        vuKn,
        muKnm,
        shearPct,
        momentPct,
        maxPct,
        status,
        ok: status !== 'fail',
        isCurrent: Math.abs(d.sv - sv) < 0.005,
      };
    });
  });

  readonly activeSheetFormat = computed(() => {
    const cfg = this.plan().sheetLayout ?? DEFAULT_SHEET_LAYOUT_CONFIG;
    if (cfg.formatId === 'custom') {
      const w = Math.max(0.2, Math.min(5, safeNum(cfg.customWidthM) || 1.22));
      const l = Math.max(0.2, Math.min(6, safeNum(cfg.customLengthM) || 2.44));
      return {
        id: 'custom',
        family: 'custom' as const,
        label: `Libre ${w.toFixed(2)}×${l.toFixed(2)} m`,
        widthM: Math.min(w, l),
        lengthM: Math.max(w, l),
        areaM2: w * l,
      };
    }
    const found =
      BOARD_SHEET_FORMATS.find((f) => f.id === cfg.formatId) ?? BOARD_SHEET_FORMATS[0];
    return {
      id: found.id,
      family: found.family,
      label: found.label,
      widthM: found.widthM,
      lengthM: found.lengthM,
      areaM2: found.widthM * found.lengthM,
    };
  });

  readonly formworkZones = computed<ZoneElement[]>(() =>
    this.plan().elements.filter((e): e is ZoneElement => e.kind === 'zone' && e.role === 'formwork'),
  );

  readonly voidZones = computed<ZoneElement[]>(() =>
    this.plan().elements.filter((e): e is ZoneElement => e.kind === 'zone' && e.role === 'void'),
  );

  readonly sheetLayoutByZone = computed<ZoneSheetLayout[]>(() => {
    const zones = this.formworkZones();
    if (zones.length === 0) return [];
    const p = this.plan();
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const cfg = p.sheetLayout ?? DEFAULT_SHEET_LAYOUT_CONFIG;
    const fmtInfo = this.activeSheetFormat();
    const voidPolys = this.voidZones().map((v) => v.points);

    return zones.map((z, idx) => {
      const ov = cfg.zoneOverrides?.[z.id];
      const orientation: SheetOrientation = ov?.orientation ?? cfg.orientation;
      const staggered = ov?.staggered ?? cfg.staggered;
      const offsetXM = ov?.offsetXM ?? cfg.offsetXM;
      const offsetYM = ov?.offsetYM ?? cfg.offsetYM;

      const grid = computeZoneSheetGrid(
        z.points,
        voidPolys,
        ppm,
        fmtInfo.widthM,
        fmtInfo.lengthM,
        orientation,
        staggered,
        offsetXM,
        offsetYM,
        cfg.reuseCutoffs,
        true,
      );

      return {
        zoneId: z.id,
        label: z.label,
        color: z.color ?? FRONT_PALETTE[idx % FRONT_PALETTE.length],
        points: z.points,
        widthM: fmtInfo.widthM,
        lengthM: fmtInfo.lengthM,
        formatLabel: fmtInfo.label,
        orientation,
        staggered,
        offsetXM,
        offsetYM,
        cells: grid.cells,
        fullCount: grid.fullCount,
        cutCount: grid.cutCount,
        purchaseCount: grid.purchaseCount,
        cutUsableAreaM2: grid.cutUsableAreaM2,
        wastePct: grid.wastePct,
        isOptimized: !!ov,
      };
    });
  });

  readonly planBom = computed<PlanBomSummary>(() => {
    const p = this.plan();
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const inp = this.inputs();
    const primActive = inp.usePrimaryBeams !== false;
    const primMult: 1 | 2 = inp.primaryBeamMultiplier === 2 ? 2 : 1;
    const primWeightUnit = this.activePrimaryWeightKgM();
    const primCat = this.selectedPrimaryBeam();
    const secActive = inp.useSecondaryBeams !== false;
    const secMult: 1 | 2 = inp.secondaryBeamMultiplier === 2 ? 2 : 1;
    const secWeightUnit = this.activeSecondaryWeightKgM();
    const secCat = this.selectedCommercialJoist();
    const propWeight = this.selectedCommercialProp().weightKg;
    const commLenM = p.ht20CommercialLengthM > 0 ? p.ht20CommercialLengthM : 3.9;

    let towerCount = 0;
    let singlePropCount = 0;
    let primaryBeamCount = 0;
    let primaryTotalLengthM = 0;
    let secondaryBeamCount = 0;
    let secondaryTotalLengthM = 0;
    let maxMeasuredSpanM: number | null = null;
    let maxTributaryAreaM2: number | null = null;
    let formworkZoneCount = 0;
    let grossAreaM2 = 0;
    let voidCount = 0;
    let voidAreaM2 = 0;
    const ppm2 = ppm * ppm;

    for (const el of p.elements) {
      if (el.kind === 'zone') {
        const aM2 = polygonAreaPx(el.points) / ppm2;
        if (el.role === 'formwork') {
          formworkZoneCount++;
          grossAreaM2 += aM2;
        } else {
          voidCount++;
          voidAreaM2 += aM2;
        }
      } else if (el.kind === 'tower') {
        towerCount++;
      } else if (el.kind === 'prop') {
        singlePropCount++;
      } else if (el.kind === 'beam') {
        const lenM = Math.hypot(el.x2 - el.x1, el.y2 - el.y1) / ppm;
        if (el.layer === 'primarias') {
          primaryBeamCount++;
          primaryTotalLengthM += lenM;
        } else {
          secondaryBeamCount++;
          secondaryTotalLengthM += lenM;
        }
      } else if (el.kind === 'span') {
        const lenM = Math.hypot(el.x2 - el.x1, el.y2 - el.y1) / ppm;
        maxMeasuredSpanM = maxMeasuredSpanM === null ? lenM : Math.max(maxMeasuredSpanM, lenM);
      } else if (el.kind === 'tributary') {
        const areaM2 = (Math.abs(el.widthPx) / ppm) * (Math.abs(el.heightPx) / ppm);
        maxTributaryAreaM2 =
          maxTributaryAreaM2 === null ? areaM2 : Math.max(maxTributaryAreaM2, areaM2);
      }
    }

    const netAreaM2 = Math.max(0, grossAreaM2 - voidAreaM2);
    const fmtInfo = this.activeSheetFormat();
    const layouts = this.sheetLayoutByZone();
    let fullSheetCount = 0;
    let cutSheetCount = 0;
    let sheetPurchaseCount = 0;
    for (const l of layouts) {
      fullSheetCount += l.fullCount;
      cutSheetCount += l.cutCount;
      sheetPurchaseCount += l.purchaseCount;
    }

    const wasteFactor = 1 + safeNum(inp.boardWastePct) / 100;
    const sheetArea = fmtInfo.areaM2 > 0 ? fmtInfo.areaM2 : STANDARD_BOARD_SHEET_AREA_M2;
    const fallbackSheetCount = netAreaM2 > 0 ? Math.ceil((netAreaM2 * wasteFactor) / sheetArea) : 0;
    const boardSheetCount = sheetPurchaseCount > 0 ? sheetPurchaseCount : fallbackSheetCount;
    const sheetWastePct =
      netAreaM2 > 0 && sheetPurchaseCount > 0
        ? Math.max(0, ((sheetPurchaseCount * sheetArea - netAreaM2) / netAreaM2) * 100)
        : safeNum(inp.boardWastePct);

    const primaryAxisLengthM = primaryTotalLengthM;
    const secondaryAxisLengthM = secondaryTotalLengthM;
    const effPrimaryLengthM = primActive ? primaryAxisLengthM * primMult : 0;
    const effSecondaryLengthM = secActive ? secondaryAxisLengthM * secMult : 0;

    const primaryCommercialPieces =
      effPrimaryLengthM > 0 ? Math.ceil(effPrimaryLengthM / commLenM) : 0;
    const secondaryCommercialPieces =
      effSecondaryLengthM > 0 ? Math.ceil(effSecondaryLengthM / commLenM) : 0;

    const primaryWeightKg = effPrimaryLengthM * primWeightUnit;
    const secondaryWeightKg = effSecondaryLengthM * secWeightUnit;

    const towerPropsCount = towerCount * 4;
    const totalPropsCount = towerPropsCount + singlePropCount;
    const totalHt20LengthM = effPrimaryLengthM + effSecondaryLengthM;
    const estimatedHt20WeightKg = primaryWeightKg + secondaryWeightKg;
    const estimatedPropsWeightKg = totalPropsCount * propWeight;

    return {
      towerCount,
      towerPropsCount,
      singlePropCount,
      totalPropsCount,
      primaryBeamCount: primActive ? primaryBeamCount : 0,
      primaryAxisLengthM,
      primaryTotalLengthM: effPrimaryLengthM,
      primaryCommercialPieces,
      primaryWeightKg,
      primaryBeamLabel: primCat.isCustom ? inp.primaryBeamName || primCat.name : primCat.name,
      primaryBeamActive: primActive,
      primaryBeamMultiplier: primMult,
      primaryBeamWeightKgM: primWeightUnit,
      secondaryBeamCount: secActive ? secondaryBeamCount : 0,
      secondaryAxisLengthM,
      secondaryTotalLengthM: effSecondaryLengthM,
      secondaryCommercialPieces,
      secondaryWeightKg,
      secondaryBeamLabel: secCat.isCustom ? inp.joistName || secCat.name : secCat.name,
      secondaryBeamActive: secActive,
      secondaryBeamMultiplier: secMult,
      secondaryBeamWeightKgM: secWeightUnit,
      totalHt20LengthM,
      totalHt20CommercialPieces: primaryCommercialPieces + secondaryCommercialPieces,
      ht20CommercialLengthM: commLenM,
      estimatedHt20WeightKg,
      estimatedPropsWeightKg,
      totalFormworkWeightKg: estimatedHt20WeightKg + estimatedPropsWeightKg,
      maxMeasuredSpanM,
      maxTributaryAreaM2,
      formworkZoneCount,
      grossAreaM2,
      voidCount,
      voidAreaM2,
      netAreaM2,
      boardSheetCount,
      fullSheetCount,
      cutSheetCount,
      sheetPurchaseCount,
      sheetWastePct,
      sheetFormatLabel: fmtInfo.label,
    };
  });

  readonly areaSummary = computed<FormworkAreaSummary>(() => {
    const inp = this.inputs();
    const grossAreaM2 = safeNum(inp.formworkGrossAreaM2);
    const voids = inp.manualVoids ?? [];
    const voidAreaM2 = voids.reduce((acc, v) => acc + safeNum(v.areaM2), 0);
    const netAreaM2 = Math.max(0, grossAreaM2 - voidAreaM2);
    const wastePct = safeNum(inp.boardWastePct);
    const sheetAreaM2 = inp.boardSheetAreaM2 > 0 ? inp.boardSheetAreaM2 : STANDARD_BOARD_SHEET_AREA_M2;
    const sheetCount = netAreaM2 > 0 ? Math.ceil((netAreaM2 * (1 + wastePct / 100)) / sheetAreaM2) : 0;
    return {
      grossAreaM2,
      voidAreaM2,
      netAreaM2,
      wastePct,
      sheetAreaM2,
      sheetCount,
      voidCount: voids.length,
      source: inp.areaSource ?? 'manual',
    };
  });

  readonly zoneBreakdown = computed<ZoneBreakdownItem[]>(() => {
    const zones = this.formworkZones();
    if (zones.length === 0) return [];
    const p = this.plan();
    const inp = this.inputs();
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const ppm2 = ppm * ppm;
    const wastePct = safeNum(inp.boardWastePct);
    const fmtInfo = this.activeSheetFormat();
    const sheetAreaM2 = fmtInfo.areaM2 > 0 ? fmtInfo.areaM2 : STANDARD_BOARD_SHEET_AREA_M2;
    const commLenM = p.ht20CommercialLengthM > 0 ? p.ht20CommercialLengthM : 3.9;
    const layoutsMap = new Map(this.sheetLayoutByZone().map((l) => [l.zoneId, l]));

    const voids = this.voidZones();
    const towers = p.elements.filter((e): e is TowerElement => e.kind === 'tower');
    const props = p.elements.filter((e) => e.kind === 'prop');
    const beams = p.elements.filter((e): e is BeamElement => e.kind === 'beam');

    const rawGross = zones.map((z) => polygonAreaPx(z.points) / ppm2);
    const totalGross = rawGross.reduce((a, b) => a + b, 0);

    return zones.map((z, idx) => {
      const grossAreaM2 = rawGross[idx];
      const bounds = polygonBounds(z.points);
      const widthM = (bounds.maxX - bounds.minX) / ppm;

      let voidCount = 0;
      let voidAreaM2 = 0;
      for (const v of voids) {
        const c = polygonCentroid(v.points);
        if (pointInPolygon(c.x, c.y, z.points)) {
          voidCount++;
          voidAreaM2 += polygonAreaPx(v.points) / ppm2;
        }
      }

      const netAreaM2 = Math.max(0, grossAreaM2 - voidAreaM2);
      const layout = layoutsMap.get(z.id);
      const fallbackSheetCount =
        netAreaM2 > 0 ? Math.ceil((netAreaM2 * (1 + wastePct / 100)) / sheetAreaM2) : 0;
      const fullSheetCount = layout?.fullCount ?? 0;
      const cutSheetCount = layout?.cutCount ?? 0;
      const sheetPurchaseCount = layout && layout.purchaseCount > 0 ? layout.purchaseCount : fallbackSheetCount;
      const sheetWastePct = layout && layout.purchaseCount > 0 ? layout.wastePct : wastePct;

      let towerCount = 0;
      for (const t of towers) {
        const cx = t.x + (t.widthM * ppm) / 2;
        const cy = t.y + (t.heightM * ppm) / 2;
        if (pointInPolygon(cx, cy, z.points)) towerCount++;
      }

      let singleProps = 0;
      for (const pr of props) {
        if (pr.kind === 'prop' && pointInPolygon(pr.x, pr.y, z.points)) singleProps++;
      }

      let primaryBeamCount = 0;
      let primaryAxisLengthM = 0;
      let secondaryBeamCount = 0;
      let secondaryAxisLengthM = 0;
      for (const b of beams) {
        const lenPx = segmentLengthInsidePolygon(b.x1, b.y1, b.x2, b.y2, z.points);
        if (lenPx <= 0.05) continue;
        const lenM = lenPx / ppm;
        if (b.layer === 'primarias') {
          primaryBeamCount++;
          primaryAxisLengthM += lenM;
        } else {
          secondaryBeamCount++;
          secondaryAxisLengthM += lenM;
        }
      }

      const primActive = inp.usePrimaryBeams !== false;
      const primMult: 1 | 2 = inp.primaryBeamMultiplier === 2 ? 2 : 1;
      const primWeightUnit = this.activePrimaryWeightKgM();
      const secActive = inp.useSecondaryBeams !== false;
      const secMult: 1 | 2 = inp.secondaryBeamMultiplier === 2 ? 2 : 1;
      const secWeightUnit = this.activeSecondaryWeightKgM();

      const primaryLengthM = primActive ? primaryAxisLengthM * primMult : 0;
      const secondaryLengthM = secActive ? secondaryAxisLengthM * secMult : 0;
      const primaryCommercialPieces = primaryLengthM > 0 ? Math.ceil(primaryLengthM / commLenM) : 0;
      const secondaryCommercialPieces =
        secondaryLengthM > 0 ? Math.ceil(secondaryLengthM / commLenM) : 0;
      const primaryWeightKg = primaryLengthM * primWeightUnit;
      const secondaryWeightKg = secondaryLengthM * secWeightUnit;

      return {
        id: z.id,
        label: z.label,
        color: z.color ?? FRONT_PALETTE[idx % FRONT_PALETTE.length],
        grossAreaM2,
        voidCount,
        voidAreaM2,
        netAreaM2,
        boardSheetCount: sheetPurchaseCount,
        fullSheetCount,
        cutSheetCount,
        sheetPurchaseCount,
        sheetWastePct,
        sheetOrientation: layout?.orientation ?? 'horizontal',
        sheetStaggered: layout?.staggered ?? false,
        sheetFormatLabel: fmtInfo.label,
        towerCount,
        propCount: towerCount * 4 + singleProps,
        primaryBeamCount: primActive ? primaryBeamCount : 0,
        primaryAxisLengthM,
        primaryLengthM,
        primaryCommercialPieces,
        primaryWeightKg,
        secondaryBeamCount: secActive ? secondaryBeamCount : 0,
        secondaryAxisLengthM,
        secondaryLengthM,
        secondaryCommercialPieces,
        secondaryWeightKg,
        totalHt20LengthM: primaryLengthM + secondaryLengthM,
        totalHt20CommercialPieces: primaryCommercialPieces + secondaryCommercialPieces,
        totalBeamsWeightKg: primaryWeightKg + secondaryWeightKg,
        sharePct: totalGross > 0 ? (grossAreaM2 / totalGross) * 100 : 0,
        widthM,
        bounds,
      };
    });
  });

  readonly cutoffReusePlan = computed<CutoffReusePlan>(() => {
    const fmtInfo = this.activeSheetFormat();
    const sheetLengthM = Math.max(fmtInfo.lengthM, fmtInfo.widthM);
    const sheetWidthM = Math.min(fmtInfo.lengthM, fmtInfo.widthM);
    const sheetAreaM2 = sheetLengthM * sheetWidthM;
    const kerfMm = 5;
    const layouts = this.sheetLayoutByZone();

    const cutInputs: PackableCutInput[] = [];
    for (const zl of layouts) {
      for (const cell of zl.cells) {
        if (cell.status !== 'cut') continue;
        cutInputs.push({
          id: `${zl.zoneId}::${cell.key}`,
          zoneId: zl.zoneId,
          zoneLabel: zl.label,
          zoneColor: zl.color,
          cellKey: cell.key,
          wM: cell.usedWM,
          hM: cell.usedHM,
          usableAreaM2: cell.usableAreaM2,
          usablePct: cell.usablePct,
          planX: cell.x,
          planY: cell.y,
          planW: cell.w,
          planH: cell.h,
          planCenterX: cell.clipCenterX,
          planCenterY: cell.clipCenterY,
        });
      }
    }

    const packed = packCutPieces2D(cutInputs, sheetLengthM, sheetWidthM, kerfMm / 1000);
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const placementsByKey: Record<string, CutoffPlacement> = {};
    const motherSheets: MotherSheetPlan[] = [];

    let totalUsedAreaM2 = 0;
    let totalWasteAreaM2 = 0;
    let sharedMotherCount = 0;
    let reusedPieceCount = 0;

    packed.forEach((bin, idx) => {
      const code = `M${String(idx + 1).padStart(2, '0')}`;
      const isShared = bin.placements.length > 1;
      const color = isShared
        ? MOTHER_SHEET_COLORS[idx % MOTHER_SHEET_COLORS.length]
        : '#64748B';
      if (isShared) sharedMotherCount++;

      let usedAreaM2 = 0;
      const zoneSet = new Set<string>();
      const placements: CutoffPlacement[] = bin.placements.map((pl, pIdx) => {
        const suffix =
          pIdx < letters.length ? letters[pIdx] : `${letters[pIdx % letters.length]}${Math.floor(pIdx / letters.length)}`;
        const pieceCode = `${code}-${suffix}`;
        const role: 'primary' | 'reused' = pIdx === 0 ? 'primary' : 'reused';
        if (role === 'reused') reusedPieceCount++;
        const rectArea = Math.min(sheetAreaM2, pl.placedWM * pl.placedHM);
        usedAreaM2 += Math.min(rectArea, pl.input.usableAreaM2 > 0 ? pl.input.usableAreaM2 : rectArea);
        zoneSet.add(pl.input.zoneLabel);

        const item: CutoffPlacement = {
          pieceCode,
          motherCode: code,
          motherColor: color,
          zoneId: pl.input.zoneId,
          zoneLabel: pl.input.zoneLabel,
          zoneColor: pl.input.zoneColor,
          cellKey: pl.input.cellKey,
          sheetXM: pl.sheetXM,
          sheetYM: pl.sheetYM,
          placedWM: pl.placedWM,
          placedHM: pl.placedHM,
          origWM: pl.input.wM,
          origHM: pl.input.hM,
          rotated: pl.rotated,
          usableAreaM2: pl.input.usableAreaM2,
          usablePct: pl.input.usablePct,
          planX: pl.input.planX,
          planY: pl.input.planY,
          planW: pl.input.planW,
          planH: pl.input.planH,
          planCenterX: pl.input.planCenterX,
          planCenterY: pl.input.planCenterY,
          role,
        };
        placementsByKey[pl.input.id] = item;
        return item;
      });

      const clampedUsed = Math.min(sheetAreaM2, usedAreaM2);
      const wasteAreaM2 = Math.max(0, sheetAreaM2 - clampedUsed);
      totalUsedAreaM2 += clampedUsed;
      totalWasteAreaM2 += wasteAreaM2;

      motherSheets.push({
        code,
        index: idx + 1,
        color,
        lengthM: sheetLengthM,
        widthM: sheetWidthM,
        sheetAreaM2,
        placements,
        usedAreaM2: clampedUsed,
        wasteAreaM2,
        utilizationPct: sheetAreaM2 > 0 ? (clampedUsed / sheetAreaM2) * 100 : 0,
        isShared,
        zonesTouched: Array.from(zoneSet),
      });
    });

    const motherSheetCount = motherSheets.length;
    const totalCutPieces = cutInputs.length;
    const totalMotherArea = motherSheetCount * sheetAreaM2;

    return {
      formatLabel: fmtInfo.label,
      sheetLengthM,
      sheetWidthM,
      sheetAreaM2,
      kerfMm,
      motherSheets,
      placementsByKey,
      totalCutPieces,
      reusedPieceCount,
      motherSheetCount,
      sharedMotherCount,
      sheetsSaved: Math.max(0, totalCutPieces - motherSheetCount),
      avgUtilizationPct: totalMotherArea > 0 ? (totalUsedAreaM2 / totalMotherArea) * 100 : 0,
      totalUsedAreaM2,
      totalWasteAreaM2,
    };
  });

  readonly rotationDashboard = computed<RotationDashboardSummary>(() => {
    const zones = this.zoneBreakdown();
    const inp = this.inputs();
    const p = this.plan();
    const rc = this.rotationConfig();
    const fmtInfo = this.activeSheetFormat();
    const boardInfo = this.selectedBoard();
    const commLenM = p.ht20CommercialLengthM > 0 ? p.ht20CommercialLengthM : 3.9;

    const primActive = inp.usePrimaryBeams !== false;
    const primMult: 1 | 2 = inp.primaryBeamMultiplier === 2 ? 2 : 1;
    const primWeightUnit = this.activePrimaryWeightKgM();
    const primCat = this.selectedPrimaryBeam();
    const primaryBeamLabel = primCat.isCustom ? inp.primaryBeamName || primCat.name : primCat.name;

    const secActive = inp.useSecondaryBeams !== false;
    const secMult: 1 | 2 = inp.secondaryBeamMultiplier === 2 ? 2 : 1;
    const secWeightUnit = this.activeSecondaryWeightKgM();
    const secCat = this.selectedCommercialJoist();
    const secondaryBeamLabel = secCat.isCustom ? inp.joistName || secCat.name : secCat.name;

    const svM = Math.max(0.15, safeNum(inp.sv) || 0.4);
    const rawSp =
      inp.primarySyncSpacing !== false ? safeNum(inp.lVigueta) : safeNum(inp.primarySpacingM);
    const spM = Math.max(0.5, rawSp || 2.0);
    const sxM = Math.max(0.4, safeNum(inp.propSx) || 1.5);
    const syM = Math.max(0.4, safeNum(inp.propSy) || 1.5);

    const assemblePourDays = Math.max(1, Math.round(safeNum(rc.assemblePourDays) || 3));
    const mainFormworkDays = Math.max(1, Math.round(safeNum(rc.mainFormworkDays) || 5));
    const reshoringTotalDays = Math.max(mainFormworkDays, Math.round(safeNum(rc.reshoringTotalDays) || 21));
    const cycleStepDays = assemblePourDays + mainFormworkDays;
    const reshoringPct = Math.max(10, Math.min(100, safeNum(rc.reshoringPct) || 50));
    const reshoringSxM = Math.max(0.5, safeNum(rc.reshoringSxM) || 2.0);
    const reshoringSyM = Math.max(0.5, safeNum(rc.reshoringSyM) || 2.0);

    let hasTheoreticalBeams = false;
    let hasTheoreticalSupports = false;

    const rawSectors: SectorRotationRow[] = zones.map((z, idx) => {
      const hasPlanBeams = z.primaryAxisLengthM + z.secondaryAxisLengthM > 0.05;
      const beamSource: 'plan' | 'theoretical' = hasPlanBeams ? 'plan' : 'theoretical';
      if (!hasPlanBeams) hasTheoreticalBeams = true;

      const secondaryAxisLengthM = hasPlanBeams
        ? z.secondaryAxisLengthM
        : z.netAreaM2 > 0
          ? z.netAreaM2 / svM
          : 0;
      const primaryAxisLengthM = hasPlanBeams
        ? z.primaryAxisLengthM
        : z.netAreaM2 > 0
          ? z.netAreaM2 / spM
          : 0;
      const secondaryLengthM = secActive ? secondaryAxisLengthM * secMult : 0;
      const primaryLengthM = primActive ? primaryAxisLengthM * primMult : 0;
      const primaryPieces = primaryLengthM > 0 ? Math.ceil(primaryLengthM / commLenM) : 0;
      const secondaryPieces = secondaryLengthM > 0 ? Math.ceil(secondaryLengthM / commLenM) : 0;
      const primaryWeightKg = primaryLengthM * primWeightUnit;
      const secondaryWeightKg = secondaryLengthM * secWeightUnit;

      const hasPlanSupports = z.propCount > 0 || z.towerCount > 0;
      const supportSource: 'plan' | 'theoretical' = hasPlanSupports ? 'plan' : 'theoretical';
      if (!hasPlanSupports) hasTheoreticalSupports = true;

      const assemblyProps = hasPlanSupports
        ? z.propCount
        : z.netAreaM2 > 0
          ? Math.ceil(z.netAreaM2 / (sxM * syM))
          : 0;
      const towerCount = hasPlanSupports ? z.towerCount : Math.floor(assemblyProps / 4);

      const reshoringProps =
        rc.reshoringMode === 'grid'
          ? z.netAreaM2 > 0
            ? Math.ceil(z.netAreaM2 / (reshoringSxM * reshoringSyM))
            : 0
          : Math.ceil(assemblyProps * (reshoringPct / 100));

      const startDay = idx * cycleStepDays + 1;
      const pourDay = startDay + assemblePourDays - 1;
      const stripMainDay = pourDay + mainFormworkDays;
      const removeReshoringDay = Math.max(stripMainDay, pourDay + reshoringTotalDays);

      return {
        id: z.id,
        index: idx + 1,
        label: z.label,
        color: z.color,
        grossAreaM2: z.grossAreaM2,
        voidCount: z.voidCount,
        voidAreaM2: z.voidAreaM2,
        netAreaM2: z.netAreaM2,
        sharePct: z.sharePct,
        widthM: z.widthM,
        svM,
        spM,
        sxM,
        syM,
        fullSheetCount: z.fullSheetCount,
        cutSheetCount: z.cutSheetCount,
        sheetPurchaseCount: z.sheetPurchaseCount,
        sheetWastePct: z.sheetWastePct,
        beamSource,
        primaryAxisLengthM,
        primaryLengthM,
        primaryPieces,
        primaryWeightKg,
        secondaryAxisLengthM,
        secondaryLengthM,
        secondaryPieces,
        secondaryWeightKg,
        totalHt20LengthM: primaryLengthM + secondaryLengthM,
        totalHt20Pieces: primaryPieces + secondaryPieces,
        totalBeamsWeightKg: primaryWeightKg + secondaryWeightKg,
        supportSource,
        towerCount,
        assemblyProps,
        reshoringProps,
        startDay,
        pourDay,
        stripMainDay,
        removeReshoringDay,
        simultaneousReshoringPropsDuringMain: 0,
      };
    });

    const totalDurationDays =
      rawSectors.length > 0 ? Math.max(...rawSectors.map((s) => s.removeReshoringDay)) : 0;

    // Day-by-day reshoring & active assembly props simulation
    const dailyReshoringCurve: {
      day: number;
      assemblyProps: number;
      reshoringProps: number;
      activeLabel: string;
    }[] = [];
    let reshoringPeakProps = 0;
    let reshoringPeakDay = 0;
    let reshoringPeakZones: string[] = [];

    for (let day = 1; day <= totalDurationDays; day++) {
      let activeAssembly = 0;
      let activeReshoring = 0;
      const activeNames: string[] = [];
      const reshoreNames: string[] = [];
      for (const s of rawSectors) {
        if (day >= s.startDay && day <= s.stripMainDay) {
          activeAssembly += s.assemblyProps;
          activeNames.push(s.label);
        } else if (day > s.stripMainDay && day <= s.removeReshoringDay) {
          activeReshoring += s.reshoringProps;
          reshoreNames.push(s.label);
        }
      }
      dailyReshoringCurve.push({
        day,
        assemblyProps: activeAssembly,
        reshoringProps: activeReshoring,
        activeLabel: activeNames.join(', ') || 'Curado',
      });
      if (activeReshoring > reshoringPeakProps) {
        reshoringPeakProps = activeReshoring;
        reshoringPeakDay = day;
        reshoringPeakZones = reshoreNames;
      }
    }

    // Also compute simultaneous reshoring during each sector's startDay (when main set rotates in)
    const sectors = rawSectors.map((s) => {
      let simReshore = 0;
      for (const other of rawSectors) {
        if (other.id === s.id) continue;
        if (s.startDay > other.stripMainDay && s.startDay <= other.removeReshoringDay) {
          simReshore += other.reshoringProps;
        }
      }
      return { ...s, simultaneousReshoringPropsDuringMain: simReshore };
    });

    const sum = (fn: (s: SectorRotationRow) => number) =>
      sectors.reduce((acc, s) => acc + fn(s), 0);
    const maxOf = (fn: (s: SectorRotationRow) => number) =>
      sectors.length > 0 ? Math.max(...sectors.map(fn)) : 0;

    const totalGrossAreaM2 = sum((s) => s.grossAreaM2);
    const totalVoidAreaM2 = sum((s) => s.voidAreaM2);
    const totalNetAreaM2 = sum((s) => s.netAreaM2);

    const allSheets = sum((s) => s.sheetPurchaseCount);
    const allPrimaryM = sum((s) => s.primaryLengthM);
    const allPrimaryPieces = allPrimaryM > 0 ? Math.ceil(allPrimaryM / commLenM) : 0;
    const allPrimaryWeightKg = sum((s) => s.primaryWeightKg);
    const allSecondaryM = sum((s) => s.secondaryLengthM);
    const allSecondaryPieces = allSecondaryM > 0 ? Math.ceil(allSecondaryM / commLenM) : 0;
    const allSecondaryWeightKg = sum((s) => s.secondaryWeightKg);
    const allTotalHt20M = allPrimaryM + allSecondaryM;
    const allTotalHt20Pieces = allPrimaryPieces + allSecondaryPieces;
    const allBeamsWeightKg = allPrimaryWeightKg + allSecondaryWeightKg;
    const allTowers = sum((s) => s.towerCount);
    const allAssemblyProps = sum((s) => s.assemblyProps);
    const allReshoringProps = sum((s) => s.reshoringProps);

    // 1 fixed set sized to the largest single front
    const baseSetSheets = maxOf((s) => s.sheetPurchaseCount);
    const baseSetFullSheets = maxOf((s) => s.fullSheetCount);
    const baseSetCutSheets = maxOf((s) => s.cutSheetCount);
    const baseSetPrimaryM = maxOf((s) => s.primaryLengthM);
    const baseSetPrimaryPieces = baseSetPrimaryM > 0 ? Math.ceil(baseSetPrimaryM / commLenM) : 0;
    const baseSetPrimaryWeightKg = baseSetPrimaryM * primWeightUnit;
    const baseSetSecondaryM = maxOf((s) => s.secondaryLengthM);
    const baseSetSecondaryPieces =
      baseSetSecondaryM > 0 ? Math.ceil(baseSetSecondaryM / commLenM) : 0;
    const baseSetSecondaryWeightKg = baseSetSecondaryM * secWeightUnit;
    const baseSetTotalHt20M = baseSetPrimaryM + baseSetSecondaryM;
    const baseSetTotalHt20Pieces = baseSetPrimaryPieces + baseSetSecondaryPieces;
    const baseSetBeamsWeightKg = baseSetPrimaryWeightKg + baseSetSecondaryWeightKg;
    const baseSetTowers = maxOf((s) => s.towerCount);
    const baseSetAssemblyProps = maxOf((s) => s.assemblyProps);

    // Peak simultaneous props on site (active main set + previous fronts still in reshoring)
    let totalPropsOnSite = baseSetAssemblyProps;
    for (const pt of dailyReshoringCurve) {
      if (pt.assemblyProps + pt.reshoringProps > totalPropsOnSite) {
        totalPropsOnSite = pt.assemblyProps + pt.reshoringProps;
      }
    }

    const mkRow = (
      element: string,
      unit: string,
      detail: string,
      allAtOnce: number,
      oneSetRotated: number,
      accent: RotationComparisonRow['accent'] = 'default',
    ): RotationComparisonRow => {
      const savingsQty = Math.max(0, allAtOnce - oneSetRotated);
      const savingsPct = allAtOnce > 0 ? (savingsQty / allAtOnce) * 100 : 0;
      return { element, unit, detail, allAtOnce, oneSetRotated, savingsQty, savingsPct, accent };
    };

    const comparisonRows: RotationComparisonRow[] = [
      mkRow(
        'Tablero / Láminas',
        'und',
        fmtInfo.label,
        allSheets,
        baseSetSheets,
      ),
      mkRow(
        'Vigas Primarias (longitud)',
        'm',
        primActive
          ? `${primaryBeamLabel} · ×${primMult} · Sp ${spM.toFixed(2)} m`
          : 'Desactivadas en configuración',
        allPrimaryM,
        baseSetPrimaryM,
        'primary',
      ),
      mkRow(
        'Vigas Primarias (piezas)',
        'pzas',
        primActive
          ? `Largo ${commLenM.toFixed(2)} m · ${allPrimaryWeightKg.toFixed(0)} vs ${baseSetPrimaryWeightKg.toFixed(0)} kg`
          : 'Omitidas',
        allPrimaryPieces,
        baseSetPrimaryPieces,
        'primary',
      ),
      mkRow(
        'Vigas Secundarias (longitud)',
        'm',
        secActive
          ? `${secondaryBeamLabel} · ×${secMult} · Sv ${svM.toFixed(2)} m`
          : 'Desactivadas en configuración',
        allSecondaryM,
        baseSetSecondaryM,
        'secondary',
      ),
      mkRow(
        'Vigas Secundarias (piezas)',
        'pzas',
        secActive
          ? `Largo ${commLenM.toFixed(2)} m · ${allSecondaryWeightKg.toFixed(0)} vs ${baseSetSecondaryWeightKg.toFixed(0)} kg`
          : 'Omitidas',
        allSecondaryPieces,
        baseSetSecondaryPieces,
        'secondary',
      ),
      mkRow(
        'Total Vigas (Prim. + Sec.)',
        'pzas',
        `${allTotalHt20M.toFixed(0)} m vs ${baseSetTotalHt20M.toFixed(0)} m`,
        allTotalHt20Pieces,
        baseSetTotalHt20Pieces,
      ),
      mkRow(
        'Peso acumulado vigas',
        'kg',
        `${(allBeamsWeightKg / 1000).toFixed(2)} t vs ${(baseSetBeamsWeightKg / 1000).toFixed(2)} t`,
        allBeamsWeightKg,
        baseSetBeamsWeightKg,
      ),
      mkRow(
        'Torres cimbra (módulos)',
        'und',
        '4 puntales por torre',
        allTowers,
        baseSetTowers,
      ),
      mkRow(
        'Puntales de armado (juego activo)',
        'und',
        `Grilla ${sxM.toFixed(2)}×${syM.toFixed(2)} m`,
        allAssemblyProps,
        baseSetAssemblyProps,
      ),
      mkRow(
        'Tacos de reapuntalamiento (pico)',
        'und',
        rc.reshoringMode === 'grid'
          ? `Grilla ${reshoringSxM.toFixed(2)}×${reshoringSyM.toFixed(2)} m · ${reshoringTotalDays} d`
          : `${reshoringPct}% puntales · ${reshoringTotalDays} d`,
        allReshoringProps,
        reshoringPeakProps,
        'reshoring',
      ),
      mkRow(
        'TOTAL Puntales + Tacos en obra',
        'und',
        'Juego activo + reapunt. simultáneo',
        allAssemblyProps,
        totalPropsOnSite,
        'total',
      ),
    ];

    return {
      sectors,
      formatLabel: fmtInfo.label,
      boardThicknessLabel: boardInfo.thicknessLabel,
      ht20CommercialLengthM: commLenM,
      totalGrossAreaM2,
      totalVoidAreaM2,
      totalNetAreaM2,
      totalDurationDays,
      cycleStepDays,
      reshoringPeakProps,
      reshoringPeakDay,
      reshoringPeakZones,
      baseSetSheets,
      baseSetFullSheets,
      baseSetCutSheets,
      baseSetPrimaryM,
      baseSetPrimaryPieces,
      baseSetSecondaryM,
      baseSetSecondaryPieces,
      baseSetTotalHt20M,
      baseSetTotalHt20Pieces,
      baseSetTowers,
      baseSetAssemblyProps,
      primaryBeamLabel,
      primaryBeamActive: primActive,
      primaryBeamMultiplier: primMult,
      primaryBeamWeightKgM: primWeightUnit,
      secondaryBeamLabel,
      secondaryBeamActive: secActive,
      secondaryBeamMultiplier: secMult,
      secondaryBeamWeightKgM: secWeightUnit,
      allPrimaryWeightKg,
      allSecondaryWeightKg,
      allBeamsWeightKg,
      baseSetPrimaryWeightKg,
      baseSetSecondaryWeightKg,
      baseSetBeamsWeightKg,
      totalPropsOnSite,
      hasTheoreticalBeams,
      hasTheoreticalSupports,
      comparisonRows,
      dailyReshoringCurve,
    };
  });

  readonly axisIntersections = computed<AxisIntersection[]>(() => {
    const p = this.plan();
    const g = p.axisGrid;
    if (!g.enabled) return [];
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const result: AxisIntersection[] = [];
    for (const ax of g.xAxes) {
      const x = g.originX + ax.offsetM * ppm;
      for (const ay of g.yAxes) {
        const y = g.originY + ay.offsetM * ppm;
        result.push({
          axisXId: ax.id,
          axisYId: ay.id,
          labelX: ax.label,
          labelY: ay.label,
          key: `${ax.label} / ${ay.label}`,
          x,
          y,
        });
      }
    }
    return result;
  });

  readonly autoClearSpans = computed<AutoClearSpanSummary>(() => {
    const p = this.plan();
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const g = p.axisGrid;
    const xAxisMap = new Map(g.xAxes.map((a) => [a.id, a]));
    const yAxisMap = new Map(g.yAxes.map((a) => [a.id, a]));
    const towers = p.elements
      .filter((e): e is TowerElement => e.kind === 'tower')
      .map((t) => ({ el: t, box: getTowerBoxPx(t, ppm) }));

    if (towers.length < 2) {
      return { gaps: [], maxX: null, maxY: null, critical: null };
    }

    const gaps: ClearSpanGap[] = [];

    // Vertical clear spans (along Y between consecutive towers sharing X strip)
    for (let i = 0; i < towers.length; i++) {
      const a = towers[i];
      let best: (typeof towers)[number] | null = null;
      let bestGapPx = Infinity;
      for (let j = 0; j < towers.length; j++) {
        if (i === j) continue;
        const b = towers[j];
        if (b.box.top <= a.box.bottom + 2) continue;
        const sameAxis = a.el.axisXId && b.el.axisXId && a.el.axisXId === b.el.axisXId;
        const overlapX = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        if (!sameAxis && overlapX <= 6) continue;
        const gapPx = b.box.top - a.box.bottom;
        if (gapPx < bestGapPx) {
          bestGapPx = gapPx;
          best = b;
        }
      }
      if (best && bestGapPx > 2) {
        const axA = a.el.axisXId ? xAxisMap.get(a.el.axisXId) : undefined;
        const ayA = a.el.axisYId ? yAxisMap.get(a.el.axisYId) : undefined;
        const ayB = best.el.axisYId ? yAxisMap.get(best.el.axisYId) : undefined;
        const refYA = ayA ? g.originY + ayA.offsetM * ppm : a.box.cy;
        const refYB = ayB ? g.originY + ayB.offsetM * ppm : best.box.cy;
        const centerDistM = Math.abs(refYB - refYA) / ppm;
        const deductFromM = Math.max(0, (a.box.bottom - refYA) / ppm);
        const deductToM = Math.max(0, (refYB - best.box.top) / ppm);
        const midX = (Math.max(a.box.left, best.box.left) + Math.min(a.box.right, best.box.right)) / 2;
        gaps.push({
          direction: 'y',
          axisLabel: axA ? `Eje ${axA.label}` : a.el.label,
          fromLabel: ayA ? ayA.label : a.el.label,
          toLabel: ayB ? ayB.label : best.el.label,
          centerDistM,
          deductFromM,
          deductToM,
          clearSpanM: bestGapPx / ppm,
          x1: Number.isFinite(midX) ? midX : a.box.cx,
          y1: a.box.bottom,
          x2: Number.isFinite(midX) ? midX : a.box.cx,
          y2: best.box.top,
        });
      }
    }

    // Horizontal clear spans (along X between consecutive towers sharing Y strip)
    for (let i = 0; i < towers.length; i++) {
      const a = towers[i];
      let best: (typeof towers)[number] | null = null;
      let bestGapPx = Infinity;
      for (let j = 0; j < towers.length; j++) {
        if (i === j) continue;
        const b = towers[j];
        if (b.box.left <= a.box.right + 2) continue;
        const sameAxis = a.el.axisYId && b.el.axisYId && a.el.axisYId === b.el.axisYId;
        const overlapY = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (!sameAxis && overlapY <= 6) continue;
        const gapPx = b.box.left - a.box.right;
        if (gapPx < bestGapPx) {
          bestGapPx = gapPx;
          best = b;
        }
      }
      if (best && bestGapPx > 2) {
        const ayA = a.el.axisYId ? yAxisMap.get(a.el.axisYId) : undefined;
        const axA = a.el.axisXId ? xAxisMap.get(a.el.axisXId) : undefined;
        const axB = best.el.axisXId ? xAxisMap.get(best.el.axisXId) : undefined;
        const refXA = axA ? g.originX + axA.offsetM * ppm : a.box.cx;
        const refXB = axB ? g.originX + axB.offsetM * ppm : best.box.cx;
        const centerDistM = Math.abs(refXB - refXA) / ppm;
        const deductFromM = Math.max(0, (a.box.right - refXA) / ppm);
        const deductToM = Math.max(0, (refXB - best.box.left) / ppm);
        const midY = (Math.max(a.box.top, best.box.top) + Math.min(a.box.bottom, best.box.bottom)) / 2;
        gaps.push({
          direction: 'x',
          axisLabel: ayA ? `Eje ${ayA.label}` : a.el.label,
          fromLabel: axA ? axA.label : a.el.label,
          toLabel: axB ? axB.label : best.el.label,
          centerDistM,
          deductFromM,
          deductToM,
          clearSpanM: bestGapPx / ppm,
          x1: a.box.right,
          y1: Number.isFinite(midY) ? midY : a.box.cy,
          x2: best.box.left,
          y2: Number.isFinite(midY) ? midY : a.box.cy,
        });
      }
    }

    let maxX: ClearSpanGap | null = null;
    let maxY: ClearSpanGap | null = null;
    for (const gap of gaps) {
      if (gap.direction === 'x' && (!maxX || gap.clearSpanM > maxX.clearSpanM)) maxX = gap;
      if (gap.direction === 'y' && (!maxY || gap.clearSpanM > maxY.clearSpanM)) maxY = gap;
    }
    const critical =
      maxX && maxY
        ? maxY.clearSpanM >= maxX.clearSpanM
          ? maxY
          : maxX
        : maxY ?? maxX;

    return { gaps, maxX, maxY, critical };
  });

  showToast(message: string): void {
    this.toastMessage.set(message);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastMessage.set(null);
    }, 3200);
  }

  patchInputs(patch: Partial<FormworkInputs>): void {
    this.inputs.update((curr) => ({ ...curr, ...patch }));
  }

  selectBoard(id: string): void {
    const item = CATALOGOS.tableros.find((b) => b.id === id);
    if (!item) return;
    this.patchInputs({ boardCatalogId: item.id });
    this.showToast(`Tablero seleccionado: ${item.name}.`);
  }

  applyBoardSv(): void {
    const rec = this.results().deck.svCommercial;
    if (rec > 0) {
      this.patchInputs({ sv: Number(rec.toFixed(2)) });
      this.showToast(`Separación Sv del tablero aplicada a viguetas: ${rec.toFixed(2)} m.`);
    }
  }

  setPropDesignMode(mode: PropDesignMode): void {
    this.patchInputs({ propDesignMode: mode });
  }

  selectPropModulation(sx: number, sy: number): void {
    const area = Number((sx * sy).toFixed(2));
    this.patchInputs({
      propDesignMode: 'design',
      propSx: sx,
      propSy: sy,
      aAfC: area,
    });
    this.showToast(`Modulación seleccionada: ${sx.toFixed(2)} m × ${sy.toFixed(2)} m (Aaf = ${area.toFixed(2)} m²).`);
  }

  switchToHeavyTower(): void {
    this.selectCommercialProp('torre_pesada');
    this.showToast('Cambiado a Torre de Cimbra (Carga Pesada · φRn = 5000 kgf).');
  }

  selectCommercialJoist(id: string): void {
    const item = CATALOGOS.viguetas.find((j) => j.id === id);
    if (!item) return;
    if (item.isCustom) {
      this.patchInputs({ joistCatalogId: item.id, joistName: item.name });
      return;
    }
    this.patchInputs({
      joistCatalogId: item.id,
      joistName: item.name,
      phiMn: item.phiMn,
      phiVn: item.phiVn,
      joistCatalogRn: item.catalogRn,
      secondaryWeightKgM: item.weightKgM,
    });
  }

  selectPrimaryBeam(id: string): void {
    const item = CATALOGOS.viguetas.find((j) => j.id === id);
    if (!item) return;
    if (item.isCustom) {
      this.patchInputs({ primaryBeamCatalogId: item.id, primaryBeamName: item.name });
      return;
    }
    this.patchInputs({
      primaryBeamCatalogId: item.id,
      primaryBeamName: item.name,
      primaryPhiMn: item.phiMn,
      primaryPhiVn: item.phiVn,
      primaryCatalogRn: item.catalogRn,
      primaryWeightKgM: item.weightKgM,
    });
  }

  syncPrimarySpanFromSx(): void {
    const sx = safeNum(this.inputs().propSx) || 1.5;
    this.patchInputs({ primarySpanM: Number(sx.toFixed(2)) });
    this.showToast(`Luz de viga primaria Lp sincronizada con Sx = ${sx.toFixed(2)} m.`);
  }

  selectCommercialProp(id: string): void {
    const item = CATALOGOS.parales.find((p) => p.id === id);
    if (!item) return;
    if (item.isCustom) {
      this.patchInputs({ propCatalogId: item.id });
      return;
    }
    const h = this.inputs().clearHeight;
    const lookup = lookupCommercialPropCapacity(item.id, h, this.inputs().phiRn);
    this.patchInputs({
      propCatalogId: item.id,
      phiRn: lookup.outOfRange ? 0 : lookup.capacityKg,
    });
  }

  setClearHeight(heightM: number): void {
    const cleanH = Math.max(0.5, Math.min(12, safeNum(heightM)));
    const id = this.inputs().propCatalogId;
    const lookup = lookupCommercialPropCapacity(id, cleanH, this.inputs().phiRn);
    const isCustom = id === 'custom';
    this.patchInputs({
      clearHeight: Number(cleanH.toFixed(2)),
      ...(isCustom ? {} : { phiRn: lookup.outOfRange ? 0 : lookup.capacityKg }),
    });
  }

  selectPropFromPdfCatalog(code: string, heightM?: number): void {
    const prop = PROP_CATALOG.find((p) => p.code === code);
    if (!prop) return;
    const targetH = heightM ?? this.inputs().clearHeight;
    const clampedH = Math.min(Math.max(targetH, prop.minHeightM), prop.maxHeightM);
    const { capacityKg } = interpolatePropCapacity(prop, clampedH);
    this.patchInputs({
      propCatalogId: 'custom',
      propCode: prop.code,
      clearHeight: Number(clampedH.toFixed(2)),
      phiRn: capacityKg,
    });
    this.showToast(`${prop.name} (${prop.code}) aplicado en modo personalizado: φRn = ${capacityKg} kgf.`);
  }

  setSlabType(slabType: SlabType): void {
    this.inputs.update((curr) => {
      if (slabType === 'maciza') {
        return {
          ...curr,
          slabType,
          includeLoseta: true,
          includeNervios: false,
          hL: curr.hL < 0.08 ? 0.15 : curr.hL,
        };
      }
      if (slabType === 'vigas') {
        return {
          ...curr,
          slabType,
          includeLoseta: false,
          includeNervios: false,
          includeVigas: true,
        };
      }
      return {
        ...curr,
        slabType,
        includeLoseta: true,
        includeNervios: true,
        hL: curr.hL >= 0.14 ? 0.05 : curr.hL || 0.05,
        bw: curr.bw || 0.12,
        hn: curr.hn || 0.4,
        s: curr.s || 0.8,
      };
    });
  }

  loadClassExample(): void {
    this.inputs.set({ ...CLASS_EXAMPLE_INPUTS });
    this.showToast('Ejemplo de clase cargado (W_TC = 699.81 kgf/m²).');
  }

  clearData(): void {
    this.inputs.set({ ...EMPTY_INPUTS });
    this.showToast('Datos geométricos limpiados.');
  }

  applySv(sv: number): void {
    const clean = Math.max(0.15, Math.min(2.0, Number(sv.toFixed(2))));
    this.patchInputs({ sv: clean });
    this.showToast(`Separación Sv aplicada: ${clean.toFixed(2)} m.`);
  }

  applyOptimalSv(): void {
    const maxSv = this.results().svMaxRecommended;
    if (maxSv > 0 && Number.isFinite(maxSv)) {
      const practical = Math.max(0.15, Math.floor(maxSv * 20) / 20);
      this.patchInputs({ sv: Number(practical.toFixed(2)) });
      this.showToast(`Separación Sv ajustada a ${practical.toFixed(2)} m.`);
    }
  }

  applyOptimalAaf(): void {
    const maxAaf = this.results().aAfMax;
    if (maxAaf > 0 && Number.isFinite(maxAaf)) {
      const safe = Math.max(0.25, Math.floor(maxAaf * 20) / 20);
      this.patchInputs({ aAfC: Number(safe.toFixed(2)) });
      this.showToast(`Área aferente ajustada a ${safe.toFixed(2)} m².`);
    }
  }

  // --- Formwork Area & Manual Voids Operations ---
  addManualVoid(category: ObstacleCategory = 'buitron'): void {
    const curr = this.inputs().manualVoids ?? [];
    const nextIdx = curr.length + 1;
    const item: ManualVoidItem = {
      id: `mv_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      label: `VAC-${String(nextIdx).padStart(2, '0')}`,
      category,
      widthM: 1.5,
      lengthM: 2.0,
      areaM2: 3.0,
      fromPlan: false,
    };
    this.patchInputs({
      manualVoids: [...curr, item],
      areaSource: 'manual',
    });
  }

  updateManualVoid(id: string, patch: Partial<ManualVoidItem>): void {
    const curr = this.inputs().manualVoids ?? [];
    const next = curr.map((v) => {
      if (v.id !== id) return v;
      const merged = { ...v, ...patch, fromPlan: false };
      if (patch.widthM !== undefined || patch.lengthM !== undefined) {
        const w = safeNum(merged.widthM);
        const l = safeNum(merged.lengthM);
        merged.widthM = w;
        merged.lengthM = l;
        merged.areaM2 = Number((w * l).toFixed(2));
      } else if (patch.areaM2 !== undefined) {
        merged.areaM2 = safeNum(patch.areaM2);
      }
      return merged;
    });
    this.patchInputs({ manualVoids: next, areaSource: 'manual' });
  }

  removeManualVoid(id: string): void {
    const curr = this.inputs().manualVoids ?? [];
    this.patchInputs({
      manualVoids: curr.filter((v) => v.id !== id),
      areaSource: 'manual',
    });
  }

  syncAreasFromPlan(): void {
    const bom = this.planBom();
    const p = this.plan();
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const ppm2 = ppm * ppm;
    const planVoids = this.voidZones();
    if (bom.formworkZoneCount === 0 && planVoids.length === 0) {
      this.showToast('No hay zonas ni vacíos dibujados en el plano todavía.');
      return;
    }
    const mappedVoids: ManualVoidItem[] = planVoids.map((z) => {
      const b = polygonBounds(z.points);
      const wM = Number(((b.maxX - b.minX) / ppm).toFixed(2));
      const lM = Number(((b.maxY - b.minY) / ppm).toFixed(2));
      const areaM2 = Number((polygonAreaPx(z.points) / ppm2).toFixed(2));
      const cat: ObstacleCategory = z.category === 'losa' ? 'otro' : z.category;
      return {
        id: `pv_${z.id}`,
        label: z.label,
        category: cat,
        widthM: wM,
        lengthM: lM,
        areaM2,
        fromPlan: true,
      };
    });
    const nextGross =
      bom.formworkZoneCount > 0
        ? Number(bom.grossAreaM2.toFixed(2))
        : this.inputs().formworkGrossAreaM2;
    this.patchInputs({
      formworkGrossAreaM2: nextGross,
      manualVoids: mappedVoids,
      areaSource: 'plan',
    });
    const net = Math.max(0, nextGross - mappedVoids.reduce((a, v) => a + v.areaM2, 0));
    this.showToast(
      `Áreas sincronizadas desde el plano: Bruta ${nextGross.toFixed(2)} m² · Neta ${net.toFixed(2)} m² (${mappedVoids.length} vacíos).`,
    );
  }

  syncSingleZoneToCalculator(zoneId: string): void {
    const zone = this.formworkZones().find((z) => z.id === zoneId);
    if (!zone) return;
    const p = this.plan();
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const ppm2 = ppm * ppm;
    const gross = Number((polygonAreaPx(zone.points) / ppm2).toFixed(2));
    const insideVoids = this.voidZones().filter((v) => {
      const c = polygonCentroid(v.points);
      return pointInPolygon(c.x, c.y, zone.points);
    });
    const mappedVoids: ManualVoidItem[] = insideVoids.map((v) => {
      const b = polygonBounds(v.points);
      const cat: ObstacleCategory = v.category === 'losa' ? 'otro' : v.category;
      return {
        id: `pv_${v.id}`,
        label: v.label,
        category: cat,
        widthM: Number(((b.maxX - b.minX) / ppm).toFixed(2)),
        lengthM: Number(((b.maxY - b.minY) / ppm).toFixed(2)),
        areaM2: Number((polygonAreaPx(v.points) / ppm2).toFixed(2)),
        fromPlan: true,
      };
    });
    const net = Math.max(0, gross - mappedVoids.reduce((a, v) => a + v.areaM2, 0));
    this.patchInputs({
      formworkGrossAreaM2: gross,
      manualVoids: mappedVoids,
      areaSource: 'plan',
      slabLabel: `${zone.label} (${net.toFixed(1)} m² netos)`,
    });
    this.showToast(
      `"${zone.label}" enviado a Calculadora: Bruta ${gross.toFixed(2)} m² · Neta ${net.toFixed(2)} m² (${mappedVoids.length} vacíos).`,
    );
  }

  applyNetAreaToTablero(): void {
    const net = this.areaSummary().netAreaM2;
    if (net <= 0) {
      this.showToast('El área neta debe ser mayor a 0 m² para aplicarla al tablero.');
      return;
    }
    this.patchInputs({ aTablero: Number(net.toFixed(2)) });
    this.showToast(`Área de tablero (Dva) actualizada a ${net.toFixed(2)} m².`);
  }

  // --- Geometry / Void Checks ---
  isPointInAnyVoid(x: number, y: number): ZoneElement | null {
    for (const v of this.voidZones()) {
      if (pointInPolygon(x, y, v.points)) return v;
    }
    return null;
  }

  doesTowerOverlapAnyVoid(
    x: number,
    y: number,
    widthM: number,
    heightM: number,
    rotation = 0,
  ): ZoneElement | null {
    const voids = this.voidZones();
    if (voids.length === 0) return null;
    const ppm = this.plan().pixelsPerMeter > 0 ? this.plan().pixelsPerMeter : 60;
    const rawW = widthM * ppm;
    const rawH = heightM * ppm;
    const cx = x + rawW / 2;
    const cy = y + rawH / 2;
    const rotated = Math.abs(rotation % 180) === 90;
    const w = rotated ? rawH : rawW;
    const h = rotated ? rawW : rawH;
    const insetPx = 0.05 * ppm;
    for (const v of voids) {
      if (rectOverlapsPolygon(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, v.points, insetPx)) {
        return v;
      }
    }
    return null;
  }

  isPointInsideFormworkArea(x: number, y: number): boolean {
    const zones = this.formworkZones();
    if (zones.length === 0) return true;
    return zones.some((z) => pointInPolygon(x, y, z.points));
  }

  clipBeamsAroundVoids(targetVoidId?: string): number {
    const p = this.plan();
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const minLenPx = Math.max(4, 0.15 * ppm);
    const activeVoids = this.voidZones().filter((v) => !targetVoidId || v.id === targetVoidId);
    if (activeVoids.length === 0) return 0;
    const voidPolys = activeVoids.map((v) => v.points);

    let modifiedCount = 0;
    let seq = Date.now();
    const nextElements: CanvasElement[] = [];

    for (const el of p.elements) {
      if (el.kind === 'beam' && el.layer === 'secundarias') {
        const segs = clipSegmentOutsidePolygons(el.x1, el.y1, el.x2, el.y2, voidPolys, minLenPx);
        const unchanged =
          segs.length === 1 &&
          Math.abs(segs[0].x1 - el.x1) < 0.5 &&
          Math.abs(segs[0].y1 - el.y1) < 0.5 &&
          Math.abs(segs[0].x2 - el.x2) < 0.5 &&
          Math.abs(segs[0].y2 - el.y2) < 0.5;
        if (unchanged) {
          nextElements.push(el);
        } else {
          modifiedCount++;
          segs.forEach((s, idx) => {
            const beam: BeamElement = {
              id: `bs_${seq++}_${idx}`,
              kind: 'beam',
              layer: 'secundarias',
              label: segs.length > 1 ? `${el.label}.${idx + 1}` : el.label,
              x1: s.x1,
              y1: s.y1,
              x2: s.x2,
              y2: s.y2,
            };
            nextElements.push(beam);
          });
        }
      } else {
        nextElements.push(el);
      }
    }

    if (modifiedCount > 0) {
      this.pushHistory();
      this.plan.update((curr) => ({ ...curr, elements: nextElements }));
      this.showToast(
        `${modifiedCount} vigueta${modifiedCount === 1 ? '' : 's'} recortada${modifiedCount === 1 ? '' : 's'} alrededor del vacío (Ctrl+Z para deshacer).`,
      );
    } else {
      this.showToast('Ninguna vigueta secundaria cruza este vacío.');
    }
    return modifiedCount;
  }

  // --- Plan Canvas Operations ---
  updatePlanMeta(patch: Partial<Omit<PlanState, 'elements'>>): void {
    this.plan.update((p) => ({ ...p, ...patch }));
  }

  toggleLayer(layer: CanvasLayerId): void {
    this.plan.update((p) => ({
      ...p,
      layersVisible: {
        ...p.layersVisible,
        [layer]: !p.layersVisible[layer],
      },
    }));
  }

  pushHistory(): void {
    const p = this.plan();
    const snapshot: PlanSnapshot = {
      elements: p.elements.map(cloneElement),
      axisGrid: cloneAxisGrid(p.axisGrid),
      pixelsPerMeter: p.pixelsPerMeter,
      backgroundDataUrl: p.backgroundDataUrl,
      backgroundName: p.backgroundName,
      bgWidth: p.bgWidth,
      bgHeight: p.bgHeight,
      bgOpacity: p.bgOpacity,
    };
    this.undoStack.update((stack) => [...stack.slice(-29), snapshot]);
    this.redoStack.set([]);
  }

  applyCalibration(newPpm: number, keepAnchoredToAxes = true): void {
    if (!Number.isFinite(newPpm) || newPpm <= 1) return;
    this.pushHistory();
    this.plan.update((p) => ({
      ...p,
      pixelsPerMeter: newPpm,
      isCalibrated: true,
      elements: keepAnchoredToAxes
        ? repositionLinkedElements(p.elements, p.axisGrid, newPpm)
        : p.elements,
    }));
  }

  updateAxisGrid(updater: (grid: AxisGrid) => AxisGrid, recordHistory = true): void {
    if (recordHistory) this.pushHistory();
    this.plan.update((p) => {
      const nextGrid = updater(cloneAxisGrid(p.axisGrid));
      return {
        ...p,
        axisGrid: nextGrid,
        elements: repositionLinkedElements(p.elements, nextGrid, p.pixelsPerMeter),
      };
    });
  }

  setAxisOrigin(originX: number, originY: number): void {
    this.updateAxisGrid((g) => ({ ...g, enabled: true, originX, originY }), true);
    this.showToast('Origen de ejes (0,0) actualizado en el plano.');
  }

  loadClassExampleAxes(): void {
    this.updateAxisGrid(
      (g) => ({
        ...g,
        enabled: true,
        locked: false,
        showDimensions: true,
        xAxes: [
          { id: 'ax_1', label: '1', offsetM: 0 },
          { id: 'ax_2', label: '2', offsetM: 4.83 },
          { id: 'ax_3', label: '3', offsetM: 9.95 },
        ],
        yAxes: [
          { id: 'ay_a', label: 'A', offsetM: 0 },
          { id: 'ay_ap', label: "A'", offsetM: 0.63 },
          { id: 'ay_b', label: 'B', offsetM: 5.9 },
          { id: 'ay_c', label: 'C', offsetM: 8.89 },
        ],
      }),
      true,
    );
    this.showToast('Ejes del ejemplo de clase cargados (PDF pág. 8–10).');
  }

  addAxis(dir: 'x' | 'y', spacingM = 4.0, exactOffsetM?: number): void {
    this.updateAxisGrid((g) => {
      const list = dir === 'x' ? g.xAxes : g.yAxes;
      const lastOffset = list.length > 0 ? list[list.length - 1].offsetM : -spacingM;
      const nextOffset =
        exactOffsetM !== undefined
          ? Number(exactOffsetM.toFixed(2))
          : Number((list.length === 0 ? 0 : lastOffset + Math.max(0.2, spacingM)).toFixed(2));
      const label =
        dir === 'x'
          ? String(list.length + 1)
          : String.fromCharCode(65 + (list.length % 26)) + (list.length >= 26 ? "'" : '');
      const item: AxisLine = {
        id: `a${dir}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        label,
        offsetM: nextOffset,
      };
      const updated = [...list, item].sort((a, b) => a.offsetM - b.offsetM);
      return dir === 'x' ? { ...g, enabled: true, xAxes: updated } : { ...g, enabled: true, yAxes: updated };
    }, true);
  }

  removeAxis(dir: 'x' | 'y', id: string): void {
    this.updateAxisGrid((g) => {
      const list = dir === 'x' ? g.xAxes : g.yAxes;
      if (list.length <= 1) return g;
      const updated = list.filter((a) => a.id !== id);
      return dir === 'x' ? { ...g, xAxes: updated } : { ...g, yAxes: updated };
    }, true);
  }

  renameAxis(dir: 'x' | 'y', id: string, label: string): void {
    const clean = label.trim().slice(0, 6);
    if (!clean) return;
    this.updateAxisGrid((g) => {
      const list = (dir === 'x' ? g.xAxes : g.yAxes).map((a) =>
        a.id === id ? { ...a, label: clean } : a,
      );
      return dir === 'x' ? { ...g, xAxes: list } : { ...g, yAxes: list };
    }, false);
  }

  setAxisSpacing(dir: 'x' | 'y', index: number, spacingM: number): void {
    if (!Number.isFinite(spacingM) || spacingM < 0.1 || index <= 0) return;
    this.updateAxisGrid((g) => {
      const list = (dir === 'x' ? g.xAxes : g.yAxes).map((a) => ({ ...a }));
      if (index >= list.length) return g;
      const oldSpacing = list[index].offsetM - list[index - 1].offsetM;
      const delta = spacingM - oldSpacing;
      for (let i = index; i < list.length; i++) {
        list[i].offsetM = Number((list[i].offsetM + delta).toFixed(2));
      }
      return dir === 'x' ? { ...g, xAxes: list } : { ...g, yAxes: list };
    }, true);
  }

  moveAxisPx(dir: 'x' | 'y', id: string, newPosPx: number, recordHistory = false): void {
    const ppm = this.plan().pixelsPerMeter > 0 ? this.plan().pixelsPerMeter : 60;
    this.updateAxisGrid((g) => {
      const origin = dir === 'x' ? g.originX : g.originY;
      const newOffsetM = Number(((newPosPx - origin) / ppm).toFixed(2));
      const list = (dir === 'x' ? g.xAxes : g.yAxes).map((a) =>
        a.id === id ? { ...a, offsetM: newOffsetM } : a,
      );
      return dir === 'x' ? { ...g, xAxes: list } : { ...g, yAxes: list };
    }, recordHistory);
  }

  populateTowersOnAxes(opts: {
    widthM: number;
    heightM: number;
    anchorX: AnchorAlign;
    anchorY: AnchorAlign;
    mode: 'empty' | 'replace';
    onlyInsideZone?: boolean;
  }): number {
    const p = this.plan();
    const intersections = this.axisIntersections();
    if (intersections.length === 0) return 0;
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const wPx = opts.widthM * ppm;
    const hPx = opts.heightM * ppm;
    const fx = anchorFactor(opts.anchorX);
    const fy = anchorFactor(opts.anchorY);
    const hasZones = this.formworkZones().length > 0;
    const respectZones = Boolean(opts.onlyInsideZone && hasZones);

    this.pushHistory();
    const baseElements =
      opts.mode === 'replace'
        ? p.elements.filter((e) => e.kind !== 'tower')
        : [...p.elements];

    const occupied = new Set<string>();
    if (opts.mode === 'empty') {
      for (const el of baseElements) {
        if (el.kind === 'tower' && el.axisXId && el.axisYId) {
          occupied.add(`${el.axisXId}__${el.axisYId}`);
        } else if (el.kind === 'tower') {
          const box = getTowerBoxPx(el, ppm);
          for (const inter of intersections) {
            if (Math.hypot(box.cx - inter.x, box.cy - inter.y) < Math.min(wPx, hPx) * 0.45) {
              occupied.add(`${inter.axisXId}__${inter.axisYId}`);
            }
          }
        }
      }
    }

    const existingTowerCount = baseElements.filter((e) => e.kind === 'tower').length;
    const added: TowerElement[] = [];
    let skippedVoid = 0;
    let skippedOutside = 0;
    let seq = existingTowerCount + 1;
    const stamp = Date.now();
    for (const inter of intersections) {
      const k = `${inter.axisXId}__${inter.axisYId}`;
      if (occupied.has(k)) continue;
      const tx = inter.x - fx * wPx;
      const ty = inter.y - fy * hPx;
      if (respectZones && !this.isPointInsideFormworkArea(tx + wPx / 2, ty + hPx / 2)) {
        skippedOutside++;
        continue;
      }
      if (this.doesTowerOverlapAnyVoid(tx, ty, opts.widthM, opts.heightM, 0)) {
        skippedVoid++;
        continue;
      }
      added.push({
        id: `tw_${stamp}_${seq}`,
        kind: 'tower',
        layer: 'torres',
        label: `T-${String(seq).padStart(2, '0')}`,
        x: tx,
        y: ty,
        widthM: opts.widthM,
        heightM: opts.heightM,
        rotation: 0,
        anchorX: opts.anchorX,
        anchorY: opts.anchorY,
        axisXId: inter.axisXId,
        axisYId: inter.axisYId,
      });
      seq++;
    }

    this.plan.update((curr) => ({
      ...curr,
      layersVisible: { ...curr.layersVisible, torres: true },
      elements: [...baseElements, ...added],
    }));

    const parts: string[] = [];
    if (added.length > 0) parts.push(`${added.length} torres colocadas`);
    if (skippedVoid > 0) parts.push(`${skippedVoid} omitidas por vacíos`);
    if (skippedOutside > 0) parts.push(`${skippedOutside} fuera de zona`);
    if (parts.length > 0) {
      this.showToast(`${parts.join(' · ')}.`);
    } else {
      this.showToast('Todos los cruces ya tienen una torre asignada.');
    }
    return added.length;
  }

  setTowerAnchor(id: string, anchorX: AnchorAlign, anchorY: AnchorAlign): void {
    const p = this.plan();
    const target = p.elements.find((e): e is TowerElement => e.id === id && e.kind === 'tower');
    if (!target) return;
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const wPx = target.widthM * ppm;
    const hPx = target.heightM * ppm;
    const oldFx = anchorFactor(target.anchorX);
    const oldFy = anchorFactor(target.anchorY);
    const newFx = anchorFactor(anchorX);
    const newFy = anchorFactor(anchorY);

    let refX = target.x + oldFx * wPx;
    let refY = target.y + oldFy * hPx;
    if (target.axisXId) {
      const ax = p.axisGrid.xAxes.find((a) => a.id === target.axisXId);
      if (ax) refX = p.axisGrid.originX + ax.offsetM * ppm;
    }
    if (target.axisYId) {
      const ay = p.axisGrid.yAxes.find((a) => a.id === target.axisYId);
      if (ay) refY = p.axisGrid.originY + ay.offsetM * ppm;
    }

    this.updateElement(
      id,
      {
        anchorX,
        anchorY,
        x: refX - newFx * wPx,
        y: refY - newFy * hPx,
      },
      true,
    );
  }

  rotateTower90(id: string): void {
    const p = this.plan();
    const target = p.elements.find((e): e is TowerElement => e.id === id && e.kind === 'tower');
    if (!target) return;
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const oldW = target.widthM * ppm;
    const oldH = target.heightM * ppm;
    const fx = anchorFactor(target.anchorX);
    const fy = anchorFactor(target.anchorY);
    const refX = target.x + fx * oldW;
    const refY = target.y + fy * oldH;
    const nextWM = target.heightM;
    const nextHM = target.widthM;
    this.updateElement(
      id,
      {
        widthM: nextWM,
        heightM: nextHM,
        rotation: 0,
        x: refX - fx * (nextWM * ppm),
        y: refY - fy * (nextHM * ppm),
      },
      true,
    );
  }

  syncAutoSpanToCalculator(): void {
    const crit = this.autoClearSpans().critical;
    if (!crit || crit.clearSpanM <= 0) return;
    const val = Number(crit.clearSpanM.toFixed(2));
    this.patchInputs({ lVigueta: val });
    this.showToast(`Luz libre máxima L = ${val.toFixed(2)} m enviada a la calculadora.`);
  }

  setElements(elements: CanvasElement[], recordHistory = true): void {
    if (recordHistory) this.pushHistory();
    this.plan.update((p) => ({ ...p, elements }));
  }

  addElements(newEls: CanvasElement[]): void {
    this.pushHistory();
    this.plan.update((p) => ({ ...p, elements: [...p.elements, ...newEls] }));
  }

  updateElement(id: string, patch: Partial<CanvasElement>, recordHistory = false): void {
    if (recordHistory) this.pushHistory();
    this.plan.update((p) => ({
      ...p,
      elements: p.elements.map((el) =>
        el.id === id ? ({ ...el, ...patch } as CanvasElement) : el,
      ),
    }));
  }

  deleteElement(id: string): void {
    this.pushHistory();
    this.plan.update((p) => ({
      ...p,
      elements: p.elements.filter((el) => el.id !== id),
    }));
  }

  clearPlanElements(): void {
    const count = this.plan().elements.length;
    if (count === 0) return;
    this.pushHistory();
    this.plan.update((p) => ({ ...p, elements: [] }));
    this.showToast(`${count} elementos eliminados (plano y ejes conservados · Ctrl+Z para deshacer).`);
  }

  resetDemoPlan(): void {
    this.pushHistory();
    this.plan.update((p) => ({
      ...p,
      backgroundDataUrl: DEFAULT_PLAN_STATE.backgroundDataUrl,
      backgroundName: DEFAULT_PLAN_STATE.backgroundName,
      bgWidth: DEFAULT_PLAN_STATE.bgWidth,
      bgHeight: DEFAULT_PLAN_STATE.bgHeight,
      bgOpacity: DEFAULT_PLAN_STATE.bgOpacity,
      pixelsPerMeter: DEFAULT_PLAN_STATE.pixelsPerMeter,
      axisGrid: cloneAxisGrid(DEFAULT_AXIS_GRID),
      elements: DEFAULT_PLAN_STATE.elements.map(cloneElement),
    }));
    this.showToast('Distribución de ejemplo y ejes restaurados.');
  }

  loadSlab700Preset(targetAreaM2 = 700): void {
    this.pushHistory();
    // Native image public/assets/aistudio/imagen_31cac646.png is 832 × 282 px; scale 1.5x for crisp CAD workspace
    const S = 1.5;
    const bgWidth = Math.round(832 * S); // 1248
    const bgHeight = Math.round(282 * S); // 423
    const pt = (x: number, y: number) => ({ x: Number((x * S).toFixed(1)), y: Number((y * S).toFixed(1)) });

    // 4 equal-area vertical strips hugging the exact sampled top/bottom slab silhouette (cuts at x=233, 418, 604)
    const fronts: ZoneElement[] = [
      {
        id: 'slab700_f1',
        kind: 'zone',
        role: 'formwork',
        shape: 'polygon',
        category: 'losa',
        layer: 'zonas',
        label: 'Frente 1',
        color: FRONT_PALETTE[0],
        points: [
          pt(59, 29),
          pt(132, 23),
          pt(215, 31),
          pt(233, 31),
          pt(233, 218),
          pt(215, 218),
          pt(132, 227),
          pt(53, 227),
        ],
      },
      {
        id: 'slab700_f2',
        kind: 'zone',
        role: 'formwork',
        shape: 'polygon',
        category: 'losa',
        layer: 'zonas',
        label: 'Frente 2',
        color: FRONT_PALETTE[1],
        points: [
          pt(233, 31),
          pt(418, 31),
          pt(418, 230),
          pt(369, 230),
          pt(296, 219),
          pt(233, 218),
        ],
      },
      {
        id: 'slab700_f3',
        kind: 'zone',
        role: 'formwork',
        shape: 'polygon',
        category: 'losa',
        layer: 'zonas',
        label: 'Frente 3',
        color: FRONT_PALETTE[2],
        points: [
          pt(418, 31),
          pt(604, 31),
          pt(604, 218),
          pt(521, 218),
          pt(449, 230),
          pt(418, 230),
        ],
      },
      {
        id: 'slab700_f4',
        kind: 'zone',
        role: 'formwork',
        shape: 'polygon',
        category: 'losa',
        layer: 'zonas',
        label: 'Frente 4',
        color: FRONT_PALETTE[3],
        points: [
          pt(604, 31),
          pt(619, 31),
          pt(703, 23),
          pt(779, 22),
          pt(786, 145),
          pt(774, 213),
          pt(765, 222),
          pt(703, 231),
          pt(619, 218),
          pt(604, 218),
        ],
      },
    ];

    const totalAreaPx = fronts.reduce((acc, f) => acc + polygonAreaPx(f.points), 0);
    const ppm = Math.sqrt(totalAreaPx / Math.max(1, targetAreaM2));

    // 10 column axes in X & 4 in Y aligned to the circular columns visible in the slab image
    const rawXs = [60, 132, 215, 296, 369, 449, 521, 619, 703, 779];
    const rawYs = [34, 100, 150, 222];
    const originX = Number((rawXs[0] * S).toFixed(1));
    const originY = Number((rawYs[0] * S).toFixed(1));
    const xAxes: AxisLine[] = rawXs.map((rx, i) => ({
      id: `s7_x${i + 1}`,
      label: String(i + 1),
      offsetM: Number((((rx - rawXs[0]) * S) / ppm).toFixed(2)),
    }));
    const yLabels = ['A', 'B', 'C', 'D'];
    const yAxes: AxisLine[] = rawYs.map((ry, i) => ({
      id: `s7_y${i + 1}`,
      label: yLabels[i],
      offsetM: Number((((ry - rawYs[0]) * S) / ppm).toFixed(2)),
    }));

    this.plan.update((p) => ({
      ...p,
      backgroundDataUrl: SLAB_700_IMAGE_URL,
      backgroundName: 'Losa 700 m² — Sectorización 4 Frentes',
      bgWidth,
      bgHeight,
      bgOpacity: 0.92,
      bgInvert: false,
      pixelsPerMeter: Number(ppm.toFixed(4)),
      isCalibrated: true,
      layersVisible: {
        ...p.layersVisible,
        zonas: true,
        laminas: true,
        ejes: true,
      },
      sheetLayout: {
        ...(p.sheetLayout ?? DEFAULT_SHEET_LAYOUT_CONFIG),
        zoneOverrides: {},
      },
      axisGrid: {
        enabled: true,
        locked: false,
        showDimensions: true,
        originX,
        originY,
        xAxes,
        yAxes,
      },
      elements: fronts,
    }));

    this.showToast(
      `Preset cargado: Losa ≈ ${targetAreaM2.toFixed(0)} m² dividida en 4 frentes con tendido de láminas (Ctrl+Z para volver).`,
    );
  }

  updateSheetLayout(patch: Partial<SheetLayoutConfig>, clearOverrides = false): void {
    this.plan.update((p) => {
      const prev = p.sheetLayout ?? DEFAULT_SHEET_LAYOUT_CONFIG;
      const next: SheetLayoutConfig = {
        ...prev,
        ...patch,
        zoneOverrides: clearOverrides ? {} : (patch.zoneOverrides ?? prev.zoneOverrides ?? {}),
      };
      return { ...p, sheetLayout: next };
    });
    if (
      patch.formatId !== undefined ||
      patch.customWidthM !== undefined ||
      patch.customLengthM !== undefined
    ) {
      const areaM2 = this.activeSheetFormat().areaM2;
      if (areaM2 > 0) {
        this.inputs.update((inp) => ({ ...inp, boardSheetAreaM2: Number(areaM2.toFixed(4)) }));
      }
    }
  }

  setZoneSheetOverride(zoneId: string, patch: Partial<ZoneSheetOverride>): void {
    this.plan.update((p) => {
      const prev = p.sheetLayout ?? DEFAULT_SHEET_LAYOUT_CONFIG;
      const curr = prev.zoneOverrides?.[zoneId] ?? {
        orientation: prev.orientation,
        staggered: prev.staggered,
        offsetXM: prev.offsetXM,
        offsetYM: prev.offsetYM,
      };
      return {
        ...p,
        sheetLayout: {
          ...prev,
          zoneOverrides: {
            ...(prev.zoneOverrides ?? {}),
            [zoneId]: { ...curr, ...patch },
          },
        },
      };
    });
  }

  setHt20CommercialLength(lengthM: number): void {
    if (!Number.isFinite(lengthM) || lengthM <= 0.5) return;
    this.plan.update((p) => ({ ...p, ht20CommercialLengthM: Number(lengthM.toFixed(2)) }));
  }

  optimizeSheetLayouts(targetZoneId?: string | null): void {
    const zones = this.formworkZones();
    if (zones.length === 0) return;
    const p = this.plan();
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const cfg = p.sheetLayout ?? DEFAULT_SHEET_LAYOUT_CONFIG;
    const fmtInfo = this.activeSheetFormat();
    const voidPolys = this.voidZones().map((v) => v.points);
    const targets = targetZoneId ? zones.filter((z) => z.id === targetZoneId) : zones;
    if (targets.length === 0) return;

    const prevLayouts = new Map(this.sheetLayoutByZone().map((l) => [l.zoneId, l]));
    let beforePurchase = 0;
    let beforeCuts = 0;
    let afterPurchase = 0;
    let afterCuts = 0;

    const nextOverrides: Record<string, ZoneSheetOverride> = { ...(cfg.zoneOverrides ?? {}) };
    for (const z of targets) {
      const prev = prevLayouts.get(z.id);
      if (prev) {
        beforePurchase += prev.purchaseCount;
        beforeCuts += prev.cutCount;
      }
      const best = optimizeZoneSheetParams(
        z.points,
        voidPolys,
        ppm,
        fmtInfo.widthM,
        fmtInfo.lengthM,
        cfg.reuseCutoffs,
      );
      nextOverrides[z.id] = {
        orientation: best.orientation,
        staggered: best.staggered,
        offsetXM: best.offsetXM,
        offsetYM: best.offsetYM,
      };
      afterPurchase += best.result.purchaseCount;
      afterCuts += best.result.cutCount;
    }

    this.plan.update((curr) => ({
      ...curr,
      layersVisible: { ...curr.layersVisible, laminas: true },
      sheetLayout: { ...curr.sheetLayout, zoneOverrides: nextOverrides },
    }));

    const savedSheets = Math.max(0, beforePurchase - afterPurchase);
    const savedCuts = Math.max(0, beforeCuts - afterCuts);
    const bom = this.planBom();
    const scope = targetZoneId ? targets[0].label : `${targets.length} frentes`;
    this.showToast(
      `Modulación optimizada (${scope}): ${afterPurchase} láminas (${bom.sheetWastePct.toFixed(1)}% desp.)${savedSheets > 0 ? ` · −${savedSheets} lám.` : ''}${savedCuts > 0 ? ` · −${savedCuts} cortes` : ''}.`,
    );
  }

  exportPlanBreakdownCsv(): void {
    if (!this.isBrowser) return;
    const rows = this.zoneBreakdown();
    const bom = this.planBom();
    const commLen = bom.ht20CommercialLengthM;
    const headers = [
      'Frente',
      'Ancho_m',
      'Participacion_pct',
      'Area_Bruta_m2',
      'Vacios_und',
      'Area_Vacios_m2',
      'Area_Neta_m2',
      'Formato_Lamina',
      'Orientacion',
      'Junta',
      'Laminas_Enteras',
      'Laminas_Cortadas',
      'Laminas_Pedido',
      'Desperdicio_Real_pct',
      'Torres_und',
      'Puntales_und',
      'Largo_Comercial_HT20_m',
      'Primarias_Perfil',
      'Primarias_Mult',
      'Primarias_Tramos',
      'Primarias_m',
      'Primarias_Piezas',
      'Primarias_Peso_kg',
      'Secundarias_Perfil',
      'Secundarias_Mult',
      'Secundarias_Tramos',
      'Secundarias_m',
      'Secundarias_Piezas',
      'Secundarias_Peso_kg',
      'Total_Vigas_m',
      'Total_Vigas_Piezas',
      'Total_Vigas_Peso_kg',
    ];

    const esc = (v: string | number) => {
      const s = String(v);
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };

    const lines: string[] = [headers.join(',')];
    for (const r of rows) {
      lines.push(
        [
          r.label,
          r.widthM.toFixed(2),
          r.sharePct.toFixed(1),
          r.grossAreaM2.toFixed(2),
          r.voidCount,
          r.voidAreaM2.toFixed(2),
          r.netAreaM2.toFixed(2),
          r.sheetFormatLabel,
          r.sheetOrientation === 'horizontal' ? '0° Horizontal' : '90° Vertical',
          r.sheetStaggered ? 'Trabada 50%' : 'Alineada',
          r.fullSheetCount,
          r.cutSheetCount,
          r.sheetPurchaseCount,
          r.sheetWastePct.toFixed(1),
          r.towerCount,
          r.propCount,
          commLen.toFixed(2),
          bom.primaryBeamActive ? bom.primaryBeamLabel : 'Omitida',
          bom.primaryBeamActive ? `x${bom.primaryBeamMultiplier}` : '0',
          r.primaryBeamCount,
          r.primaryLengthM.toFixed(2),
          r.primaryCommercialPieces,
          r.primaryWeightKg.toFixed(1),
          bom.secondaryBeamActive ? bom.secondaryBeamLabel : 'Omitida',
          bom.secondaryBeamActive ? `x${bom.secondaryBeamMultiplier}` : '0',
          r.secondaryBeamCount,
          r.secondaryLengthM.toFixed(2),
          r.secondaryCommercialPieces,
          r.secondaryWeightKg.toFixed(1),
          r.totalHt20LengthM.toFixed(2),
          r.totalHt20CommercialPieces,
          r.totalBeamsWeightKg.toFixed(1),
        ]
          .map(esc)
          .join(','),
      );
    }

    lines.push(
      [
        'TOTAL PLANO',
        '',
        rows.length > 0 ? '100.0' : '0.0',
        bom.grossAreaM2.toFixed(2),
        bom.voidCount,
        bom.voidAreaM2.toFixed(2),
        bom.netAreaM2.toFixed(2),
        bom.sheetFormatLabel,
        'Consolidado',
        '',
        bom.fullSheetCount,
        bom.cutSheetCount,
        bom.boardSheetCount,
        bom.sheetWastePct.toFixed(1),
        bom.towerCount,
        bom.totalPropsCount,
        commLen.toFixed(2),
        bom.primaryBeamActive ? bom.primaryBeamLabel : 'Omitida',
        bom.primaryBeamActive ? `x${bom.primaryBeamMultiplier}` : '0',
        bom.primaryBeamCount,
        bom.primaryTotalLengthM.toFixed(2),
        bom.primaryCommercialPieces,
        bom.primaryWeightKg.toFixed(1),
        bom.secondaryBeamActive ? bom.secondaryBeamLabel : 'Omitida',
        bom.secondaryBeamActive ? `x${bom.secondaryBeamMultiplier}` : '0',
        bom.secondaryBeamCount,
        bom.secondaryTotalLengthM.toFixed(2),
        bom.secondaryCommercialPieces,
        bom.secondaryWeightKg.toFixed(1),
        bom.totalHt20LengthM.toFixed(2),
        bom.totalHt20CommercialPieces,
        bom.estimatedHt20WeightKg.toFixed(1),
      ]
        .map(esc)
        .join(','),
    );

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'formalosa_tendido_laminas_vigas.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast('CSV exportado con despiece de láminas y vigas primarias/secundarias.');
  }

  updateRotationConfig(patch: Partial<RotationConfig>): void {
    this.rotationConfig.update((curr) => ({ ...curr, ...patch }));
  }

  exportCutoffReuseCsv(): void {
    if (!this.isBrowser) return;
    const plan = this.cutoffReusePlan();
    const headers = [
      'Lamina_Madre',
      'Compartida_Reuso',
      'Codigo_Pieza',
      'Rol',
      'Frente_Destino',
      'Ancho_Util_m',
      'Largo_Util_m',
      'Rotada_90',
      'Area_Util_m2',
      'Porcentaje_Lamina',
      'Aprovechamiento_Madre_pct',
      'Desecho_Residual_Madre_m2',
    ];
    const esc = (v: string | number) => {
      const s = String(v);
      return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines: string[] = [headers.join(',')];
    for (const ms of plan.motherSheets) {
      for (const pl of ms.placements) {
        lines.push(
          [
            ms.code,
            ms.isShared ? 'SI' : 'NO',
            pl.pieceCode,
            pl.role === 'primary' ? 'Corte principal' : 'Reutiliza sobrante',
            pl.zoneLabel,
            pl.origWM.toFixed(2),
            pl.origHM.toFixed(2),
            pl.rotated ? 'SI' : 'NO',
            pl.usableAreaM2.toFixed(3),
            `${pl.usablePct}%`,
            ms.utilizationPct.toFixed(1),
            ms.wasteAreaM2.toFixed(3),
          ]
            .map(esc)
            .join(','),
        );
      }
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'formalosa_reutilizacion_recortes.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast('CSV de reutilización de recortes exportado.');
  }

  exportRotationDashboardCsv(): void {
    if (!this.isBrowser) return;
    const dash = this.rotationDashboard();
    const esc = (v: string | number) => {
      const s = String(v);
      return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines: string[] = [
      'SECCION 1: CANTIDADES, SEPARACIONES Y CRONOGRAMA POR FRENTE (1 JUEGO ROTADO)',
      [
        'Frente',
        'Area_Bruta_m2',
        'Vacios_m2',
        'Area_Neta_m2',
        'Sv_m',
        'Sp_L_m',
        'Sx_m',
        'Sy_m',
        'Laminas_Enteras',
        'Laminas_Cortadas',
        'Laminas_Pedido',
        'Fuente_Vigas',
        'Primarias_m',
        'Primarias_pzas',
        'Secundarias_m',
        'Secundarias_pzas',
        'Primarias_kg',
        'Secundarias_kg',
        'Total_Vigas_m',
        'Total_Vigas_kg',
        'Fuente_Apoyos',
        'Torres_und',
        'Puntales_Armado',
        'Tacos_Reapuntalamiento',
        'Dia_Inicio',
        'Dia_Vaciado',
        'Dia_Descimbre_Main',
        'Dia_Retiro_Tacos',
      ].join(','),
    ];
    for (const s of dash.sectors) {
      lines.push(
        [
          s.label,
          s.grossAreaM2.toFixed(2),
          s.voidAreaM2.toFixed(2),
          s.netAreaM2.toFixed(2),
          s.svM.toFixed(2),
          s.spM.toFixed(2),
          s.sxM.toFixed(2),
          s.syM.toFixed(2),
          s.fullSheetCount,
          s.cutSheetCount,
          s.sheetPurchaseCount,
          s.beamSource === 'plan' ? 'Plano' : 'Teorico',
          s.primaryLengthM.toFixed(2),
          s.primaryPieces,
          s.secondaryLengthM.toFixed(2),
          s.secondaryPieces,
          s.primaryWeightKg.toFixed(1),
          s.secondaryWeightKg.toFixed(1),
          s.totalHt20LengthM.toFixed(2),
          s.totalBeamsWeightKg.toFixed(1),
          s.supportSource === 'plan' ? 'Plano' : 'Teorico',
          s.towerCount,
          s.assemblyProps,
          s.reshoringProps,
          s.startDay,
          s.pourDay,
          s.stripMainDay,
          s.removeReshoringDay,
        ]
          .map(esc)
          .join(','),
      );
    }
    lines.push('');
    lines.push('SECCION 2: COMPARATIVO DE INVENTARIO (TODA LA LOSA VS 1 JUEGO ROTADO F1->F4)');
    lines.push('Elemento,Unidad,Detalle,Sin_Rotacion_4_Frentes,Rotando_1_Juego,Ahorro,Ahorro_pct');
    for (const r of dash.comparisonRows) {
      lines.push(
        [
          r.element,
          r.unit,
          r.detail,
          r.unit === 'm' ? r.allAtOnce.toFixed(2) : Math.round(r.allAtOnce),
          r.unit === 'm' ? r.oneSetRotated.toFixed(2) : Math.round(r.oneSetRotated),
          r.unit === 'm' ? r.savingsQty.toFixed(2) : Math.round(r.savingsQty),
          `${r.savingsPct.toFixed(1)}%`,
        ]
          .map(esc)
          .join(','),
      );
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'formalosa_dashboard_rotacion_reapuntalamiento.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast('CSV del Dashboard de rotación y reapuntalamiento exportado.');
  }

  undo(): void {
    const stack = this.undoStack();
    if (stack.length === 0) return;
    const prev = stack[stack.length - 1];
    const p = this.plan();
    const current: PlanSnapshot = {
      elements: p.elements.map(cloneElement),
      axisGrid: cloneAxisGrid(p.axisGrid),
      pixelsPerMeter: p.pixelsPerMeter,
      backgroundDataUrl: p.backgroundDataUrl,
      backgroundName: p.backgroundName,
      bgWidth: p.bgWidth,
      bgHeight: p.bgHeight,
      bgOpacity: p.bgOpacity,
    };
    this.undoStack.set(stack.slice(0, -1));
    this.redoStack.update((r) => [...r.slice(-29), current]);
    this.plan.update((curr) => ({
      ...curr,
      elements: prev.elements,
      axisGrid: cloneAxisGrid(prev.axisGrid),
      pixelsPerMeter: prev.pixelsPerMeter,
      backgroundDataUrl:
        prev.backgroundDataUrl !== undefined ? prev.backgroundDataUrl : curr.backgroundDataUrl,
      backgroundName: prev.backgroundName ?? curr.backgroundName,
      bgWidth: prev.bgWidth ?? curr.bgWidth,
      bgHeight: prev.bgHeight ?? curr.bgHeight,
      bgOpacity: prev.bgOpacity ?? curr.bgOpacity,
    }));
  }

  redo(): void {
    const stack = this.redoStack();
    if (stack.length === 0) return;
    const next = stack[stack.length - 1];
    const p = this.plan();
    const current: PlanSnapshot = {
      elements: p.elements.map(cloneElement),
      axisGrid: cloneAxisGrid(p.axisGrid),
      pixelsPerMeter: p.pixelsPerMeter,
      backgroundDataUrl: p.backgroundDataUrl,
      backgroundName: p.backgroundName,
      bgWidth: p.bgWidth,
      bgHeight: p.bgHeight,
      bgOpacity: p.bgOpacity,
    };
    this.redoStack.set(stack.slice(0, -1));
    this.undoStack.update((u) => [...u.slice(-29), current]);
    this.plan.update((curr) => ({
      ...curr,
      elements: next.elements,
      axisGrid: cloneAxisGrid(next.axisGrid),
      pixelsPerMeter: next.pixelsPerMeter,
      backgroundDataUrl:
        next.backgroundDataUrl !== undefined ? next.backgroundDataUrl : curr.backgroundDataUrl,
      backgroundName: next.backgroundName ?? curr.backgroundName,
      bgWidth: next.bgWidth ?? curr.bgWidth,
      bgHeight: next.bgHeight ?? curr.bgHeight,
      bgOpacity: next.bgOpacity ?? curr.bgOpacity,
    }));
  }

  private loadInitialInputs(): FormworkInputs {
    if (!this.isBrowser) return { ...CLASS_EXAMPLE_INPUTS, manualVoids: [] };
    try {
      const raw = localStorage.getItem(STORAGE_KEY_INPUTS);
      if (!raw) return { ...CLASS_EXAMPLE_INPUTS, manualVoids: [] };
      const parsed = JSON.parse(raw) as Partial<FormworkInputs>;
      return {
        ...CLASS_EXAMPLE_INPUTS,
        ...parsed,
        formworkGrossAreaM2:
          typeof parsed.formworkGrossAreaM2 === 'number'
            ? parsed.formworkGrossAreaM2
            : parsed.aTablero ?? CLASS_EXAMPLE_INPUTS.formworkGrossAreaM2,
        boardWastePct:
          typeof parsed.boardWastePct === 'number'
            ? parsed.boardWastePct
            : CLASS_EXAMPLE_INPUTS.boardWastePct,
        boardSheetAreaM2:
          typeof parsed.boardSheetAreaM2 === 'number' && parsed.boardSheetAreaM2 > 0
            ? parsed.boardSheetAreaM2
            : STANDARD_BOARD_SHEET_AREA_M2,
        manualVoids: Array.isArray(parsed.manualVoids) ? parsed.manualVoids : [],
        areaSource: parsed.areaSource === 'plan' ? 'plan' : 'manual',
      };
    } catch {
      return { ...CLASS_EXAMPLE_INPUTS, manualVoids: [] };
    }
  }

  private loadInitialPlan(): PlanState {
    if (!this.isBrowser) return { ...DEFAULT_PLAN_STATE, axisGrid: cloneAxisGrid(DEFAULT_AXIS_GRID) };
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PLAN);
      if (!raw) return { ...DEFAULT_PLAN_STATE, axisGrid: cloneAxisGrid(DEFAULT_AXIS_GRID) };
      const parsed = JSON.parse(raw) as Partial<PlanState>;
      const mergedGrid: AxisGrid = parsed.axisGrid
        ? {
            ...cloneAxisGrid(DEFAULT_AXIS_GRID),
            ...parsed.axisGrid,
            xAxes: Array.isArray(parsed.axisGrid.xAxes) && parsed.axisGrid.xAxes.length > 0
              ? parsed.axisGrid.xAxes
              : cloneAxisGrid(DEFAULT_AXIS_GRID).xAxes,
            yAxes: Array.isArray(parsed.axisGrid.yAxes) && parsed.axisGrid.yAxes.length > 0
              ? parsed.axisGrid.yAxes
              : cloneAxisGrid(DEFAULT_AXIS_GRID).yAxes,
          }
        : cloneAxisGrid(DEFAULT_AXIS_GRID);
      return {
        ...DEFAULT_PLAN_STATE,
        ...parsed,
        snapToAxes: parsed.snapToAxes ?? true,
        autoSyncSpanL: parsed.autoSyncSpanL ?? false,
        axisGrid: mergedGrid,
        layersVisible: {
          ...DEFAULT_PLAN_STATE.layersVisible,
          ...(parsed.layersVisible ?? {}),
        },
        sheetLayout: {
          ...DEFAULT_SHEET_LAYOUT_CONFIG,
          ...(parsed.sheetLayout ?? {}),
          zoneOverrides: parsed.sheetLayout?.zoneOverrides ?? {},
        },
        ht20CommercialLengthM:
          typeof parsed.ht20CommercialLengthM === 'number' && parsed.ht20CommercialLengthM > 0.5
            ? parsed.ht20CommercialLengthM
            : 3.9,
        elements: Array.isArray(parsed.elements) ? parsed.elements : DEFAULT_PLAN_STATE.elements,
      };
    } catch {
      return { ...DEFAULT_PLAN_STATE, axisGrid: cloneAxisGrid(DEFAULT_AXIS_GRID) };
    }
  }

  private loadInitialRotationConfig(): RotationConfig {
    if (!this.isBrowser) return { ...DEFAULT_ROTATION_CONFIG };
    try {
      const raw = localStorage.getItem(STORAGE_KEY_ROTATION);
      if (!raw) return { ...DEFAULT_ROTATION_CONFIG };
      const parsed = JSON.parse(raw) as Partial<RotationConfig>;
      return {
        assemblePourDays:
          typeof parsed.assemblePourDays === 'number' && parsed.assemblePourDays >= 1
            ? parsed.assemblePourDays
            : DEFAULT_ROTATION_CONFIG.assemblePourDays,
        mainFormworkDays:
          typeof parsed.mainFormworkDays === 'number' && parsed.mainFormworkDays >= 1
            ? parsed.mainFormworkDays
            : DEFAULT_ROTATION_CONFIG.mainFormworkDays,
        reshoringTotalDays:
          typeof parsed.reshoringTotalDays === 'number' && parsed.reshoringTotalDays >= 1
            ? parsed.reshoringTotalDays
            : DEFAULT_ROTATION_CONFIG.reshoringTotalDays,
        reshoringMode: parsed.reshoringMode === 'grid' ? 'grid' : 'percent',
        reshoringPct:
          typeof parsed.reshoringPct === 'number' && parsed.reshoringPct >= 10 && parsed.reshoringPct <= 100
            ? parsed.reshoringPct
            : DEFAULT_ROTATION_CONFIG.reshoringPct,
        reshoringSxM:
          typeof parsed.reshoringSxM === 'number' && parsed.reshoringSxM >= 0.5
            ? parsed.reshoringSxM
            : DEFAULT_ROTATION_CONFIG.reshoringSxM,
        reshoringSyM:
          typeof parsed.reshoringSyM === 'number' && parsed.reshoringSyM >= 0.5
            ? parsed.reshoringSyM
            : DEFAULT_ROTATION_CONFIG.reshoringSyM,
      };
    } catch {
      return { ...DEFAULT_ROTATION_CONFIG };
    }
  }
}
