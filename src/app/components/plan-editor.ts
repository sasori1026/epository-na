import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import {
  AnchorAlign,
  AxisIntersection,
  BOARD_SHEET_FORMATS,
  BeamElement,
  CanvasElement,
  CanvasLayerId,
  EditorTool,
  FRONT_PALETTE,
  HT20_COMMERCIAL_LENGTHS,
  OBSTACLE_CATEGORIES,
  ObstacleCategory,
  PropElement,
  REFERENCE_PDF_URL,
  SheetOrientation,
  SpanMeasureElement,
  TowerElement,
  TributaryAreaElement,
  VOID_CATEGORY_LABELS,
  ZoneElement,
  anchorFactor,
} from '../models/formwork';
import {
  clipSegmentOutsidePolygons,
  pointInPolygon,
  pointsToSvgAttr,
  polygonAreaPx,
  polygonCentroid,
  polygonPerimeterPx,
  rectToPolygon,
} from '../utils/geometry';
import { FormworkState } from '../services/formwork-state';
import { InfoTip } from './info-tip';

interface Pt {
  x: number;
  y: number;
}

interface AnchorOption {
  ax: AnchorAlign;
  ay: AnchorAlign;
  title: string;
}

type WizardStep = 0 | 1 | 2 | 3;
type RightTab = 'ejes' | 'frentes' | 'capas';

