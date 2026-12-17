export type SlabType = 'nervada' | 'nervada_2d' | 'maciza' | 'vigas';
export type ShearCriterion = 'standard' | 'conservative';
export type JoistCheckMode = 'strength' | 'catalog';
export type ActiveView = 'calculator' | 'editor' | 'cutoffs' | 'dashboard' | 'catalog' | 'ai';
export type GaugeStatus = 'ok' | 'warn' | 'fail' | 'idle';
export type PropDesignMode = 'audit' | 'design';
export type AuditInputMode = 'direct' | 'distances';
export type VoidCategory = 'losa' | 'buitron' | 'escalera' | 'ascensor' | 'columna' | 'otro';
export type ObstacleCategory = Exclude<VoidCategory, 'losa'>;

export const VOID_CATEGORY_LABELS: Record<VoidCategory, string> = {
  losa: 'Área a encofrar',
  buitron: 'Buitrón / Ducto',
  escalera: 'Escalera',
  ascensor: 'Foso ascensor',
  columna: 'Columna / Pantalla',
  otro: 'Otro vacío',
};

export const OBSTACLE_CATEGORIES: { id: ObstacleCategory; label: string }[] = [
  { id: 'buitron', label: 'Buitrón / Ducto' },
  { id: 'escalera', label: 'Escalera' },
  { id: 'ascensor', label: 'Foso ascensor' },
  { id: 'columna', label: 'Columna / Pantalla' },
  { id: 'otro', label: 'Otro vacío' },
];

export const STANDARD_BOARD_SHEET_AREA_M2 = 1.22 * 2.44; // 2.9768 m²

export interface ManualVoidItem {
  id: string;
  label: string;
  category: ObstacleCategory;
  widthM: number;
  lengthM: number;
  areaM2: number;
  fromPlan?: boolean;
}

export interface FormworkAreaSummary {
  grossAreaM2: number;
  voidAreaM2: number;
  netAreaM2: number;
  wastePct: number;
  sheetAreaM2: number;
  sheetCount: number;
  voidCount: number;
  source: 'manual' | 'plan';
}

export interface DeckBoardItem {
  id: string;
  name: string;
  phiMn: number; // kN·m/m
  phiVn: number; // kN/m
  ei: number; // kN·m²/m
  thicknessLabel: string;
}

export interface DeckResults {
  wtKnM: number; // carga de losa WTCL en franja de 1m (kN/m)
  svFlex: number; // m
  svCort: number; // m
  svDef: number; // m
  svMax: number; // min de los 3 (m)
  svCommercial: number; // redondeado hacia abajo a múltiplos de 0.05m
  governing: 'Flexión continua' | 'Cortante continuo' | 'Deflexión (L/270)' | 'Sin carga';
}

export interface PropModulationCell {
  sx: number;
  sy: number;
  areaM2: number;
  loadKgf: number;
  utilPct: number;
  ok: boolean;
  isSelected: boolean;
}

export interface FormworkInputs {
  projectName: string;
  slabLabel: string;
  engineer: string;
  // Paso 0: Tablero / Triplex
  boardCatalogId: string;
  slabType: SlabType;
  includeLoseta: boolean;
  includeNervios: boolean;
  includeVigas: boolean;
  // Constantes físicas
  rho: number; // kg/m³
  g: number; // m/s²
  lc: number; // kgf/m²
  // Geometría de losa
  hL: number; // Espesor loseta / torta o losa maciza (m)
  bw: number; // Ancho nervio (m)
  hn: number; // Altura nervio bajo loseta (m)
  s: number; // Separación entre ejes de nervios X (m)
  sy: number; // Separación entre ejes de nervios Y para 2D (m)
  // Geometría de vigas
  bv: number; // Base viga (m)
  hv: number; // Altura viga (m)
  sumLvigas: number; // Suma de longitudes de vigas en el tablero (m)
  aTablero: number; // Área del tablero (m²)
  singleBeamL: number; // Longitud de viga individual para carga puntual (m)
  // Viguetas secundarias (Catálogo comercial)
  useSecondaryBeams: boolean;
  joistCatalogId: string;
  joistName: string;
  secondaryBeamMultiplier: 1 | 2;
  secondaryWeightKgM: number; // kg/m por pieza individual
  lVigueta: number; // Luz máxima de vigueta (m)
  sv: number; // Separación entre viguetas (m)
  phiMn: number; // Capacidad a momento por pieza (kN·m)
  phiVn: number; // Capacidad a cortante por pieza (kN)
  joistCatalogRn: number; // Capacidad lineal catálogo por pieza (kgf/m)
  joistCheckMode: JoistCheckMode;
  shearCriterion: ShearCriterion;
  // Vigas primarias / cargueras (Catálogo comercial)
  usePrimaryBeams: boolean;
  primaryBeamCatalogId: string;
  primaryBeamName: string;
  primaryBeamMultiplier: 1 | 2;
  primaryWeightKgM: number; // kg/m por pieza individual
  primarySpanM: number; // Luz libre Lp entre parales/torres (m)
  primarySpacingM: number; // Separación Sp entre vigas primarias (m)
  primarySyncSpacing: boolean; // Si true, Sp = lVigueta automáticamente
  primaryPhiMn: number; // Capacidad a momento por pieza (kN·m)
  primaryPhiVn: number; // Capacidad a cortante por pieza (kN)
  primaryCatalogRn: number; // Capacidad lineal catálogo por pieza (kgf/m)
  // Parales / Puntales (Catálogo comercial por altura H + 2 modos)
  propDesignMode: PropDesignMode;
  auditInputMode: AuditInputMode;
  lIzq: number; // m
  lDer: number; // m
  lSup: number; // m
  lInf: number; // m
  propSx: number; // m (Modo 2)
  propSy: number; // m (Modo 2)
  propCatalogId: string;
  propCode: string;
  clearHeight: number; // Altura libre de apuntalamiento H (m)
  aAfC: number; // Área aferente crítica del paral (m²)
  phiRn: number; // Capacidad admisible del paral según catálogo (kgf)
  // Área real de formaleta y vacíos / obstáculos
  formworkGrossAreaM2: number;
  boardWastePct: number;
  boardSheetAreaM2: number;
  manualVoids: ManualVoidItem[];
  areaSource: 'manual' | 'plan';
}

