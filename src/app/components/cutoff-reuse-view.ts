import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { CutoffPlacement, MotherSheetPlan, ZonePoint } from '../models/formwork';
import { pointsToSvgAttr, polygonBounds } from '../utils/geometry';
import { FormworkState } from '../services/formwork-state';
import { InfoTip } from './info-tip';

type ReuseFilterMode = 'all' | 'shared';

@Component({
  selector: 'app-cutoff-reuse-view',
  imports: [MatIconModule, InfoTip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      <!-- Encabezado de página (solo lectura) -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div class="space-y-1">
          <h1 class="text-lg font-bold tracking-tight text-[#0F172A] flex items-center gap-1.5">
            <span>Mapa de Reutilización de Recortes</span>
            <app-info-tip key="cutoff_packing" />
          </h1>
          <p class="text-xs text-slate-500">
            Vista de referencia (solo lectura) · {{ plan().formatLabel }} · Corte de sierra (kerf) {{ plan().kerfMm }} mm · Rotación 0°/90° automática
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            (click)="goToEditor()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">edit_note</mat-icon>
            Ajustar tendido en Plano
          </button>
          <button
            type="button"
            (click)="state.exportCutoffReuseCsv()"
            [disabled]="plan().totalCutPieces === 0"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg whitespace-nowrap disabled:opacity-40 cursor-pointer"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">download</mat-icon>
            Exportar CSV de cortes
          </button>
        </div>
      </div>

      @if (state.formworkZones().length === 0) {
        <div class="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center space-y-4">
          <div class="mx-auto w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500">
            <mat-icon>content_cut</mat-icon>
          </div>
          <div class="space-y-1 max-w-md mx-auto">
            <h2 class="text-sm font-semibold text-[#0F172A]">Aún no hay frentes de formaleta en el plano</h2>
            <p class="text-xs text-slate-500 leading-relaxed">
              Dibuja una o más zonas en el Plano Vectorial o carga el esquema de tu losa de 700 m² dividida en 4 frentes para calcular dónde se reutiliza cada pedazo cortado.
            </p>
          </div>
          <div class="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              (click)="loadSlab700Here()"
              class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap cursor-pointer"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">view_column</mat-icon>
              Cargar Losa 700 m² (4 Frentes)
            </button>
            <button
              type="button"
              (click)="goToEditor()"
              class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg whitespace-nowrap cursor-pointer"
            >
              Ir al Plano Vectorial
            </button>
          </div>
        </div>
      } @else if (plan().totalCutPieces === 0) {
        <div class="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center space-y-2">
          <h2 class="text-sm font-semibold text-emerald-700">Modulación sin recortes</h2>
          <p class="text-xs text-slate-500">
            Todas las láminas del tendido actual entran completas ({{ state.planBom().fullSheetCount }} enteras, 0 cortadas). No hay sobrantes por reubicar.
          </p>
        </div>
      } @else {
        <!-- 4 KPIs de aprovechamiento -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-1">
            <p class="text-xs text-slate-500">Piezas cortadas totales</p>
            <p class="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">{{ plan().totalCutPieces }} <span class="text-xs font-normal text-slate-400">pzas</span></p>
            <p class="text-[11px] text-slate-500 font-mono tabular-nums">
              {{ plan().reusedPieceCount }} salen de sobrantes · {{ state.planBom().fullSheetCount }} enteras aparte
            </p>
          </div>
          <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-1">
            <p class="text-xs text-slate-500">Láminas madre necesarias</p>
            <p class="text-2xl font-bold font-mono tabular-nums text-[#2563EB]">{{ plan().motherSheetCount }} <span class="text-xs font-normal text-slate-400">und</span></p>
            <p class="text-[11px] text-slate-500 font-mono tabular-nums">
              {{ plan().sharedMotherCount }} compartidas (≥2 piezas) · {{ plan().motherSheetCount - plan().sharedMotherCount }} simples
            </p>
          </div>
          <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-1">
            <p class="text-xs text-slate-500">Láminas ahorradas por reuso</p>
            <p class="text-2xl font-bold font-mono tabular-nums text-emerald-700">{{ plan().sheetsSaved }} <span class="text-xs font-normal text-slate-400">und</span></p>
            <p class="text-[11px] text-slate-500 font-mono tabular-nums">
              vs. cortar 1 lámina nueva por cada remate
            </p>
          </div>
          <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-1">
            <p class="text-xs text-slate-500">Aprovechamiento en recortes</p>
            <p class="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">{{ fmt(plan().avgUtilizationPct, 1) }}%</p>
            <p class="text-[11px] text-slate-500 font-mono tabular-nums">
              Útil {{ fmt(plan().totalUsedAreaM2, 1) }} m² · Desecho {{ fmt(plan().totalWasteAreaM2, 1) }} m²
            </p>
          </div>
        </div>

        <!-- Barra de filtros y selección sincronizada -->
        <div class="bg-white border border-[#E2E8F0] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 no-print">
          <div class="flex flex-wrap items-center gap-2">
            <div class="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                (click)="filterMode.set('all')"
                class="px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer"
                [class.bg-white]="filterMode() === 'all'"
                [class.text-[#0F172A]]="filterMode() === 'all'"
                [class.text-slate-600]="filterMode() !== 'all'"
              >
                Todas ({{ plan().motherSheetCount }})
              </button>
              <button
                type="button"
                (click)="filterMode.set('shared')"
                class="px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer"
                [class.bg-white]="filterMode() === 'shared'"
                [class.text-[#0F172A]]="filterMode() === 'shared'"
                [class.text-slate-600]="filterMode() !== 'shared'"
              >
                Solo reutilizadas ({{ plan().sharedMotherCount }})
              </button>
            </div>

            <select
              [value]="filterZoneId()"
              (change)="onFilterZoneChange($event)"
              aria-label="Filtrar por frente"
              class="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-[#0F172A]"
            >
              <option value="all">Todos los frentes</option>
              @for (z of state.zoneBreakdown(); track z.id) {
                <option [value]="z.id">{{ z.label }}</option>
              }
            </select>
          </div>

          <div class="flex items-center gap-2 text-xs text-slate-500">
            @if (selectedMotherCode(); as code) {
              <span>Resaltando <strong class="font-mono text-[#0F172A]">{{ code }}</strong></span>
              <button
                type="button"
                (click)="selectedMotherCode.set(null)"
                class="px-2 py-1 text-[11px] font-medium text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap cursor-pointer"
              >
                Ver todas
              </button>
            } @else {
              <span>Haz clic o pasa el mouse sobre cualquier lámina madre para ubicar sus pares en el plano.</span>
            }
          </div>
        </div>

        <!-- 1. MINI-PLANO INTERACTIVO DE REFERENCIA (SOLO LECTURA) -->
        <section class="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <h2 class="font-semibold text-[#0F172A]">1. Ubicación en planta de recortes y sobrantes</h2>
            <div class="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-xs bg-slate-200 border border-slate-300 inline-block"></span>
                Enteras (referencia)
              </span>
              <span aria-hidden="true">·</span>
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-xs bg-[#2563EB] inline-block"></span>
                Mismo color = misma lámina madre
              </span>
              <span aria-hidden="true">·</span>
              <span>Línea punteada = origen → reuso</span>
            </div>
          </div>

          <div class="p-3 bg-slate-50/40">
            <svg
              [attr.viewBox]="planViewBox()"
              class="w-full h-[320px] sm:h-[380px] block bg-white border border-slate-200 rounded-lg"
              role="img"
              aria-label="Plano de referencia con ubicación de recortes reutilizados"
            >
              @if (state.plan().backgroundDataUrl; as bgUrl) {
                <image
                  [attr.href]="bgUrl"
                  x="0"
                  y="0"
                  [attr.width]="state.plan().bgWidth"
                  [attr.height]="state.plan().bgHeight"
                  opacity="0.22"
                  preserveAspectRatio="none"
                />
              }

              <!-- Contornos de frentes y máscaras exactas -->
              @for (zl of state.sheetLayoutByZone(); track zl.zoneId) {
                @let maskId = 'reuseMask_' + zl.zoneId;
                <mask [attr.id]="maskId" maskUnits="userSpaceOnUse" x="-4000" y="-4000" width="12000" height="12000">
                  <polygon [attr.points]="ptsAttr(zl.points)" fill="#FFFFFF" />
                  @for (vz of state.voidZones(); track vz.id) {
                    <polygon [attr.points]="ptsAttr(vz.points)" fill="#000000" />
                  }
                </mask>

                <polygon
                  [attr.points]="ptsAttr(zl.points)"
                  fill="rgba(241, 245, 249, 0.55)"
                  [attr.stroke]="zl.color"
                  stroke-width="1.6"
                  stroke-dasharray="5 3"
                />

                <g [attr.mask]="'url(#' + maskId + ')'">
                  @for (cell of zl.cells; track cell.key) {
                    @if (cell.status === 'full') {
                      <rect
                        [attr.x]="cell.x"
                        [attr.y]="cell.y"
                        [attr.width]="cell.w"
                        [attr.height]="cell.h"
                        fill="rgba(226, 232, 240, 0.35)"
                        stroke="#CBD5E1"
                        stroke-width="0.6"
                      />
                    } @else {
                      @let pl = placementFor(zl.zoneId, cell.key);
                      @if (pl) {
                        @let isHi = isMotherHighlighted(pl.motherCode);
                        <rect
                          [attr.x]="cell.x"
                          [attr.y]="cell.y"
                          [attr.width]="cell.w"
                          [attr.height]="cell.h"
                          [attr.fill]="pl.motherColor"
                          [attr.fill-opacity]="isHi ? (pl.role === 'primary' ? 0.65 : 0.45) : 0.08"
                          [attr.stroke]="pl.motherColor"
                          [attr.stroke-opacity]="isHi ? 1 : 0.2"
                          [attr.stroke-width]="activeMotherCode() === pl.motherCode ? 1.8 : 0.9"
                          [attr.stroke-dasharray]="pl.role === 'reused' ? '3 1.5' : null"
                          class="cursor-pointer transition-opacity"
                          (click)="toggleSelectMother(pl.motherCode)"
                          (pointerenter)="hoveredMotherCode.set(pl.motherCode)"
                          (pointerleave)="hoveredMotherCode.set(null)"
                        >
                          <title>{{ pl.pieceCode }} · {{ pl.zoneLabel }} · {{ fmt(pl.origWM, 2) }}×{{ fmt(pl.origHM, 2) }} m ({{ pl.usablePct }}% útil) · {{ pl.role === 'primary' ? 'Corte principal' : 'Reutiliza sobrante de ' + pl.motherCode }}</title>
                        </rect>
                      }
                    }
                  }
                </g>
              }

              <!-- Vacíos -->
              @for (vz of state.voidZones(); track vz.id) {
                <polygon
                  [attr.points]="ptsAttr(vz.points)"
                  fill="rgba(254, 226, 226, 0.8)"
                  stroke="#DC2626"
                  stroke-width="1.2"
                />
              }

              <!-- Líneas guía origen -> destino para la lámina madre resaltada -->
              @for (link of highlightedLinks(); track link.key) {
                <g pointer-events="none">
                  <line
                    [attr.x1]="link.x1"
                    [attr.y1]="link.y1"
                    [attr.x2]="link.x2"
                    [attr.y2]="link.y2"
                    [attr.stroke]="link.color"
                    stroke-width="2"
                    stroke-dasharray="6 4"
                    stroke-opacity="0.92"
                  />
                  <circle [attr.cx]="link.x1" [attr.cy]="link.y1" r="4" [attr.fill]="link.color" stroke="#FFFFFF" stroke-width="1.2" />
                  <circle [attr.cx]="link.x2" [attr.cy]="link.y2" r="4" fill="#FFFFFF" [attr.stroke]="link.color" stroke-width="2" />
                </g>
              }

              <!-- Etiquetas de piezas visibles para la lámina madre activa -->
              @for (pl of visiblePlanLabels(); track pl.pieceCode) {
                <g pointer-events="none">
                  <rect
                    [attr.x]="pl.planCenterX - 20"
                    [attr.y]="pl.planCenterY - 7"
                    width="40"
                    height="14"
                    rx="2.5"
                    [attr.fill]="pl.role === 'primary' ? pl.motherColor : '#FFFFFF'"
                    [attr.stroke]="pl.motherColor"
                    stroke-width="1"
                  />
                  <text
                    [attr.x]="pl.planCenterX"
                    [attr.y]="pl.planCenterY + 3"
                    text-anchor="middle"
                    font-size="7.2"
                    font-weight="700"
                    font-family="JetBrains Mono"
                    [attr.fill]="pl.role === 'primary' ? '#FFFFFF' : '#0F172A'"
                  >
                    {{ pl.pieceCode }}
                  </text>
                </g>
              }

              <!-- Encabezados de cada frente arriba del polígono -->
              @for (z of state.zoneBreakdown(); track z.id) {
                <text
                  [attr.x]="(z.bounds.minX + z.bounds.maxX) / 2"
                  [attr.y]="z.bounds.minY - 8"
                  text-anchor="middle"
                  font-size="11"
                  font-weight="700"
                  [attr.fill]="z.color"
                  pointer-events="none"
                >
                  {{ z.label }} ({{ z.cutSheetCount }} cortes)
                </text>
              }
            </svg>
          </div>
        </section>

        <!-- 2. DIAGRAMA DE LÁMINAS MADRE A ESCALA -->
        <section class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-xs font-semibold text-[#0F172A]">
              2. Diagrama de láminas madre ({{ filteredMothers().length }} mostradas · {{ fmt(plan().sheetLengthM, 2) }} × {{ fmt(plan().sheetWidthM, 2) }} m)
            </h2>
            <span class="text-[11px] text-slate-500">
              Zona gris = sobrante final no aprovechable · Rot. = girada 90°
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            @for (ms of filteredMothers(); track ms.code) {
              @let isActive = activeMotherCode() === ms.code;
              <div
                role="button"
                tabindex="0"
                class="border rounded-lg p-3 space-y-2 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                [class.border-[#0F172A]]="isActive"
                [class.bg-slate-50]="isActive"
                [class.border-slate-200]="!isActive"
                [class.bg-white]="!isActive"
                (click)="toggleSelectMother(ms.code)"
                (keydown.enter)="toggleSelectMother(ms.code)"
                (keydown.space)="$event.preventDefault(); toggleSelectMother(ms.code)"
                (pointerenter)="hoveredMotherCode.set(ms.code)"
                (pointerleave)="hoveredMotherCode.set(null)"
              >
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span class="inline-flex items-center gap-1.5 font-mono font-bold text-[#0F172A]">
                    <span class="w-2.5 h-2.5 rounded-xs shrink-0" [style.background]="ms.color"></span>
                    {{ ms.code }}
                  </span>
                  <span class="text-[10.5px] font-mono tabular-nums text-slate-600">
                    {{ ms.placements.length }} pzas · <strong [class.text-emerald-700]="ms.utilizationPct >= 70" [class.text-amber-700]="ms.utilizationPct < 70">{{ fmt(ms.utilizationPct, 0) }}%</strong>
                  </span>
                </div>

                <!-- SVG a escala de la lámina madre -->
                <svg
                  [attr.viewBox]="'0 0 ' + (ms.lengthM * 100) + ' ' + (ms.widthM * 100)"
                  class="w-full h-auto block border border-slate-300 rounded-xs bg-slate-100"
                >
                  <defs>
                    <pattern [attr.id]="'scrap_' + ms.code" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                      <rect width="8" height="8" fill="#F1F5F9" />
                      <line x1="0" y1="0" x2="0" y2="8" stroke="#CBD5E1" stroke-width="1.5" />
                    </pattern>
                  </defs>
                  <rect
                    x="0"
                    y="0"
                    [attr.width]="ms.lengthM * 100"
                    [attr.height]="ms.widthM * 100"
                    [attr.fill]="'url(#scrap_' + ms.code + ')'"
                  />
                  @for (pl of ms.placements; track pl.pieceCode) {
                    @let rx = pl.sheetXM * 100;
                    @let ry = pl.sheetYM * 100;
                    @let rw = Math.max(4, pl.placedWM * 100);
                    @let rh = Math.max(4, pl.placedHM * 100);
                    <g>
                      <rect
                        [attr.x]="rx"
                        [attr.y]="ry"
                        [attr.width]="rw"
                        [attr.height]="rh"
                        [attr.fill]="ms.color"
                        [attr.fill-opacity]="pl.role === 'primary' ? 0.24 : 0.14"
                        [attr.stroke]="ms.color"
                        stroke-width="1.5"
                        [attr.stroke-dasharray]="pl.role === 'reused' ? '4 2' : null"
                      >
                        <title>{{ pl.pieceCode }} → {{ pl.zoneLabel }} ({{ fmt(pl.origWM, 2) }}×{{ fmt(pl.origHM, 2) }} m{{ pl.rotated ? ', Rot. 90°' : '' }})</title>
                      </rect>
                      @if (rw >= 34 && rh >= 22) {
                        <text
                          [attr.x]="rx + rw / 2"
                          [attr.y]="ry + rh / 2 - 2"
                          text-anchor="middle"
                          font-size="9"
                          font-weight="700"
                          font-family="JetBrains Mono"
                          fill="#0F172A"
                        >
                          {{ pl.pieceCode }}
                        </text>
                        <text
                          [attr.x]="rx + rw / 2"
                          [attr.y]="ry + rh / 2 + 8"
                          text-anchor="middle"
                          font-size="7"
                          font-family="JetBrains Mono"
                          fill="#334155"
                        >
                          {{ shortZone(pl.zoneLabel) }} · {{ fmt(pl.placedWM, 2) }}×{{ fmt(pl.placedHM, 2) }}
                        </text>
                      }
                    </g>
                  }
                </svg>

                <div class="flex items-center justify-between text-[10px] text-slate-500">
                  <span class="truncate">{{ ms.zonesTouched.join(' · ') }}</span>
                  <span class="font-mono tabular-nums whitespace-nowrap">Desecho {{ fmt(ms.wasteAreaM2, 2) }} m²</span>
                </div>
              </div>
            }
          </div>
        </section>

        <!-- 3. TABLA ORIGEN -> DESTINO -->
        <section class="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 class="text-xs font-semibold text-[#0F172A]">3. Lista de corte origen → destino ({{ filteredRows().length }} piezas)</h2>
            <span class="text-[11px] text-slate-500 font-mono tabular-nums">
              {{ plan().formatLabel }}
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left border-collapse">
              <thead class="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <tr>
                  <th class="py-2.5 px-3 font-semibold">Lámina madre</th>
                  <th class="py-2.5 px-3 font-semibold">Código</th>
                  <th class="py-2.5 px-3 font-semibold">Rol / Origen</th>
                  <th class="py-2.5 px-3 font-semibold">Frente destino</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Dimensión útil</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Área útil</th>
                  <th class="py-2.5 px-3 font-semibold text-right">% Lámina</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Uso madre</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Desecho</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (row of filteredRows(); track row.pl.pieceCode) {
                  @let isActive = activeMotherCode() === row.ms.code;
                  <tr
                    class="transition-colors cursor-pointer"
                    [class.bg-blue-50/70]="isActive"
                    [class.hover:bg-slate-50]="!isActive"
                    (click)="toggleSelectMother(row.ms.code)"
                    (pointerenter)="hoveredMotherCode.set(row.ms.code)"
                    (pointerleave)="hoveredMotherCode.set(null)"
                  >
                    <td class="py-2 px-3 font-mono font-bold text-[#0F172A] whitespace-nowrap">
                      <span class="inline-flex items-center gap-1.5">
                        <span class="w-2 h-2 rounded-xs shrink-0" [style.background]="row.ms.color"></span>
                        {{ row.ms.code }}
                      </span>
                    </td>
                    <td class="py-2 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {{ row.pl.pieceCode }}
                    </td>
                    <td class="py-2 px-3 whitespace-nowrap">
                      <span [class.text-emerald-700]="row.pl.role === 'reused'" [class.font-semibold]="row.pl.role === 'reused'" [class.text-slate-600]="row.pl.role === 'primary'">
                        {{ row.pl.role === 'primary' ? 'Corte principal' : 'Reutiliza sobrante' }}
                      </span>
                      @if (row.pl.rotated) {
                        <span class="text-slate-400"> · Rot. 90°</span>
                      }
                    </td>
                    <td class="py-2 px-3 text-[#0F172A] font-medium whitespace-nowrap">
                      {{ row.pl.zoneLabel }}
                    </td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {{ fmt(row.pl.origWM, 2) }} × {{ fmt(row.pl.origHM, 2) }} m
                    </td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {{ fmt(row.pl.usableAreaM2, 2) }} m²
                    </td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {{ row.pl.usablePct }}%
                    </td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap" [class.text-emerald-700]="row.ms.utilizationPct >= 70" [class.text-amber-700]="row.ms.utilizationPct < 70">
                      {{ fmt(row.ms.utilizationPct, 1) }}%
                    </td>
                    <td class="py-2 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {{ fmt(row.ms.wasteAreaM2, 2) }} m²
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </div>
  `,
})
export class CutoffReuseView {
  readonly state = inject(FormworkState);
  protected readonly Math = Math;

  readonly filterMode = signal<ReuseFilterMode>('all');
  readonly filterZoneId = signal<string>('all');
  readonly selectedMotherCode = signal<string | null>(null);
  readonly hoveredMotherCode = signal<string | null>(null);

  readonly plan = this.state.cutoffReusePlan;

  readonly activeMotherCode = computed<string | null>(
    () => this.hoveredMotherCode() ?? this.selectedMotherCode(),
  );

  readonly filteredMothers = computed<MotherSheetPlan[]>(() => {
    const mode = this.filterMode();
    const zid = this.filterZoneId();
    return this.plan().motherSheets.filter((ms) => {
      if (mode === 'shared' && !ms.isShared) return false;
      if (zid !== 'all' && !ms.placements.some((p) => p.zoneId === zid)) return false;
      return true;
    });
  });

  readonly filteredRows = computed<{ ms: MotherSheetPlan; pl: CutoffPlacement }[]>(() => {
    const out: { ms: MotherSheetPlan; pl: CutoffPlacement }[] = [];
    for (const ms of this.filteredMothers()) {
      for (const pl of ms.placements) {
        out.push({ ms, pl });
      }
    }
    return out;
  });

  readonly planViewBox = computed<string>(() => {
    const zones = this.state.formworkZones();
    if (zones.length === 0) {
      return `0 0 ${this.state.plan().bgWidth || 1120} ${this.state.plan().bgHeight || 720}`;
    }
    const allPts: ZonePoint[] = [];
    for (const z of zones) {
      for (const p of z.points) allPts.push(p);
    }
    const b = polygonBounds(allPts);
    const padX = Math.max(36, (b.maxX - b.minX) * 0.05);
    const padY = Math.max(36, (b.maxY - b.minY) * 0.14);
    const w = Math.max(100, b.maxX - b.minX + padX * 2);
    const h = Math.max(80, b.maxY - b.minY + padY * 2);
    return `${(b.minX - padX).toFixed(1)} ${(b.minY - padY).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
  });

  readonly highlightedLinks = computed<
    { key: string; x1: number; y1: number; x2: number; y2: number; color: string }[]
  >(() => {
    const code = this.activeMotherCode();
    if (!code) return [];
    const ms = this.plan().motherSheets.find((m) => m.code === code);
    if (!ms || ms.placements.length < 2) return [];
    const origin = ms.placements[0];
    const links: { key: string; x1: number; y1: number; x2: number; y2: number; color: string }[] = [];
    for (let i = 1; i < ms.placements.length; i++) {
      const target = ms.placements[i];
      links.push({
        key: `${origin.pieceCode}_${target.pieceCode}`,
        x1: origin.planCenterX,
        y1: origin.planCenterY,
        x2: target.planCenterX,
        y2: target.planCenterY,
        color: ms.color,
      });
    }
    return links;
  });

  readonly visiblePlanLabels = computed<CutoffPlacement[]>(() => {
    const code = this.activeMotherCode();
    if (code) {
      const ms = this.plan().motherSheets.find((m) => m.code === code);
      return ms ? ms.placements : [];
    }
    // Without active hover/selection, avoid crowding if there are many cuts
    const all = this.plan().motherSheets.flatMap((m) => (m.isShared ? m.placements : []));
    return all.length <= 28 ? all : [];
  });

  placementFor(zoneId: string, cellKey: string): CutoffPlacement | null {
    return this.plan().placementsByKey[`${zoneId}::${cellKey}`] ?? null;
  }

  isMotherHighlighted(motherCode: string): boolean {
    const active = this.activeMotherCode();
    if (active) return active === motherCode;
    if (this.filterMode() === 'shared') {
      const ms = this.plan().motherSheets.find((m) => m.code === motherCode);
      return !!ms?.isShared;
    }
    return true;
  }

  toggleSelectMother(code: string): void {
    this.selectedMotherCode.update((curr) => (curr === code ? null : code));
  }

  onFilterZoneChange(event: Event): void {
    this.filterZoneId.set((event.target as HTMLSelectElement).value);
  }

  ptsAttr(pts: readonly ZonePoint[]): string {
    return pointsToSvgAttr(pts);
  }

  shortZone(label: string): string {
    const trimmed = label.trim();
    if (trimmed.toLowerCase().startsWith('frente ')) {
      return 'F' + trimmed.slice(7).trim();
    }
    return trimmed.length > 6 ? trimmed.slice(0, 6) : trimmed;
  }

  goToEditor(): void {
    this.state.activeView.set('editor');
  }

  loadSlab700Here(): void {
    this.state.loadSlab700Preset(700);
  }

  fmt(v: number, digits = 2): string {
    return Number.isFinite(v) ? v.toFixed(digits) : '0.00';
  }
}