@Component({
  selector: 'app-plan-editor',
  imports: [MatIconModule, InfoTip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:keydown)': 'onKeyDown($event)',
  },
  template: `
    <div class="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-4">
      <!-- Barra superior del editor -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <label class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg cursor-pointer transition-colors whitespace-nowrap">
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">upload_file</mat-icon>
            Cargar Plano (IMG / PDF)
            <input
              type="file"
              accept="image/*,.pdf,application/pdf"
              class="hidden"
              (change)="onFileSelected($event)"
            />
          </label>

          <button
            type="button"
            (click)="loadReferencePdf(8)"
            [disabled]="loadingPdf()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-[#2563EB]">picture_as_pdf</mat-icon>
            {{ loadingPdf() ? 'Cargando PDF...' : 'Plano Ejemplo (Pág. 8)' }}
          </button>

          <button
            type="button"
            (click)="loadSlab700()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-300 rounded-lg transition-colors whitespace-nowrap"
            title="Cargar plano de losa de 700 m² dividida en 4 franjas verticales (Frente 1 a 4)"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-teal-700">view_column</mat-icon>
            Losa 700 m² (4 Frentes)
          </button>

          <button
            type="button"
            (click)="openScaleWizard(1)"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap"
            [class.bg-blue-50]="wizardStep() > 0"
            [class.border-[#2563EB]]="wizardStep() > 0"
            [class.text-[#2563EB]]="wizardStep() > 0"
            [class.bg-white]="wizardStep() === 0"
            [class.border-slate-200]="wizardStep() === 0"
            [class.text-[#0F172A]]="wizardStep() === 0"
            [class.hover:bg-slate-50]="wizardStep() === 0"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">square_foot</mat-icon>
            Asistente de Escala
          </button>

          <div class="inline-flex items-center gap-1">
            <button
              type="button"
              (click)="toggleSnapToAxes()"
              class="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap"
              [class.bg-blue-50]="state.plan().snapToAxes"
              [class.border-[#2563EB]]="state.plan().snapToAxes"
              [class.text-[#2563EB]]="state.plan().snapToAxes"
              [class.bg-white]="!state.plan().snapToAxes"
              [class.border-slate-200]="!state.plan().snapToAxes"
              [class.text-slate-600]="!state.plan().snapToAxes"
              title="Imantar torres y puntales a cruces de ejes"
            >
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">grid_on</mat-icon>
              Snap Ejes: {{ state.plan().snapToAxes ? 'ON' : 'OFF' }}
            </button>
            <app-info-tip key="snap_axes" />
          </div>

          @if (pdfTotalPages() > 1) {
            <div class="inline-flex items-center gap-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono tabular-nums">
              <button
                type="button"
                (click)="changePdfPage(pdfCurrentPage() - 1)"
                [disabled]="pdfCurrentPage() <= 1 || loadingPdf()"
                class="p-0.5 hover:bg-slate-200 rounded disabled:opacity-40"
                title="Página anterior"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">chevron_left</mat-icon>
              </button>
              <span class="px-1 whitespace-nowrap">Pág. {{ pdfCurrentPage() }}/{{ pdfTotalPages() }}</span>
              <button
                type="button"
                (click)="changePdfPage(pdfCurrentPage() + 1)"
                [disabled]="pdfCurrentPage() >= pdfTotalPages() || loadingPdf()"
                class="p-0.5 hover:bg-slate-200 rounded disabled:opacity-40"
                title="Página siguiente"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">chevron_right</mat-icon>
              </button>
            </div>
          }
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            (click)="state.undo()"
            [disabled]="!state.canUndo()"
            class="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40"
            title="Deshacer (Ctrl+Z)"
          >
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">undo</mat-icon>
          </button>
          <button
            type="button"
            (click)="state.redo()"
            [disabled]="!state.canRedo()"
            class="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40"
            title="Rehacer (Ctrl+Y)"
          >
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">redo</mat-icon>
          </button>
          <span class="w-px h-5 bg-slate-200 mx-1"></span>
          <button type="button" (click)="zoomBy(0.85)" class="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100" title="Alejar">
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">zoom_out</mat-icon>
          </button>
          <span class="font-mono text-xs tabular-nums w-12 text-center text-slate-600">{{ Math.round(zoom() * 100) }}%</span>
          <button type="button" (click)="zoomBy(1.18)" class="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100" title="Acercar">
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">zoom_in</mat-icon>
          </button>
          <button type="button" (click)="resetView()" class="px-2 py-1 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap">
            Ajustar
          </button>
          <div class="inline-flex items-center gap-1">
            <button
              type="button"
              (click)="requestClearDrawing()"
              [disabled]="state.plan().elements.length === 0"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50/70 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-40 disabled:hover:bg-red-50/70"
              title="Limpiar elementos dibujados (conserva plano base y ejes)"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">delete_sweep</mat-icon>
              Limpiar dibujo
            </button>
            <app-info-tip key="clear_drawing" />
          </div>
          <span class="w-px h-5 bg-slate-200 mx-1"></span>
          <button type="button" (click)="exportSvg()" class="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap">
            SVG
          </button>
          <button type="button" (click)="exportPng()" class="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap">
            PNG
          </button>
          <button type="button" (click)="exportJson()" class="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap">
            JSON
          </button>
        </div>
      </div>

      <!-- Confirmación rápida inline para limpiar dibujo -->
      @if (confirmClearOpen()) {
        <div class="bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div class="flex items-center gap-2 text-red-900">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-red-600 shrink-0">warning_amber</mat-icon>
            <span>
              ¿Eliminar <strong class="font-mono tabular-nums">{{ state.plan().elements.length }}</strong> elementos dibujados?
              Se conservarán el plano base, la escala y los ejes. Podrás revertir con <strong class="font-mono">Ctrl+Z</strong>.
            </span>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="cancelClearDrawing()"
              class="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="button"
              (click)="confirmClearDrawing()"
              class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap"
            >
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">delete_sweep</mat-icon>
              Confirmar limpieza
            </button>
          </div>
        </div>
      }

      <!-- Asistente Guiado de Calibración de Escala (no bloqueante, 3 pasos) -->
      @if (wizardStep() > 0) {
        <div class="bg-blue-50/70 border border-blue-200 rounded-xl px-4 py-3 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-blue-200/70">
            <div class="flex flex-wrap items-center gap-3 text-xs">
              <span class="font-semibold text-[#0F172A] flex items-center gap-1.5">
                <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#2563EB]">straighten</mat-icon>
                Asistente de Calibración de Escala
              </span>
              <span class="text-slate-400" aria-hidden="true">·</span>
              <div class="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  (click)="goToWizardStep(1)"
                  class="whitespace-nowrap transition-colors"
                  [class.font-bold]="wizardStep() === 1"
                  [class.text-[#2563EB]]="wizardStep() === 1"
                  [class.text-slate-500]="wizardStep() !== 1"
                >
                  1. Preparar plano
                </button>
                <span class="text-slate-300">/</span>
                <button
                  type="button"
                  (click)="goToWizardStep(2)"
                  class="whitespace-nowrap transition-colors"
                  [class.font-bold]="wizardStep() === 2"
                  [class.text-[#2563EB]]="wizardStep() === 2"
                  [class.text-slate-500]="wizardStep() !== 2"
                >
                  2. Trazar cota
                </button>
                <span class="text-slate-300">/</span>
                <span
                  class="whitespace-nowrap"
                  [class.font-bold]="wizardStep() === 3"
                  [class.text-[#2563EB]]="wizardStep() === 3"
                  [class.text-slate-400]="wizardStep() !== 3"
                >
                  3. Confirmar medida
                </span>
              </div>
            </div>
            <button
              type="button"
              (click)="closeScaleWizard()"
              class="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Omitir
            </button>
          </div>

          @if (wizardStep() === 1) {
            <div class="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-700">
              <div class="flex flex-wrap items-center gap-4">
                <span>Ajusta visibilidad y ubica la <strong>cota más larga</strong> del plano para mayor precisión.</span>
                @if (state.plan().backgroundDataUrl) {
                  <label class="inline-flex items-center gap-2 whitespace-nowrap">
                    <span class="text-slate-600">Opacidad:</span>
                    <input
                      type="range"
                      min="0.2"
                      max="1"
                      step="0.05"
                      [value]="state.plan().bgOpacity"
                      (input)="onOpacityChange($event)"
                      class="w-24 tech-slider"
                    />
                    <span class="font-mono tabular-nums w-8">{{ Math.round(state.plan().bgOpacity * 100) }}%</span>
                  </label>
                  <label class="inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      class="accent-[#2563EB]"
                      [checked]="state.plan().bgInvert"
                      (change)="onInvertChange($event)"
                    />
                    <span>Invertir fondo</span>
                  </label>
                }
              </div>
              <button
                type="button"
                (click)="goToWizardStep(2)"
                class="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg whitespace-nowrap"
              >
                Siguiente: Trazar cota
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">arrow_forward</mat-icon>
              </button>
            </div>
          }

          @if (wizardStep() === 2) {
            <div class="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
              <div class="flex flex-wrap items-center gap-3">
                <span>
                  Haz clic y arrastra sobre una cota conocida del plano (usa la rueda del ratón para acercarte).
                </span>
                <label class="inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap font-medium text-[#0F172A]">
                  <input
                    type="checkbox"
                    class="accent-[#2563EB]"
                    [checked]="calibrateOrtho()"
                    (change)="onCalibrateOrthoChange($event)"
                  />
                  <span>Bloqueo ortogonal H/V</span>
                </label>
              </div>
              <div class="flex items-center gap-2">
                <span class="font-mono tabular-nums text-[11px] text-blue-800">
                  @if (draftStart() && draftCurrent() && activeTool() === 'calibrate') {
                    Trazo actual: {{ fmt(lineLengthPx(draftStart()!.x, draftStart()!.y, draftCurrent()!.x, draftCurrent()!.y), 1) }} px
                  } @else {
                    Esperando trazo en el lienzo...
                  }
                </span>
              </div>
            </div>
          }

          @if (wizardStep() === 3 && calibrationDistPx() !== null) {
            <div class="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
              <div class="flex flex-wrap items-center gap-2.5">
                <span>
                  Segmento: <strong class="font-mono tabular-nums text-[#0F172A]">{{ fmt(calibrationDistPx() ?? 0, 1) }} px</strong>
                </span>
                <span class="text-slate-300">|</span>
                <label class="inline-flex items-center gap-1.5">
                  <span>Medida real:</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    [value]="calibrationMeters()"
                    (input)="onCalibrationInput($event)"
                    class="w-24 px-2 py-1 text-xs font-mono tabular-nums border border-blue-300 rounded-lg bg-white text-[#0F172A]"
                  />
                  <span class="font-mono">m</span>
                </label>
                <div class="hidden sm:flex items-center gap-1">
                  @for (preset of calibrationPresets; track preset) {
                    <button
                      type="button"
                      (click)="calibrationMeters.set(preset)"
                      class="px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded border transition-colors"
                      [class.bg-[#2563EB]]="Math.abs(calibrationMeters() - preset) < 0.005"
                      [class.text-white]="Math.abs(calibrationMeters() - preset) < 0.005"
                      [class.border-[#2563EB]]="Math.abs(calibrationMeters() - preset) < 0.005"
                      [class.bg-white]="Math.abs(calibrationMeters() - preset) >= 0.005"
                      [class.border-slate-200]="Math.abs(calibrationMeters() - preset) >= 0.005"
                      [class.text-slate-600]="Math.abs(calibrationMeters() - preset) >= 0.005"
                    >
                      {{ fmt(preset, 2) }}m
                    </button>
                  }
                </div>
                <span class="text-slate-300">|</span>
                <span class="font-mono tabular-nums text-blue-900">
                  Escala: <strong>{{ fmt(previewPixelsPerMeter(), 1) }} px/m</strong>
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <label class="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-600 whitespace-nowrap">
                  <input
                    type="checkbox"
                    class="accent-[#2563EB]"
                    [checked]="keepAnchoredOnScale()"
                    (change)="onKeepAnchoredChange($event)"
                  />
                  <span>Mantener torres en ejes</span>
                </label>
                <button
                  type="button"
                  (click)="goToWizardStep(2)"
                  class="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  Volver a trazar
                </button>
                <button
                  type="button"
                  (click)="confirmCalibration()"
                  class="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg whitespace-nowrap"
                >
                  Aplicar escala
                </button>
              </div>
            </div>
          }
        </div>
      }

      @if (pdfError()) {
        <div class="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-2.5 flex items-center justify-between">
          <span>{{ pdfError() }}</span>
          <button type="button" (click)="pdfError.set(null)" class="text-red-800 font-semibold">Cerrar</button>
        </div>
      }

      <!-- Workspace principal: Paleta izquierda | Lienzo central | Ejes / Capas / BOM derecha -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <!-- PALETA DE HERRAMIENTAS -->
        <aside class="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-3 space-y-4">
          <div>
            <p class="text-[11px] font-semibold text-slate-500 mb-2">Herramientas</p>
            <div class="space-y-1">
              @for (t of baseTools; track t.id) {
                <div class="flex items-center gap-1">
                  <button
                    type="button"
                    (click)="selectBaseTool(t.id)"
                    class="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left"
                    [class.bg-red-50]="activeTool() === t.id && t.id === 'eraser'"
                    [class.border-red-500]="activeTool() === t.id && t.id === 'eraser'"
                    [class.text-red-700]="activeTool() === t.id && t.id === 'eraser'"
                    [class.bg-blue-50]="activeTool() === t.id && t.id !== 'eraser'"
                    [class.border-[#2563EB]]="activeTool() === t.id && t.id !== 'eraser'"
                    [class.text-[#2563EB]]="activeTool() === t.id && t.id !== 'eraser'"
                    [class.border-transparent]="activeTool() !== t.id"
                    [class.text-slate-700]="activeTool() !== t.id"
                    [class.hover:bg-slate-50]="activeTool() !== t.id"
                  >
                    <mat-icon class="!text-[16px] !w-[16px] !h-[16px] shrink-0">{{ t.icon }}</mat-icon>
                    <span class="truncate">{{ t.label }}</span>
                  </button>
                  @if (t.id === 'eraser') {
                    <app-info-tip key="eraser_tool" />
                  }
                </div>
              }
            </div>
          </div>

          <div class="pt-3 border-t border-slate-100 space-y-2">
            <p class="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <span>Zonas y Vacíos</span>
              <app-info-tip key="zone_tools" />
            </p>
            <div class="flex gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-md">
              <button
                type="button"
                (click)="setZoneShape('rect')"
                class="flex-1 py-1 text-[10px] font-semibold rounded transition-colors"
                [class.bg-white]="zoneShape() === 'rect'"
                [class.text-[#0F172A]]="zoneShape() === 'rect'"
                [class.shadow-xs]="zoneShape() === 'rect'"
                [class.text-slate-600]="zoneShape() !== 'rect'"
              >
                Rectángulo
              </button>
              <button
                type="button"
                (click)="setZoneShape('polygon')"
                class="flex-1 py-1 text-[10px] font-semibold rounded transition-colors"
                [class.bg-white]="zoneShape() === 'polygon'"
                [class.text-[#0F172A]]="zoneShape() === 'polygon'"
                [class.shadow-xs]="zoneShape() === 'polygon'"
                [class.text-slate-600]="zoneShape() !== 'polygon'"
              >
                Polígono
              </button>
            </div>
            <div class="space-y-1">
              <button
                type="button"
                (click)="selectZoneTool('formwork')"
                class="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left"
                [class.bg-teal-50]="activeTool() === 'zone_rect' || activeTool() === 'zone_poly'"
                [class.border-teal-600]="activeTool() === 'zone_rect' || activeTool() === 'zone_poly'"
                [class.text-teal-800]="activeTool() === 'zone_rect' || activeTool() === 'zone_poly'"
                [class.border-transparent]="activeTool() !== 'zone_rect' && activeTool() !== 'zone_poly'"
                [class.text-slate-700]="activeTool() !== 'zone_rect' && activeTool() !== 'zone_poly'"
                [class.hover:bg-slate-50]="activeTool() !== 'zone_rect' && activeTool() !== 'zone_poly'"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-teal-700 shrink-0">
                  {{ zoneShape() === 'rect' ? 'crop_landscape' : 'polyline' }}
                </mat-icon>
                <span class="truncate">Área a encofrar</span>
              </button>
              <button
                type="button"
                (click)="selectZoneTool('void')"
                class="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left"
                [class.bg-red-50]="activeTool() === 'void_rect' || activeTool() === 'void_poly'"
                [class.border-red-500]="activeTool() === 'void_rect' || activeTool() === 'void_poly'"
                [class.text-red-700]="activeTool() === 'void_rect' || activeTool() === 'void_poly'"
                [class.border-transparent]="activeTool() !== 'void_rect' && activeTool() !== 'void_poly'"
                [class.text-slate-700]="activeTool() !== 'void_rect' && activeTool() !== 'void_poly'"
                [class.hover:bg-slate-50]="activeTool() !== 'void_rect' && activeTool() !== 'void_poly'"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-red-600 shrink-0">
                  {{ zoneShape() === 'rect' ? 'deselect' : 'pentagon' }}
                </mat-icon>
                <span class="truncate">Vacío / Obstáculo</span>
              </button>
            </div>
            @if (activeTool() === 'void_rect' || activeTool() === 'void_poly') {
              <select
                [value]="defaultVoidCategory()"
                (change)="onDefaultVoidCategoryChange($event)"
                aria-label="Tipo de vacío u obstáculo"
                class="w-full px-2 py-1 text-[11px] border border-slate-200 rounded-md bg-white text-slate-700"
              >
                @for (cat of obstacleCategories; track cat.id) {
                  <option [value]="cat.id">{{ cat.label }}</option>
                }
              </select>
            }
            @if (polyDraftPoints().length > 0) {
              <div class="p-2 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                <p class="text-[10px] font-mono text-slate-600">
                  {{ polyDraftPoints().length }} vértice{{ polyDraftPoints().length === 1 ? '' : 's' }}
                </p>
                <div class="flex gap-1">
                  <button
                    type="button"
                    (click)="finishPolygonDraft()"
                    [disabled]="polyDraftPoints().length < 3"
                    class="flex-1 py-1 text-[10px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded disabled:opacity-40"
                  >
                    Cerrar
                  </button>
                  <button
                    type="button"
                    (click)="cancelPolygonDraft()"
                    class="flex-1 py-1 text-[10px] font-medium text-slate-600 border border-slate-200 bg-white hover:bg-slate-100 rounded"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            }
          </div>

          <div class="pt-3 border-t border-slate-100">
            <p class="text-[11px] font-semibold text-slate-500 mb-2">Dibujar Vigas HT-20</p>
            <div class="space-y-1">
              <button
                type="button"
                (click)="activeTool.set('primary')"
                class="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left"
                [class.bg-orange-50]="activeTool() === 'primary'"
                [class.border-orange-500]="activeTool() === 'primary'"
                [class.text-orange-700]="activeTool() === 'primary'"
                [class.border-transparent]="activeTool() !== 'primary'"
                [class.text-slate-700]="activeTool() !== 'primary'"
                [class.hover:bg-slate-50]="activeTool() !== 'primary'"
              >
                <span class="w-3 h-1 bg-[#EA580C] rounded shrink-0"></span>
                <span class="truncate">Primaria (Línea)</span>
              </button>
              <button
                type="button"
                (click)="activeTool.set('secondary')"
                class="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left"
                [class.bg-amber-50]="activeTool() === 'secondary'"
                [class.border-amber-500]="activeTool() === 'secondary'"
                [class.text-amber-800]="activeTool() === 'secondary'"
                [class.border-transparent]="activeTool() !== 'secondary'"
                [class.text-slate-700]="activeTool() !== 'secondary'"
                [class.hover:bg-slate-50]="activeTool() !== 'secondary'"
              >
                <span class="w-3 h-0.5 bg-[#D97706] rounded shrink-0"></span>
                <span class="truncate">Secundaria (Línea)</span>
              </button>
              <button
                type="button"
                (click)="activeTool.set('secondary_array')"
                class="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left"
                [class.bg-amber-50]="activeTool() === 'secondary_array'"
                [class.border-amber-500]="activeTool() === 'secondary_array'"
                [class.text-amber-800]="activeTool() === 'secondary_array'"
                [class.border-transparent]="activeTool() !== 'secondary_array'"
                [class.text-slate-700]="activeTool() !== 'secondary_array'"
                [class.hover:bg-slate-50]="activeTool() !== 'secondary_array'"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-[#D97706]">view_week</mat-icon>
                <span class="truncate">Arreglo Sv={{ fmt(state.inputs().sv) }}m</span>
              </button>
              @if (activeTool() === 'secondary_array') {
                <div class="flex gap-1 pt-1 pl-1">
                  <button
                    type="button"
                    (click)="arrayOrientation.set('vertical')"
                    class="flex-1 py-1 text-[10px] font-semibold rounded border"
                    [class.bg-[#2563EB]]="arrayOrientation() === 'vertical'"
                    [class.text-white]="arrayOrientation() === 'vertical'"
                    [class.border-[#2563EB]]="arrayOrientation() === 'vertical'"
                    [class.border-slate-200]="arrayOrientation() !== 'vertical'"
                  >
                    Vertical
                  </button>
                  <button
                    type="button"
                    (click)="arrayOrientation.set('horizontal')"
                    class="flex-1 py-1 text-[10px] font-semibold rounded border"
                    [class.bg-[#2563EB]]="arrayOrientation() === 'horizontal'"
                    [class.text-white]="arrayOrientation() === 'horizontal'"
                    [class.border-[#2563EB]]="arrayOrientation() === 'horizontal'"
                    [class.border-slate-200]="arrayOrientation() !== 'horizontal'"
                  >
                    Horizontal
                  </button>
                </div>
              }
            </div>
          </div>

          <!-- Torres y Puntales (Arrastrar o clic con anclaje 3x3) -->
          <div class="pt-3 border-t border-slate-100 space-y-2">
            <div>
              <p class="text-[11px] font-semibold text-slate-500">Torres y Puntales</p>
              <p class="text-[10px] text-slate-400">Arrastra o haz clic sobre un cruce</p>
            </div>
            <div class="space-y-1.5">
              @for (item of draggableItems; track item.tool) {
                <button
                  type="button"
                  draggable="true"
                  (dragstart)="onPaletteDragStart(item.tool, $event)"
                  (click)="activeTool.set(item.tool)"
                  class="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg border cursor-grab active:cursor-grabbing transition-colors text-left"
                  [class.bg-red-50]="activeTool() === item.tool"
                  [class.border-red-500]="activeTool() === item.tool"
                  [class.text-red-700]="activeTool() === item.tool"
                  [class.bg-slate-50]="activeTool() !== item.tool"
                  [class.border-slate-200]="activeTool() !== item.tool"
                  [class.text-slate-700]="activeTool() !== item.tool"
                >
                  <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-red-600">{{ item.icon }}</mat-icon>
                  <span class="truncate">{{ item.label }}</span>
                </button>
              }
            </div>

            <!-- Selector de anclaje 3x3 por defecto -->
            <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <p class="text-[10px] font-semibold text-slate-600 flex items-center gap-1">
                  <span>Anclaje al eje</span>
                  <app-info-tip key="tower_anchor" />
                </p>
                <p class="text-[10px] text-slate-400 truncate">{{ anchorLabel(defaultAnchorX(), defaultAnchorY()) }}</p>
              </div>
              <div class="grid grid-cols-3 gap-0.5 p-1 bg-slate-100 border border-slate-200 rounded-md shrink-0" role="group" aria-label="Anclaje por defecto de torre">
                @for (opt of anchorOptions; track opt.title) {
                  <button
                    type="button"
                    [title]="opt.title"
                    (click)="setDefaultAnchor(opt.ax, opt.ay)"
                    class="w-3.5 h-3.5 rounded-[2px] flex items-center justify-center transition-colors"
                    [class.bg-[#2563EB]]="defaultAnchorX() === opt.ax && defaultAnchorY() === opt.ay"
                    [class.bg-white]="!(defaultAnchorX() === opt.ax && defaultAnchorY() === opt.ay)"
                    [class.hover:bg-blue-100]="!(defaultAnchorX() === opt.ax && defaultAnchorY() === opt.ay)"
                  >
                    <span
                      class="w-1 h-1 rounded-full"
                      [class.bg-white]="defaultAnchorX() === opt.ax && defaultAnchorY() === opt.ay"
                      [class.bg-slate-400]="!(defaultAnchorX() === opt.ax && defaultAnchorY() === opt.ay)"
                    ></span>
                  </button>
                }
              </div>
            </div>
          </div>

          <div class="pt-3 border-t border-slate-100">
            <p class="text-[11px] font-semibold text-slate-500 mb-2">Medir y Sincronizar</p>
            <div class="space-y-1">
              <button
                type="button"
                (click)="activeTool.set('measure_span')"
                class="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left"
                [class.bg-blue-50]="activeTool() === 'measure_span'"
                [class.border-[#2563EB]]="activeTool() === 'measure_span'"
                [class.text-[#2563EB]]="activeTool() === 'measure_span'"
                [class.border-transparent]="activeTool() !== 'measure_span'"
                [class.text-slate-700]="activeTool() !== 'measure_span'"
                [class.hover:bg-slate-50]="activeTool() !== 'measure_span'"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#2563EB]">straighten</mat-icon>
                <span class="truncate">Medir Luz (L)</span>
              </button>
              <button
                type="button"
                (click)="activeTool.set('tributary_area')"
                class="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left"
                [class.bg-purple-50]="activeTool() === 'tributary_area'"
                [class.border-purple-500]="activeTool() === 'tributary_area'"
                [class.text-purple-700]="activeTool() === 'tributary_area'"
                [class.border-transparent]="activeTool() !== 'tributary_area'"
                [class.text-slate-700]="activeTool() !== 'tributary_area'"
                [class.hover:bg-slate-50]="activeTool() !== 'tributary_area'"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-purple-600">crop_square</mat-icon>
                <span class="truncate">Área Aferente (Aaf)</span>
              </button>
            </div>
          </div>
        </aside>

        <!-- LIENZO VECTORIAL SVG CENTRAL -->
        <section class="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
          <div class="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span class="font-medium truncate max-w-[230px] text-[#0F172A]">{{ state.plan().backgroundName }}</span>
            <div class="flex flex-wrap items-center gap-2 font-mono tabular-nums">
              <span class="inline-flex items-center gap-1">{{ fmt(previewPixelsPerMeter(), 1) }} px/m <app-info-tip key="scale_px_m" /></span>
              <span class="text-slate-300" aria-hidden="true">·</span>
              <span [class.text-emerald-700]="state.plan().isCalibrated" [class.text-amber-700]="!state.plan().isCalibrated" class="font-sans font-medium">
                {{ state.plan().isCalibrated ? 'Calibrado' : 'Sin calibrar' }}
              </span>
              <span class="text-slate-300" aria-hidden="true">·</span>
              <span class="font-sans text-slate-500">{{ toolHint() }}</span>
            </div>
          </div>

          @if (state.zoneBreakdown().length > 0) {
            <div class="px-3 py-1.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1">
                <span class="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mr-1">Enfoque:</span>
                <button
                  type="button"
                  (click)="clearFocusZone()"
                  class="px-2 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap"
                  [class.bg-[#0F172A]]="!activeFocusedZoneId()"
                  [class.text-white]="!activeFocusedZoneId()"
                  [class.border-[#0F172A]]="!activeFocusedZoneId()"
                  [class.bg-slate-50]="!!activeFocusedZoneId()"
                  [class.text-slate-600]="!!activeFocusedZoneId()"
                  [class.border-slate-200]="!!activeFocusedZoneId()"
                  [class.hover:bg-slate-100]="!!activeFocusedZoneId()"
                >
                  Todos ({{ state.zoneBreakdown().length }})
                </button>
                @for (z of state.zoneBreakdown(); track z.id) {
                  @let isFocused = activeFocusedZoneId() === z.id;
                  <button
                    type="button"
                    (click)="toggleFocusZone(z.id, true)"
                    class="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap"
                    [class.bg-slate-900]="isFocused"
                    [class.text-white]="isFocused"
                    [class.border-slate-900]="isFocused"
                    [class.bg-white]="!isFocused"
                    [class.text-slate-700]="!isFocused"
                    [class.border-slate-200]="!isFocused"
                    [class.hover:bg-slate-50]="!isFocused"
                  >
                    <span class="w-2 h-2 rounded-xs shrink-0" [style.background]="z.color"></span>
                    <span>{{ z.label }}</span>
                    <span class="font-mono tabular-nums text-[10px]" [class.text-slate-300]="isFocused" [class.text-slate-400]="!isFocused">
                      {{ fmt(z.netAreaM2, 0) }} m²
                    </span>
                  </button>
                }
              </div>
              @if (activeFocusedZoneId()) {
                <button
                  type="button"
                  (click)="zoomToFocusedZone()"
                  class="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap"
                >
                  <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">center_focus_strong</mat-icon>
                  Encuadrar
                </button>
              }
            </div>
          }

          <div
            #canvasWrap
            class="relative w-full h-[620px] overflow-hidden select-none cad-grid-subtle"
            [class.cursor-grab]="activeTool() === 'pan'"
            [class.cursor-crosshair]="activeTool() !== 'select' && activeTool() !== 'pan' && activeTool() !== 'eraser'"
            (wheel)="onWheel($event)"
            (dragover)="onCanvasDragOver($event)"
            (drop)="onCanvasDrop($event)"
            (pointerleave)="onCanvasPointerLeave()"
            (contextmenu)="onCanvasContextMenu($event)"
          >
            <svg
              #svgCanvas
              class="w-full h-full block"
              (pointerdown)="onSvgPointerDown($event)"
              (pointermove)="onSvgPointerMove($event)"
              (pointerup)="onSvgPointerUp($event)"
              (dblclick)="onSvgDblClick($event)"
            >
              <defs>
                <pattern id="editorTribHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#9333EA" stroke-opacity="0.35" stroke-width="1.5" />
                </pattern>
                <pattern id="editorVoidHatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="10" height="10" fill="rgba(254, 242, 242, 0.72)" />
                  <line x1="0" y1="0" x2="0" y2="10" stroke="#DC2626" stroke-opacity="0.48" stroke-width="1.8" />
                </pattern>
                <pattern id="editorCutSheetHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                  <rect width="7" height="7" fill="rgba(254, 243, 199, 0.52)" />
                  <line x1="0" y1="0" x2="0" y2="7" stroke="#B45309" stroke-opacity="0.48" stroke-width="1.4" />
                </pattern>
                <pattern id="editorGrid" [attr.width]="state.plan().pixelsPerMeter" [attr.height]="state.plan().pixelsPerMeter" patternUnits="userSpaceOnUse">
                  <path
                    [attr.d]="'M ' + state.plan().pixelsPerMeter + ' 0 L 0 0 0 ' + state.plan().pixelsPerMeter"
                    fill="none"
                    stroke="#CBD5E1"
                    stroke-width="0.6"
                  />
                </pattern>
              </defs>

              <g [attr.transform]="'translate(' + panX() + ',' + panY() + ') scale(' + zoom() + ')'">
                <!-- Hoja de plano -->
                <rect
                  x="0"
                  y="0"
                  [attr.width]="state.plan().bgWidth"
                  [attr.height]="state.plan().bgHeight"
                  fill="#FFFFFF"
                  stroke="#94A3B8"
                  stroke-width="1.5"
                />

                <!-- Plano base (Imagen o PDF renderizado) -->
                @if (state.plan().backgroundDataUrl) {
                  <image
                    [attr.href]="state.plan().backgroundDataUrl"
                    x="0"
                    y="0"
                    [attr.width]="state.plan().bgWidth"
                    [attr.height]="state.plan().bgHeight"
                    [attr.opacity]="state.plan().bgOpacity"
                    [style.filter]="state.plan().bgInvert ? 'invert(0.92) contrast(1.1)' : 'none'"
                    preserveAspectRatio="none"
                  />
                } @else {
                  <!-- Cuadrícula 1m x 1m cuando no hay imagen -->
                  <rect
                    x="0"
                    y="0"
                    [attr.width]="state.plan().bgWidth"
                    [attr.height]="state.plan().bgHeight"
                    fill="url(#editorGrid)"
                  />
                  <text x="16" y="24" font-size="11" font-family="JetBrains Mono" fill="#94A3B8">
                    Cuadrícula 1.00 m × 1.00 m · Carga una imagen o PDF arriba para activar el asistente de escala
                  </text>
                }

                <!-- CAPA 0: EJES ESTRUCTURALES -->
                @if (state.plan().layersVisible.ejes && state.plan().axisGrid.enabled) {
                  @let bounds = axisBounds();
                  @let grid = state.plan().axisGrid;
                  @let ppm = state.plan().pixelsPerMeter;

                  <!-- Ejes verticales (X) -->
                  @for (ax of grid.xAxes; track ax.id; let i = $index) {
                    @let xPos = grid.originX + ax.offsetM * ppm;
                    <g>
                      <line
                        [attr.x1]="xPos"
                        [attr.y1]="bounds.top"
                        [attr.x2]="xPos"
                        [attr.y2]="bounds.bottom"
                        stroke="#475569"
                        stroke-width="1.2"
                        stroke-opacity="0.7"
                        stroke-dasharray="10 4 2 4"
                      />
                      @if (!grid.locked && activeTool() === 'select') {
                        <line
                          [attr.x1]="xPos"
                          [attr.y1]="bounds.top"
                          [attr.x2]="xPos"
                          [attr.y2]="bounds.bottom"
                          stroke="transparent"
                          stroke-width="12"
                          class="cursor-ew-resize"
                          (pointerdown)="onAxisPointerDown('x', ax.id, $event)"
                        />
                      }
                      <!-- Burbuja superior -->
                      <g
                        (pointerdown)="onAxisPointerDown('x', ax.id, $event)"
                        [class.cursor-ew-resize]="!grid.locked && activeTool() === 'select'"
                      >
                        <circle [attr.cx]="xPos" [attr.cy]="bounds.top - 15" r="13" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.5" />
                        <text
                          [attr.x]="xPos"
                          [attr.y]="bounds.top - 11"
                          text-anchor="middle"
                          font-size="10"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          fill="#FFFFFF"
                        >
                          {{ ax.label }}
                        </text>
                      </g>
                      <!-- Burbuja inferior -->
                      <g
                        (pointerdown)="onAxisPointerDown('x', ax.id, $event)"
                        [class.cursor-ew-resize]="!grid.locked && activeTool() === 'select'"
                      >
                        <circle [attr.cx]="xPos" [attr.cy]="bounds.bottom + 15" r="11" fill="#F8FAFC" stroke="#475569" stroke-width="1.4" />
                        <text
                          [attr.x]="xPos"
                          [attr.y]="bounds.bottom + 18.5"
                          text-anchor="middle"
                          font-size="9"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          fill="#0F172A"
                        >
                          {{ ax.label }}
                        </text>
                      </g>

                      <!-- Cota entre eje anterior y actual -->
                      @if (grid.showDimensions && i > 0) {
                        @let prevX = grid.originX + grid.xAxes[i - 1].offsetM * ppm;
                        @let midX = (prevX + xPos) / 2;
                        @let dimY = bounds.top - 36;
                        <line [attr.x1]="prevX" [attr.y1]="dimY" [attr.x2]="xPos" [attr.y2]="dimY" stroke="#64748B" stroke-width="1" />
                        <line [attr.x1]="prevX" [attr.y1]="dimY - 4" [attr.x2]="prevX" [attr.y2]="dimY + 4" stroke="#64748B" stroke-width="1.2" />
                        <line [attr.x1]="xPos" [attr.y1]="dimY - 4" [attr.x2]="xPos" [attr.y2]="dimY + 4" stroke="#64748B" stroke-width="1.2" />
                        <rect [attr.x]="midX - 24" [attr.y]="dimY - 8" width="48" height="15" rx="3" fill="#FFFFFF" fill-opacity="0.92" />
                        <text
                          [attr.x]="midX"
                          [attr.y]="dimY + 3"
                          text-anchor="middle"
                          font-size="9.5"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          fill="#334155"
                        >
                          {{ fmt(ax.offsetM - grid.xAxes[i - 1].offsetM) }}m
                        </text>
                      }
                    </g>
                  }

                  <!-- Ejes horizontales (Y) -->
                  @for (ay of grid.yAxes; track ay.id; let i = $index) {
                    @let yPos = grid.originY + ay.offsetM * ppm;
                    <g>
                      <line
                        [attr.x1]="bounds.left"
                        [attr.y1]="yPos"
                        [attr.x2]="bounds.right"
                        [attr.y2]="yPos"
                        stroke="#475569"
                        stroke-width="1.2"
                        stroke-opacity="0.7"
                        stroke-dasharray="10 4 2 4"
                      />
                      @if (!grid.locked && activeTool() === 'select') {
                        <line
                          [attr.x1]="bounds.left"
                          [attr.y1]="yPos"
                          [attr.x2]="bounds.right"
                          [attr.y2]="yPos"
                          stroke="transparent"
                          stroke-width="12"
                          class="cursor-ns-resize"
                          (pointerdown)="onAxisPointerDown('y', ay.id, $event)"
                        />
                      }
                      <!-- Burbuja izquierda -->
                      <g
                        (pointerdown)="onAxisPointerDown('y', ay.id, $event)"
                        [class.cursor-ns-resize]="!grid.locked && activeTool() === 'select'"
                      >
                        <circle [attr.cx]="bounds.left - 15" [attr.cy]="yPos" r="13" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.5" />
                        <text
                          [attr.x]="bounds.left - 15"
                          [attr.y]="yPos + 3.5"
                          text-anchor="middle"
                          font-size="10"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          fill="#FFFFFF"
                        >
                          {{ ay.label }}
                        </text>
                      </g>
                      <!-- Burbuja derecha -->
                      <g
                        (pointerdown)="onAxisPointerDown('y', ay.id, $event)"
                        [class.cursor-ns-resize]="!grid.locked && activeTool() === 'select'"
                      >
                        <circle [attr.cx]="bounds.right + 15" [attr.cy]="yPos" r="11" fill="#F8FAFC" stroke="#475569" stroke-width="1.4" />
                        <text
                          [attr.x]="bounds.right + 15"
                          [attr.y]="yPos + 3"
                          text-anchor="middle"
                          font-size="9"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          fill="#0F172A"
                        >
                          {{ ay.label }}
                        </text>
                      </g>

                      <!-- Cota entre eje anterior y actual -->
                      @if (grid.showDimensions && i > 0) {
                        @let prevY = grid.originY + grid.yAxes[i - 1].offsetM * ppm;
                        @let midY = (prevY + yPos) / 2;
                        @let dimX = bounds.left - 38;
                        <line [attr.x1]="dimX" [attr.y1]="prevY" [attr.x2]="dimX" [attr.y2]="yPos" stroke="#64748B" stroke-width="1" />
                        <line [attr.x1]="dimX - 4" [attr.y1]="prevY" [attr.x2]="dimX + 4" [attr.y2]="prevY" stroke="#64748B" stroke-width="1.2" />
                        <line [attr.x1]="dimX - 4" [attr.y1]="yPos" [attr.x2]="dimX + 4" [attr.y2]="yPos" stroke="#64748B" stroke-width="1.2" />
                        <text
                          [attr.x]="dimX - 4"
                          [attr.y]="midY + 3"
                          text-anchor="end"
                          font-size="9.5"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          fill="#334155"
                        >
                          {{ fmt(ay.offsetM - grid.yAxes[i - 1].offsetM) }}m
                        </text>
                      }
                    </g>
                  }

                  <!-- Cruces de ejes (marcadores +) -->
                  @for (inter of state.axisIntersections(); track inter.key) {
                    <g pointer-events="none">
                      <line [attr.x1]="inter.x - 4" [attr.y1]="inter.y" [attr.x2]="inter.x + 4" [attr.y2]="inter.y" stroke="#2563EB" stroke-opacity="0.55" stroke-width="1.2" />
                      <line [attr.x1]="inter.x" [attr.y1]="inter.y - 4" [attr.x2]="inter.x" [attr.y2]="inter.y + 4" stroke="#2563EB" stroke-opacity="0.55" stroke-width="1.2" />
                    </g>
                  }

                  <!-- Marca de origen (0,0) -->
                  <g pointer-events="none">
                    <circle [attr.cx]="grid.originX" [attr.cy]="grid.originY" r="5" fill="none" stroke="#2563EB" stroke-width="1.6" />
                  </g>
                }

                <!-- CAPA 0: ZONAS DE FORMALETA (contorno y relleno) -->
                @if (state.plan().layersVisible.zonas) {
                  @for (el of state.formworkZones(); track el.id) {
                    @let isEraseHover = activeTool() === 'eraser' && hoveredDeleteId() === el.id;
                    @let isSel = selectedId() === el.id;
                    @let isFocused = activeFocusedZoneId() === el.id;
                    @let color = zoneColor(el);
                    <g
                      [attr.opacity]="zoneFocusOpacity(el.id)"
                      (pointerdown)="onElementPointerDown(el, $event)"
                      (contextmenu)="onElementContextMenu(el, $event)"
                      (pointerenter)="onElementPointerEnter(el.id)"
                      (pointerleave)="onElementPointerLeave(el.id)"
                      [class.cursor-pointer]="activeTool() === 'eraser'"
                      [class.cursor-move]="activeTool() === 'select'"
                    >
                      <polygon
                        [attr.points]="zonePointsAttr(el)"
                        [attr.fill]="zoneFill(el, isEraseHover, isFocused)"
                        [attr.stroke]="isEraseHover ? '#DC2626' : isSel ? '#0F172A' : color"
                        [attr.stroke-width]="isSel || isEraseHover || isFocused ? 2.8 : 1.9"
                        [attr.stroke-dasharray]="isFocused ? null : '7 4'"
                      />
                    </g>
                  }
                }

                <!-- CAPA 0.5: DIAGRAMA DE TENDIDO DE LÁMINAS (enteras vs cortadas, recortado exacto) -->
                @if (state.plan().layersVisible.laminas) {
                  @for (zl of state.sheetLayoutByZone(); track zl.zoneId) {
                    @let maskId = 'sheetMask_' + zl.zoneId;
                    <g pointer-events="none" [attr.opacity]="zoneFocusOpacity(zl.zoneId)">
                      <mask [attr.id]="maskId" maskUnits="userSpaceOnUse" x="-4000" y="-4000" width="12000" height="12000">
                        <polygon [attr.points]="pointsAttr(zl.points)" fill="#FFFFFF" />
                        @for (vz of state.voidZones(); track vz.id) {
                          <polygon [attr.points]="zonePointsAttr(vz)" fill="#000000" />
                        }
                      </mask>
                      <g [attr.mask]="'url(#' + maskId + ')'">
                        @for (cell of zl.cells; track cell.key) {
                          @if (cell.status === 'full') {
                            <rect
                              [attr.x]="cell.x"
                              [attr.y]="cell.y"
                              [attr.width]="cell.w"
                              [attr.height]="cell.h"
                              fill="rgba(255, 255, 255, 0.24)"
                              [attr.stroke]="zl.color"
                              stroke-opacity="0.72"
                              stroke-width="0.9"
                            />
                          } @else {
                            <rect
                              [attr.x]="cell.x"
                              [attr.y]="cell.y"
                              [attr.width]="cell.w"
                              [attr.height]="cell.h"
                              fill="url(#editorCutSheetHatch)"
                              stroke="#B45309"
                              stroke-opacity="0.88"
                              stroke-width="1"
                              stroke-dasharray="3 2"
                            />
                          }
                        }
                      </g>
                    </g>
                  }
                }

                <!-- ETIQUETAS DE FRENTES, VÉRTICES Y JUNTAS DE CORTE -->
                @if (state.plan().layersVisible.zonas) {
                  @for (el of state.formworkZones(); track el.id) {
                    @let isEraseHover = activeTool() === 'eraser' && hoveredDeleteId() === el.id;
                    @let isSel = selectedId() === el.id;
                    @let color = zoneColor(el);
                    @let ctr = zoneCentroid(el);
                    @let summary = zoneSummary(el.id);
                    @let showSheets = state.plan().layersVisible.laminas && !!summary && (summary.fullSheetCount + summary.cutSheetCount > 0);
                    @let showBeams = !!summary && summary.totalHt20LengthM > 0.05;
                    @let boxH = 32 + (showSheets ? 12 : 0) + (showBeams ? 12 : 0);
                    @let boxW = showBeams ? 162 : showSheets ? 148 : 136;
                    <g [attr.opacity]="zoneFocusOpacity(el.id)">
                      <g pointer-events="none">
                        <rect
                          [attr.x]="ctr.x - boxW / 2"
                          [attr.y]="ctr.y - boxH / 2"
                          [attr.width]="boxW"
                          [attr.height]="boxH"
                          rx="5"
                          fill="rgba(255, 255, 255, 0.94)"
                          [attr.stroke]="isEraseHover ? '#DC2626' : color"
                          stroke-width="1.25"
                        />
                        <text
                          [attr.x]="ctr.x"
                          [attr.y]="ctr.y - boxH / 2 + 12"
                          text-anchor="middle"
                          font-size="10"
                          font-weight="700"
                          [attr.fill]="isEraseHover ? '#B91C1C' : color"
                        >
                          {{ el.label }}
                        </text>
                        <text
                          [attr.x]="ctr.x"
                          [attr.y]="ctr.y - boxH / 2 + 24"
                          text-anchor="middle"
                          font-size="9"
                          font-weight="600"
                          font-family="JetBrains Mono"
                          fill="#0F172A"
                        >
                          {{ fmt(summary ? summary.netAreaM2 : zoneAreaM2(el), 1) }} m²{{ summary && state.zoneBreakdown().length > 1 ? ' · ' + fmt(summary.sharePct, 0) + '%' : '' }}
                        </text>
                        @if (showSheets && summary) {
                          <text
                            [attr.x]="ctr.x"
                            [attr.y]="ctr.y - boxH / 2 + 36"
                            text-anchor="middle"
                            font-size="8.2"
                            font-weight="600"
                            font-family="JetBrains Mono"
                            fill="#334155"
                          >
                            Ent:{{ summary.fullSheetCount }} · Cort:{{ summary.cutSheetCount }} · Ped:{{ summary.sheetPurchaseCount }}
                          </text>
                        }
                        @if (showBeams && summary) {
                          <text
                            [attr.x]="ctr.x"
                            [attr.y]="ctr.y - boxH / 2 + (showSheets ? 48 : 36)"
                            text-anchor="middle"
                            font-size="8.2"
                            font-weight="700"
                            font-family="JetBrains Mono"
                            fill="#9A3412"
                          >
                            P:{{ fmt(summary.primaryLengthM, 1) }}m · S:{{ fmt(summary.secondaryLengthM, 1) }}m
                          </text>
                        }
                      </g>
                      @if (isSel && activeTool() === 'select') {
                        @for (pt of el.points; track $index) {
                          <circle
                            [attr.cx]="pt.x"
                            [attr.cy]="pt.y"
                            r="5.5"
                            fill="#FFFFFF"
                            [attr.stroke]="color"
                            stroke-width="2"
                            class="cursor-move"
                            (pointerdown)="onZoneVertexPointerDown(el.id, $index, $event)"
                          />
                        }
                      }
                    </g>
                  }
                  @for (jm of frontJointMarkers(); track jm.label) {
                    <g pointer-events="none" [attr.opacity]="activeFocusedZoneId() ? 0.35 : 0.9">
                      <line
                        [attr.x1]="jm.x"
                        [attr.y1]="jm.yTop - 16"
                        [attr.x2]="jm.x"
                        [attr.y2]="jm.yBottom + 10"
                        stroke="#0F172A"
                        stroke-width="1.2"
                        stroke-dasharray="4 3"
                      />
                      <rect
                        [attr.x]="jm.x - 13"
                        [attr.y]="jm.yTop - 30"
                        width="26"
                        height="15"
                        rx="3"
                        fill="#0F172A"
                      />
                      <text
                        [attr.x]="jm.x"
                        [attr.y]="jm.yTop - 19"
                        text-anchor="middle"
                        font-size="8.5"
                        font-weight="700"
                        font-family="JetBrains Mono"
                        fill="#FFFFFF"
                      >
                        {{ jm.label }}
                      </text>
                    </g>
                  }
                  @for (el of state.voidZones(); track el.id) {
                    @let isEraseHover = activeTool() === 'eraser' && hoveredDeleteId() === el.id;
                    @let isSel = selectedId() === el.id;
                    @let ctr = zoneCentroid(el);
                    <g
                      [attr.opacity]="elementFocusOpacity(el)"
                      (pointerdown)="onElementPointerDown(el, $event)"
                      (contextmenu)="onElementContextMenu(el, $event)"
                      (pointerenter)="onElementPointerEnter(el.id)"
                      (pointerleave)="onElementPointerLeave(el.id)"
                      [class.cursor-pointer]="activeTool() === 'eraser'"
                      [class.cursor-move]="activeTool() === 'select'"
                    >
                      <polygon
                        [attr.points]="zonePointsAttr(el)"
                        [attr.fill]="isEraseHover ? 'rgba(220,38,38,0.32)' : 'url(#editorVoidHatch)'"
                        [attr.stroke]="isSel ? '#2563EB' : '#DC2626'"
                        [attr.stroke-width]="isSel || isEraseHover ? 2.8 : 1.7"
                      />
                      <text
                        [attr.x]="ctr.x"
                        [attr.y]="ctr.y - 2"
                        text-anchor="middle"
                        font-size="10.5"
                        font-weight="700"
                        font-family="JetBrains Mono"
                        fill="#991B1B"
                        pointer-events="none"
                      >
                        {{ el.label }} · −{{ fmt(zoneAreaM2(el)) }} m²
                      </text>
                      <text
                        [attr.x]="ctr.x"
                        [attr.y]="ctr.y + 10"
                        text-anchor="middle"
                        font-size="8.5"
                        font-weight="600"
                        fill="#B91C1C"
                        pointer-events="none"
                      >
                        {{ zoneCategoryLabel(el) }}
                      </text>
                      @if (isSel && activeTool() === 'select') {
                        @for (pt of el.points; track $index) {
                          <circle
                            [attr.cx]="pt.x"
                            [attr.cy]="pt.y"
                            r="5.5"
                            fill="#FFFFFF"
                            stroke="#DC2626"
                            stroke-width="2"
                            class="cursor-move"
                            (pointerdown)="onZoneVertexPointerDown(el.id, $index, $event)"
                          />
                        }
                      }
                    </g>
                  }
                }

                <!-- CAPA 4: ÁREAS AFERENTES Y MEDICIONES (fondo) -->
                @if (state.plan().layersVisible.mediciones) {
                  @for (el of state.plan().elements; track el.id) {
                    @if (el.kind === 'tributary') {
                      @let isEraseHover = activeTool() === 'eraser' && hoveredDeleteId() === el.id;
                      <g
                        (pointerdown)="onElementPointerDown(el, $event)"
                        (contextmenu)="onElementContextMenu(el, $event)"
                        (pointerenter)="onElementPointerEnter(el.id)"
                        (pointerleave)="onElementPointerLeave(el.id)"
                        [class.cursor-pointer]="activeTool() === 'eraser'"
                        [class.cursor-move]="activeTool() === 'select'"
                      >
                        <rect
                          [attr.x]="el.x"
                          [attr.y]="el.y"
                          [attr.width]="el.widthPx"
                          [attr.height]="el.heightPx"
                          [attr.fill]="isEraseHover ? 'rgba(220,38,38,0.18)' : 'url(#editorTribHatch)'"
                          [attr.stroke]="isEraseHover ? '#DC2626' : '#9333EA'"
                          [attr.stroke-width]="selectedId() === el.id || isEraseHover ? 3.2 : 1.8"
                          stroke-dasharray="6 4"
                        />
                        <text
                          [attr.x]="el.x + el.widthPx / 2"
                          [attr.y]="el.y + el.heightPx / 2 + 4"
                          text-anchor="middle"
                          font-size="11"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          [attr.fill]="isEraseHover ? '#B91C1C' : '#6B21A8'"
                        >
                          {{ fmt(elementAreaM2(el)) }} m²
                        </text>
                      </g>
                    }
                    @if (el.kind === 'span') {
                      @let isEraseHover = activeTool() === 'eraser' && hoveredDeleteId() === el.id;
                      <g
                        (pointerdown)="onElementPointerDown(el, $event)"
                        (contextmenu)="onElementContextMenu(el, $event)"
                        (pointerenter)="onElementPointerEnter(el.id)"
                        (pointerleave)="onElementPointerLeave(el.id)"
                        [class.cursor-pointer]="activeTool() === 'eraser'"
                        [class.cursor-move]="activeTool() === 'select'"
                      >
                        <line
                          [attr.x1]="el.x1"
                          [attr.y1]="el.y1"
                          [attr.x2]="el.x2"
                          [attr.y2]="el.y2"
                          stroke="transparent"
                          stroke-width="14"
                        />
                        <line
                          [attr.x1]="el.x1"
                          [attr.y1]="el.y1"
                          [attr.x2]="el.x2"
                          [attr.y2]="el.y2"
                          [attr.stroke]="isEraseHover ? '#DC2626' : '#2563EB'"
                          [attr.stroke-width]="selectedId() === el.id || isEraseHover ? 3.2 : 2"
                          stroke-dasharray="5 3"
                        />
                        <circle [attr.cx]="el.x1" [attr.cy]="el.y1" r="4" [attr.fill]="isEraseHover ? '#DC2626' : '#2563EB'" />
                        <circle [attr.cx]="el.x2" [attr.cy]="el.y2" r="4" [attr.fill]="isEraseHover ? '#DC2626' : '#2563EB'" />
                        <rect
                          [attr.x]="(el.x1 + el.x2) / 2 - 28"
                          [attr.y]="(el.y1 + el.y2) / 2 - 10"
                          width="56"
                          height="18"
                          rx="4"
                          [attr.fill]="isEraseHover ? '#DC2626' : '#2563EB'"
                        />
                        <text
                          [attr.x]="(el.x1 + el.x2) / 2"
                          [attr.y]="(el.y1 + el.y2) / 2 + 3"
                          text-anchor="middle"
                          font-size="10"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          fill="#FFFFFF"
                        >
                          {{ fmt(lineLengthM(el.x1, el.y1, el.x2, el.y2)) }}m
                        </text>
                      </g>
                    }
                  }

                  <!-- Cota automática de luz libre crítica (L máx entre torres) -->
                  @if (state.autoClearSpans().critical; as crit) {
                    <g pointer-events="none">
                      <line
                        [attr.x1]="crit.x1"
                        [attr.y1]="crit.y1"
                        [attr.x2]="crit.x2"
                        [attr.y2]="crit.y2"
                        stroke="#2563EB"
                        stroke-width="2.5"
                      />
                      @if (crit.direction === 'y') {
                        <line [attr.x1]="crit.x1 - 8" [attr.y1]="crit.y1" [attr.x2]="crit.x1 + 8" [attr.y2]="crit.y1" stroke="#2563EB" stroke-width="2" />
                        <line [attr.x1]="crit.x2 - 8" [attr.y1]="crit.y2" [attr.x2]="crit.x2 + 8" [attr.y2]="crit.y2" stroke="#2563EB" stroke-width="2" />
                      } @else {
                        <line [attr.x1]="crit.x1" [attr.y1]="crit.y1 - 8" [attr.x2]="crit.x1" [attr.y2]="crit.y1 + 8" stroke="#2563EB" stroke-width="2" />
                        <line [attr.x1]="crit.x2" [attr.y1]="crit.y2 - 8" [attr.x2]="crit.x2" [attr.y2]="crit.y2 + 8" stroke="#2563EB" stroke-width="2" />
                      }
                      <rect
                        [attr.x]="(crit.x1 + crit.x2) / 2 - 48"
                        [attr.y]="(crit.y1 + crit.y2) / 2 - 11"
                        width="96"
                        height="20"
                        rx="4"
                        fill="#0F172A"
                        stroke="#2563EB"
                        stroke-width="1.2"
                      />
                      <text
                        [attr.x]="(crit.x1 + crit.x2) / 2"
                        [attr.y]="(crit.y1 + crit.y2) / 2 + 2.5"
                        text-anchor="middle"
                        font-size="9.5"
                        font-weight="700"
                        font-family="JetBrains Mono"
                        fill="#FFFFFF"
                      >
                        L máx {{ fmt(crit.clearSpanM) }}m
                      </text>
                    </g>
                  }
                }

                <!-- CAPA 1: TORRES CIMBRA Y PARALES -->
                @if (state.plan().layersVisible.torres) {
                  @for (el of state.plan().elements; track el.id) {
                    @if (el.kind === 'tower') {
                      @let wPx = el.widthM * state.plan().pixelsPerMeter;
                      @let hPx = el.heightM * state.plan().pixelsPerMeter;
                      @let ancX = el.x + getAnchorFactor(el.anchorX) * wPx;
                      @let ancY = el.y + getAnchorFactor(el.anchorY) * hPx;
                      @let isEraseHover = activeTool() === 'eraser' && hoveredDeleteId() === el.id;
                      <g
                        [attr.opacity]="elementFocusOpacity(el)"
                        (pointerdown)="onElementPointerDown(el, $event)"
                        (contextmenu)="onElementContextMenu(el, $event)"
                        (pointerenter)="onElementPointerEnter(el.id)"
                        (pointerleave)="onElementPointerLeave(el.id)"
                        [attr.transform]="el.rotation ? 'rotate(' + el.rotation + ' ' + (el.x + wPx / 2) + ' ' + (el.y + hPx / 2) + ')' : null"
                        [class.cursor-pointer]="activeTool() === 'eraser'"
                        [class.cursor-move]="activeTool() === 'select'"
                      >
                        <rect
                          [attr.x]="el.x"
                          [attr.y]="el.y"
                          [attr.width]="wPx"
                          [attr.height]="hPx"
                          [attr.fill]="isEraseHover ? 'rgba(220, 38, 38, 0.28)' : 'rgba(220, 38, 38, 0.08)'"
                          [attr.stroke]="isEraseHover ? '#991B1B' : '#DC2626'"
                          [attr.stroke-width]="selectedId() === el.id || isEraseHover ? 4 : 2.3"
                        />
                        <!-- 4 puntales en las esquinas -->
                        <circle [attr.cx]="el.x" [attr.cy]="el.y" r="4" fill="#2563EB" stroke="#fff" stroke-width="1" />
                        <circle [attr.cx]="el.x + wPx" [attr.cy]="el.y" r="4" fill="#2563EB" stroke="#fff" stroke-width="1" />
                        <circle [attr.cx]="el.x" [attr.cy]="el.y + hPx" r="4" fill="#2563EB" stroke="#fff" stroke-width="1" />
                        <circle [attr.cx]="el.x + wPx" [attr.cy]="el.y + hPx" r="4" fill="#2563EB" stroke="#fff" stroke-width="1" />
                        <!-- Marca del punto de anclaje -->
                        <rect
                          [attr.x]="ancX - 3.5"
                          [attr.y]="ancY - 3.5"
                          width="7"
                          height="7"
                          [attr.fill]="el.axisXId && el.axisYId ? '#2563EB' : '#0F172A'"
                          stroke="#FFFFFF"
                          stroke-width="1"
                        />
                        <text
                          [attr.x]="el.x + wPx / 2"
                          [attr.y]="el.y + hPx / 2 - 2"
                          text-anchor="middle"
                          font-size="10"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          fill="#991B1B"
                        >
                          {{ el.label }}
                        </text>
                        <text
                          [attr.x]="el.x + wPx / 2"
                          [attr.y]="el.y + hPx / 2 + 10"
                          text-anchor="middle"
                          font-size="8.5"
                          font-family="JetBrains Mono"
                          fill="#B91C1C"
                        >
                          {{ fmt(el.widthM, 1) }}×{{ fmt(el.heightM, 1) }}m
                        </text>
                      </g>
                    }
                    @if (el.kind === 'prop') {
                      @let isEraseHover = activeTool() === 'eraser' && hoveredDeleteId() === el.id;
                      <g
                        [attr.opacity]="elementFocusOpacity(el)"
                        (pointerdown)="onElementPointerDown(el, $event)"
                        (contextmenu)="onElementContextMenu(el, $event)"
                        (pointerenter)="onElementPointerEnter(el.id)"
                        (pointerleave)="onElementPointerLeave(el.id)"
                        [class.cursor-pointer]="activeTool() === 'eraser'"
                        [class.cursor-move]="activeTool() === 'select'"
                      >
                        <circle
                          [attr.cx]="el.x"
                          [attr.cy]="el.y"
                          [attr.r]="isEraseHover ? 9.5 : 7"
                          [attr.fill]="isEraseHover ? '#DC2626' : '#2563EB'"
                          [attr.stroke]="selectedId() === el.id ? '#0F172A' : '#FFFFFF'"
                          [attr.stroke-width]="selectedId() === el.id || isEraseHover ? 2.5 : 1.5"
                        />
                        <text
                          [attr.x]="el.x + 10"
                          [attr.y]="el.y + 3"
                          font-size="9"
                          font-family="JetBrains Mono"
                          [attr.fill]="isEraseHover ? '#991B1B' : '#1E3A8A'"
                        >
                          {{ el.label }}
                        </text>
                      </g>
                    }
                  }
                }

                <!-- CAPA 2: VIGAS PRIMARIAS HT-20 -->
                @if (state.plan().layersVisible.primarias) {
                  @for (el of state.plan().elements; track el.id) {
                    @if (el.kind === 'beam' && el.layer === 'primarias') {
                      @let isEraseHover = activeTool() === 'eraser' && hoveredDeleteId() === el.id;
                      <g
                        [attr.opacity]="elementFocusOpacity(el)"
                        (pointerdown)="onElementPointerDown(el, $event)"
                        (contextmenu)="onElementContextMenu(el, $event)"
                        (pointerenter)="onElementPointerEnter(el.id)"
                        (pointerleave)="onElementPointerLeave(el.id)"
                        [class.cursor-pointer]="activeTool() === 'eraser'"
                        [class.cursor-move]="activeTool() === 'select'"
                      >
                        <line
                          [attr.x1]="el.x1"
                          [attr.y1]="el.y1"
                          [attr.x2]="el.x2"
                          [attr.y2]="el.y2"
                          stroke="transparent"
                          stroke-width="14"
                        />
                        <line
                          [attr.x1]="el.x1"
                          [attr.y1]="el.y1"
                          [attr.x2]="el.x2"
                          [attr.y2]="el.y2"
                          [attr.stroke]="isEraseHover ? '#DC2626' : selectedId() === el.id ? '#0F172A' : '#EA580C'"
                          [attr.stroke-width]="selectedId() === el.id || isEraseHover ? 6.5 : 4.5"
                          stroke-linecap="round"
                        />
                        <text
                          [attr.x]="(el.x1 + el.x2) / 2"
                          [attr.y]="(el.y1 + el.y2) / 2 - 6"
                          text-anchor="middle"
                          font-size="9"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          [attr.fill]="isEraseHover ? '#991B1B' : '#9A3412'"
                        >
                          {{ el.label }} · {{ fmt(lineLengthM(el.x1, el.y1, el.x2, el.y2)) }}m
                        </text>
                      </g>
                    }
                  }
                }

                <!-- CAPA 3: VIGAS SECUNDARIAS HT-20 -->
                @if (state.plan().layersVisible.secundarias) {
                  @for (el of state.plan().elements; track el.id) {
                    @if (el.kind === 'beam' && el.layer === 'secundarias') {
                      @let isEraseHover = activeTool() === 'eraser' && hoveredDeleteId() === el.id;
                      <g
                        [attr.opacity]="elementFocusOpacity(el)"
                        (pointerdown)="onElementPointerDown(el, $event)"
                        (contextmenu)="onElementContextMenu(el, $event)"
                        (pointerenter)="onElementPointerEnter(el.id)"
                        (pointerleave)="onElementPointerLeave(el.id)"
                        [class.cursor-pointer]="activeTool() === 'eraser'"
                        [class.cursor-move]="activeTool() === 'select'"
                      >
                        <line
                          [attr.x1]="el.x1"
                          [attr.y1]="el.y1"
                          [attr.x2]="el.x2"
                          [attr.y2]="el.y2"
                          stroke="transparent"
                          stroke-width="12"
                        />
                        <line
                          [attr.x1]="el.x1"
                          [attr.y1]="el.y1"
                          [attr.x2]="el.x2"
                          [attr.y2]="el.y2"
                          [attr.stroke]="isEraseHover ? '#DC2626' : selectedId() === el.id ? '#0F172A' : '#D97706'"
                          [attr.stroke-width]="selectedId() === el.id || isEraseHover ? 4.2 : 2.2"
                          stroke-linecap="round"
                        />
                      </g>
                    }
                  }
                }

                <!-- Segmento de calibración trazado (visible en Paso 3 del asistente) -->
                @if (wizardStep() === 3 && calibrationSegment(); as seg) {
                  <g pointer-events="none">
                    <line
                      [attr.x1]="seg.x1"
                      [attr.y1]="seg.y1"
                      [attr.x2]="seg.x2"
                      [attr.y2]="seg.y2"
                      stroke="#2563EB"
                      stroke-width="3"
                    />
                    <circle [attr.cx]="seg.x1" [attr.cy]="seg.y1" r="5" fill="#2563EB" stroke="#fff" stroke-width="1.5" />
                    <circle [attr.cx]="seg.x2" [attr.cy]="seg.y2" r="5" fill="#2563EB" stroke="#fff" stroke-width="1.5" />
                    <rect
                      [attr.x]="(seg.x1 + seg.x2) / 2 - 42"
                      [attr.y]="(seg.y1 + seg.y2) / 2 - 22"
                      width="84"
                      height="18"
                      rx="4"
                      fill="#2563EB"
                    />
                    <text
                      [attr.x]="(seg.x1 + seg.x2) / 2"
                      [attr.y]="(seg.y1 + seg.y2) / 2 - 9.5"
                      text-anchor="middle"
                      font-size="10"
                      font-weight="700"
                      font-family="JetBrains Mono"
                      fill="#FFFFFF"
                    >
                      {{ fmt(calibrationMeters(), 2) }} m
                    </text>
                  </g>
                }

                <!-- MIRA DE IMANTADO (SNAP A CRUCE DE EJES) -->
                @if (snapTarget(); as snap) {
                  <g pointer-events="none">
                    <circle [attr.cx]="snap.x" [attr.cy]="snap.y" r="11" fill="rgba(37,99,235,0.12)" stroke="#2563EB" stroke-width="2" />
                    <line [attr.x1]="snap.x - 16" [attr.y1]="snap.y" [attr.x2]="snap.x + 16" [attr.y2]="snap.y" stroke="#2563EB" stroke-width="1.2" />
                    <line [attr.x1]="snap.x" [attr.y1]="snap.y - 16" [attr.x2]="snap.x" [attr.y2]="snap.y + 16" stroke="#2563EB" stroke-width="1.2" />
                    <rect [attr.x]="snap.x + 12" [attr.y]="snap.y - 24" width="66" height="17" rx="3" fill="#2563EB" />
                    <text [attr.x]="snap.x + 45" [attr.y]="snap.y - 12.5" text-anchor="middle" font-size="9.5" font-weight="700" font-family="JetBrains Mono" fill="#FFFFFF">
                      {{ snap.key }}
                    </text>
                  </g>
                }

                <!-- Vista previa fantasma al colocar torre -->
                @if (towerGhostRect(); as ghost) {
                  <rect
                    pointer-events="none"
                    [attr.x]="ghost.x"
                    [attr.y]="ghost.y"
                    [attr.width]="ghost.w"
                    [attr.height]="ghost.h"
                    fill="rgba(220,38,38,0.08)"
                    stroke="#DC2626"
                    stroke-width="1.8"
                    stroke-dasharray="5 3"
                  />
                }

                <!-- PREVIEW EN VIVO DURANTE TRAZO -->
                @if (draftStart() && draftCurrent()) {
                  @if (activeTool() === 'primary' || activeTool() === 'secondary' || activeTool() === 'measure_span' || activeTool() === 'calibrate') {
                    <line
                      [attr.x1]="draftStart()!.x"
                      [attr.y1]="draftStart()!.y"
                      [attr.x2]="draftCurrent()!.x"
                      [attr.y2]="draftCurrent()!.y"
                      [attr.stroke]="activeTool() === 'primary' ? '#EA580C' : activeTool() === 'secondary' ? '#D97706' : '#2563EB'"
                      stroke-width="3"
                      stroke-dasharray="6 4"
                    />
                    <circle [attr.cx]="draftStart()!.x" [attr.cy]="draftStart()!.y" r="4.5" fill="#2563EB" />
                    <circle [attr.cx]="draftCurrent()!.x" [attr.cy]="draftCurrent()!.y" r="4.5" fill="#2563EB" />
                    <text
                      [attr.x]="(draftStart()!.x + draftCurrent()!.x) / 2"
                      [attr.y]="(draftStart()!.y + draftCurrent()!.y) / 2 - 10"
                      text-anchor="middle"
                      font-size="11"
                      font-weight="700"
                      font-family="JetBrains Mono"
                      fill="#0F172A"
                    >
                      @if (activeTool() === 'calibrate') {
                        {{ fmt(lineLengthPx(draftStart()!.x, draftStart()!.y, draftCurrent()!.x, draftCurrent()!.y), 1) }} px
                      } @else {
                        {{ fmt(lineLengthM(draftStart()!.x, draftStart()!.y, draftCurrent()!.x, draftCurrent()!.y)) }} m
                      }
                    </text>
                  }
                  @if (activeTool() === 'tributary_area' || activeTool() === 'secondary_array' || activeTool() === 'zone_rect' || activeTool() === 'void_rect') {
                    @let rx = Math.min(draftStart()!.x, draftCurrent()!.x);
                    @let ry = Math.min(draftStart()!.y, draftCurrent()!.y);
                    @let rw = Math.abs(draftCurrent()!.x - draftStart()!.x);
                    @let rh = Math.abs(draftCurrent()!.y - draftStart()!.y);
                    <rect
                      [attr.x]="rx"
                      [attr.y]="ry"
                      [attr.width]="rw"
                      [attr.height]="rh"
                      [attr.fill]="activeTool() === 'zone_rect' ? 'rgba(13,148,136,0.12)' : activeTool() === 'void_rect' ? 'url(#editorVoidHatch)' : activeTool() === 'secondary_array' ? 'rgba(217,119,6,0.12)' : 'rgba(147,51,234,0.12)'"
                      [attr.stroke]="activeTool() === 'zone_rect' ? '#0F766E' : activeTool() === 'void_rect' ? '#DC2626' : activeTool() === 'secondary_array' ? '#D97706' : '#9333EA'"
                      stroke-width="2"
                      stroke-dasharray="5 3"
                    />
                    @if ((activeTool() === 'zone_rect' || activeTool() === 'void_rect') && rw > 12 && rh > 12) {
                      @let wm = rw / (state.plan().pixelsPerMeter || 60);
                      @let hm = rh / (state.plan().pixelsPerMeter || 60);
                      <text
                        [attr.x]="rx + rw / 2"
                        [attr.y]="ry + rh / 2 + 4"
                        text-anchor="middle"
                        font-size="11"
                        font-weight="700"
                        font-family="JetBrains Mono"
                        [attr.fill]="activeTool() === 'zone_rect' ? '#0F766E' : '#991B1B'"
                        pointer-events="none"
                      >
                        {{ fmt(wm) }}×{{ fmt(hm) }}m · {{ fmt(wm * hm) }} m²
                      </text>
                    }
                  }
                }

                <!-- PREVIEW EN VIVO DE POLÍGONO LIBRE -->
                @if (polyDraftPoints().length > 0 && (activeTool() === 'zone_poly' || activeTool() === 'void_poly')) {
                  @let pts = polyDraftPoints();
                  @let isVoidPoly = activeTool() === 'void_poly';
                  @let lastPt = pts[pts.length - 1];
                  @let firstPt = pts[0];
                  @let nextPt = snapTarget() ? { x: snapTarget()!.x, y: snapTarget()!.y } : hoverWorld();
                  <g pointer-events="none">
                    @if (pts.length >= 3) {
                      <polygon
                        [attr.points]="polyDraftPointsAttr()"
                        [attr.fill]="isVoidPoly ? 'rgba(220,38,38,0.12)' : 'rgba(13,148,136,0.10)'"
                        stroke="none"
                      />
                    }
                    <polyline
                      [attr.points]="polyDraftPointsAttr()"
                      fill="none"
                      [attr.stroke]="isVoidPoly ? '#DC2626' : '#0F766E'"
                      stroke-width="2"
                    />
                    @if (nextPt) {
                      <line
                        [attr.x1]="lastPt.x"
                        [attr.y1]="lastPt.y"
                        [attr.x2]="nextPt.x"
                        [attr.y2]="nextPt.y"
                        [attr.stroke]="isVoidPoly ? '#DC2626' : '#0F766E'"
                        stroke-width="1.8"
                        stroke-dasharray="5 3"
                      />
                      @if (pts.length >= 2) {
                        <line
                          [attr.x1]="nextPt.x"
                          [attr.y1]="nextPt.y"
                          [attr.x2]="firstPt.x"
                          [attr.y2]="firstPt.y"
                          [attr.stroke]="isVoidPoly ? '#DC2626' : '#0F766E'"
                          stroke-opacity="0.45"
                          stroke-width="1.2"
                          stroke-dasharray="4 4"
                        />
                      }
                      <text
                        [attr.x]="(lastPt.x + nextPt.x) / 2"
                        [attr.y]="(lastPt.y + nextPt.y) / 2 - 8"
                        text-anchor="middle"
                        font-size="10"
                        font-weight="700"
                        font-family="JetBrains Mono"
                        fill="#0F172A"
                      >
                        {{ fmt(lineLengthM(lastPt.x, lastPt.y, nextPt.x, nextPt.y)) }} m
                      </text>
                    }
                    @for (p of pts; track $index) {
                      <circle
                        [attr.cx]="p.x"
                        [attr.cy]="p.y"
                        [attr.r]="$index === 0 && pts.length >= 3 && nextPt && isNearFirstPolyVertex(nextPt) ? 8 : 4.5"
                        [attr.fill]="$index === 0 && pts.length >= 3 ? (isVoidPoly ? '#DC2626' : '#0F766E') : '#FFFFFF'"
                        [attr.stroke]="isVoidPoly ? '#DC2626' : '#0F766E'"
                        stroke-width="2"
                      />
                    }
                  </g>
                }
              </g>
            </svg>

            <!-- Menú contextual (clic derecho sobre elemento) -->
            @if (contextMenu(); as menu) {
              @if (contextMenuElement(); as el) {
                <div
                  class="absolute z-20 min-w-[184px] bg-white border border-slate-300 rounded-lg shadow-md py-1 text-xs"
                  [style.left.px]="menu.x"
                  [style.top.px]="menu.y"
                  (pointerdown)="$event.stopPropagation()"
                  (contextmenu)="$event.preventDefault()"
                >
                  <div class="px-3 py-1.5 border-b border-slate-100 font-mono text-[11px] font-semibold text-[#0F172A] truncate">
                    {{ contextMenuTitle(el) }}
                  </div>
                  @if (el.kind === 'tower') {
                    <button
                      type="button"
                      (click)="contextRotateTower(el.id)"
                      class="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 whitespace-nowrap"
                    >
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-slate-500">rotate_90_degrees_cw</mat-icon>
                      Rotar 90°
                    </button>
                    @if (el.axisXId || el.axisYId) {
                      <button
                        type="button"
                        (click)="contextUnlinkTower(el.id)"
                        class="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 whitespace-nowrap"
                      >
                        <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-slate-500">link_off</mat-icon>
                        Desvincular de eje
                      </button>
                    }
                  }
                  @if (el.kind === 'span') {
                    <button
                      type="button"
                      (click)="contextSyncSpan(el)"
                      class="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 whitespace-nowrap"
                    >
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#2563EB]">straighten</mat-icon>
                      Enviar L a Calculadora
                    </button>
                  }
                  @if (el.kind === 'tributary') {
                    <button
                      type="button"
                      (click)="contextSyncArea(el)"
                      class="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 whitespace-nowrap"
                    >
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-purple-600">crop_square</mat-icon>
                      Enviar Aaf a Calculadora
                    </button>
                  }
                  @if (el.kind === 'zone') {
                    @if (el.role === 'void') {
                      <button
                        type="button"
                        (click)="contextClipBeamsInVoid(el.id)"
                        class="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 whitespace-nowrap"
                      >
                        <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-amber-600">content_cut</mat-icon>
                        Recortar viguetas aquí
                      </button>
                    }
                    <button
                      type="button"
                      (click)="contextSyncAllAreas()"
                      class="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 whitespace-nowrap"
                    >
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-teal-700">sync</mat-icon>
                      Enviar áreas a Calc.
                    </button>
                  }
                  <button
                    type="button"
                    (click)="contextDeleteElement(el)"
                    class="w-full px-3 py-1.5 text-left text-red-600 hover:bg-red-50 flex items-center gap-2 font-medium whitespace-nowrap"
                  >
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">delete</mat-icon>
                    Eliminar elemento
                  </button>
                </div>
              }
            }

            <!-- Barra gráfica de escala flotante (inferior izquierda) -->
            @let bar = scaleBarInfo();
            <div class="pointer-events-none absolute bottom-3 left-3 bg-white/95 border border-slate-300 rounded-md px-2.5 py-1.5 text-[10px] font-mono tabular-nums text-[#0F172A]">
              <div class="flex items-center justify-between mb-0.5 text-[9px] text-slate-500">
                <span>0</span>
                <span>{{ fmt(bar.meters / 2, bar.meters < 2 ? 1 : 0) }}</span>
                <span>{{ fmt(bar.meters, bar.meters < 2 ? 1 : 0) }} m</span>
              </div>
              <div class="flex h-1.5 border border-[#0F172A]" [style.width.px]="bar.widthPx">
                <span class="flex-1 bg-[#0F172A]"></span>
                <span class="flex-1 bg-white"></span>
                <span class="flex-1 bg-[#0F172A]"></span>
                <span class="flex-1 bg-white"></span>
              </div>
            </div>
          </div>
        </section>

        <!-- PANEL DERECHO: LUZ LIBRE AUTO + INSPECTOR + TABS (EJES / CAPAS & BOM) -->
        <aside class="lg:col-span-3 space-y-3">
          <!-- Recálculo automático de luz libre crítica L -->
          <div class="bg-white border border-[#E2E8F0] rounded-xl p-3.5 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-semibold text-[#0F172A] flex items-center gap-1">
                <span>Luz Libre entre Torres</span>
                <app-info-tip key="auto_clear_span" />
              </h3>
              @if (state.autoClearSpans().critical; as crit) {
                <span class="font-mono tabular-nums text-sm font-bold text-[#2563EB]">
                  {{ fmt(crit.clearSpanM) }} m
                </span>
              } @else {
                <span class="font-mono text-xs text-slate-400">—</span>
              }
            </div>

            @if (state.autoClearSpans().critical; as crit) {
              <p class="text-[11px] font-mono tabular-nums text-slate-600">
                {{ crit.axisLabel }} ({{ crit.fromLabel }}–{{ crit.toLabel }}):
                {{ fmt(crit.centerDistM) }} − {{ fmt(crit.deductFromM) }} − {{ fmt(crit.deductToM) }} = <strong>{{ fmt(crit.clearSpanM) }} m</strong>
              </p>
              <div class="flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-500">
                <span>Máx X: {{ state.autoClearSpans().maxX ? fmt(state.autoClearSpans().maxX!.clearSpanM) + 'm' : '—' }}</span>
                <span aria-hidden="true">·</span>
                <span>Máx Y: {{ state.autoClearSpans().maxY ? fmt(state.autoClearSpans().maxY!.clearSpanM) + 'm' : '—' }}</span>
              </div>
              <div class="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  (click)="state.syncAutoSpanToCalculator()"
                  class="flex-1 py-1.5 px-2.5 text-[11px] font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg whitespace-nowrap"
                >
                  Enviar L a Calculadora
                </button>
                <label class="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer whitespace-nowrap" title="Actualizar L automáticamente al mover torres">
                  <input
                    type="checkbox"
                    class="accent-[#2563EB]"
                    [checked]="state.plan().autoSyncSpanL"
                    (change)="onAutoSyncLChange($event)"
                  />
                  <span>Auto</span>
                </label>
              </div>
            } @else {
              <p class="text-[11px] text-slate-500">
                Coloca al menos 2 torres alineadas en un eje para calcular la luz libre crítica automáticamente.
              </p>
            }
          </div>

          <!-- Inspector del elemento seleccionado -->
          @if (selectedElement(); as sel) {
            <div class="bg-white border border-blue-300 rounded-xl p-3.5 space-y-2.5">
              <div class="flex items-center justify-between">
                <h3 class="text-xs font-bold text-[#0F172A]">{{ sel.label }}</h3>
                <button
                  type="button"
                  (click)="deleteSelected()"
                  class="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700"
                >
                  <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">delete</mat-icon>
                  Eliminar
                </button>
              </div>

              @if (sel.kind === 'tower') {
                <div class="flex items-center justify-between text-[11px] text-slate-600">
                  <span>Cruce: <strong class="font-mono text-[#0F172A]">{{ towerAxisLabel(sel) }}</strong></span>
                  @if (sel.axisXId || sel.axisYId) {
                    <button
                      type="button"
                      (click)="unlinkSelectedTower()"
                      class="text-[10px] text-slate-500 hover:text-slate-900 underline"
                    >
                      Desvincular
                    </button>
                  }
                </div>

                <div class="grid grid-cols-2 gap-2 text-[11px]">
                  <label class="space-y-0.5">
                    <span class="text-slate-500">Ancho X (m)</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="6"
                      [value]="sel.widthM"
                      (change)="onSelectedTowerSizeChange('w', $event)"
                      class="w-full px-2 py-1 font-mono tabular-nums border border-slate-200 rounded-md"
                    />
                  </label>
                  <label class="space-y-0.5">
                    <span class="text-slate-500">Largo Y (m)</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="6"
                      [value]="sel.heightM"
                      (change)="onSelectedTowerSizeChange('h', $event)"
                      class="w-full px-2 py-1 font-mono tabular-nums border border-slate-200 rounded-md"
                    />
                  </label>
                </div>

                <div class="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <div>
                    <p class="text-[11px] font-medium text-slate-700 flex items-center gap-1">
                      <span>Anclaje al eje</span>
                      <app-info-tip key="tower_anchor" />
                    </p>
                    <p class="text-[10px] text-slate-500">{{ anchorLabel(sel.anchorX ?? 'center', sel.anchorY ?? 'center') }}</p>
                  </div>
                  <div class="grid grid-cols-3 gap-0.5 p-1 bg-slate-100 border border-slate-200 rounded-md" role="group" aria-label="Anclaje de torre seleccionada">
                    @for (opt of anchorOptions; track opt.title) {
                      <button
                        type="button"
                        [title]="opt.title"
                        (click)="state.setTowerAnchor(sel.id, opt.ax, opt.ay)"
                        class="w-4 h-4 rounded-[2px] flex items-center justify-center transition-colors"
                        [class.bg-[#2563EB]]="(sel.anchorX ?? 'center') === opt.ax && (sel.anchorY ?? 'center') === opt.ay"
                        [class.bg-white]="!((sel.anchorX ?? 'center') === opt.ax && (sel.anchorY ?? 'center') === opt.ay)"
                        [class.hover:bg-blue-100]="!((sel.anchorX ?? 'center') === opt.ax && (sel.anchorY ?? 'center') === opt.ay)"
                      >
                        <span
                          class="w-1 h-1 rounded-full"
                          [class.bg-white]="(sel.anchorX ?? 'center') === opt.ax && (sel.anchorY ?? 'center') === opt.ay"
                          [class.bg-slate-400]="!((sel.anchorX ?? 'center') === opt.ax && (sel.anchorY ?? 'center') === opt.ay)"
                        ></span>
                      </button>
                    }
                  </div>
                </div>

                <button
                  type="button"
                  (click)="rotateSelectedTower()"
                  class="w-full py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center justify-center gap-1.5"
                >
                  <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">rotate_90_degrees_cw</mat-icon>
                  Rotar 90° ({{ fmt(sel.heightM, 1) }}×{{ fmt(sel.widthM, 1) }}m)
                </button>
              }
              @if (sel.kind === 'beam') {
                <p class="text-xs font-mono tabular-nums text-slate-600">
                  Longitud: <strong>{{ fmt(lineLengthM(sel.x1, sel.y1, sel.x2, sel.y2)) }} m</strong>
                </p>
              }
              @if (sel.kind === 'span') {
                <p class="text-xs font-mono tabular-nums text-slate-600">
                  Luz medida: <strong>{{ fmt(lineLengthM(sel.x1, sel.y1, sel.x2, sel.y2)) }} m</strong>
                </p>
                <button
                  type="button"
                  (click)="syncSpanToCalc(sel)"
                  class="w-full py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg"
                >
                  Enviar L a Calculadora
                </button>
              }
              @if (sel.kind === 'tributary') {
                <p class="text-xs font-mono tabular-nums text-slate-600">
                  Área aferente: <strong>{{ fmt(elementAreaM2(sel)) }} m²</strong>
                </p>
                <button
                  type="button"
                  (click)="syncAreaToCalc(sel)"
                  class="w-full py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg"
                >
                  Enviar A_afc a Calculadora
                </button>
              }
              @if (sel.kind === 'zone') {
                <label class="block space-y-0.5 text-[11px]">
                  <span class="text-slate-500">Etiqueta</span>
                  <input
                    type="text"
                    [value]="sel.label"
                    (change)="onSelectedZoneLabelChange($event)"
                    class="w-full px-2 py-1 text-xs border border-slate-200 rounded-md"
                  />
                </label>
                @if (sel.role === 'void') {
                  <label class="block space-y-0.5 text-[11px]">
                    <span class="text-slate-500">Tipo de obstáculo</span>
                    <select
                      [value]="sel.category"
                      (change)="onSelectedZoneCategoryChange($event)"
                      class="w-full px-2 py-1 text-xs border border-slate-200 rounded-md bg-white"
                    >
                      @for (cat of obstacleCategories; track cat.id) {
                        <option [value]="cat.id">{{ cat.label }}</option>
                      }
                    </select>
                  </label>
                }
                <div class="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg p-2">
                  <div>
                    <span class="block font-sans text-[10px] text-slate-500">Área</span>
                    <strong [class.text-red-700]="sel.role === 'void'" [class.text-teal-800]="sel.role === 'formwork'">
                      {{ sel.role === 'void' ? '−' : '' }}{{ fmt(zoneAreaM2(sel)) }} m²
                    </strong>
                  </div>
                  <div>
                    <span class="block font-sans text-[10px] text-slate-500">Perímetro</span>
                    <strong class="text-[#0F172A]">{{ fmt(zonePerimeterM(sel)) }} m</strong>
                  </div>
                </div>
                <p class="text-[10px] text-slate-400">
                  Arrastra los vértices blancos en el lienzo para ajustar el contorno.
                </p>
                @if (sel.role === 'void') {
                  <div class="flex items-center gap-1">
                    <button
                      type="button"
                      (click)="state.clipBeamsAroundVoids(sel.id)"
                      class="flex-1 py-1.5 px-2 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg inline-flex items-center justify-center gap-1.5"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">content_cut</mat-icon>
                      Recortar viguetas
                    </button>
                    <app-info-tip key="clip_beams_void" />
                  </div>
                }
                @if (sel.role === 'formwork') {
                  <div class="space-y-1 text-[11px]">
                    <span class="text-slate-500">Color del frente</span>
                    <div class="flex items-center gap-1.5">
                      @for (swatch of frontPalette; track swatch) {
                        <button
                          type="button"
                          (click)="setSelectedZoneColor(swatch)"
                          class="w-6 h-6 rounded-md border transition-transform"
                          [style.background]="swatch"
                          [class.border-[#0F172A]]="zoneColor(sel) === swatch"
                          [class.scale-110]="zoneColor(sel) === swatch"
                          [class.border-slate-200]="zoneColor(sel) !== swatch"
                          [attr.aria-label]="'Color ' + swatch"
                        ></button>
                      }
                    </div>
                  </div>
                  <div class="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      (click)="toggleFocusZone(sel.id, true)"
                      class="py-1.5 px-2 text-xs font-medium rounded-lg border inline-flex items-center justify-center gap-1 whitespace-nowrap"
                      [class.bg-[#0F172A]]="activeFocusedZoneId() === sel.id"
                      [class.text-white]="activeFocusedZoneId() === sel.id"
                      [class.border-[#0F172A]]="activeFocusedZoneId() === sel.id"
                      [class.bg-slate-50]="activeFocusedZoneId() !== sel.id"
                      [class.text-slate-700]="activeFocusedZoneId() !== sel.id"
                      [class.border-slate-200]="activeFocusedZoneId() !== sel.id"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">center_focus_strong</mat-icon>
                      {{ activeFocusedZoneId() === sel.id ? 'Ver todos' : 'Enfocar' }}
                    </button>
                    <button
                      type="button"
                      (click)="state.syncSingleZoneToCalculator(sel.id)"
                      class="py-1.5 px-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg inline-flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">calculate</mat-icon>
                      Solo este frente
                    </button>
                  </div>
                }
                <button
                  type="button"
                  (click)="state.syncAreasFromPlan()"
                  class="w-full py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center justify-center gap-1.5"
                >
                  <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">sync</mat-icon>
                  Enviar todas las áreas a Calculadora
                </button>
              }
            </div>
          }

          <!-- Selector segmentado del panel derecho -->
          <div class="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              (click)="rightTab.set('ejes')"
              class="flex-1 py-1.5 px-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap"
              [class.bg-white]="rightTab() === 'ejes'"
              [class.text-[#0F172A]]="rightTab() === 'ejes'"
              [class.shadow-xs]="rightTab() === 'ejes'"
              [class.text-slate-600]="rightTab() !== 'ejes'"
            >
              Ejes
            </button>
            <button
              type="button"
              (click)="rightTab.set('frentes')"
              class="flex-1 py-1.5 px-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap"
              [class.bg-white]="rightTab() === 'frentes'"
              [class.text-[#0F172A]]="rightTab() === 'frentes'"
              [class.shadow-xs]="rightTab() === 'frentes'"
              [class.text-slate-600]="rightTab() !== 'frentes'"
            >
              Frentes{{ state.zoneBreakdown().length > 0 ? ' (' + state.zoneBreakdown().length + ')' : '' }}
            </button>
            <button
              type="button"
              (click)="rightTab.set('capas')"
              class="flex-1 py-1.5 px-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap"
              [class.bg-white]="rightTab() === 'capas'"
              [class.text-[#0F172A]]="rightTab() === 'capas'"
              [class.shadow-xs]="rightTab() === 'capas'"
              [class.text-slate-600]="rightTab() !== 'capas'"
            >
              Capas/BOM
            </button>
          </div>

          @if (rightTab() === 'ejes') {
            <div class="bg-white border border-[#E2E8F0] rounded-xl p-3.5 space-y-3.5">
              <!-- Acciones rápidas de malla -->
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-xs font-semibold text-[#0F172A] flex items-center gap-1">
                  <span>Malla de Ejes</span>
                  <app-info-tip key="axis_grid" />
                </h3>
                <div class="flex items-center gap-1">
                  <button
                    type="button"
                    (click)="toggleAxisLocked()"
                    class="p-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-600"
                    [title]="state.plan().axisGrid.locked ? 'Desbloquear arrastre de ejes' : 'Bloquear ejes'"
                  >
                    <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">
                      {{ state.plan().axisGrid.locked ? 'lock' : 'lock_open' }}
                    </mat-icon>
                  </button>
                  <button
                    type="button"
                    (click)="toggleAxisDimensions()"
                    class="p-1 rounded border border-slate-200 hover:bg-slate-50"
                    [class.text-[#2563EB]]="state.plan().axisGrid.showDimensions"
                    [class.text-slate-400]="!state.plan().axisGrid.showDimensions"
                    title="Mostrar u ocultar cotas entre ejes"
                  >
                    <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">straighten</mat-icon>
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  (click)="activeTool.set('set_origin')"
                  class="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap"
                  [class.bg-blue-50]="activeTool() === 'set_origin'"
                  [class.border-[#2563EB]]="activeTool() === 'set_origin'"
                  [class.text-[#2563EB]]="activeTool() === 'set_origin'"
                  [class.border-slate-200]="activeTool() !== 'set_origin'"
                  [class.text-slate-700]="activeTool() !== 'set_origin'"
                  [class.hover:bg-slate-50]="activeTool() !== 'set_origin'"
                >
                  <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">my_location</mat-icon>
                  Fijar origen
                </button>
                <button
                  type="button"
                  (click)="state.loadClassExampleAxes()"
                  class="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">auto_fix_high</mat-icon>
                  Ejes clase
                </button>
              </div>

              <!-- Tabla Ejes Verticales (X) -->
              <div class="space-y-1.5 pt-2 border-t border-slate-100">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-semibold text-slate-600">Verticales X (1, 2, 3…)</span>
                  <div class="flex items-center gap-1">
                    <button
                      type="button"
                      (click)="activeTool.set('add_axis_x')"
                      class="px-1.5 py-0.5 text-[10px] font-medium rounded border transition-colors"
                      [class.bg-blue-50]="activeTool() === 'add_axis_x'"
                      [class.border-[#2563EB]]="activeTool() === 'add_axis_x'"
                      [class.text-[#2563EB]]="activeTool() === 'add_axis_x'"
                      [class.border-slate-200]="activeTool() !== 'add_axis_x'"
                      [class.text-slate-600]="activeTool() !== 'add_axis_x'"
                      title="Agregar eje X haciendo clic en el plano"
                    >
                      Clic
                    </button>
                    <button
                      type="button"
                      (click)="state.addAxis('x', 4.5)"
                      class="px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded border border-blue-200"
                    >
                      + Eje
                    </button>
                  </div>
                </div>

                <div class="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                  @for (ax of state.plan().axisGrid.xAxes; track ax.id; let i = $index) {
                    <div class="grid grid-cols-12 items-center gap-1 text-[11px]">
                      <input
                        type="text"
                        [value]="ax.label"
                        (change)="onAxisRename('x', ax.id, $event)"
                        aria-label="Etiqueta eje X"
                        class="col-span-3 px-1.5 py-1 font-mono font-semibold text-center border border-slate-200 rounded bg-slate-50"
                      />
                      @if (i === 0) {
                        <span class="col-span-4 inline-flex items-center justify-center gap-1 font-mono text-[10px] text-slate-400">
                          Origen <app-info-tip key="axis_origin" />
                        </span>
                      } @else {
                        <input
                          type="number"
                          step="0.01"
                          min="0.1"
                          [value]="fmt(ax.offsetM - state.plan().axisGrid.xAxes[i - 1].offsetM, 2)"
                          (change)="onAxisSpacingChange('x', i, $event)"
                          aria-label="Distancia al eje X anterior en metros"
                          class="col-span-4 px-1.5 py-1 font-mono tabular-nums text-right border border-slate-200 rounded"
                        />
                      }
                      <span class="col-span-3 text-right font-mono tabular-nums text-[10px] text-slate-500">
                        {{ fmt(ax.offsetM, 2) }}m
                      </span>
                      <button
                        type="button"
                        (click)="state.removeAxis('x', ax.id)"
                        [disabled]="state.plan().axisGrid.xAxes.length <= 1"
                        class="col-span-2 flex justify-center text-slate-400 hover:text-red-600 disabled:opacity-30"
                        title="Eliminar eje"
                      >
                        <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">close</mat-icon>
                      </button>
                    </div>
                  }
                </div>
              </div>

              <!-- Tabla Ejes Horizontales (Y) -->
              <div class="space-y-1.5 pt-2 border-t border-slate-100">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-semibold text-slate-600">Horizontales Y (A, B, C…)</span>
                  <div class="flex items-center gap-1">
                    <button
                      type="button"
                      (click)="activeTool.set('add_axis_y')"
                      class="px-1.5 py-0.5 text-[10px] font-medium rounded border transition-colors"
                      [class.bg-blue-50]="activeTool() === 'add_axis_y'"
                      [class.border-[#2563EB]]="activeTool() === 'add_axis_y'"
                      [class.text-[#2563EB]]="activeTool() === 'add_axis_y'"
                      [class.border-slate-200]="activeTool() !== 'add_axis_y'"
                      [class.text-slate-600]="activeTool() !== 'add_axis_y'"
                      title="Agregar eje Y haciendo clic en el plano"
                    >
                      Clic
                    </button>
                    <button
                      type="button"
                      (click)="state.addAxis('y', 4.5)"
                      class="px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded border border-blue-200"
                    >
                      + Eje
                    </button>
                  </div>
                </div>

                <div class="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                  @for (ay of state.plan().axisGrid.yAxes; track ay.id; let i = $index) {
                    <div class="grid grid-cols-12 items-center gap-1 text-[11px]">
                      <input
                        type="text"
                        [value]="ay.label"
                        (change)="onAxisRename('y', ay.id, $event)"
                        aria-label="Etiqueta eje Y"
                        class="col-span-3 px-1.5 py-1 font-mono font-semibold text-center border border-slate-200 rounded bg-slate-50"
                      />
                      @if (i === 0) {
                        <span class="col-span-4 text-center font-mono text-[10px] text-slate-400">Origen</span>
                      } @else {
                        <input
                          type="number"
                          step="0.01"
                          min="0.1"
                          [value]="fmt(ay.offsetM - state.plan().axisGrid.yAxes[i - 1].offsetM, 2)"
                          (change)="onAxisSpacingChange('y', i, $event)"
                          aria-label="Distancia al eje Y anterior en metros"
                          class="col-span-4 px-1.5 py-1 font-mono tabular-nums text-right border border-slate-200 rounded"
                        />
                      }
                      <span class="col-span-3 text-right font-mono tabular-nums text-[10px] text-slate-500">
                        {{ fmt(ay.offsetM, 2) }}m
                      </span>
                      <button
                        type="button"
                        (click)="state.removeAxis('y', ay.id)"
                        [disabled]="state.plan().axisGrid.yAxes.length <= 1"
                        class="col-span-2 flex justify-center text-slate-400 hover:text-red-600 disabled:opacity-30"
                        title="Eliminar eje"
                      >
                        <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">close</mat-icon>
                      </button>
                    </div>
                  }
                </div>
                <p class="text-[10px] text-slate-400">
                  Tip: arrastra cualquier burbuja o línea de eje en el lienzo para alinearla con el plano.
                </p>
              </div>

              <!-- Poblar torres en todos los cruces -->
              <div class="space-y-2 pt-3 border-t border-slate-100">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-semibold text-[#0F172A] inline-flex items-center gap-1">
                    Poblar Cruces con Torres <app-info-tip key="populate_towers" />
                  </span>
                  <span class="text-[10px] font-mono tabular-nums text-slate-500">
                    {{ state.axisIntersections().length }} cruces
                  </span>
                </div>
                <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                  <select
                    [value]="populatePreset()"
                    (change)="onPopulatePresetChange($event)"
                    aria-label="Tamaño de torre para poblar cruces"
                    class="px-2 py-1.5 border border-slate-200 rounded-lg bg-white font-mono text-[11px]"
                  >
                    <option value="2x2">2.0 × 2.0 m</option>
                    <option value="2x1">2.0 × 1.0 m</option>
                    <option value="1.5x1.5">1.5 × 1.5 m</option>
                  </select>
                  <select
                    [value]="populateMode()"
                    (change)="onPopulateModeChange($event)"
                    aria-label="Modo de inserción en cruces"
                    class="px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-[11px]"
                  >
                    <option value="empty">Solo vacíos</option>
                    <option value="replace">Reemplazar</option>
                  </select>
                </div>
                @if (state.formworkZones().length > 0) {
                  <label class="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      class="accent-teal-700"
                      [checked]="populateOnlyInsideZone()"
                      (change)="onPopulateOnlyInsideChange($event)"
                    />
                    <span>Solo dentro del área a encofrar</span>
                  </label>
                }
                <button
                  type="button"
                  (click)="populateTowers()"
                  [disabled]="state.axisIntersections().length === 0"
                  class="w-full py-1.5 px-3 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg inline-flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                >
                  <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">apps</mat-icon>
                  Insertar ({{ anchorLabel(defaultAnchorX(), defaultAnchorY()) }})
                </button>
              </div>
            </div>
          } @else if (rightTab() === 'frentes') {
            <!-- Controles del Tendido de Láminas -->
            <div class="bg-white border border-[#E2E8F0] rounded-xl p-3.5 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-xs font-semibold text-[#0F172A] flex items-center gap-1">
                  <span>Tendido de Láminas</span>
                  <app-info-tip key="sheet_layout" />
                </h3>
                <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    class="accent-[#2563EB]"
                    [checked]="state.plan().layersVisible.laminas"
                    (change)="state.toggleLayer('laminas')"
                  />
                  <span>Mostrar</span>
                </label>
              </div>

              <label class="block space-y-1 text-[11px]">
                <span class="text-slate-500">Formato estándar (Fenólico / Tricapa)</span>
                <select
                  [value]="state.plan().sheetLayout.formatId"
                  (change)="onSheetFormatChange($event)"
                  class="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-[#0F172A]"
                >
                  <optgroup label="Triplex Fenólico">
                    @for (f of fenolicoFormats; track f.id) {
                      <option [value]="f.id">{{ f.label }} ({{ f.thicknessHint }})</option>
                    }
                  </optgroup>
                  <optgroup label="Tablero Tricapa">
                    @for (f of tricapaFormats; track f.id) {
                      <option [value]="f.id">{{ f.label }} ({{ f.thicknessHint }})</option>
                    }
                  </optgroup>
                  <optgroup label="Otra medida">
                    <option value="custom">Personalizado (ancho × largo libre)</option>
                  </optgroup>
                </select>
              </label>

              @if (state.plan().sheetLayout.formatId === 'custom') {
                <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                  <label class="space-y-0.5">
                    <span class="text-slate-500">Ancho (m)</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0.2"
                      max="5"
                      [value]="state.plan().sheetLayout.customWidthM"
                      (change)="onCustomSheetDimChange('w', $event)"
                      class="w-full px-2 py-1 border border-slate-200 rounded-md font-mono tabular-nums text-xs"
                    />
                  </label>
                  <label class="space-y-0.5">
                    <span class="text-slate-500">Largo (m)</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0.2"
                      max="6"
                      [value]="state.plan().sheetLayout.customLengthM"
                      (change)="onCustomSheetDimChange('l', $event)"
                      class="w-full px-2 py-1 border border-slate-200 rounded-md font-mono tabular-nums text-xs"
                    />
                  </label>
                </div>
              }

              <div class="grid grid-cols-2 gap-1.5">
                <div class="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    (click)="setSheetOrientation('horizontal')"
                    class="flex-1 py-1 text-[10.5px] font-semibold rounded-md transition-colors whitespace-nowrap"
                    [class.bg-white]="currentSheetOrientation() === 'horizontal'"
                    [class.text-[#0F172A]]="currentSheetOrientation() === 'horizontal'"
                    [class.text-slate-600]="currentSheetOrientation() !== 'horizontal'"
                  >
                    0° Horiz.
                  </button>
                  <button
                    type="button"
                    (click)="setSheetOrientation('vertical')"
                    class="flex-1 py-1 text-[10.5px] font-semibold rounded-md transition-colors whitespace-nowrap"
                    [class.bg-white]="currentSheetOrientation() === 'vertical'"
                    [class.text-[#0F172A]]="currentSheetOrientation() === 'vertical'"
                    [class.text-slate-600]="currentSheetOrientation() !== 'vertical'"
                  >
                    90° Vert.
                  </button>
                </div>
                <div class="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    (click)="setSheetStaggered(false)"
                    class="flex-1 py-1 text-[10.5px] font-semibold rounded-md transition-colors whitespace-nowrap"
                    [class.bg-white]="!currentSheetStaggered()"
                    [class.text-[#0F172A]]="!currentSheetStaggered()"
                    [class.text-slate-600]="currentSheetStaggered()"
                  >
                    Alineada
                  </button>
                  <button
                    type="button"
                    (click)="setSheetStaggered(true)"
                    class="flex-1 py-1 text-[10.5px] font-semibold rounded-md transition-colors whitespace-nowrap"
                    [class.bg-white]="currentSheetStaggered()"
                    [class.text-[#0F172A]]="currentSheetStaggered()"
                    [class.text-slate-600]="!currentSheetStaggered()"
                  >
                    Trabada
                  </button>
                </div>
              </div>

              <div class="flex items-center justify-between gap-2 text-[11px]">
                <label class="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    class="accent-teal-700"
                    [checked]="state.plan().sheetLayout.reuseCutoffs"
                    (change)="onReuseCutoffsChange($event)"
                  />
                  <span>Reutilizar recortes (85%)</span>
                </label>
                <app-info-tip key="sheet_waste_real" />
              </div>

              <div class="flex items-center justify-between gap-2 text-[10px] text-slate-500 pt-0.5">
                <span class="inline-flex items-center gap-1">
                  <span class="w-2.5 h-2.5 rounded-xs border border-teal-700 bg-white inline-block"></span>
                  Entera
                </span>
                <span class="text-slate-300" aria-hidden="true">·</span>
                <span class="inline-flex items-center gap-1">
                  <span class="w-2.5 h-2.5 rounded-xs border border-dashed border-amber-700 bg-amber-100 inline-block"></span>
                  Cortada (remate)
                </span>
                <span class="text-slate-300" aria-hidden="true">·</span>
                <span class="font-mono tabular-nums">{{ fmt(state.activeSheetFormat().areaM2, 2) }} m²/lám</span>
              </div>

              <button
                type="button"
                (click)="state.optimizeSheetLayouts(activeFocusedZoneId())"
                [disabled]="state.formworkZones().length === 0"
                class="w-full py-1.5 px-3 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-40"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">auto_fix_high</mat-icon>
                {{ activeFocusedZoneId() ? 'Auto-optimizar frente activo' : 'Auto-optimizar (mín. desperdicio)' }}
              </button>

              <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                <span class="text-slate-600 inline-flex items-center gap-1 whitespace-nowrap">
                  Largo HT-20
                  <app-info-tip key="ht20_commercial" />
                </span>
                <select
                  [value]="state.plan().ht20CommercialLengthM"
                  (change)="onHt20CommercialLengthChange($event)"
                  aria-label="Longitud comercial de viga HT-20"
                  class="px-2 py-1 text-xs font-mono tabular-nums border border-slate-200 rounded-md bg-white text-[#0F172A]"
                >
                  @for (len of ht20CommercialLengths; track len) {
                    <option [value]="len">{{ fmt(len, 2) }} m</option>
                  }
                </select>
              </div>
            </div>

            <!-- Listado de Frentes -->
            <div class="bg-white border border-[#E2E8F0] rounded-xl p-3.5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-xs font-semibold text-[#0F172A] flex items-center gap-1">
                  <span>Frentes de Formaleta</span>
                  <app-info-tip key="slab_fronts" />
                </h3>
                @if (state.zoneBreakdown().length > 0) {
                  <span class="text-[11px] font-mono tabular-nums font-semibold text-teal-800">
                    {{ fmt(zoneBreakdownTotals().netAreaM2, 1) }} m²
                  </span>
                }
              </div>

              @if (state.zoneBreakdown().length === 0) {
                <div class="p-3 bg-slate-50 border border-dashed border-slate-300 rounded-lg space-y-2.5 text-center">
                  <p class="text-[11px] text-slate-600 leading-relaxed">
                    Aún no hay zonas o frentes de formaleta en el plano. Dibuja rectángulos/polígonos o carga el esquema de tu losa de 700 m² dividida en 4 partes.
                  </p>
                  <button
                    type="button"
                    (click)="loadSlab700()"
                    class="w-full py-2 px-3 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">view_column</mat-icon>
                    Cargar Losa 700 m² (4 Frentes)
                  </button>
                </div>
              } @else {
                <div class="space-y-2">
                  @for (item of state.zoneBreakdown(); track item.id) {
                    @let isFocused = activeFocusedZoneId() === item.id;
                    <div
                      class="rounded-lg border p-2.5 space-y-2 transition-colors"
                      [class.border-[#0F172A]]="isFocused"
                      [class.bg-slate-50]="isFocused"
                      [class.border-slate-200]="!isFocused"
                      [class.bg-white]="!isFocused"
                    >
                      <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-1.5 min-w-0">
                          <span class="w-2.5 h-2.5 rounded-xs shrink-0" [style.background]="item.color"></span>
                          <span class="text-xs font-semibold text-[#0F172A] truncate">{{ item.label }}</span>
                        </div>
                        <span class="text-[10px] font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {{ fmt(item.widthM, 1) }} m · {{ fmt(item.sharePct, 1) }}% · {{ item.sheetOrientation === 'horizontal' ? '0°' : '90°' }}
                        </span>
                      </div>

                      <div class="grid grid-cols-3 gap-1.5 text-[10px] font-mono tabular-nums py-1.5 border-y border-slate-100">
                        <div>
                          <span class="block font-sans text-[9px] text-slate-500">Bruta</span>
                          <strong class="text-[#0F172A]">{{ fmt(item.grossAreaM2, 1) }} m²</strong>
                        </div>
                        <div>
                          <span class="block font-sans text-[9px] text-slate-500">Vacíos ({{ item.voidCount }})</span>
                          <strong [class.text-red-700]="item.voidAreaM2 > 0" [class.text-slate-400]="item.voidAreaM2 === 0">
                            {{ item.voidAreaM2 > 0 ? '−' + fmt(item.voidAreaM2, 1) : '0.0' }} m²
                          </strong>
                        </div>
                        <div>
                          <span class="block font-sans text-[9px] text-slate-500">Neta</span>
                          <strong class="text-teal-800">{{ fmt(item.netAreaM2, 1) }} m²</strong>
                        </div>
                      </div>

                      <!-- Desglose de láminas -->
                      <div class="grid grid-cols-4 gap-1 text-[10px] font-mono tabular-nums text-slate-700">
                        <div>
                          <span class="block font-sans text-[9px] text-slate-400">Enteras</span>
                          <strong class="text-[#0F172A]">{{ item.fullSheetCount }}</strong>
                        </div>
                        <div>
                          <span class="block font-sans text-[9px] text-slate-400">Cortadas</span>
                          <strong class="text-amber-700">{{ item.cutSheetCount }}</strong>
                        </div>
                        <div>
                          <span class="block font-sans text-[9px] text-slate-400">Pedir</span>
                          <strong class="text-[#2563EB]">{{ item.sheetPurchaseCount }}</strong>
                        </div>
                        <div>
                          <span class="block font-sans text-[9px] text-slate-400">Desp.</span>
                          <strong [class.text-emerald-700]="item.sheetWastePct <= 10" [class.text-amber-700]="item.sheetWastePct > 10">
                            {{ fmt(item.sheetWastePct, 1) }}%
                          </strong>
                        </div>
                      </div>

                      <!-- Vigas separadas (Primarias vs Secundarias) con peso + Torres/Puntales -->
                      <div class="space-y-1 pt-1 border-t border-slate-100 text-[10px] font-mono tabular-nums">
                        <div class="flex items-center justify-between">
                          <span class="font-sans text-orange-700 font-medium">
                            Primarias@if (state.planBom().primaryBeamActive) { (×{{ state.planBom().primaryBeamMultiplier }})}:
                          </span>
                          <span class="font-semibold text-orange-700">
                            @if (state.planBom().primaryBeamActive) {
                              {{ fmt(item.primaryLengthM, 1) }} m · {{ item.primaryCommercialPieces }} pzas · {{ fmt(item.primaryWeightKg, 0) }} kg
                            } @else {
                              <span class="font-sans font-normal text-slate-400">Omitidas</span>
                            }
                          </span>
                        </div>
                        <div class="flex items-center justify-between">
                          <span class="font-sans text-amber-700 font-medium">
                            Secundarias@if (state.planBom().secondaryBeamActive) { (×{{ state.planBom().secondaryBeamMultiplier }})}:
                          </span>
                          <span class="font-semibold text-amber-700">
                            @if (state.planBom().secondaryBeamActive) {
                              {{ fmt(item.secondaryLengthM, 1) }} m · {{ item.secondaryCommercialPieces }} pzas · {{ fmt(item.secondaryWeightKg, 0) }} kg
                            } @else {
                              <span class="font-sans font-normal text-slate-400">Omitidas</span>
                            }
                          </span>
                        </div>
                        <div class="flex items-center justify-between text-slate-600">
                          <span class="font-sans">Total Vigas / Apoyos:</span>
                          <span>
                            <strong>{{ fmt(item.totalHt20LengthM, 1) }}m</strong> ({{ fmt(item.totalBeamsWeightKg, 0) }} kg) · {{ item.towerCount }}T / {{ item.propCount }}P
                          </span>
                        </div>
                      </div>

                      <div class="grid grid-cols-2 gap-1.5 pt-0.5">
                        <button
                          type="button"
                          (click)="toggleFocusZone(item.id, true)"
                          class="py-1 px-2 text-[11px] font-medium rounded-md border inline-flex items-center justify-center gap-1 whitespace-nowrap"
                          [class.bg-[#0F172A]]="isFocused"
                          [class.text-white]="isFocused"
                          [class.border-[#0F172A]]="isFocused"
                          [class.bg-white]="!isFocused"
                          [class.text-slate-700]="!isFocused"
                          [class.border-slate-200]="!isFocused"
                          [class.hover:bg-slate-50]="!isFocused"
                        >
                          <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">center_focus_strong</mat-icon>
                          {{ isFocused ? 'Ver todos' : 'Enfocar' }}
                        </button>
                        <button
                          type="button"
                          (click)="state.syncSingleZoneToCalculator(item.id)"
                          class="py-1 px-2 text-[11px] font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center justify-center gap-1 whitespace-nowrap"
                        >
                          <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">calculate</mat-icon>
                          A Calc.
                        </button>
                      </div>
                    </div>
                  }
                </div>

                @let tot = zoneBreakdownTotals();
                <div class="rounded-lg bg-slate-900 text-white p-2.5 space-y-1.5 text-[10px] font-mono tabular-nums">
                  <div class="flex items-center justify-between font-sans text-[10px] text-slate-300">
                    <span class="font-semibold">Consolidado ({{ state.zoneBreakdown().length }} frentes)</span>
                    <span class="font-mono text-emerald-300">Desp. {{ fmt(state.planBom().sheetWastePct, 1) }}%</span>
                  </div>
                  <div class="grid grid-cols-3 gap-1.5">
                    <div>
                      <span class="block font-sans text-[9px] text-slate-400">Bruta</span>
                      <strong>{{ fmt(tot.grossAreaM2, 1) }} m²</strong>
                    </div>
                    <div>
                      <span class="block font-sans text-[9px] text-slate-400">Vacíos</span>
                      <strong class="text-red-300">{{ tot.voidAreaM2 > 0 ? '−' + fmt(tot.voidAreaM2, 1) : '0.0' }} m²</strong>
                    </div>
                    <div>
                      <span class="block font-sans text-[9px] text-slate-400">Neta</span>
                      <strong class="text-emerald-300">{{ fmt(tot.netAreaM2, 1) }} m²</strong>
                    </div>
                  </div>
                  <div class="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-700/80">
                    <div>
                      <span class="block font-sans text-[9px] text-slate-400">Lám. Enteras</span>
                      <strong>{{ tot.fullSheetCount }}</strong>
                    </div>
                    <div>
                      <span class="block font-sans text-[9px] text-slate-400">Lám. Cortadas</span>
                      <strong class="text-amber-300">{{ tot.cutSheetCount }}</strong>
                    </div>
                    <div>
                      <span class="block font-sans text-[9px] text-slate-400">Total Pedido</span>
                      <strong class="text-sky-300">{{ tot.sheetPurchaseCount }} und</strong>
                    </div>
                  </div>
                  <div class="space-y-0.5 pt-1 border-t border-slate-700/80">
                    <div class="flex justify-between">
                      <span class="font-sans text-orange-300">
                        Primarias ({{ fmt(state.planBom().ht20CommercialLengthM, 2) }}m@if (state.planBom().primaryBeamActive) { · ×{{ state.planBom().primaryBeamMultiplier }}}):
                      </span>
                      <strong class="text-orange-200">
                        {{ state.planBom().primaryBeamActive ? fmt(tot.primaryLengthM, 1) + ' m · ' + tot.primaryCommercialPieces + ' pzas · ' + fmt(tot.primaryWeightKg, 0) + ' kg' : 'Omitidas' }}
                      </strong>
                    </div>
                    <div class="flex justify-between">
                      <span class="font-sans text-amber-300">
                        Secundarias@if (state.planBom().secondaryBeamActive) { (×{{ state.planBom().secondaryBeamMultiplier }})}:
                      </span>
                      <strong class="text-amber-200">
                        {{ state.planBom().secondaryBeamActive ? fmt(tot.secondaryLengthM, 1) + ' m · ' + tot.secondaryCommercialPieces + ' pzas · ' + fmt(tot.secondaryWeightKg, 0) + ' kg' : 'Omitidas' }}
                      </strong>
                    </div>
                    <div class="flex justify-between text-slate-200 pt-0.5">
                      <span class="font-sans font-semibold">Total Vigas / Peso:</span>
                      <strong>{{ fmt(tot.totalHt20LengthM, 1) }} m ({{ tot.totalHt20CommercialPieces }}) · {{ fmt(tot.totalBeamsWeightKg, 0) }} kg</strong>
                    </div>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    (click)="state.syncAreasFromPlan()"
                    class="py-1.5 px-2 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">sync</mat-icon>
                    A Calculadora
                  </button>
                  <button
                    type="button"
                    (click)="state.exportPlanBreakdownCsv()"
                    class="py-1.5 px-2 text-[11px] font-semibold text-[#0F172A] bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg inline-flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">download</mat-icon>
                    Exportar CSV
                  </button>
                </div>
              }
            </div>
          } @else {
            <!-- Capas -->
            <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
              <h3 class="text-xs font-semibold text-[#0F172A]">Capas del Plano</h3>
              @for (layer of layerItems; track layer.id) {
                <label class="flex items-center justify-between text-xs text-slate-700 cursor-pointer py-1">
                  <span class="flex items-center gap-2">
                    <span class="w-3 h-3 rounded-xs shrink-0" [style.background]="layer.color"></span>
                    <span class="font-medium">{{ layer.label }}</span>
                  </span>
                  <input
                    type="checkbox"
                    class="accent-[#2563EB]"
                    [checked]="state.plan().layersVisible[layer.id]"
                    (change)="state.toggleLayer(layer.id)"
                  />
                </label>
              }

              @if (state.plan().backgroundDataUrl) {
                <div class="pt-2 border-t border-slate-100 space-y-2">
                  <div class="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Opacidad plano base</span>
                    <span class="font-mono tabular-nums">{{ Math.round(state.plan().bgOpacity * 100) }}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.15"
                    max="1"
                    step="0.05"
                    [value]="state.plan().bgOpacity"
                    (input)="onOpacityChange($event)"
                    aria-label="Opacidad del plano base"
                    class="w-full tech-slider"
                  />
                  <label class="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      class="accent-[#2563EB]"
                      [checked]="state.plan().bgInvert"
                      (change)="onInvertChange($event)"
                    />
                    <span>Invertir colores del plano</span>
                  </label>
                </div>
              }
            </div>

            <!-- Conteo de materiales en vivo (BOM) -->
            <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
              <h3 class="text-xs font-semibold text-[#0F172A] flex items-center gap-1">
                <span>Cómputo de Materiales</span>
                <app-info-tip key="bom_summary" />
              </h3>
              <div class="flex items-center justify-between gap-2 text-[11px] pb-1.5 border-b border-slate-100">
                <span class="text-slate-600 inline-flex items-center gap-1">
                  Largo comercial HT-20
                  <app-info-tip key="ht20_commercial" />
                </span>
                <select
                  [value]="state.plan().ht20CommercialLengthM"
                  (change)="onHt20CommercialLengthChange($event)"
                  aria-label="Largo comercial HT-20"
                  class="px-2 py-0.5 text-[11px] font-mono tabular-nums border border-slate-200 rounded-md bg-white text-[#0F172A]"
                >
                  @for (len of ht20CommercialLengths; track len) {
                    <option [value]="len">{{ fmt(len, 2) }} m</option>
                  }
                </select>
              </div>
              <dl class="text-xs space-y-1.5 font-mono tabular-nums">
                <div class="flex justify-between">
                  <dt class="font-sans text-slate-600">Torres cimbra:</dt>
                  <dd class="font-semibold text-[#0F172A]">{{ state.planBom().towerCount }} und</dd>
                </div>
                <div class="flex justify-between">
                  <dt class="font-sans text-slate-600">Total puntales:</dt>
                  <dd class="font-semibold text-[#0F172A]">{{ state.planBom().totalPropsCount }} und</dd>
                </div>
                <div class="flex justify-between">
                  <dt class="font-sans text-orange-700 font-medium">
                    Primarias@if (state.planBom().primaryBeamActive) { (×{{ state.planBom().primaryBeamMultiplier }})}:
                  </dt>
                  <dd class="font-semibold text-orange-700 text-right">
                    @if (state.planBom().primaryBeamActive) {
                      {{ fmt(state.planBom().primaryTotalLengthM) }} m · {{ state.planBom().primaryCommercialPieces }} pzas
                      <span class="block text-[9.5px] font-normal text-slate-400">
                        {{ state.planBom().primaryBeamCount }} tramos · {{ fmt(state.planBom().primaryWeightKg, 0) }} kg ({{ fmt(state.planBom().primaryBeamWeightKgM, 1) }} kg/m)
                      </span>
                    } @else {
                      <span class="font-sans font-normal text-slate-400">Omitidas</span>
                    }
                  </dd>
                </div>
                <div class="flex justify-between">
                  <dt class="font-sans text-amber-700 font-medium">
                    Secundarias@if (state.planBom().secondaryBeamActive) { (×{{ state.planBom().secondaryBeamMultiplier }})}:
                  </dt>
                  <dd class="font-semibold text-amber-700 text-right">
                    @if (state.planBom().secondaryBeamActive) {
                      {{ fmt(state.planBom().secondaryTotalLengthM) }} m · {{ state.planBom().secondaryCommercialPieces }} pzas
                      <span class="block text-[9.5px] font-normal text-slate-400">
                        {{ state.planBom().secondaryBeamCount }} tramos · {{ fmt(state.planBom().secondaryWeightKg, 0) }} kg ({{ fmt(state.planBom().secondaryBeamWeightKgM, 1) }} kg/m)
                      </span>
                    } @else {
                      <span class="font-sans font-normal text-slate-400">Omitidas</span>
                    }
                  </dd>
                </div>
                <div class="flex justify-between pt-2 border-t border-slate-100">
                  <dt class="font-sans font-semibold text-[#0F172A]">Total Vigas (P+S):</dt>
                  <dd class="font-bold text-[#2563EB] text-right">
                    {{ fmt(state.planBom().totalHt20LengthM) }} m · {{ state.planBom().totalHt20CommercialPieces }} pzas
                    <span class="block text-[9.5px] font-normal text-slate-500">{{ fmt(state.planBom().estimatedHt20WeightKg, 0) }} kg</span>
                  </dd>
                </div>
                <div class="flex justify-between">
                  <dt class="font-sans text-slate-600">Peso acumulado obra:</dt>
                  <dd class="font-semibold text-[#0F172A]">
                    {{ fmt(state.planBom().totalFormworkWeightKg, 0) }} kg ({{ fmt(state.planBom().totalFormworkWeightKg / 1000, 2) }} t)
                  </dd>
                </div>
                @if (state.planBom().formworkZoneCount > 0 || state.planBom().voidCount > 0) {
                  <div class="pt-2 mt-1 border-t border-slate-100 space-y-1">
                    <div class="flex justify-between">
                      <dt class="font-sans text-slate-600">Área bruta ({{ state.planBom().formworkZoneCount }}):</dt>
                      <dd class="font-semibold text-teal-800">{{ fmt(state.planBom().grossAreaM2) }} m²</dd>
                    </div>
                    <div class="flex justify-between">
                      <dt class="font-sans text-slate-600">Vacíos ({{ state.planBom().voidCount }}):</dt>
                      <dd class="font-semibold text-red-700">−{{ fmt(state.planBom().voidAreaM2) }} m²</dd>
                    </div>
                    <div class="flex justify-between">
                      <dt class="font-sans font-semibold text-[#0F172A]">Área neta:</dt>
                      <dd class="font-bold text-[#0F172A]">{{ fmt(state.planBom().netAreaM2) }} m²</dd>
                    </div>
                    <div class="flex justify-between pt-1 border-t border-slate-100">
                      <dt class="font-sans text-slate-600">Tablero:</dt>
                      <dd class="font-sans text-[10.5px] font-medium text-slate-700 truncate max-w-[155px]">{{ state.planBom().sheetFormatLabel }}</dd>
                    </div>
                    <div class="flex justify-between">
                      <dt class="font-sans text-slate-600">Enteras / Cortadas:</dt>
                      <dd class="font-semibold text-[#0F172A]">
                        {{ state.planBom().fullSheetCount }} <span class="text-slate-400">/</span> <span class="text-amber-700">{{ state.planBom().cutSheetCount }}</span>
                      </dd>
                    </div>
                    <div class="flex justify-between">
                      <dt class="font-sans font-semibold text-[#0F172A]">Láminas pedido:</dt>
                      <dd class="font-bold text-[#2563EB]">
                        {{ state.planBom().boardSheetCount }} und <span class="text-[10px] font-normal text-slate-500">({{ fmt(state.planBom().sheetWastePct, 1) }}%)</span>
                      </dd>
                    </div>
                  </div>
                }
              </dl>
              <div class="grid grid-cols-2 gap-1.5">
                @if (state.planBom().formworkZoneCount > 0 || state.planBom().voidCount > 0) {
                  <button
                    type="button"
                    (click)="state.syncAreasFromPlan()"
                    class="py-1.5 px-2 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg inline-flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">sync</mat-icon>
                    A Calc.
                  </button>
                }
                <button
                  type="button"
                  (click)="state.exportPlanBreakdownCsv()"
                  [class.col-span-2]="state.planBom().formworkZoneCount === 0 && state.planBom().voidCount === 0"
                  class="py-1.5 px-2 text-[11px] font-semibold text-[#0F172A] bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg inline-flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">download</mat-icon>
                  Exportar CSV
                </button>
              </div>
              <div class="flex gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  (click)="state.resetDemoPlan()"
                  class="flex-1 py-1.5 text-[11px] font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Demo
                </button>
                <button
                  type="button"
                  (click)="requestClearDrawing()"
                  [disabled]="state.plan().elements.length === 0"
                  class="flex-1 py-1.5 text-[11px] font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-40"
                >
                  Limpiar dibujo
                </button>
              </div>
            </div>
          }
        </aside>
      </div>
    </div>
  `,
})
export class PlanEditor {
  readonly state = inject(FormworkState);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  protected readonly Math = Math;