export interface SvComparisonRow {
  sv: number;
  wKgfM: number;
  wKnM: number;
  vuKn: number;
  muKnm: number;
  shearPct: number;
  momentPct: number;
  maxPct: number;
  status: GaugeStatus;
  ok: boolean;
  isCurrent: boolean;
}

export interface CalculationResults {
  // Paso 0 — Tablero / Triplex
  deck: DeckResults;
  // Paso 1
  dLosetaKgf: number;
  dLosetaKn: number;
  dNervioKgf: number;
  dNervioKn: number;
  dcKgf: number;
  dcKn: number;
  // Paso 2
  wtclKgf: number;
  wtclKn: number;
  // Paso 3
  dvKgfM: number;
  dvKnM: number;
  dvPuntualKgf: number;
  dvPuntualKn: number;
  dvaKgf: number;
  dvaKn: number;
  // Paso 4: Carga Total del Sistema (base) + Cascada de Peso Propio de Vigas de Formaleta
  wtcKgf: number;
  wtcKn: number;
  dVsKgf: number;
  dVsKn: number;
  dVpKgf: number;
  dVpKn: number;
  dBeamsTotalKgf: number;
  dBeamsTotalKn: number;
  wtcAfterSecKgf: number;
  wtcAfterSecKn: number;
  wtcAccumKgf: number;
  wtcAccumKn: number;
  // Paso 5A — Viguetas secundarias
  secondaryActive: boolean;
  secondaryMultiplier: 1 | 2;
  secondaryEffWeightKgM: number;
  secondaryEffPhiMn: number;
  secondaryEffPhiVn: number;
  secondaryEffCatalogRn: number;
  wKgfM: number;
  wKnM: number;
  vuKn: number;
  vuConservativeKn: number;
  muKnm: number;
  shearUtilPct: number;
  momentUtilPct: number;
  catalogUtilPct: number;
  shearStatus: GaugeStatus;
  momentStatus: GaugeStatus;
  catalogStatus: GaugeStatus;
  shearOk: boolean;
  momentOk: boolean;
  catalogOk: boolean;
  joistOk: boolean;
  svMaxShear: number;
  svMaxMoment: number;
  svMaxCatalog: number;
  svMaxRecommended: number;
  // Paso 5B — Vigas primarias (cargueras / sopandas)
  primaryActive: boolean;
  primaryMultiplier: 1 | 2;
  primaryEffSpM: number;
  primaryEffWeightKgM: number;
  primaryEffPhiMn: number;
  primaryEffPhiVn: number;
  primaryEffCatalogRn: number;
  primaryWKgfM: number;
  primaryWKnM: number;
  primaryVuKn: number;
  primaryVuConservativeKn: number;
  primaryMuKnm: number;
  primaryShearUtilPct: number;
  primaryMomentUtilPct: number;
  primaryCatalogUtilPct: number;
  primaryShearStatus: GaugeStatus;
  primaryMomentStatus: GaugeStatus;
  primaryCatalogStatus: GaugeStatus;
  primaryShearOk: boolean;
  primaryMomentOk: boolean;
  primaryCatalogOk: boolean;
  primaryOk: boolean;
  primarySpMaxRecommended: number;
  primaryLpMaxRecommended: number;
  // Paso 6 — Parales
  effectiveAaf: number;
  wParalKgf: number;
  wParalKn: number;
  propUtilPct: number;
  propOutOfRange: boolean;
  propRangeMessage: string | null;
  propStatus: GaugeStatus;
  propOk: boolean;
  aAfMax: number;
  squareSpacingMax: number;
  // Global
  hasValidData: boolean;
  allOk: boolean;
}

export interface CommercialJoistItem {
  id: string;
  name: string;
  sectionLabel: string;
  phiMn: number;
  phiVn: number;
  catalogRn: number;
  weightKgM: number;
  isCustom?: boolean;
}