  readonly svgRef = viewChild<ElementRef<SVGSVGElement>>('svgCanvas');
  readonly canvasWrapRef = viewChild<ElementRef<HTMLDivElement>>('canvasWrap');

  readonly activeTool = signal<EditorTool>('select');
  readonly rightTab = signal<RightTab>('ejes');
  readonly arrayOrientation = signal<'vertical' | 'horizontal'>('vertical');
  readonly zoneShape = signal<'rect' | 'polygon'>('rect');
  readonly defaultVoidCategory = signal<ObstacleCategory>('buitron');
  readonly polyDraftPoints = signal<Pt[]>([]);
  readonly populateOnlyInsideZone = signal<boolean>(false);
  readonly selectedId = signal<string | null>(null);
  readonly focusedZoneId = signal<string | null>(null);
  readonly hoveredDeleteId = signal<string | null>(null);
  readonly confirmClearOpen = signal<boolean>(false);
  readonly contextMenu = signal<{ elementId: string; x: number; y: number } | null>(null);
  readonly frontPalette = FRONT_PALETTE;

  readonly activeFocusedZoneId = computed<string | null>(() => {
    const id = this.focusedZoneId();
    if (!id) return null;
    return this.state.formworkZones().some((z) => z.id === id) ? id : null;
  });

  readonly activeFocusedZone = computed<ZoneElement | null>(() => {
    const id = this.activeFocusedZoneId();
    if (!id) return null;
    return this.state.formworkZones().find((z) => z.id === id) ?? null;
  });

  readonly fenolicoFormats = BOARD_SHEET_FORMATS.filter((f) => f.family === 'fenolico');
  readonly tricapaFormats = BOARD_SHEET_FORMATS.filter((f) => f.family === 'tricapa');
  readonly ht20CommercialLengths = HT20_COMMERCIAL_LENGTHS;

  readonly currentSheetOrientation = computed<SheetOrientation>(() => {
    const cfg = this.state.plan().sheetLayout;
    const fid = this.activeFocusedZoneId();
    if (fid && cfg.zoneOverrides?.[fid]) return cfg.zoneOverrides[fid].orientation;
    return cfg.orientation;
  });

  readonly currentSheetStaggered = computed<boolean>(() => {
    const cfg = this.state.plan().sheetLayout;
    const fid = this.activeFocusedZoneId();
    if (fid && cfg.zoneOverrides?.[fid]) return cfg.zoneOverrides[fid].staggered;
    return cfg.staggered;
  });

  readonly zoneBreakdownTotals = computed(() => {
    const items = this.state.zoneBreakdown();
    let grossAreaM2 = 0;
    let voidAreaM2 = 0;
    let netAreaM2 = 0;
    let boardSheetCount = 0;
    let fullSheetCount = 0;
    let cutSheetCount = 0;
    let sheetPurchaseCount = 0;
    let towerCount = 0;
    let propCount = 0;
    let primaryLengthM = 0;
    let primaryCommercialPieces = 0;
    let primaryWeightKg = 0;
    let secondaryLengthM = 0;
    let secondaryCommercialPieces = 0;
    let secondaryWeightKg = 0;
    let totalHt20LengthM = 0;
    let totalHt20CommercialPieces = 0;
    let totalBeamsWeightKg = 0;
    for (const it of items) {
      grossAreaM2 += it.grossAreaM2;
      voidAreaM2 += it.voidAreaM2;
      netAreaM2 += it.netAreaM2;
      boardSheetCount += it.boardSheetCount;
      fullSheetCount += it.fullSheetCount;
      cutSheetCount += it.cutSheetCount;
      sheetPurchaseCount += it.sheetPurchaseCount;
      towerCount += it.towerCount;
      propCount += it.propCount;
      primaryLengthM += it.primaryLengthM;
      primaryCommercialPieces += it.primaryCommercialPieces;
      primaryWeightKg += it.primaryWeightKg;
      secondaryLengthM += it.secondaryLengthM;
      secondaryCommercialPieces += it.secondaryCommercialPieces;
      secondaryWeightKg += it.secondaryWeightKg;
      totalHt20LengthM += it.totalHt20LengthM;
      totalHt20CommercialPieces += it.totalHt20CommercialPieces;
      totalBeamsWeightKg += it.totalBeamsWeightKg;
    }
    return {
      grossAreaM2,
      voidAreaM2,
      netAreaM2,
      boardSheetCount,
      fullSheetCount,
      cutSheetCount,
      sheetPurchaseCount,
      towerCount,
      propCount,
      primaryLengthM,
      primaryCommercialPieces,
      primaryWeightKg,
      secondaryLengthM,
      secondaryCommercialPieces,
      secondaryWeightKg,
      totalHt20LengthM,
      totalHt20CommercialPieces,
      totalBeamsWeightKg,
    };
  });