export interface CommercialPropTier {
  maxH: number;
  capacityKg: number;
}

export interface CommercialPropItem {
  id: string;
  name: string;
  minH: number;
  maxH: number;
  fixedCapacityKg?: number;
  tiers: CommercialPropTier[];
  weightKg: number;
  isCustom?: boolean;
  summaryLabel: string;
}

export interface PropCapacityPoint {
  heightM: number;
  capacityKg: number;
}

export interface PropCatalogItem {
  code: string;
  name: string;
  minHeightM: number;
  maxHeightM: number;
  closedLengthM: number;
  outerTubeMm: number;
  outerThickMm: number;
  innerTubeMm: number;
  innerThickMm: number;
  weightKg: number;
  curve: PropCapacityPoint[];
}

export type CanvasLayerId =
  | 'zonas'
  | 'laminas'
  | 'ejes'
  | 'torres'
  | 'primarias'
  | 'secundarias'
  | 'mediciones';
export type AnchorAlign = 'start' | 'center' | 'end';
export type EditorTool =
  | 'select'
  | 'pan'
  | 'eraser'
  | 'calibrate'
  | 'set_origin'
  | 'add_axis_x'
  | 'add_axis_y'
  | 'zone_rect'
  | 'zone_poly'
  | 'void_rect'
  | 'void_poly'
  | 'primary'
  | 'secondary'
  | 'secondary_array'
  | 'tower_2x2'
  | 'tower_2x1'
  | 'tower_15x15'
  | 'prop'
  | 'measure_span'
  | 'tributary_area';

export interface AxisLine {
  id: string;
  label: string;
  offsetM: number; // distancia acumulada en metros desde originX / originY
}

export interface AxisGrid {
  enabled: boolean;
  locked: boolean;
  showDimensions: boolean;
  originX: number; // px en el lienzo
  originY: number; // px en el lienzo
  xAxes: AxisLine[]; // ejes verticales (1, 2, 3...)
  yAxes: AxisLine[]; // ejes horizontales (A, A', B, C...)
}

export interface AxisIntersection {
  axisXId: string;
  axisYId: string;
  labelX: string;
  labelY: string;
  key: string;
  x: number;
  y: number;
}