  readonly frontJointMarkers = computed<{ label: string; x: number; yTop: number; yBottom: number }[]>(() => {
    const items = this.state.zoneBreakdown();
    if (items.length < 2) return [];
    const sorted = [...items].sort((a, b) => a.bounds.minX - b.bounds.minX);
    const markers: { label: string; x: number; yTop: number; yBottom: number }[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const curr = sorted[i];
      const next = sorted[i + 1];
      if (Math.abs(curr.bounds.maxX - next.bounds.minX) <= 10) {
        markers.push({
          label: `J${i + 1}`,
          x: (curr.bounds.maxX + next.bounds.minX) / 2,
          yTop: Math.min(curr.bounds.minY, next.bounds.minY),
          yBottom: Math.max(curr.bounds.maxY, next.bounds.maxY),
        });
      }
    }
    return markers;
  });

  readonly defaultAnchorX = signal<AnchorAlign>('center');
  readonly defaultAnchorY = signal<AnchorAlign>('center');
  readonly populatePreset = signal<'2x2' | '2x1' | '1.5x1.5'>('2x2');
  readonly populateMode = signal<'empty' | 'replace'>('empty');

  readonly zoom = signal<number>(0.76);
  readonly panX = signal<number>(48);
  readonly panY = signal<number>(42);