export interface ClearSpanGap {
  direction: 'x' | 'y';
  axisLabel: string;
  fromLabel: string;
  toLabel: string;
  centerDistM: number;
  deductFromM: number;
  deductToM: number;
  clearSpanM: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface AutoClearSpanSummary {
  gaps: ClearSpanGap[];
  maxX: ClearSpanGap | null;
  maxY: ClearSpanGap | null;
  critical: ClearSpanGap | null;
}

export function anchorFactor(align: AnchorAlign | undefined): number {
  if (align === 'start') return 0;
  if (align === 'end') return 1;
  return 0.5;
}

export interface TowerElement {
  id: string;
  kind: 'tower';
  layer: 'torres';
  label: string;
  x: number;
  y: number;
  widthM: number;
  heightM: number;
  rotation: number;
  anchorX?: AnchorAlign;
  anchorY?: AnchorAlign;
  axisXId?: string | null;
  axisYId?: string | null;
}

export interface PropElement {
  id: string;
  kind: 'prop';
  layer: 'torres';
  label: string;
  x: number;
  y: number;
  axisXId?: string | null;
  axisYId?: string | null;
}

export interface BeamElement {
  id: string;
  kind: 'beam';
  layer: 'primarias' | 'secundarias';
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SpanMeasureElement {
  id: string;
  kind: 'span';
  layer: 'mediciones';
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TributaryAreaElement {
  id: string;
  kind: 'tributary';
  layer: 'mediciones';
  label: string;
  x: number;
  y: number;
  widthPx: number;
  heightPx: number;
}

export const SLAB_700_IMAGE_URL = '/assets/aistudio/imagen_31cac646.png';

export const FRONT_PALETTE = ['#2563EB', '#0F766E', '#D97706', '#4F46E5'] as const;

export interface ZonePoint {
  x: number;
  y: number;
}

export interface ZoneElement {
  id: string;
  kind: 'zone';
  role: 'formwork' | 'void';
  shape: 'rect' | 'polygon';
  category: VoidCategory;
  layer: 'zonas';
  label: string;
  color?: string;
  points: ZonePoint[];
}

export type BoardSheetFamily = 'fenolico' | 'tricapa' | 'custom';
export type SheetOrientation = 'horizontal' | 'vertical';

export interface BoardSheetFormat {
  id: string;
  family: BoardSheetFamily;
  label: string;
  widthM: number;
  lengthM: number;
  thicknessHint: string;
}

export const BOARD_SHEET_FORMATS: readonly BoardSheetFormat[] = [
  {
    id: 'fen_122_244',
    family: 'fenolico',
    label: 'Fenólico 1.22 × 2.44 m',
    widthM: 1.22,
    lengthM: 2.44,
    thicknessHint: '15 / 18 / 21 mm',
  },
  {
    id: 'fen_125_250',
    family: 'fenolico',
    label: 'Fenólico 1.25 × 2.50 m',
    widthM: 1.25,
    lengthM: 2.5,
    thicknessHint: '18 / 21 mm',
  },
  {
    id: 'tri_050_200',
    family: 'tricapa',
    label: 'Tricapa 0.50 × 2.00 m',
    widthM: 0.5,
    lengthM: 2.0,
    thicknessHint: '21 / 27 mm',
  },
  {
    id: 'tri_050_250',
    family: 'tricapa',
    label: 'Tricapa 0.50 × 2.50 m',
    widthM: 0.5,
    lengthM: 2.5,
    thicknessHint: '21 / 27 mm',
  },
  {
    id: 'tri_100_200',
    family: 'tricapa',
    label: 'Tricapa 1.00 × 2.00 m',
    widthM: 1.0,
    lengthM: 2.0,
    thicknessHint: '21 / 27 mm',
  },
  {
    id: 'tri_050_150',
    family: 'tricapa',
    label: 'Tricapa 0.50 × 1.50 m',
    widthM: 0.5,
    lengthM: 1.5,
    thicknessHint: '21 / 27 mm',
  },
  {
    id: 'tri_097_197',
    family: 'tricapa',
    label: 'Tricapa 0.97 × 1.97 m',
    widthM: 0.97,
    lengthM: 1.97,
    thicknessHint: '21 / 27 mm',
  },
  {
    id: 'custom',
    family: 'custom',
    label: 'Personalizado (libre)',
    widthM: 1.22,
    lengthM: 2.44,
    thicknessHint: 'A medida',
  },
] as const;

export const HT20_COMMERCIAL_LENGTHS = [2.45, 2.9, 3.3, 3.6, 3.9, 4.9, 5.9] as const;

export interface ZoneSheetOverride {
  orientation: SheetOrientation;
  staggered: boolean;
  offsetXM: number;
  offsetYM: number;
}

export interface SheetLayoutConfig {
  formatId: string;
  customWidthM: number;
  customLengthM: number;
  orientation: SheetOrientation;
  staggered: boolean;
  offsetXM: number;
  offsetYM: number;
  reuseCutoffs: boolean;
  zoneOverrides: Record<string, ZoneSheetOverride>;
}

export const DEFAULT_SHEET_LAYOUT_CONFIG: SheetLayoutConfig = {
  formatId: 'fen_122_244',
  customWidthM: 1.22,
  customLengthM: 2.44,
  orientation: 'horizontal',
  staggered: false,
  offsetXM: 0,
  offsetYM: 0,
  reuseCutoffs: true,
  zoneOverrides: {},
};

export interface SheetCellItem {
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

export interface CutoffPlacement {
  pieceCode: string;
  motherCode: string;
  motherColor: string;
  zoneId: string;
  zoneLabel: string;
  zoneColor: string;
  cellKey: string;
  /** Position on the mother sheet (m, landscape: lengthM × widthM) */
  sheetXM: number;
  sheetYM: number;
  placedWM: number;
  placedHM: number;
  origWM: number;
  origHM: number;
  rotated: boolean;
  usableAreaM2: number;
  usablePct: number;
  /** World coordinates (px) on the floor plan */
  planX: number;
  planY: number;
  planW: number;
  planH: number;
  planCenterX: number;
  planCenterY: number;
  role: 'primary' | 'reused';
}

export interface MotherSheetPlan {
  code: string;
  index: number;
  color: string;
  lengthM: number;
  widthM: number;
  sheetAreaM2: number;
  placements: CutoffPlacement[];
  usedAreaM2: number;
  wasteAreaM2: number;
  utilizationPct: number;
  isShared: boolean;
  zonesTouched: string[];
}

export interface CutoffReusePlan {
  formatLabel: string;
  sheetLengthM: number;
  sheetWidthM: number;
  sheetAreaM2: number;
  kerfMm: number;
  motherSheets: MotherSheetPlan[];
  placementsByKey: Record<string, CutoffPlacement>;
  totalCutPieces: number;
  reusedPieceCount: number;
  motherSheetCount: number;
  sharedMotherCount: number;
  sheetsSaved: number;
  avgUtilizationPct: number;
  totalUsedAreaM2: number;
  totalWasteAreaM2: number;
}

export type ReshoringMode = 'percent' | 'grid';

export interface RotationConfig {
  assemblePourDays: number;
  mainFormworkDays: number;
  reshoringTotalDays: number;
  reshoringMode: ReshoringMode;
  reshoringPct: number;
  reshoringSxM: number;
  reshoringSyM: number;
}

export const DEFAULT_ROTATION_CONFIG: RotationConfig = {
  assemblePourDays: 3,
  mainFormworkDays: 5,
  reshoringTotalDays: 21,
  reshoringMode: 'percent',
  reshoringPct: 50,
  reshoringSxM: 2.0,
  reshoringSyM: 2.0,
};

export interface SectorRotationRow {
  id: string;
  index: number;
  label: string;
  color: string;
  grossAreaM2: number;
  voidCount: number;
  voidAreaM2: number;
  netAreaM2: number;
  sharePct: number;
  widthM: number;
  /** Active design spacings */
  svM: number;
  spM: number;
  sxM: number;
  syM: number;
  /** Sheet counts */
  fullSheetCount: number;
  cutSheetCount: number;
  sheetPurchaseCount: number;
  sheetWastePct: number;
  /** Beams (plan if drawn, otherwise theoretical from spacings; multiplied by x1/x2 & active flag) */
  beamSource: 'plan' | 'theoretical';
  primaryAxisLengthM: number;
  primaryLengthM: number;
  primaryPieces: number;
  primaryWeightKg: number;
  secondaryAxisLengthM: number;
  secondaryLengthM: number;
  secondaryPieces: number;
  secondaryWeightKg: number;
  totalHt20LengthM: number;
  totalHt20Pieces: number;
  totalBeamsWeightKg: number;
  /** Supports (plan if drawn, otherwise theoretical from Sx*Sy) */
  supportSource: 'plan' | 'theoretical';
  towerCount: number;
  assemblyProps: number;
  reshoringProps: number;
  /** Schedule (1-based days for 1 fixed set rotating F1 -> F4) */
  startDay: number;
  pourDay: number;
  stripMainDay: number;
  removeReshoringDay: number;
  simultaneousReshoringPropsDuringMain: number;
}

export interface RotationComparisonRow {
  element: string;
  unit: string;
  detail: string;
  allAtOnce: number;
  oneSetRotated: number;
  savingsQty: number;
  savingsPct: number;
  accent: 'default' | 'primary' | 'secondary' | 'reshoring' | 'total';
}

export interface RotationDashboardSummary {
  sectors: SectorRotationRow[];
  formatLabel: string;
  boardThicknessLabel: string;
  ht20CommercialLengthM: number;
  totalGrossAreaM2: number;
  totalVoidAreaM2: number;
  totalNetAreaM2: number;
  totalDurationDays: number;
  cycleStepDays: number;
  reshoringPeakProps: number;
  reshoringPeakDay: number;
  reshoringPeakZones: string[];
  baseSetSheets: number;
  baseSetFullSheets: number;
  baseSetCutSheets: number;
  baseSetPrimaryM: number;
  baseSetPrimaryPieces: number;
  baseSetSecondaryM: number;
  baseSetSecondaryPieces: number;
  baseSetTotalHt20M: number;
  baseSetTotalHt20Pieces: number;
  baseSetTowers: number;
  baseSetAssemblyProps: number;
  primaryBeamLabel: string;
  primaryBeamActive: boolean;
  primaryBeamMultiplier: 1 | 2;
  primaryBeamWeightKgM: number;
  secondaryBeamLabel: string;
  secondaryBeamActive: boolean;
  secondaryBeamMultiplier: 1 | 2;
  secondaryBeamWeightKgM: number;
  allPrimaryWeightKg: number;
  allSecondaryWeightKg: number;
  allBeamsWeightKg: number;
  baseSetPrimaryWeightKg: number;
  baseSetSecondaryWeightKg: number;
  baseSetBeamsWeightKg: number;
  totalPropsOnSite: number;
  hasTheoreticalBeams: boolean;
  hasTheoreticalSupports: boolean;
  comparisonRows: RotationComparisonRow[];
  dailyReshoringCurve: { day: number; assemblyProps: number; reshoringProps: number; activeLabel: string }[];
}

export interface ZoneSheetLayout {
  zoneId: string;
  label: string;
  color: string;
  points: ZonePoint[];
  widthM: number;
  lengthM: number;
  formatLabel: string;
  orientation: SheetOrientation;
  staggered: boolean;
  offsetXM: number;
  offsetYM: number;
  cells: SheetCellItem[];
  fullCount: number;
  cutCount: number;
  purchaseCount: number;
  cutUsableAreaM2: number;
  wastePct: number;
  isOptimized: boolean;
}

export interface ZoneBreakdownItem {
  id: string;
  label: string;
  color: string;
  grossAreaM2: number;
  voidCount: number;
  voidAreaM2: number;
  netAreaM2: number;
  boardSheetCount: number;
  fullSheetCount: number;
  cutSheetCount: number;
  sheetPurchaseCount: number;
  sheetWastePct: number;
  sheetOrientation: SheetOrientation;
  sheetStaggered: boolean;
  sheetFormatLabel: string;
  towerCount: number;
  propCount: number;
  primaryBeamCount: number;
  primaryAxisLengthM: number;
  primaryLengthM: number;
  primaryCommercialPieces: number;
  primaryWeightKg: number;
  secondaryBeamCount: number;
  secondaryAxisLengthM: number;
  secondaryLengthM: number;
  secondaryCommercialPieces: number;
  secondaryWeightKg: number;
  totalHt20LengthM: number;
  totalHt20CommercialPieces: number;
  totalBeamsWeightKg: number;
  sharePct: number;
  widthM: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

export type CanvasElement =
  | ZoneElement
  | TowerElement
  | PropElement
  | BeamElement
  | SpanMeasureElement
  | TributaryAreaElement;

export interface PlanState {
  backgroundDataUrl: string | null;
  backgroundName: string;
  bgWidth: number;
  bgHeight: number;
  bgOpacity: number;
  bgInvert: boolean;
  pixelsPerMeter: number;
  isCalibrated: boolean;
  snapToAxes: boolean;
  autoSyncSpanL: boolean;
  axisGrid: AxisGrid;
  layersVisible: Record<CanvasLayerId, boolean>;
  sheetLayout: SheetLayoutConfig;
  ht20CommercialLengthM: number;
  elements: CanvasElement[];
}

export interface PlanBomSummary {
  towerCount: number;
  towerPropsCount: number;
  singlePropCount: number;
  totalPropsCount: number;
  primaryBeamCount: number;
  primaryAxisLengthM: number;
  primaryTotalLengthM: number;
  primaryCommercialPieces: number;
  primaryWeightKg: number;
  primaryBeamLabel: string;
  primaryBeamActive: boolean;
  primaryBeamMultiplier: 1 | 2;
  primaryBeamWeightKgM: number;
  secondaryBeamCount: number;
  secondaryAxisLengthM: number;
  secondaryTotalLengthM: number;
  secondaryCommercialPieces: number;
  secondaryWeightKg: number;
  secondaryBeamLabel: string;
  secondaryBeamActive: boolean;
  secondaryBeamMultiplier: 1 | 2;
  secondaryBeamWeightKgM: number;
  totalHt20LengthM: number;
  totalHt20CommercialPieces: number;
  ht20CommercialLengthM: number;
  estimatedHt20WeightKg: number;
  estimatedPropsWeightKg: number;
  totalFormworkWeightKg: number;
  maxMeasuredSpanM: number | null;
  maxTributaryAreaM2: number | null;
  formworkZoneCount: number;
  grossAreaM2: number;
  voidCount: number;
  voidAreaM2: number;
  netAreaM2: number;
  boardSheetCount: number;
  fullSheetCount: number;
  cutSheetCount: number;
  sheetPurchaseCount: number;
  sheetWastePct: number;
  sheetFormatLabel: string;
}

/** Base de datos interna de catálogos comerciales */
export const CATALOGOS = {
  tableros: [
    {
      id: 'triplex_15',
      name: 'Triplex Fenólico 15 mm',
      phiMn: 0.45,
      phiVn: 4.5,
      ei: 2.1,
      thicknessLabel: '15 mm',
    },
    {
      id: 'triplex_18',
      name: 'Triplex Fenólico 18 mm (Estándar)',
      phiMn: 0.65,
      phiVn: 5.8,
      ei: 3.6,
      thicknessLabel: '18 mm',
    },
    {
      id: 'triplex_21',
      name: 'Triplex Fenólico 21 mm',
      phiMn: 0.88,
      phiVn: 7.0,
      ei: 5.5,
      thicknessLabel: '21 mm',
    },
    {
      id: 'metalico',
      name: 'Tablero Metálico / Estructural',
      phiMn: 1.4,
      phiVn: 12.0,
      ei: 9.0,
      thicknessLabel: 'Estructural',
    },
  ] as DeckBoardItem[],

  viguetas: [
    {
      id: 'ht20_std',
      name: 'Viga Madera HT-20 (Estándar)',
      sectionLabel: '200×80 mm · alma 31 mm',
      phiMn: 5.0,
      phiVn: 11.0,
      catalogRn: 300,
      weightKgM: 5.0,
    },
    {
      id: 'h20_hd',
      name: 'Viga Madera H-20 Heavy Duty',
      sectionLabel: '200×80 mm · cordón reforzado',
      phiMn: 7.2,
      phiVn: 14.5,
      catalogRn: 420,
      weightKgM: 5.8,
    },
    {
      id: 'alu_15',
      name: 'Vigueta Aluminio 15 cm',
      sectionLabel: '150×80 mm · aleación 6061-T6',
      phiMn: 8.5,
      phiVn: 18.0,
      catalogRn: 520,
      weightKgM: 4.4,
    },
    {
      id: 'custom',
      name: 'Personalizado',
      sectionLabel: 'Edición manual de φMn y φVn',
      phiMn: 5.0,
      phiVn: 11.0,
      catalogRn: 300,
      weightKgM: 5.0,
      isCustom: true,
    },
  ] as CommercialJoistItem[],

  parales: [
    {
      id: 'puntal_3m',
      name: 'Puntal Estándar 3.0m',
      minH: 1.8,
      maxH: 3.0,
      weightKg: 9.5,
      summaryLabel: '1.80m – 3.00m',
      tiers: [
        { maxH: 2.0, capacityKg: 2500 },
        { maxH: 2.5, capacityKg: 2100 },
        { maxH: 3.0, capacityKg: 1600 },
      ],
    },
    {
      id: 'puntal_4m',
      name: 'Puntal Semipesado 4.0m',
      minH: 2.2,
      maxH: 4.0,
      weightKg: 13.4,
      summaryLabel: '2.20m – 4.00m',
      tiers: [
        { maxH: 2.5, capacityKg: 3000 },
        { maxH: 3.2, capacityKg: 2400 },
        { maxH: 4.0, capacityKg: 1800 },
      ],
    },
    {
      id: 'puntal_6m',
      name: 'Puntal Gran Altura 6.0m',
      minH: 3.5,
      maxH: 6.0,
      weightKg: 31.0,
      summaryLabel: '3.50m – 6.00m',
      tiers: [
        { maxH: 3.6, capacityKg: 2450 },
        { maxH: 4.5, capacityKg: 1950 },
        { maxH: 5.5, capacityKg: 1400 },
        { maxH: 6.0, capacityKg: 1100 },
      ],
    },
    {
      id: 'torre_pesada',
      name: 'Torre de Cimbra (Carga Pesada)',
      minH: 1.0,
      maxH: 12.0,
      fixedCapacityKg: 5000,
      weightKg: 48.0,
      summaryLabel: 'Capacidad fija 5000 kgf',
      tiers: [{ maxH: 12.0, capacityKg: 5000 }],
    },
    {
      id: 'custom',
      name: 'Personalizado',
      minH: 0,
      maxH: 99,
      weightKg: 18.0,
      summaryLabel: 'Edición manual de φRn',
      tiers: [],
      isCustom: true,
    },
  ] as CommercialPropItem[],

  separacionesRapidas: [0.3, 0.4, 0.5, 0.6, 0.8],
  separacionesMatriz: [0.3, 0.4, 0.5, 0.6, 0.75, 1.0],
  modulacionesParales: [1.0, 1.2, 1.5, 1.8, 2.0, 2.5],
};

export function lookupCommercialPropCapacity(
  propId: string,
  heightM: number,
  manualPhiRn: number,
): { capacityKg: number; outOfRange: boolean; message: string | null } {
  const item = CATALOGOS.parales.find((p) => p.id === propId);
  if (!item || item.isCustom) {
    return { capacityKg: manualPhiRn, outOfRange: false, message: null };
  }
  if (item.fixedCapacityKg !== undefined) {
    if (heightM > item.maxH) {
      return {
        capacityKg: 0,
        outOfRange: true,
        message: `Altura fuera de rango para este puntal (máx. ${item.maxH.toFixed(2)} m).`,
      };
    }
    return { capacityKg: item.fixedCapacityKg, outOfRange: false, message: null };
  }
  if (heightM > item.maxH) {
    return {
      capacityKg: 0,
      outOfRange: true,
      message: `Altura fuera de rango para este puntal (máx. ${item.maxH.toFixed(2)} m).`,
    };
  }
  if (heightM > 0 && heightM < item.minH) {
    return {
      capacityKg: 0,
      outOfRange: true,
      message: `Altura fuera de rango para este puntal (rango ${item.minH.toFixed(2)} m – ${item.maxH.toFixed(2)} m).`,
    };
  }
  for (const tier of item.tiers) {
    if (heightM <= tier.maxH + 1e-6) {
      return { capacityKg: tier.capacityKg, outOfRange: false, message: null };
    }
  }
  return {
    capacityKg: 0,
    outOfRange: true,
    message: 'Altura fuera de rango para este puntal.',
  };
}

export function getGaugeStatus(pct: number, validCap: boolean): GaugeStatus {
  if (!validCap || pct > 100) return 'fail';
  if (pct >= 85) return 'warn';
  return 'ok';
}

export const CLASS_EXAMPLE_INPUTS: FormworkInputs = {
  projectName: 'Proyecto Formaletería — Semestre 2026-2',
  slabLabel: 'Placa Piso 2 (Paño Tipo Ejes 1-2 / A-B)',
  engineer: 'Ingeniería Civil Estructural',
  boardCatalogId: 'triplex_18',
  slabType: 'nervada',
  includeLoseta: true,
  includeNervios: true,
  includeVigas: true,
  rho: 2400,
  g: 9.8,
  lc: 200,
  hL: 0.05,
  bw: 0.12,
  hn: 0.4,
  s: 0.8,
  sy: 0.8,
  bv: 0.3,
  hv: 0.45,
  sumLvigas: 19.84,
  aTablero: 27.26,
  singleBeamL: 4.32,
  useSecondaryBeams: true,
  joistCatalogId: 'ht20_std',
  joistName: 'Viga Madera HT-20 (Estándar)',
  secondaryBeamMultiplier: 1,
  secondaryWeightKgM: 5.0,
  lVigueta: 3.27,
  sv: 0.4,
  phiMn: 5.0,
  phiVn: 11.0,
  joistCatalogRn: 300,
  joistCheckMode: 'strength',
  shearCriterion: 'standard',
  usePrimaryBeams: true,
  primaryBeamCatalogId: 'ht20_std',
  primaryBeamName: 'Viga Madera HT-20 (Estándar)',
  primaryBeamMultiplier: 1,
  primaryWeightKgM: 5.0,
  primarySpanM: 1.5,
  primarySpacingM: 3.27,
  primarySyncSpacing: true,
  primaryPhiMn: 5.0,
  primaryPhiVn: 11.0,
  primaryCatalogRn: 300,
  propDesignMode: 'audit',
  auditInputMode: 'direct',
  lIzq: 3.12,
  lDer: 2.0,
  lSup: 2.0,
  lInf: 3.27,
  propSx: 1.5,
  propSy: 1.5,
  propCatalogId: 'puntal_6m',
  propCode: '63025',
  clearHeight: 3.6,
  aAfC: 5.46,
  phiRn: 2450,
  formworkGrossAreaM2: 27.26,
  boardWastePct: 10,
  boardSheetAreaM2: STANDARD_BOARD_SHEET_AREA_M2,
  manualVoids: [],
  areaSource: 'manual',
};

export const EMPTY_INPUTS: FormworkInputs = {
  ...CLASS_EXAMPLE_INPUTS,
  hL: 0,
  bw: 0,
  hn: 0,
  s: 0,
  sy: 0,
  bv: 0,
  hv: 0,
  sumLvigas: 0,
  aTablero: 0,
  singleBeamL: 0,
  lVigueta: 0,
  sv: 0.4,
  aAfC: 0,
  formworkGrossAreaM2: 0,
  manualVoids: [],
  areaSource: 'manual',
};

/**
 * Catálogo de referencia extraído de la página 15 del PDF adjunto
 */
export const PROP_CATALOG: PropCatalogItem[] = [
  {
    code: '63025',
    name: 'PUNTAL 6 m **',
    minHeightM: 3.6,
    maxHeightM: 6.0,
    closedLengthM: 3.15,
    outerTubeMm: 60.3,
    outerThickMm: 2.7,
    innerTubeMm: 48.3,
    innerThickMm: 4.0,
    weightKg: 31.0,
    curve: [
      { heightM: 3.6, capacityKg: 2450 },
      { heightM: 5.0, capacityKg: 1200 },
      { heightM: 6.0, capacityKg: 800 },
    ],
  },
  {
    code: '64029',
    name: 'PUNTAL 5 m',
    minHeightM: 3.55,
    maxHeightM: 5.2,
    closedLengthM: 1.84,
    outerTubeMm: 60.0,
    outerThickMm: 2.0,
    innerTubeMm: 52.0,
    innerThickMm: 2.5,
    weightKg: 18.58,
    curve: [
      { heightM: 3.55, capacityKg: 1750 },
      { heightM: 4.25, capacityKg: 1250 },
      { heightM: 5.2, capacityKg: 830 },
    ],
  },
  {
    code: '64005',
    name: 'PUNTAL 4 m',
    minHeightM: 2.45,
    maxHeightM: 4.0,
    closedLengthM: 1.86,
    outerTubeMm: 48.0,
    outerThickMm: 2.0,
    innerTubeMm: 41.0,
    innerThickMm: 2.5,
    weightKg: 11.25,
    curve: [
      { heightM: 2.45, capacityKg: 1750 },
      { heightM: 3.2, capacityKg: 1200 },
      { heightM: 4.0, capacityKg: 870 },
    ],
  },
  {
    code: '64003',
    name: 'PUNTAL 3 m',
    minHeightM: 1.8,
    maxHeightM: 3.1,
    closedLengthM: 1.54,
    outerTubeMm: 48.0,
    outerThickMm: 2.0,
    innerTubeMm: 41.0,
    innerThickMm: 2.5,
    weightKg: 9.51,
    curve: [
      { heightM: 1.8, capacityKg: 2200 },
      { heightM: 2.4, capacityKg: 1900 },
      { heightM: 3.1, capacityKg: 1300 },
    ],
  },
  {
    code: '64007',
    name: 'PUNTAL 1,5 m',
    minHeightM: 1.0,
    maxHeightM: 1.5,
    closedLengthM: 0.8,
    outerTubeMm: 48.0,
    outerThickMm: 1.8,
    innerTubeMm: 41.0,
    innerThickMm: 1.8,
    weightKg: 5.48,
    curve: [
      { heightM: 1.0, capacityKg: 1500 },
      { heightM: 1.5, capacityKg: 1300 },
    ],
  },
];

export function interpolatePropCapacity(
  prop: PropCatalogItem,
  heightM: number,
): { capacityKg: number; outOfRange: 'low' | 'high' | null } {
  const pts = prop.curve;
  if (heightM <= pts[0].heightM) {
    return {
      capacityKg: pts[0].capacityKg,
      outOfRange: heightM < prop.minHeightM ? 'low' : null,
    };
  }
  const last = pts[pts.length - 1];
  if (heightM >= last.heightM) {
    return {
      capacityKg: last.capacityKg,
      outOfRange: heightM > prop.maxHeightM ? 'high' : null,
    };
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (heightM >= a.heightM && heightM <= b.heightM) {
      const t = (heightM - a.heightM) / (b.heightM - a.heightM);
      return {
        capacityKg: Math.round(a.capacityKg + t * (b.capacityKg - a.capacityKg)),
        outOfRange: null,
      };
    }
  }
  return { capacityKg: last.capacityKg, outOfRange: null };
}

export const REFERENCE_PDF_URL =
  '/assets/aistudio/Calculo_de_cargas_de_Formaleteria_V1_semestre_2026-2_53299a67.pdf';