  readonly draftStart = signal<Pt | null>(null);
  readonly draftCurrent = signal<Pt | null>(null);
  readonly hoverWorld = signal<Pt | null>(null);
  readonly snapTarget = signal<AxisIntersection | null>(null);

  // Asistente guiado de calibración
  readonly wizardStep = signal<WizardStep>(0);
  readonly calibrateOrtho = signal<boolean>(true);
  readonly keepAnchoredOnScale = signal<boolean>(true);
  readonly calibrationDistPx = signal<number | null>(null);
  readonly calibrationSegment = signal<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  readonly calibrationMeters = signal<number>(5.27);
  readonly calibrationPresets = [5.27, 5.12, 4.83, 2.99];

  readonly loadingPdf = signal<boolean>(false);
  readonly pdfError = signal<string | null>(null);
  readonly pdfTotalPages = signal<number>(0);
  readonly pdfCurrentPage = signal<number>(1);
  private loadedPdfDoc: unknown = null;
  private loadedPdfName = '';

  private isPanning = false;
  private panOrigin = { x: 0, y: 0, startX: 0, startY: 0 };
  private draggingElId: string | null = null;
  private dragLastWorld: Pt | null = null;
  private dragHistoryPushed = false;
  private draggingAxis: { dir: 'x' | 'y'; id: string; historyPushed: boolean } | null = null;
  private draggingVertex: { elementId: string; index: number; historyPushed: boolean } | null = null;

  readonly obstacleCategories = OBSTACLE_CATEGORIES;

  readonly baseTools: { id: EditorTool; label: string; icon: string }[] = [
    { id: 'select', label: 'Seleccionar (V)', icon: 'near_me' },
    { id: 'pan', label: 'Mover lienzo', icon: 'pan_tool' },
    { id: 'eraser', label: 'Borrador (E)', icon: 'delete_outline' },
    { id: 'calibrate', label: 'Calibrar escala', icon: 'square_foot' },
  ];

  readonly draggableItems: { tool: EditorTool; label: string; icon: string }[] = [
    { tool: 'tower_2x2', label: 'Torre 2.0×2.0m', icon: 'grid_view' },
    { tool: 'tower_2x1', label: 'Torre 2.0×1.0m', icon: 'view_agenda' },
    { tool: 'tower_15x15', label: 'Torre 1.5×1.5m', icon: 'crop_din' },
    { tool: 'prop', label: 'Puntal suelto', icon: 'radio_button_checked' },
  ];

  readonly layerItems: { id: CanvasLayerId; label: string; color: string }[] = [
    { id: 'zonas', label: 'Zonas y Vacíos', color: '#0F766E' },
    { id: 'laminas', label: 'Láminas (Tendido)', color: '#B45309' },
    { id: 'ejes', label: 'Ejes Estructurales', color: '#475569' },
    { id: 'torres', label: 'Torres Cimbra / Parales', color: '#DC2626' },
    { id: 'primarias', label: 'HT-20 Primarias', color: '#EA580C' },
    { id: 'secundarias', label: 'HT-20 Secundarias', color: '#D97706' },
    { id: 'mediciones', label: 'Luces y Áreas Aferentes', color: '#2563EB' },
  ];

  pointsAttr(pts: readonly Pt[]): string {
    return pointsToSvgAttr(pts);
  }

  onSheetFormatChange(event: Event): void {
    const formatId = (event.target as HTMLSelectElement).value;
    this.state.updateSheetLayout({ formatId }, true);
  }

  onCustomSheetDimChange(axis: 'w' | 'l', event: Event): void {
    const v = parseFloat((event.target as HTMLInputElement).value);
    if (!Number.isFinite(v) || v < 0.2 || v > 6) return;
    if (axis === 'w') this.state.updateSheetLayout({ customWidthM: Number(v.toFixed(2)) }, true);
    else this.state.updateSheetLayout({ customLengthM: Number(v.toFixed(2)) }, true);
  }

  setSheetOrientation(orientation: SheetOrientation): void {
    const fid = this.activeFocusedZoneId();
    if (fid) {
      this.state.setZoneSheetOverride(fid, { orientation });
    } else {
      this.state.updateSheetLayout({ orientation }, true);
    }
  }

  setSheetStaggered(staggered: boolean): void {
    const fid = this.activeFocusedZoneId();
    if (fid) {
      this.state.setZoneSheetOverride(fid, { staggered });
    } else {
      this.state.updateSheetLayout({ staggered }, true);
    }
  }

  onReuseCutoffsChange(event: Event): void {
    const reuseCutoffs = (event.target as HTMLInputElement).checked;
    this.state.updateSheetLayout({ reuseCutoffs });
  }

  onHt20CommercialLengthChange(event: Event): void {
    const v = parseFloat((event.target as HTMLSelectElement).value);
    if (Number.isFinite(v) && v > 0.5) {
      this.state.setHt20CommercialLength(v);
    }
  }

  readonly anchorOptions: AnchorOption[] = [
    { ax: 'start', ay: 'start', title: 'Esquina Sup-Izq' },
    { ax: 'center', ay: 'start', title: 'Borde Superior' },
    { ax: 'end', ay: 'start', title: 'Esquina Sup-Der' },
    { ax: 'start', ay: 'center', title: 'Borde Izquierdo' },
    { ax: 'center', ay: 'center', title: 'Centrada en eje' },
    { ax: 'end', ay: 'center', title: 'Borde Derecho' },
    { ax: 'start', ay: 'end', title: 'Esquina Inf-Izq' },
    { ax: 'center', ay: 'end', title: 'Borde Inferior' },
    { ax: 'end', ay: 'end', title: 'Esquina Inf-Der' },
  ];

  readonly selectedElement = computed(() => {
    const id = this.selectedId();
    if (!id) return null;
    return this.state.plan().elements.find((e) => e.id === id) ?? null;
  });

  readonly contextMenuElement = computed(() => {
    const menu = this.contextMenu();
    if (!menu) return null;
    return this.state.plan().elements.find((e) => e.id === menu.elementId) ?? null;
  });

  readonly previewPixelsPerMeter = computed(() => {
    if (this.wizardStep() === 3) {
      const px = this.calibrationDistPx();
      const m = this.calibrationMeters();
      if (px && m > 0) return px / m;
    }
    return this.state.plan().pixelsPerMeter;
  });

  readonly scaleBarInfo = computed(() => {
    const screenPpm = this.previewPixelsPerMeter() * this.zoom();
    const candidates = [0.5, 1, 2, 4, 5, 10, 20, 50];
    let best = 2;
    for (const c of candidates) {
      const w = c * screenPpm;
      if (w >= 65 && w <= 170) {
        best = c;
        break;
      }
      if (w < 65) best = c;
    }
    return {
      meters: best,
      widthPx: Math.max(40, Math.min(200, Math.round(best * screenPpm))),
    };
  });

  readonly axisBounds = computed(() => {
    const p = this.state.plan();
    const g = p.axisGrid;
    const ppm = p.pixelsPerMeter > 0 ? p.pixelsPerMeter : 60;
    const xs = g.xAxes.map((a) => g.originX + a.offsetM * ppm);
    const ys = g.yAxes.map((a) => g.originY + a.offsetM * ppm);
    const minX = xs.length ? Math.min(...xs) : 100;
    const maxX = xs.length ? Math.max(...xs) : p.bgWidth - 100;
    const minY = ys.length ? Math.min(...ys) : 100;
    const maxY = ys.length ? Math.max(...ys) : p.bgHeight - 100;
    return {
      left: Math.min(minX - 90, 70),
      right: Math.max(maxX + 90, p.bgWidth - 70),
      top: Math.min(minY - 85, 65),
      bottom: Math.max(maxY + 85, p.bgHeight - 65),
    };
  });

  readonly towerGhostRect = computed(() => {
    const tool = this.activeTool();
    if (tool !== 'tower_2x2' && tool !== 'tower_2x1' && tool !== 'tower_15x15') return null;
    const hover = this.hoverWorld();
    if (!hover) return null;
    const snap = this.snapTarget();
    const pt = snap ? { x: snap.x, y: snap.y } : hover;
    const ppm = this.state.plan().pixelsPerMeter;
    const wM = tool === 'tower_15x15' ? 1.5 : 2.0;
    const hM = tool === 'tower_2x1' ? 1.0 : tool === 'tower_15x15' ? 1.5 : 2.0;
    const w = wM * ppm;
    const h = hM * ppm;
    return {
      x: pt.x - anchorFactor(this.defaultAnchorX()) * w,
      y: pt.y - anchorFactor(this.defaultAnchorY()) * h,
      w,
      h,
    };
  });

  readonly toolHint = computed(() => {
    switch (this.activeTool()) {
      case 'select': return 'Arrastra o clic derecho · Supr borra';
      case 'pan': return 'Arrastra para desplazar · Rueda zoom';
      case 'eraser': return 'Haz clic en un elemento para eliminarlo';
      case 'calibrate': return 'Arrastra sobre una cota conocida';
      case 'set_origin': return 'Haz clic en el cruce base (0,0)';
      case 'add_axis_x': return 'Haz clic para añadir eje vertical X';
      case 'add_axis_y': return 'Haz clic para añadir eje horizontal Y';
      case 'primary': return 'Arrastra viga primaria (Shift=orto)';
      case 'secondary': return 'Arrastra viga secundaria (Shift=orto)';
      case 'secondary_array': return 'Arrastra área para rellenar a Sv';
      case 'measure_span': return 'Traza entre apoyos para medir L';
      case 'tributary_area': return 'Arrastra rectángulo para A_afc';
      case 'zone_rect': return 'Arrastra rectángulo de área a encofrar';
      case 'zone_poly': return 'Clic por vértice · Doble clic/Enter cierra';
      case 'void_rect': return 'Arrastra rectángulo de vacío u obstáculo';
      case 'void_poly': return 'Clic por vértice de vacío · Doble clic cierra';
      default: return 'Haz clic en un cruce para colocar';
    }
  });

  getAnchorFactor(a?: AnchorAlign): number {
    return anchorFactor(a);
  }

  anchorLabel(ax: AnchorAlign, ay: AnchorAlign): string {
    const found = this.anchorOptions.find((o) => o.ax === ax && o.ay === ay);
    return found ? found.title : 'Centrada en eje';
  }

  setDefaultAnchor(ax: AnchorAlign, ay: AnchorAlign): void {
    this.defaultAnchorX.set(ax);
    this.defaultAnchorY.set(ay);
  }

  towerAxisLabel(el: TowerElement): string {
    if (!el.axisXId && !el.axisYId) return 'Libre';
    const g = this.state.plan().axisGrid;
    const lx = el.axisXId ? g.xAxes.find((a) => a.id === el.axisXId)?.label : '—';
    const ly = el.axisYId ? g.yAxes.find((a) => a.id === el.axisYId)?.label : '—';
    return `${lx ?? '—'} / ${ly ?? '—'}`;
  }

  selectBaseTool(id: EditorTool): void {
    this.polyDraftPoints.set([]);
    if (id === 'calibrate') {
      this.openScaleWizard(2);
      return;
    }
    this.activeTool.set(id);
  }

  setZoneShape(shape: 'rect' | 'polygon'): void {
    this.zoneShape.set(shape);
    this.polyDraftPoints.set([]);
    const curr = this.activeTool();
    if (curr === 'zone_rect' || curr === 'zone_poly') {
      this.activeTool.set(shape === 'rect' ? 'zone_rect' : 'zone_poly');
    } else if (curr === 'void_rect' || curr === 'void_poly') {
      this.activeTool.set(shape === 'rect' ? 'void_rect' : 'void_poly');
    }
  }

  selectZoneTool(role: 'formwork' | 'void'): void {
    this.polyDraftPoints.set([]);
    this.draftStart.set(null);
    this.draftCurrent.set(null);
    const shape = this.zoneShape();
    if (role === 'formwork') {
      this.activeTool.set(shape === 'rect' ? 'zone_rect' : 'zone_poly');
    } else {
      this.activeTool.set(shape === 'rect' ? 'void_rect' : 'void_poly');
    }
  }

  onDefaultVoidCategoryChange(event: Event): void {
    this.defaultVoidCategory.set((event.target as HTMLSelectElement).value as ObstacleCategory);
  }

  onPopulateOnlyInsideChange(event: Event): void {
    this.populateOnlyInsideZone.set((event.target as HTMLInputElement).checked);
  }

  onSelectedZoneLabelChange(event: Event): void {
    const el = this.selectedElement();
    if (!el || el.kind !== 'zone') return;
    const label = (event.target as HTMLInputElement).value.trim();
    if (label) {
      this.state.updateElement(el.id, { label }, true);
    }
  }

  onSelectedZoneCategoryChange(event: Event): void {
    const el = this.selectedElement();
    if (!el || el.kind !== 'zone' || el.role !== 'void') return;
    const category = (event.target as HTMLSelectElement).value as ObstacleCategory;
    this.state.updateElement(el.id, { category }, true);
  }

  setSelectedZoneColor(color: string): void {
    const el = this.selectedElement();
    if (!el || el.kind !== 'zone' || el.role !== 'formwork') return;
    this.state.updateElement(el.id, { color }, true);
  }

  loadSlab700(): void {
    this.contextMenu.set(null);
    this.confirmClearOpen.set(false);
    this.polyDraftPoints.set([]);
    this.selectedId.set(null);
    this.focusedZoneId.set(null);
    this.activeTool.set('select');
    this.state.loadSlab700Preset(700);
    this.rightTab.set('frentes');
    if (this.isBrowser) {
      requestAnimationFrame(() => this.resetView());
    } else {
      this.resetView();
    }
  }

  clearFocusZone(): void {
    this.focusedZoneId.set(null);
    this.resetView();
  }

  toggleFocusZone(zoneId: string, fit = false): void {
    if (this.activeFocusedZoneId() === zoneId) {
      this.focusedZoneId.set(null);
      if (fit) this.resetView();
      return;
    }
    this.focusedZoneId.set(zoneId);
    if (fit) this.zoomToZone(zoneId);
  }

  zoomToFocusedZone(): void {
    const id = this.activeFocusedZoneId();
    if (id) this.zoomToZone(id);
  }

  zoomToZone(zoneId: string): void {
    const item = this.state.zoneBreakdown().find((z) => z.id === zoneId);
    const svg = this.svgRef()?.nativeElement;
    if (!item || !svg) return;
    const r = svg.getBoundingClientRect();
    const pad = 72;
    const w = Math.max(40, item.bounds.maxX - item.bounds.minX) + pad * 2;
    const h = Math.max(40, item.bounds.maxY - item.bounds.minY) + pad * 2;
    const fit = Math.min((r.width - 24) / w, (r.height - 24) / h, 2.2);
    const nextZoom = Math.max(0.25, Number(fit.toFixed(3)));
    const cx = (item.bounds.minX + item.bounds.maxX) / 2;
    const cy = (item.bounds.minY + item.bounds.maxY) / 2;
    this.zoom.set(nextZoom);
    this.panX.set(Math.round(r.width / 2 - cx * nextZoom));
    this.panY.set(Math.round(r.height / 2 - cy * nextZoom));
  }

  zoneColor(el: ZoneElement): string {
    return el.color ?? '#0F766E';
  }

  zoneFill(el: ZoneElement, isEraseHover: boolean, isFocused: boolean): string {
    if (isEraseHover) return 'rgba(220, 38, 38, 0.22)';
    return this.hexToRgba(this.zoneColor(el), isFocused ? 0.24 : 0.14);
  }

  zoneSummary(zoneId: string) {
    return this.state.zoneBreakdown().find((z) => z.id === zoneId) ?? null;
  }

  zoneFocusOpacity(zoneId: string): number {
    const fid = this.activeFocusedZoneId();
    if (!fid) return 1;
    return fid === zoneId ? 1 : 0.18;
  }

  elementFocusOpacity(el: CanvasElement): number {
    const fz = this.activeFocusedZone();
    if (!fz) return 1;
    const poly = fz.points;
    const ppm = Math.max(1, this.state.plan().pixelsPerMeter);
    if (el.kind === 'tower') {
      const cx = el.x + (el.widthM * ppm) / 2;
      const cy = el.y + (el.heightM * ppm) / 2;
      return pointInPolygon(cx, cy, poly) ? 1 : 0.18;
    }
    if (el.kind === 'prop') {
      return pointInPolygon(el.x, el.y, poly) ? 1 : 0.18;
    }
    if (el.kind === 'beam') {
      const mx = (el.x1 + el.x2) / 2;
      const my = (el.y1 + el.y2) / 2;
      const inside =
        pointInPolygon(mx, my, poly) ||
        pointInPolygon(el.x1, el.y1, poly) ||
        pointInPolygon(el.x2, el.y2, poly);
      return inside ? 1 : 0.16;
    }
    if (el.kind === 'zone' && el.role === 'void') {
      const c = polygonCentroid(el.points);
      return pointInPolygon(c.x, c.y, poly) ? 1 : 0.18;
    }
    return 1;
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return `rgba(15, 118, 110, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
      return `rgba(15, 118, 110, ${alpha})`;
    }
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  onZoneVertexPointerDown(elementId: string, index: number, event: PointerEvent): void {
    if (event.button === 2 || this.activeTool() !== 'select') return;
    event.stopPropagation();
    this.contextMenu.set(null);
    this.draggingVertex = { elementId, index, historyPushed: false };
  }

  isNearFirstPolyVertex(pt: Pt): boolean {
    const pts = this.polyDraftPoints();
    if (pts.length < 3) return false;
    const threshold = 16 / Math.max(0.25, this.zoom());
    return Math.hypot(pt.x - pts[0].x, pt.y - pts[0].y) <= threshold;
  }

  finishPolygonDraft(): void {
    const pts = this.polyDraftPoints();
    const tool = this.activeTool();
    if (pts.length < 3 || (tool !== 'zone_poly' && tool !== 'void_poly')) return;
    const role: 'formwork' | 'void' = tool === 'zone_poly' ? 'formwork' : 'void';
    this.createZoneElement(role, 'polygon', pts);
    this.polyDraftPoints.set([]);
  }

  cancelPolygonDraft(): void {
    this.polyDraftPoints.set([]);
  }

  onSvgDblClick(event: MouseEvent): void {
    const tool = this.activeTool();
    if ((tool === 'zone_poly' || tool === 'void_poly') && this.polyDraftPoints().length >= 3) {
      event.preventDefault();
      // Remove duplicate vertex added by second click of dblclick if very close
      const pts = this.polyDraftPoints();
      if (pts.length >= 4) {
        const a = pts[pts.length - 1];
        const b = pts[pts.length - 2];
        if (Math.hypot(a.x - b.x, a.y - b.y) < 8 / Math.max(0.25, this.zoom())) {
          this.polyDraftPoints.set(pts.slice(0, -1));
        }
      }
      this.finishPolygonDraft();
    }
  }

  private createZoneElement(role: 'formwork' | 'void', shape: 'rect' | 'polygon', points: Pt[]): void {
    const ppm = this.state.plan().pixelsPerMeter || 60;
    const areaM2 = polygonAreaPx(points) / (ppm * ppm);
    if (areaM2 < 0.04) {
      this.state.showToast('El contorno es demasiado pequeño (mínimo 0.04 m²).');
      return;
    }
    const existingCount = this.state
      .plan()
      .elements.filter((e) => e.kind === 'zone' && e.role === role).length;
    const prefix = role === 'formwork' ? 'ZF' : 'VAC';
    const label = `${prefix}-${String(existingCount + 1).padStart(2, '0')}`;
    const el: ZoneElement = {
      id: `${role}_${Date.now()}`,
      kind: 'zone',
      layer: 'zonas',
      role,
      shape,
      category: role === 'formwork' ? 'losa' : this.defaultVoidCategory(),
      label,
      points: points.map((p) => ({ x: p.x, y: p.y })),
    };
    this.state.addElements([el]);
    this.selectedId.set(el.id);
    if (role === 'formwork') {
      this.state.showToast(`Zona "${label}" agregada (${areaM2.toFixed(2)} m²).`);
    } else {
      this.state.showToast(
        `Vacío "${label}" agregado (−${areaM2.toFixed(2)} m²). Usa "Recortar viguetas" si cruza viguetas existentes.`,
      );
    }
  }

  zonePointsAttr(el: ZoneElement): string {
    return pointsToSvgAttr(el.points);
  }

  polyDraftPointsAttr(): string {
    return pointsToSvgAttr(this.polyDraftPoints());
  }

  zoneCentroid(el: ZoneElement): Pt {
    return polygonCentroid(el.points);
  }

  zoneAreaM2(el: ZoneElement): number {
    const ppm = this.state.plan().pixelsPerMeter || 60;
    return polygonAreaPx(el.points) / (ppm * ppm);
  }

  zonePerimeterM(el: ZoneElement): number {
    const ppm = this.state.plan().pixelsPerMeter || 60;
    return polygonPerimeterPx(el.points) / ppm;
  }

  zoneCategoryLabel(el: ZoneElement): string {
    return VOID_CATEGORY_LABELS[el.category] ?? 'Vacío';
  }

  openScaleWizard(step: WizardStep = 1): void {
    this.wizardStep.set(step);
    if (step === 2) {
      this.calibrationDistPx.set(null);
      this.calibrationSegment.set(null);
      this.activeTool.set('calibrate');
    } else if (step === 1) {
      this.activeTool.set('select');
    }
  }

  goToWizardStep(step: WizardStep): void {
    this.openScaleWizard(step);
  }

  closeScaleWizard(): void {
    this.wizardStep.set(0);
    this.calibrationDistPx.set(null);
    this.calibrationSegment.set(null);
    if (this.activeTool() === 'calibrate') {
      this.activeTool.set('select');
    }
  }

  toggleSnapToAxes(): void {
    this.state.updatePlanMeta({ snapToAxes: !this.state.plan().snapToAxes });
    this.snapTarget.set(null);
  }

  toggleAxisLocked(): void {
    this.state.updateAxisGrid((g) => ({ ...g, locked: !g.locked }), false);
  }

  toggleAxisDimensions(): void {
    this.state.updateAxisGrid((g) => ({ ...g, showDimensions: !g.showDimensions }), false);
  }

  onAutoSyncLChange(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.state.updatePlanMeta({ autoSyncSpanL: checked });
    if (checked) {
      this.state.syncAutoSpanToCalculator();
    }
  }

  onCalibrateOrthoChange(event: Event): void {
    this.calibrateOrtho.set((event.target as HTMLInputElement).checked);
  }

  onKeepAnchoredChange(event: Event): void {
    this.keepAnchoredOnScale.set((event.target as HTMLInputElement).checked);
  }

  onAxisRename(dir: 'x' | 'y', id: string, event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.state.renameAxis(dir, id, val);
  }

  onAxisSpacingChange(dir: 'x' | 'y', index: number, event: Event): void {
    const v = parseFloat((event.target as HTMLInputElement).value);
    if (Number.isFinite(v) && v >= 0.1) {
      this.state.setAxisSpacing(dir, index, v);
    }
  }

  onPopulatePresetChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as '2x2' | '2x1' | '1.5x1.5';
    this.populatePreset.set(val);
  }

  onPopulateModeChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as 'empty' | 'replace';
    this.populateMode.set(val);
  }

  populateTowers(): void {
    const preset = this.populatePreset();
    const widthM = preset === '1.5x1.5' ? 1.5 : 2.0;
    const heightM = preset === '2x1' ? 1.0 : preset === '1.5x1.5' ? 1.5 : 2.0;
    this.state.populateTowersOnAxes({
      widthM,
      heightM,
      anchorX: this.defaultAnchorX(),
      anchorY: this.defaultAnchorY(),
      mode: this.populateMode(),
      onlyInsideZone: this.populateOnlyInsideZone() && this.state.formworkZones().length > 0,
    });
  }

  onSelectedTowerSizeChange(dim: 'w' | 'h', event: Event): void {
    const el = this.selectedElement();
    if (!el || el.kind !== 'tower') return;
    const val = parseFloat((event.target as HTMLInputElement).value);
    if (!Number.isFinite(val) || val < 0.4 || val > 8) return;
    const ppm = this.state.plan().pixelsPerMeter;
    const fx = anchorFactor(el.anchorX);
    const fy = anchorFactor(el.anchorY);
    const refX = el.x + fx * (el.widthM * ppm);
    const refY = el.y + fy * (el.heightM * ppm);
    const nextW = dim === 'w' ? val : el.widthM;
    const nextH = dim === 'h' ? val : el.heightM;
    this.state.updateElement(
      el.id,
      {
        widthM: nextW,
        heightM: nextH,
        x: refX - fx * (nextW * ppm),
        y: refY - fy * (nextH * ppm),
      },
      true,
    );
  }

  unlinkSelectedTower(): void {
    const el = this.selectedElement();
    if (!el || el.kind !== 'tower') return;
    this.state.updateElement(el.id, { axisXId: null, axisYId: null }, true);
  }

  onKeyDown(event: KeyboardEvent): void {
    if (this.state.activeView() !== 'editor') return;
    const tag = (event.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (this.polyDraftPoints().length > 0) {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.finishPolygonDraft();
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        this.polyDraftPoints.update((pts) => pts.slice(0, -1));
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        this.polyDraftPoints.set([]);
        return;
      }
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) this.state.redo();
      else this.state.undo();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      this.state.redo();
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && this.selectedId()) {
      event.preventDefault();
      this.deleteSelected();
    } else if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'e') {
      event.preventDefault();
      this.contextMenu.set(null);
      this.polyDraftPoints.set([]);
      this.activeTool.set('eraser');
    } else if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'v') {
      event.preventDefault();
      this.contextMenu.set(null);
      this.polyDraftPoints.set([]);
      this.activeTool.set('select');
    } else if (event.key === 'Escape') {
      this.draftStart.set(null);
      this.draftCurrent.set(null);
      this.polyDraftPoints.set([]);
      this.snapTarget.set(null);
      this.hoveredDeleteId.set(null);
      this.contextMenu.set(null);
      this.confirmClearOpen.set(false);
      this.focusedZoneId.set(null);
      this.activeTool.set('select');
    }
  }

  requestClearDrawing(): void {
    this.contextMenu.set(null);
    if (this.state.plan().elements.length === 0) return;
    this.confirmClearOpen.set(true);
  }

  cancelClearDrawing(): void {
    this.confirmClearOpen.set(false);
  }

  confirmClearDrawing(): void {
    this.state.clearPlanElements();
    this.selectedId.set(null);
    this.hoveredDeleteId.set(null);
    this.contextMenu.set(null);
    this.confirmClearOpen.set(false);
  }

  onElementPointerEnter(id: string): void {
    if (this.activeTool() === 'eraser') {
      this.hoveredDeleteId.set(id);
    }
  }

  onElementPointerLeave(id: string): void {
    if (this.hoveredDeleteId() === id) {
      this.hoveredDeleteId.set(null);
    }
  }

  onCanvasContextMenu(event: MouseEvent): void {
    if (this.contextMenu()) {
      event.preventDefault();
      this.contextMenu.set(null);
    }
  }

  onElementContextMenu(el: CanvasElement, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const wrap = this.canvasWrapRef()?.nativeElement;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const menuW = 196;
    const menuH = 148;
    const rawX = event.clientX - rect.left;
    const rawY = event.clientY - rect.top;
    const x = Math.max(8, Math.min(rawX, rect.width - menuW));
    const y = Math.max(8, Math.min(rawY, rect.height - menuH));
    this.selectedId.set(el.id);
    this.contextMenu.set({ elementId: el.id, x, y });
  }

  contextMenuTitle(el: CanvasElement): string {
    if (el.kind === 'tower') return `${el.label} · ${this.fmt(el.widthM, 1)}×${this.fmt(el.heightM, 1)}m`;
    if (el.kind === 'beam') return `${el.label} · ${this.fmt(this.lineLengthM(el.x1, el.y1, el.x2, el.y2))}m`;
    if (el.kind === 'span') return `${el.label} · ${this.fmt(this.lineLengthM(el.x1, el.y1, el.x2, el.y2))}m`;
    if (el.kind === 'tributary') return `${el.label} · ${this.fmt(this.elementAreaM2(el))}m²`;
    if (el.kind === 'zone') {
      const sign = el.role === 'void' ? '−' : '';
      return `${el.label} · ${sign}${this.fmt(this.zoneAreaM2(el))}m²`;
    }
    return `${el.label} · Puntal`;
  }

  contextClipBeamsInVoid(voidId: string): void {
    this.state.clipBeamsAroundVoids(voidId);
    this.contextMenu.set(null);
  }

  contextSyncAllAreas(): void {
    this.state.syncAreasFromPlan();
    this.contextMenu.set(null);
  }

  contextRotateTower(id: string): void {
    this.state.rotateTower90(id);
    this.contextMenu.set(null);
  }

  contextUnlinkTower(id: string): void {
    this.state.updateElement(id, { axisXId: null, axisYId: null }, true);
    this.contextMenu.set(null);
  }

  contextSyncSpan(el: SpanMeasureElement): void {
    this.syncSpanToCalc(el);
    this.contextMenu.set(null);
  }

  contextSyncArea(el: TributaryAreaElement): void {
    this.syncAreaToCalc(el);
    this.contextMenu.set(null);
  }

  contextDeleteElement(el: CanvasElement): void {
    this.state.deleteElement(el.id);
    if (this.selectedId() === el.id) this.selectedId.set(null);
    if (this.hoveredDeleteId() === el.id) this.hoveredDeleteId.set(null);
    this.contextMenu.set(null);
    this.state.showToast(`"${el.label}" eliminado (Ctrl+Z para deshacer).`);
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.isBrowser) return;
    this.pdfError.set(null);

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      try {
        this.loadingPdf.set(true);
        const buf = await file.arrayBuffer();
        await this.openPdfSource({ data: new Uint8Array(buf) }, file.name, 1);
        this.state.updatePlanMeta({ isCalibrated: false });
        this.openScaleWizard(1);
        this.state.showToast(`PDF "${file.name}" cargado. Sigue el asistente para escalar.`);
      } catch (err) {
        this.pdfError.set('No se pudo renderizar el archivo PDF. Verifica que no esté protegido.');
        console.error(err);
      } finally {
        this.loadingPdf.set(false);
      }
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const img = new Image();
        img.onload = () => {
          const maxW = 1400;
          const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
          this.pdfTotalPages.set(0);
          this.loadedPdfDoc = null;
          this.state.updatePlanMeta({
            backgroundDataUrl: dataUrl,
            backgroundName: file.name,
            bgWidth: Math.round(img.naturalWidth * scale),
            bgHeight: Math.round(img.naturalHeight * scale),
            isCalibrated: false,
          });
          this.resetView();
          this.openScaleWizard(1);
          this.state.showToast(`Plano "${file.name}" cargado. Sigue el asistente para escalar.`);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    }
    input.value = '';
  }

  async loadReferencePdf(page = 8): Promise<void> {
    if (!this.isBrowser) return;
    this.pdfError.set(null);
    this.loadingPdf.set(true);
    try {
      await this.openPdfSource(REFERENCE_PDF_URL, 'Calculo_de_cargas_Formaleteria_2026-2.pdf', page);
      this.state.updatePlanMeta({ isCalibrated: false });
      this.openScaleWizard(1);
      this.state.showToast(`Plano de referencia cargado (Pág. ${page}). Calibra sobre una cota (ej. 5.27 m).`);
    } catch (err) {
      this.pdfError.set('No se pudo cargar el PDF de referencia local.');
      console.error(err);
    } finally {
      this.loadingPdf.set(false);
    }
  }

  private async openPdfSource(source: string | { data: Uint8Array }, name: string, pageNum: number): Promise<void> {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = '/assets/pdfjs/pdf.worker.min.mjs';
    const task = pdfjs.getDocument(typeof source === 'string' ? { url: source } : source);
    const pdf = await task.promise;
    this.loadedPdfDoc = pdf;
    this.loadedPdfName = name;
    this.pdfTotalPages.set(pdf.numPages);
    const safePage = Math.min(Math.max(1, pageNum), pdf.numPages);
    await this.renderPdfPage(safePage);
  }

  async changePdfPage(pageNum: number): Promise<void> {
    if (!this.loadedPdfDoc || pageNum < 1 || pageNum > this.pdfTotalPages()) return;
    this.loadingPdf.set(true);
    try {
      await this.renderPdfPage(pageNum);
    } finally {
      this.loadingPdf.set(false);
    }
  }

  private async renderPdfPage(pageNum: number): Promise<void> {
    const pdf = this.loadedPdfDoc as { getPage: (n: number) => Promise<unknown> };
    const page = (await pdf.getPage(pageNum)) as {
      getViewport: (o: { scale: number }) => { width: number; height: number };
      render: (o: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number }; canvas: HTMLCanvasElement }) => { promise: Promise<void> };
    };
    const baseVp = page.getViewport({ scale: 1 });
    const targetScale = Math.min(2.0, 1280 / baseVp.width);
    const vp = page.getViewport({ scale: targetScale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    const dataUrl = canvas.toDataURL('image/png');
    this.pdfCurrentPage.set(pageNum);
    this.state.updatePlanMeta({
      backgroundDataUrl: dataUrl,
      backgroundName: `${this.loadedPdfName} (Pág. ${pageNum})`,
      bgWidth: canvas.width,
      bgHeight: canvas.height,
    });
    this.resetView();
  }

  private toWorld(clientX: number, clientY: number): Pt {
    const svg = this.svgRef()?.nativeElement;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.panX()) / this.zoom(),
      y: (clientY - rect.top - this.panY()) / this.zoom(),
    };
  }

  private findNearestIntersection(pt: Pt): AxisIntersection | null {
    const p = this.state.plan();
    if (!p.snapToAxes || !p.layersVisible.ejes || !p.axisGrid.enabled) return null;
    const thresholdWorld = 22 / Math.max(0.25, this.zoom());
    let best: AxisIntersection | null = null;
    let bestDist = thresholdWorld;
    for (const inter of this.state.axisIntersections()) {
      const d = Math.hypot(inter.x - pt.x, inter.y - pt.y);
      if (d <= bestDist) {
        bestDist = d;
        best = inter;
      }
    }
    return best;
  }

  private snapOrtho(start: Pt, curr: Pt, forceOrtho: boolean): Pt {
    if (!forceOrtho) return curr;
    const dx = Math.abs(curr.x - start.x);
    const dy = Math.abs(curr.y - start.y);
    return dx >= dy ? { x: curr.x, y: start.y } : { x: start.x, y: curr.y };
  }

  onPaletteDragStart(tool: EditorTool, event: DragEvent): void {
    event.dataTransfer?.setData('text/plain', tool);
  }

  onCanvasDragOver(event: DragEvent): void {
    event.preventDefault();
    const world = this.toWorld(event.clientX, event.clientY);
    this.hoverWorld.set(world);
    this.snapTarget.set(this.findNearestIntersection(world));
  }

  onCanvasDrop(event: DragEvent): void {
    event.preventDefault();
    const tool = event.dataTransfer?.getData('text/plain') as EditorTool;
    if (!tool) return;
    const pt = this.toWorld(event.clientX, event.clientY);
    this.placePresetAt(tool, pt);
    this.snapTarget.set(null);
  }

  onCanvasPointerLeave(): void {
    this.hoverWorld.set(null);
    if (!this.draggingElId) this.snapTarget.set(null);
  }

  private placePresetAt(tool: EditorTool, rawPt: Pt): void {
    const ppm = this.state.plan().pixelsPerMeter;
    const snap = this.findNearestIntersection(rawPt);
    const pt = snap ? { x: snap.x, y: snap.y } : rawPt;
    const existingTowers = this.state.plan().elements.filter((e) => e.kind === 'tower').length;
    const count = this.state.plan().elements.length + 1;
    const id = `${tool}_${Date.now()}`;

    if (tool === 'tower_2x2' || tool === 'tower_2x1' || tool === 'tower_15x15') {
      const wM = tool === 'tower_15x15' ? 1.5 : 2.0;
      const hM = tool === 'tower_2x1' ? 1.0 : tool === 'tower_15x15' ? 1.5 : 2.0;
      const ax = this.defaultAnchorX();
      const ay = this.defaultAnchorY();
      const tx = pt.x - anchorFactor(ax) * (wM * ppm);
      const ty = pt.y - anchorFactor(ay) * (hM * ppm);
      const hitVoid = this.state.doesTowerOverlapAnyVoid(tx, ty, wM, hM, 0);
      if (hitVoid) {
        this.state.showToast(`No se puede colocar torre: invade vacío "${hitVoid.label}".`);
        return;
      }
      const el: TowerElement = {
        id,
        kind: 'tower',
        layer: 'torres',
        label: `T-${String(existingTowers + 1).padStart(2, '0')}`,
        x: tx,
        y: ty,
        widthM: wM,
        heightM: hM,
        rotation: 0,
        anchorX: ax,
        anchorY: ay,
        axisXId: snap?.axisXId ?? null,
        axisYId: snap?.axisYId ?? null,
      };
      this.state.addElements([el]);
      this.selectedId.set(id);
    } else if (tool === 'prop') {
      const hitVoid = this.state.isPointInAnyVoid(pt.x, pt.y);
      if (hitVoid) {
        this.state.showToast(`No se puede colocar puntal dentro del vacío "${hitVoid.label}".`);
        return;
      }
      const el: PropElement = {
        id,
        kind: 'prop',
        layer: 'torres',
        label: `P-${count}`,
        x: pt.x,
        y: pt.y,
        axisXId: snap?.axisXId ?? null,
        axisYId: snap?.axisYId ?? null,
      };
      this.state.addElements([el]);
      this.selectedId.set(id);
    }
  }

  onAxisPointerDown(dir: 'x' | 'y', id: string, event: PointerEvent): void {
    if (this.activeTool() !== 'select' || this.state.plan().axisGrid.locked) return;
    event.stopPropagation();
    this.draggingAxis = { dir, id, historyPushed: false };
  }

  onElementPointerDown(el: CanvasElement, event: PointerEvent): void {
    if (event.button === 2) return;
    this.contextMenu.set(null);
    if (this.activeTool() === 'eraser') {
      event.stopPropagation();
      this.state.deleteElement(el.id);
      if (this.selectedId() === el.id) this.selectedId.set(null);
      if (this.hoveredDeleteId() === el.id) this.hoveredDeleteId.set(null);
      this.state.showToast(`"${el.label}" eliminado (Ctrl+Z para deshacer).`);
      return;
    }
    if (this.activeTool() !== 'select') return;
    event.stopPropagation();
    this.selectedId.set(el.id);
    this.draggingElId = el.id;
    this.dragLastWorld = this.toWorld(event.clientX, event.clientY);
    this.dragHistoryPushed = false;
  }

  onSvgPointerDown(event: PointerEvent): void {
    this.contextMenu.set(null);
    if (event.button === 2) return;
    const tool = this.activeTool();
    if (tool === 'pan' || event.button === 1) {
      this.isPanning = true;
      this.panOrigin = { x: this.panX(), y: this.panY(), startX: event.clientX, startY: event.clientY };
      return;
    }
    if (tool === 'eraser') {
      return;
    }
    const world = this.toWorld(event.clientX, event.clientY);

    if (tool === 'set_origin') {
      this.state.setAxisOrigin(world.x, world.y);
      this.activeTool.set('select');
      return;
    }
    if (tool === 'add_axis_x') {
      const g = this.state.plan().axisGrid;
      const ppm = this.state.plan().pixelsPerMeter || 60;
      this.state.addAxis('x', 4, (world.x - g.originX) / ppm);
      this.activeTool.set('select');
      return;
    }
    if (tool === 'add_axis_y') {
      const g = this.state.plan().axisGrid;
      const ppm = this.state.plan().pixelsPerMeter || 60;
      this.state.addAxis('y', 4, (world.y - g.originY) / ppm);
      this.activeTool.set('select');
      return;
    }
    if (tool === 'select') {
      this.selectedId.set(null);
      return;
    }
    if (tool === 'tower_2x2' || tool === 'tower_2x1' || tool === 'tower_15x15' || tool === 'prop') {
      this.placePresetAt(tool, world);
      return;
    }
    if (tool === 'zone_poly' || tool === 'void_poly') {
      const snap = this.findNearestIntersection(world);
      const pt = snap ? { x: snap.x, y: snap.y } : world;
      if (this.isNearFirstPolyVertex(pt)) {
        this.finishPolygonDraft();
        return;
      }
      this.polyDraftPoints.update((pts) => [...pts, pt]);
      return;
    }
    const startPt =
      tool === 'primary' || tool === 'secondary' || tool === 'zone_rect' || tool === 'void_rect'
        ? (this.findNearestIntersection(world) ?? world)
        : world;
    this.draftStart.set({ x: startPt.x, y: startPt.y });
    this.draftCurrent.set({ x: startPt.x, y: startPt.y });
  }

  onSvgPointerMove(event: PointerEvent): void {
    if (this.isPanning) {
      this.panX.set(this.panOrigin.x + (event.clientX - this.panOrigin.startX));
      this.panY.set(this.panOrigin.y + (event.clientY - this.panOrigin.startY));
      return;
    }
    const curr = this.toWorld(event.clientX, event.clientY);
    this.hoverWorld.set(curr);

    if (this.draggingAxis) {
      if (!this.draggingAxis.historyPushed) {
        this.state.pushHistory();
        this.draggingAxis.historyPushed = true;
      }
      const pos = this.draggingAxis.dir === 'x' ? curr.x : curr.y;
      this.state.moveAxisPx(this.draggingAxis.dir, this.draggingAxis.id, pos, false);
      return;
    }

    if (this.draggingVertex) {
      if (!this.draggingVertex.historyPushed) {
        this.state.pushHistory();
        this.draggingVertex.historyPushed = true;
      }
      const el = this.state.plan().elements.find((e) => e.id === this.draggingVertex!.elementId);
      if (el && el.kind === 'zone') {
        const snap = event.altKey ? null : this.findNearestIntersection(curr);
        this.snapTarget.set(snap);
        const nextPt = snap ? { x: snap.x, y: snap.y } : curr;
        const nextPts = el.points.map((p, idx) =>
          idx === this.draggingVertex!.index ? { x: nextPt.x, y: nextPt.y } : p,
        );
        this.state.updateElement(el.id, { points: nextPts });
      }
      return;
    }

    if (this.draggingElId && this.dragLastWorld) {
      const dx = curr.x - this.dragLastWorld.x;
      const dy = curr.y - this.dragLastWorld.y;
      if (Math.hypot(dx, dy) < 0.5) return;
      if (!this.dragHistoryPushed) {
        this.state.pushHistory();
        this.dragHistoryPushed = true;
      }
      const el = this.state.plan().elements.find((e) => e.id === this.draggingElId);
      if (el) {
        if (el.kind === 'tower') {
          const ppm = this.state.plan().pixelsPerMeter;
          const wPx = el.widthM * ppm;
          const hPx = el.heightM * ppm;
          const fx = anchorFactor(el.anchorX);
          const fy = anchorFactor(el.anchorY);
          const candidateSnap = event.altKey ? null : this.findNearestIntersection(curr);
          if (candidateSnap) {
            this.snapTarget.set(candidateSnap);
            this.state.updateElement(el.id, {
              x: candidateSnap.x - fx * wPx,
              y: candidateSnap.y - fy * hPx,
              axisXId: candidateSnap.axisXId,
              axisYId: candidateSnap.axisYId,
            });
          } else {
            this.snapTarget.set(null);
            this.state.updateElement(el.id, {
              x: el.x + dx,
              y: el.y + dy,
              axisXId: null,
              axisYId: null,
            });
          }
        } else if (el.kind === 'prop') {
          const candidateSnap = event.altKey ? null : this.findNearestIntersection(curr);
          if (candidateSnap) {
            this.snapTarget.set(candidateSnap);
            this.state.updateElement(el.id, {
              x: candidateSnap.x,
              y: candidateSnap.y,
              axisXId: candidateSnap.axisXId,
              axisYId: candidateSnap.axisYId,
            });
          } else {
            this.snapTarget.set(null);
            this.state.updateElement(el.id, {
              x: el.x + dx,
              y: el.y + dy,
              axisXId: null,
              axisYId: null,
            });
          }
        } else if (el.kind === 'tributary') {
          this.state.updateElement(el.id, { x: el.x + dx, y: el.y + dy });
        } else if (el.kind === 'zone') {
          const moved = el.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
          this.state.updateElement(el.id, { points: moved });
        } else {
          this.state.updateElement(el.id, { x1: el.x1 + dx, y1: el.y1 + dy, x2: el.x2 + dx, y2: el.y2 + dy });
        }
      }
      this.dragLastWorld = curr;
      return;
    }

    const tool = this.activeTool();
    if (
      tool === 'tower_2x2' ||
      tool === 'tower_2x1' ||
      tool === 'tower_15x15' ||
      tool === 'prop' ||
      tool === 'primary' ||
      tool === 'secondary' ||
      tool === 'zone_rect' ||
      tool === 'zone_poly' ||
      tool === 'void_rect' ||
      tool === 'void_poly'
    ) {
      this.snapTarget.set(this.findNearestIntersection(curr));
    } else {
      this.snapTarget.set(null);
    }

    const start = this.draftStart();
    if (start) {
      const useOrtho =
        tool === 'calibrate'
          ? (this.calibrateOrtho() ? !event.shiftKey : event.shiftKey)
          : event.shiftKey && (tool === 'primary' || tool === 'secondary' || tool === 'measure_span');
      const useSnap =
        (tool === 'primary' || tool === 'secondary' || tool === 'zone_rect' || tool === 'void_rect') &&
        this.snapTarget();
      const targetPt = useSnap
        ? { x: this.snapTarget()!.x, y: this.snapTarget()!.y }
        : curr;
      this.draftCurrent.set(this.snapOrtho(start, targetPt, useOrtho));
    }
  }

  onSvgPointerUp(event: PointerEvent): void {
    if (this.isPanning) {
      this.isPanning = false;
      return;
    }
    if (this.draggingAxis) {
      this.draggingAxis = null;
      return;
    }
    if (this.draggingVertex) {
      this.draggingVertex = null;
      this.snapTarget.set(null);
      return;
    }
    if (this.draggingElId) {
      this.draggingElId = null;
      this.dragLastWorld = null;
      this.snapTarget.set(null);
      return;
    }
    const start = this.draftStart();
    const end = this.draftCurrent();
    this.draftStart.set(null);
    this.draftCurrent.set(null);
    if (!start || !end) return;
    const dist = Math.hypot(end.x - start.x, end.y - start.y);
    if (dist < 6) return;

    const tool = this.activeTool();
    const count = this.state.plan().elements.length + 1;

    if (tool === 'calibrate') {
      this.calibrationDistPx.set(dist);
      this.calibrationSegment.set({ x1: start.x, y1: start.y, x2: end.x, y2: end.y });
      this.wizardStep.set(3);
      this.activeTool.set('select');
      return;
    }

    if (tool === 'primary' || tool === 'secondary') {
      const finalEnd = this.snapOrtho(start, end, event.shiftKey);
      const beam: BeamElement = {
        id: `${tool}_${Date.now()}`,
        kind: 'beam',
        layer: tool === 'primary' ? 'primarias' : 'secundarias',
        label: tool === 'primary' ? `VP-${count}` : `VS-${count}`,
        x1: start.x,
        y1: start.y,
        x2: finalEnd.x,
        y2: finalEnd.y,
      };
      this.state.addElements([beam]);
      this.selectedId.set(beam.id);
    } else if (tool === 'measure_span') {
      const span: SpanMeasureElement = {
        id: `span_${Date.now()}`,
        kind: 'span',
        layer: 'mediciones',
        label: `L-${count}`,
        x1: start.x,
        y1: start.y,
        x2: end.x,
        y2: end.y,
      };
      this.state.addElements([span]);
      this.selectedId.set(span.id);
    } else if (tool === 'tributary_area') {
      const area: TributaryAreaElement = {
        id: `trib_${Date.now()}`,
        kind: 'tributary',
        layer: 'mediciones',
        label: `Aaf-${count}`,
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        widthPx: Math.abs(end.x - start.x),
        heightPx: Math.abs(end.y - start.y),
      };
      this.state.addElements([area]);
      this.selectedId.set(area.id);
    } else if (tool === 'zone_rect' || tool === 'void_rect') {
      const pts = rectToPolygon(start.x, start.y, end.x, end.y);
      this.createZoneElement(tool === 'zone_rect' ? 'formwork' : 'void', 'rect', pts);
    } else if (tool === 'secondary_array') {
      const minX = Math.min(start.x, end.x);
      const maxX = Math.max(start.x, end.x);
      const minY = Math.min(start.y, end.y);
      const maxY = Math.max(start.y, end.y);
      const ppm = this.state.plan().pixelsPerMeter || 60;
      const svM = Math.max(0.15, this.state.inputs().sv || 0.4);
      const stepPx = svM * ppm;
      const voidPolys = this.state.voidZones().map((v) => v.points);
      const minLenPx = Math.max(4, 0.15 * ppm);
      const batch: BeamElement[] = [];
      let rawCount = 0;
      let clippedLines = 0;
      let idx = 1;
      const stamp = Date.now();

      const emitLine = (x1: number, y1: number, x2: number, y2: number): void => {
        rawCount++;
        const segs =
          voidPolys.length > 0
            ? clipSegmentOutsidePolygons(x1, y1, x2, y2, voidPolys, minLenPx)
            : [{ x1, y1, x2, y2 }];
        if (
          voidPolys.length > 0 &&
          (segs.length !== 1 ||
            Math.hypot(segs[0].x1 - x1, segs[0].y1 - y1) > 0.5 ||
            Math.hypot(segs[0].x2 - x2, segs[0].y2 - y2) > 0.5)
        ) {
          clippedLines++;
        }
        for (const s of segs) {
          if (batch.length >= 160) break;
          batch.push({
            id: `vsa_${stamp}_${idx}`,
            kind: 'beam',
            layer: 'secundarias',
            label: `VS-${count + idx}`,
            x1: s.x1,
            y1: s.y1,
            x2: s.x2,
            y2: s.y2,
          });
          idx++;
        }
      };

      if (this.arrayOrientation() === 'vertical') {
        for (let x = minX; x <= maxX + 0.5 && rawCount < 80 && batch.length < 160; x += stepPx) {
          emitLine(x, minY, x, maxY);
        }
      } else {
        for (let y = minY; y <= maxY + 0.5 && rawCount < 80 && batch.length < 160; y += stepPx) {
          emitLine(minX, y, maxX, y);
        }
      }
      if (batch.length > 0) {
        this.state.addElements(batch);
        const clipMsg =
          clippedLines > 0
            ? ` (${clippedLines} recortada${clippedLines === 1 ? '' : 's'} alrededor de vacíos)`
            : '';
        this.state.showToast(
          `${batch.length} viguetas secundarias generadas a Sv = ${svM.toFixed(2)} m${clipMsg}.`,
        );
      } else if (rawCount > 0) {
        this.state.showToast('Todas las viguetas quedaron dentro de un vacío u obstáculo.');
      }
    }
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.contextMenu.set(null);
    const factor = event.deltaY < 0 ? 1.1 : 0.9;
    this.zoomBy(factor);
  }

  zoomBy(factor: number): void {
    this.zoom.update((z) => Math.min(4, Math.max(0.2, Number((z * factor).toFixed(3)))));
  }

  resetView(): void {
    const svg = this.svgRef()?.nativeElement;
    if (!svg) {
      this.zoom.set(0.75);
      this.panX.set(44);
      this.panY.set(40);
      return;
    }
    const r = svg.getBoundingClientRect();
    const bw = (this.state.plan().bgWidth || 1120) + 120;
    const bh = (this.state.plan().bgHeight || 720) + 120;
    const fit = Math.min((r.width - 28) / bw, (r.height - 28) / bh, 1.35);
    const nextZoom = Math.max(0.2, Number(fit.toFixed(3)));
    this.zoom.set(nextZoom);
    this.panX.set(Math.round((r.width - (this.state.plan().bgWidth || 1120) * nextZoom) / 2));
    this.panY.set(Math.round((r.height - (this.state.plan().bgHeight || 720) * nextZoom) / 2));
  }

  onCalibrationInput(event: Event): void {
    const v = parseFloat((event.target as HTMLInputElement).value);
    if (Number.isFinite(v) && v > 0) this.calibrationMeters.set(v);
  }

  confirmCalibration(): void {
    const px = this.calibrationDistPx();
    const m = this.calibrationMeters();
    if (!px || m <= 0) return;
    const newPpm = px / m;
    this.state.applyCalibration(newPpm, this.keepAnchoredOnScale());
    this.wizardStep.set(0);
    this.calibrationDistPx.set(null);
    this.calibrationSegment.set(null);
    this.activeTool.set('select');
    this.state.showToast(`Escala calibrada: ${newPpm.toFixed(1)} px/m. Ya puedes alinear ejes y torres.`);
  }

  onOpacityChange(event: Event): void {
    const v = parseFloat((event.target as HTMLInputElement).value);
    if (Number.isFinite(v)) this.state.updatePlanMeta({ bgOpacity: v });
  }

  onInvertChange(event: Event): void {
    this.state.updatePlanMeta({ bgInvert: (event.target as HTMLInputElement).checked });
  }

  deleteSelected(): void {
    const id = this.selectedId();
    if (!id) return;
    this.state.deleteElement(id);
    this.selectedId.set(null);
  }

  rotateSelectedTower(): void {
    const el = this.selectedElement();
    if (!el || el.kind !== 'tower') return;
    this.state.rotateTower90(el.id);
  }

  syncSpanToCalc(el: SpanMeasureElement): void {
    const len = Number(this.lineLengthM(el.x1, el.y1, el.x2, el.y2).toFixed(2));
    this.state.patchInputs({ lVigueta: len });
    this.state.showToast(`Luz L = ${len.toFixed(2)} m enviada a la calculadora.`);
  }

  syncAreaToCalc(el: TributaryAreaElement): void {
    const area = Number(this.elementAreaM2(el).toFixed(2));
    this.state.patchInputs({ aAfC: area });
    this.state.showToast(`Área aferente A_afc = ${area.toFixed(2)} m² enviada a la calculadora.`);
  }

  exportSvg(): void {
    const svg = this.svgRef()?.nativeElement;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    this.triggerDownload(blob, 'plano_formaleta.svg');
    this.state.showToast('Plano exportado como SVG.');
  }

  exportPng(): void {
    const svg = this.svgRef()?.nativeElement;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = svg.clientWidth * 2 || 1600;
      c.height = svg.clientHeight * 2 || 1000;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((png) => {
          if (png) this.triggerDownload(png, 'plano_formaleta.png');
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
      this.state.showToast('Plano exportado como PNG.');
    };
    img.src = url;
  }

  exportJson(): void {
    const payload = {
      inputs: this.state.inputs(),
      results: this.state.results(),
      bom: this.state.planBom(),
      autoClearSpans: this.state.autoClearSpans(),
      plan: { ...this.state.plan(), backgroundDataUrl: null },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    this.triggerDownload(blob, 'proyecto_formalosa.json');
    this.state.showToast('Proyecto exportado en JSON.');
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  lineLengthPx(x1: number, y1: number, x2: number, y2: number): number {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  lineLengthM(x1: number, y1: number, x2: number, y2: number): number {
    const ppm = this.state.plan().pixelsPerMeter || 60;
    return Math.hypot(x2 - x1, y2 - y1) / ppm;
  }

  elementAreaM2(el: TributaryAreaElement): number {
    const ppm = this.state.plan().pixelsPerMeter || 60;
    return (Math.abs(el.widthPx) / ppm) * (Math.abs(el.heightPx) / ppm);
  }

  fmt(n: number, d = 2): string {
    return Number.isFinite(n) ? n.toFixed(d) : '0.00';
  }
}
