import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  CATALOGOS,
  GaugeStatus,
  OBSTACLE_CATEGORIES,
  ObstacleCategory,
  SlabType,
  VOID_CATEGORY_LABELS,
} from '../models/formwork';
import { FormworkState } from '../services/formwork-state';
import { buildStandaloneHtml } from '../utils/standalone-html';
import { CadDiagrams } from './cad-diagrams';
import { InfoTip } from './info-tip';

type FormTab = 0 | 1 | 2 | 3;

@Component({
  selector: 'app-calculator-view',
  imports: [MatIconModule, CadDiagrams, InfoTip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      <!-- Barra contextual de acciones rápidas (oculta al imprimir) -->
      <div class="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E2E8F0] rounded-xl px-4 py-3 shadow-sm no-print">
        <div class="min-w-0">
          <div class="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <span class="truncate">{{ state.inputs().projectName }}</span>
            <span class="text-slate-300" aria-hidden="true">·</span>
            <span class="text-xs font-normal text-slate-500 truncate">{{ state.inputs().slabLabel }}</span>
          </div>
          <p class="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
            Conversión exacta: 1 kgf = 9.8 N · 1000 N = 1 kN · ρ={{ state.inputs().rho }} kg/m³ · Lc={{ state.inputs().lc }} kgf/m²
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            (click)="state.loadClassExample()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#2563EB]">restore</mat-icon>
            Cargar Ejemplo de Clase
          </button>
          <button
            type="button"
            (click)="state.clearData()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0F172A] bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">cleaning_services</mat-icon>
            Limpiar Datos
          </button>
          <button
            type="button"
            (click)="downloadStandaloneHtml()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-[#2563EB] bg-white hover:bg-blue-50/50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            title="Descargar aplicación autocontenida en un solo archivo index.html"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">code</mat-icon>
            HTML Único
          </button>
          <button
            type="button"
            (click)="state.activeView.set('editor')"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">draw</mat-icon>
            Dibujar en Plano
          </button>
        </div>
      </div>

      <!-- Layout Principal 40% (5/12) / 60% (7/12) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <!-- PANEL IZQUIERDO (40%): Formulario técnico en 3 pestañas -->
        <aside class="lg:col-span-5 space-y-4 no-print">
          <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm overflow-hidden">
            <!-- 4 Pestañas con íconos (Paso 0 a 3) -->
            <div class="grid grid-cols-4 border-b border-[#E2E8F0] bg-slate-50/80" role="tablist">
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="activeTab() === 0"
                (click)="activeTab.set(0)"
                class="flex items-center justify-center gap-1 py-3 px-1.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap"
                [class.border-[#2563EB]]="activeTab() === 0"
                [class.text-[#2563EB]]="activeTab() === 0"
                [class.bg-white]="activeTab() === 0"
                [class.border-transparent]="activeTab() !== 0"
                [class.text-slate-600]="activeTab() !== 0"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">dashboard</mat-icon>
                <span>0. Tablero</span>
              </button>
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="activeTab() === 1"
                (click)="activeTab.set(1)"
                class="flex items-center justify-center gap-1 py-3 px-1.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap"
                [class.border-[#2563EB]]="activeTab() === 1"
                [class.text-[#2563EB]]="activeTab() === 1"
                [class.bg-white]="activeTab() === 1"
                [class.border-transparent]="activeTab() !== 1"
                [class.text-slate-600]="activeTab() !== 1"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">layers</mat-icon>
                <span>1. Losa</span>
              </button>
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="activeTab() === 2"
                (click)="activeTab.set(2)"
                class="flex items-center justify-center gap-1 py-3 px-1.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap"
                [class.border-[#2563EB]]="activeTab() === 2"
                [class.text-[#2563EB]]="activeTab() === 2"
                [class.bg-white]="activeTab() === 2"
                [class.border-transparent]="activeTab() !== 2"
                [class.text-slate-600]="activeTab() !== 2"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">view_week</mat-icon>
                <span>2. Viguetas</span>
              </button>
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="activeTab() === 3"
                (click)="activeTab.set(3)"
                class="flex items-center justify-center gap-1 py-3 px-1.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap"
                [class.border-[#2563EB]]="activeTab() === 3"
                [class.text-[#2563EB]]="activeTab() === 3"
                [class.bg-white]="activeTab() === 3"
                [class.border-transparent]="activeTab() !== 3"
                [class.text-slate-600]="activeTab() !== 3"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">height</mat-icon>
                <span>3. Parales</span>
              </button>
            </div>

            <!-- PESTAÑA 0: TABLERO / TRIPLEX (PUNTO DE PARTIDA) -->
            @if (activeTab() === 0) {
              <div class="p-5 space-y-4">
                <div>
                  <label for="sel-board-cat" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    <span>Paso 0 · Selección de Tablero / Triplex</span>
                    <app-info-tip key="board_select" />
                  </label>
                  <select
                    id="sel-board-cat"
                    [value]="state.inputs().boardCatalogId"
                    (change)="onBoardSelect($event)"
                    class="w-full px-3 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                  >
                    @for (b of catalogs.tableros; track b.id) {
                      <option [value]="b.id">{{ b.name }}</option>
                    }
                  </select>
                </div>

                <!-- Propiedades mecánicas del tablero (por metro de ancho) -->
                <div class="grid grid-cols-3 gap-2 text-center">
                  <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p class="text-[10px] font-semibold uppercase text-slate-500 inline-flex items-center justify-center gap-1">φMn <app-info-tip key="board_phiMn" /></p>
                    <p class="font-mono tabular-nums text-sm font-bold text-[#0F172A] mt-0.5">{{ fmt(state.selectedBoard().phiMn) }}</p>
                    <p class="font-mono text-[10px] text-slate-400">kN·m/m</p>
                  </div>
                  <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p class="text-[10px] font-semibold uppercase text-slate-500 inline-flex items-center justify-center gap-1">φVn <app-info-tip key="board_phiVn" /></p>
                    <p class="font-mono tabular-nums text-sm font-bold text-[#0F172A] mt-0.5">{{ fmt(state.selectedBoard().phiVn, 1) }}</p>
                    <p class="font-mono text-[10px] text-slate-400">kN/m</p>
                  </div>
                  <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p class="text-[10px] font-semibold uppercase text-slate-500 inline-flex items-center justify-center gap-1">Rigidez EI <app-info-tip key="board_ei" /></p>
                    <p class="font-mono tabular-nums text-sm font-bold text-[#0F172A] mt-0.5">{{ fmt(state.selectedBoard().ei, 1) }}</p>
                    <p class="font-mono text-[10px] text-slate-400">kN·m²/m</p>
                  </div>
                </div>

                <!-- 3 Chequeos de separación máxima Sv bajo WTCL (franja de 1 m) -->
                <div class="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                  <div class="flex items-center justify-between text-xs">
                    <span class="font-semibold text-slate-700 inline-flex items-center gap-1">Franja de 1.0 m bajo W_TCL <app-info-tip key="board_wt" /></span>
                    <span class="font-mono tabular-nums font-bold text-[#0F172A]">wt = {{ fmt(state.results().deck.wtKnM, 3) }} kN/m</span>
                  </div>
                  <div class="space-y-1.5 text-xs font-mono tabular-nums">
                    <div class="flex items-center justify-between px-2.5 py-1.5 rounded bg-white border"
                      [class.border-[#2563EB]]="state.results().deck.governing === 'Flexión continua'"
                      [class.border-slate-200]="state.results().deck.governing !== 'Flexión continua'">
                      <span class="font-sans text-slate-600 inline-flex items-center gap-1">Flexión continua <span class="font-mono text-[10px] text-slate-400">√(10φMn/wt)</span> <app-info-tip key="board_sv_flex" /></span>
                      <strong class="text-[#0F172A]">{{ fmt(state.results().deck.svFlex) }} m</strong>
                    </div>
                    <div class="flex items-center justify-between px-2.5 py-1.5 rounded bg-white border"
                      [class.border-[#2563EB]]="state.results().deck.governing === 'Cortante continuo'"
                      [class.border-slate-200]="state.results().deck.governing !== 'Cortante continuo'">
                      <span class="font-sans text-slate-600 inline-flex items-center gap-1">Cortante continuo <span class="font-mono text-[10px] text-slate-400">φVn/(0.6wt)</span> <app-info-tip key="board_sv_cort" /></span>
                      <strong class="text-[#0F172A]">{{ fmt(state.results().deck.svCort) }} m</strong>
                    </div>
                    <div class="flex items-center justify-between px-2.5 py-1.5 rounded bg-white border"
                      [class.border-[#2563EB]]="state.results().deck.governing === 'Deflexión (L/270)'"
                      [class.border-slate-200]="state.results().deck.governing !== 'Deflexión (L/270)'">
                      <span class="font-sans text-slate-600 inline-flex items-center gap-1">Deflexión L/270 <span class="font-mono text-[10px] text-slate-400">∛(145EI/270wt)</span> <app-info-tip key="board_sv_def" /></span>
                      <strong class="text-[#0F172A]">{{ fmt(state.results().deck.svDef) }} m</strong>
                    </div>
                  </div>
                </div>

                <!-- Mensaje destacado + botón aplicar Sv -->
                <div class="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-2.5">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <p class="text-xs font-semibold text-blue-900 flex flex-wrap items-center gap-1">
                        <span>Separación máxima recomendada por el tablón:</span>
                        <span class="font-mono tabular-nums font-bold text-[#2563EB]">{{ fmt(state.results().deck.svMax) }} m</span>
                        <app-info-tip key="board_sv_rec" />
                      </p>
                      <p class="text-[11px] text-blue-700 mt-0.5">
                        Rige: <strong>{{ state.results().deck.governing }}</strong> · Comercial (↓ 0.05 m):
                        <span class="font-mono font-bold">{{ fmt(state.results().deck.svCommercial) }} m</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    [disabled]="state.results().deck.svCommercial <= 0"
                    (click)="state.applyBoardSv()"
                    class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 disabled:bg-slate-300 rounded-lg transition-colors"
                  >
                    <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">check</mat-icon>
                    Aplicar este Sv ({{ fmt(state.results().deck.svCommercial) }} m) a las viguetas
                  </button>
                </div>

                <!-- Resumen rápido de área neta y láminas de tablero -->
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div class="space-y-0.5">
                    <p class="font-semibold text-[#0F172A] flex items-center gap-1">
                      <span>Área neta a encofrar</span>
                      <app-info-tip key="formwork_sheets" />
                    </p>
                    <p class="font-mono tabular-nums text-[11px] text-slate-600">
                      <strong>{{ fmt(state.areaSummary().netAreaM2) }} m²</strong>
                      <span aria-hidden="true"> · </span>
                      <strong class="text-[#2563EB]">{{ state.areaSummary().sheetCount }} láminas</strong>
                      <span class="text-slate-400"> (1.22×2.44 m, +{{ fmt(state.areaSummary().wastePct, 0) }}%)</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    (click)="activeTab.set(1)"
                    class="px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] bg-white hover:bg-blue-50 border border-blue-200 rounded-md whitespace-nowrap"
                  >
                    Editar área / vacíos
                  </button>
                </div>

                <div class="flex justify-end pt-1">
                  <button
                    type="button"
                    (click)="activeTab.set(1)"
                    class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    Siguiente: Losa y Vigas
                    <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_forward</mat-icon>
                  </button>
                </div>
              </div>
            }

            <!-- PESTAÑA 1: LOSA Y VIGAS -->
            @if (activeTab() === 1) {
              <div class="p-5 space-y-5">
                <!-- Selector de tipo de losa (guiado) -->
                <div>
                  <p class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    <span>Tipo de Losa a Analizar</span>
                    <app-info-tip key="slab_type" />
                  </p>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    @for (opt of slabOptions; track opt.id) {
                      <button
                        type="button"
                        (click)="state.setSlabType(opt.id)"
                        class="py-2 px-2 rounded-lg border text-xs font-semibold transition-colors text-center whitespace-nowrap"
                        [class.border-[#2563EB]]="state.inputs().slabType === opt.id"
                        [class.bg-blue-50]="state.inputs().slabType === opt.id"
                        [class.text-[#2563EB]]="state.inputs().slabType === opt.id"
                        [class.border-slate-200]="state.inputs().slabType !== opt.id"
                        [class.text-slate-600]="state.inputs().slabType !== opt.id"
                        [class.hover:bg-slate-50]="state.inputs().slabType !== opt.id"
                      >
                        {{ opt.label }}
                      </button>
                    }
                  </div>
                  <!-- Sub-análisis independientes -->
                  <div class="flex flex-wrap items-center gap-4 mt-3 text-xs text-slate-600">
                    <label class="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        class="rounded border-slate-300 accent-[#2563EB]"
                        [checked]="state.inputs().includeLoseta"
                        (change)="toggleField('includeLoseta', $event)"
                      />
                      <span>Torta / Loseta</span>
                    </label>
                    @if (state.inputs().slabType === 'nervada' || state.inputs().slabType === 'nervada_2d') {
                      <label class="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          class="rounded border-slate-300 accent-[#2563EB]"
                          [checked]="state.inputs().includeNervios"
                          (change)="toggleField('includeNervios', $event)"
                        />
                        <span>Nervios</span>
                      </label>
                    }
                    <label class="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        class="rounded border-slate-300 accent-[#2563EB]"
                        [checked]="state.inputs().includeVigas"
                        (change)="toggleField('includeVigas', $event)"
                      />
                      <span>Vigas del tablero</span>
                    </label>
                  </div>
                </div>

                <!-- Geometría de Losa / Torta / Nervios -->
                @if (state.inputs().includeLoseta || state.inputs().includeNervios) {
                  <div class="pt-4 border-t border-slate-100 space-y-3">
                    <h3 class="text-xs font-bold text-[#0F172A]">Geometría de Losa</h3>
                    <div class="grid grid-cols-2 gap-3">
                      @if (state.inputs().includeLoseta) {
                        <div>
                          <label for="inp-hL" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>{{ state.inputs().slabType === 'maciza' ? 'Espesor losa (hL)' : 'Loseta (hL)' }}</span>
                            <app-info-tip key="hL" />
                          </label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-blue-100">
                            <input
                              id="inp-hL"
                              type="number"
                              step="0.01"
                              min="0"
                              [value]="state.inputs().hL"
                              (input)="onNum('hL', $event)"
                              class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none"
                            />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                          </div>
                        </div>
                      }

                      @if (state.inputs().includeNervios && (state.inputs().slabType === 'nervada' || state.inputs().slabType === 'nervada_2d')) {
                        <div>
                          <label for="inp-bw" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Ancho nervio (bw)</span>
                            <app-info-tip key="bw" />
                          </label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-blue-100">
                            <input
                              id="inp-bw"
                              type="number"
                              step="0.01"
                              min="0"
                              [value]="state.inputs().bw"
                              (input)="onNum('bw', $event)"
                              class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none"
                            />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                          </div>
                        </div>

                        <div>
                          <label for="inp-hn" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Altura nervio (hn)</span>
                            <app-info-tip key="hn" />
                          </label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-blue-100">
                            <input
                              id="inp-hn"
                              type="number"
                              step="0.01"
                              min="0"
                              [value]="state.inputs().hn"
                              (input)="onNum('hn', $event)"
                              class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none"
                            />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                          </div>
                        </div>

                        <div>
                          <label for="inp-s" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Separación (S)</span>
                            <app-info-tip key="s_nervio" />
                          </label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-blue-100">
                            <input
                              id="inp-s"
                              type="number"
                              step="0.05"
                              min="0"
                              [value]="state.inputs().s"
                              (input)="onNum('s', $event)"
                              class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none"
                            />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                          </div>
                        </div>

                        @if (state.inputs().slabType === 'nervada_2d') {
                          <div class="col-span-2">
                            <label for="inp-sy" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                              <span>Separación transversal (Sy)</span>
                              <app-info-tip key="sy_nervio" />
                            </label>
                            <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                              <input
                                id="inp-sy"
                                type="number"
                                step="0.05"
                                min="0"
                                [value]="state.inputs().sy"
                                (input)="onNum('sy', $event)"
                                class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none"
                              />
                              <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                            </div>
                          </div>
                        }
                      }
                    </div>
                  </div>
                }

                <!-- Geometría de Vigas -->
                @if (state.inputs().includeVigas) {
                  <div class="pt-4 border-t border-slate-100 space-y-3">
                    <h3 class="text-xs font-bold text-[#0F172A]">Vigas del Tablero</h3>
                    <div class="grid grid-cols-2 gap-3">
                      <div>
                        <label for="inp-bv" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                          <span>Base viga (bv)</span>
                          <app-info-tip key="bv" />
                        </label>
                        <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                          <input id="inp-bv" type="number" step="0.01" min="0" [value]="state.inputs().bv" (input)="onNum('bv', $event)" class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none" />
                          <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                        </div>
                      </div>
                      <div>
                        <label for="inp-hv" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                          <span>Altura viga (hv)</span>
                          <app-info-tip key="hv" />
                        </label>
                        <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                          <input id="inp-hv" type="number" step="0.01" min="0" [value]="state.inputs().hv" (input)="onNum('hv', $event)" class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none" />
                          <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                        </div>
                      </div>
                      <div>
                        <label for="inp-sumL" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                          <span>Σ Long. vigas</span>
                          <app-info-tip key="sumLvigas" />
                        </label>
                        <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                          <input id="inp-sumL" type="number" step="0.01" min="0" [value]="state.inputs().sumLvigas" (input)="onNum('sumLvigas', $event)" class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none" />
                          <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                        </div>
                      </div>
                      <div>
                        <label for="inp-atab" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                          <span>Área tablero</span>
                          <app-info-tip key="aTablero" />
                        </label>
                        <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                          <input id="inp-atab" type="number" step="0.01" min="0" [value]="state.inputs().aTablero" (input)="onNum('aTablero', $event)" class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none" />
                          <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m²</span>
                        </div>
                      </div>
                    </div>
                  </div>
                }

                <!-- Área de Formaleta y Vacíos / Obstáculos -->
                <div class="pt-4 border-t border-slate-100 space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5">
                      <h3 class="text-xs font-bold text-[#0F172A]">Área de Formaleta y Vacíos</h3>
                      <app-info-tip key="formwork_area_net" />
                    </div>
                    <div class="flex items-center gap-1.5">
                      @if (state.planBom().formworkZoneCount > 0 || state.planBom().voidCount > 0) {
                        <button
                          type="button"
                          (click)="state.syncAreasFromPlan()"
                          class="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap"
                          title="Traer área bruta y vacíos dibujados en el editor de planos"
                        >
                          <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">sync</mat-icon>
                          Traer del plano
                        </button>
                      }
                      <button
                        type="button"
                        (click)="state.activeView.set('editor')"
                        class="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md whitespace-nowrap"
                      >
                        <mat-icon class="!text-[13px] !w-[13px] !h-[13px] text-teal-700">polyline</mat-icon>
                        Dibujar
                      </button>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-3">
                    <div>
                      <label for="inp-gross-area" class="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        <span>Área bruta</span>
                        <app-info-tip key="formwork_area_gross" />
                      </label>
                      <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                        <input
                          id="inp-gross-area"
                          type="number"
                          step="0.5"
                          min="0"
                          [value]="state.inputs().formworkGrossAreaM2"
                          (input)="onGrossAreaInput($event)"
                          class="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums outline-none"
                        />
                        <span class="px-2 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m²</span>
                      </div>
                    </div>
                    <div>
                      <label for="inp-waste-pct" class="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        <span>Desperdicio</span>
                        <app-info-tip key="formwork_waste" />
                      </label>
                      <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                        <input
                          id="inp-waste-pct"
                          type="number"
                          step="1"
                          min="0"
                          max="40"
                          [value]="state.inputs().boardWastePct"
                          (input)="onNum('boardWastePct', $event)"
                          class="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums outline-none"
                        />
                        <span class="px-2 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">%</span>
                      </div>
                    </div>
                  </div>

                  <!-- Tabla compacta de vacíos y obstáculos -->
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between">
                      <span class="text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1">
                        Vacíos y obstáculos ({{ state.areaSummary().voidCount }})
                        <app-info-tip key="formwork_voids" />
                      </span>
                      <button
                        type="button"
                        (click)="state.addManualVoid('buitron')"
                        class="inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md whitespace-nowrap"
                      >
                        <mat-icon class="!text-[13px] !w-[13px] !h-[13px]">add</mat-icon>
                        Agregar vacío
                      </button>
                    </div>

                    @if (state.inputs().manualVoids.length === 0) {
                      <p class="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        Sin vacíos registrados. Agrega buitrones, escaleras, fosos o columnas aquí, o dibújalos en el plano.
                      </p>
                    } @else {
                      <div class="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                        @for (v of state.inputs().manualVoids; track v.id) {
                          <div class="grid grid-cols-12 items-center gap-1 text-[11px] bg-slate-50 border border-slate-200 rounded-lg p-1.5">
                            <select
                              [value]="v.category"
                              (change)="onVoidCategoryChange(v.id, $event)"
                              aria-label="Tipo de vacío u obstáculo"
                              class="col-span-4 px-1.5 py-1 bg-white border border-slate-200 rounded text-[10px] font-medium text-slate-700"
                            >
                              @for (cat of obstacleCategories; track cat.id) {
                                <option [value]="cat.id">{{ cat.label }}</option>
                              }
                            </select>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              [value]="v.widthM"
                              (input)="onVoidDimChange(v.id, 'widthM', $event)"
                              aria-label="Ancho del vacío en metros"
                              title="Ancho (m)"
                              class="col-span-2 px-1 py-1 bg-white border border-slate-200 rounded font-mono tabular-nums text-right text-[10px]"
                            />
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              [value]="v.lengthM"
                              (input)="onVoidDimChange(v.id, 'lengthM', $event)"
                              aria-label="Largo del vacío en metros"
                              title="Largo (m)"
                              class="col-span-2 px-1 py-1 bg-white border border-slate-200 rounded font-mono tabular-nums text-right text-[10px]"
                            />
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              [value]="v.areaM2"
                              (input)="onVoidAreaChange(v.id, $event)"
                              aria-label="Área del vacío en metros cuadrados"
                              title="Área (m²)"
                              class="col-span-3 px-1.5 py-1 bg-white border border-red-200 rounded font-mono tabular-nums font-semibold text-right text-[10px] text-red-700"
                            />
                            <button
                              type="button"
                              (click)="state.removeManualVoid(v.id)"
                              class="col-span-1 flex justify-center text-slate-400 hover:text-red-600"
                              title="Eliminar vacío"
                            >
                              <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">close</mat-icon>
                            </button>
                          </div>
                        }
                        <p class="text-[10px] text-slate-400 font-mono flex justify-between px-1">
                          <span>Tipo · Ancho(m) × Largo(m)</span>
                          <span>Área (m²)</span>
                        </p>
                      </div>
                    }
                  </div>

                  <!-- Resumen tabular Área Bruta / Vacíos / Neta / Láminas -->
                  <div class="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5 text-[11px] font-mono tabular-nums">
                    <div class="flex justify-between text-slate-600">
                      <span class="font-sans">Bruta − Vacíos:</span>
                      <span>{{ fmt(state.areaSummary().grossAreaM2) }} − <span class="text-red-700">{{ fmt(state.areaSummary().voidAreaM2) }}</span> m²</span>
                    </div>
                    <div class="flex justify-between items-center pt-1 border-t border-slate-200">
                      <span class="font-sans font-semibold text-[#0F172A]">Área neta formaleta:</span>
                      <strong class="text-sm text-teal-800">{{ fmt(state.areaSummary().netAreaM2) }} m²</strong>
                    </div>
                    <div class="flex justify-between items-center text-slate-700">
                      <span class="font-sans inline-flex items-center gap-1">
                        Tableros (1.22×2.44 m, +{{ fmt(state.areaSummary().wastePct, 0) }}%):
                        <app-info-tip key="formwork_sheets" />
                      </span>
                      <strong class="text-[#2563EB]">{{ state.areaSummary().sheetCount }} und</strong>
                    </div>
                    <div class="flex items-center justify-between pt-1 text-[10px] font-sans text-slate-500">
                      <span>Origen: {{ state.areaSummary().source === 'plan' ? 'Plano vectorial' : 'Manual' }}</span>
                      @if (state.inputs().includeVigas && state.areaSummary().netAreaM2 > 0) {
                        <button
                          type="button"
                          (click)="state.applyNetAreaToTablero()"
                          class="text-[#2563EB] hover:underline font-semibold"
                        >
                          Usar en Área tablero (Dva)
                        </button>
                      }
                    </div>
                  </div>
                </div>

                <!-- Constantes físicas -->
                <div class="pt-4 border-t border-slate-100 space-y-3">
                  <h3 class="text-xs font-bold text-[#0F172A]">Constantes de Diseño</h3>
                  <div class="grid grid-cols-3 gap-2.5">
                    <div>
                      <label for="inp-rho" class="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        <span>Densidad ρ</span>
                        <app-info-tip key="rho" />
                      </label>
                      <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                        <input id="inp-rho" type="number" step="10" min="0" [value]="state.inputs().rho" (input)="onNum('rho', $event)" class="w-full px-2 py-1.5 text-xs font-mono tabular-nums outline-none" />
                        <span class="px-1.5 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500 shrink-0">kg/m³</span>
                      </div>
                    </div>
                    <div>
                      <label for="inp-g" class="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        <span>Gravedad g</span>
                        <app-info-tip key="gravity" />
                      </label>
                      <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                        <input id="inp-g" type="number" step="0.01" min="0" [value]="state.inputs().g" (input)="onNum('g', $event)" class="w-full px-2 py-1.5 text-xs font-mono tabular-nums outline-none" />
                        <span class="px-1.5 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500 shrink-0">m/s²</span>
                      </div>
                    </div>
                    <div>
                      <label for="inp-lc" class="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        <span>Carga viva Lc</span>
                        <app-info-tip key="lc" />
                      </label>
                      <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                        <input id="inp-lc" type="number" step="10" min="0" [value]="state.inputs().lc" (input)="onNum('lc', $event)" class="w-full px-2 py-1.5 text-xs font-mono tabular-nums outline-none" />
                        <span class="px-1.5 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500 shrink-0">kgf/m²</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="flex justify-end pt-2">
                  <button
                    type="button"
                    (click)="activeTab.set(2)"
                    class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    Siguiente: Viguetas
                    <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_forward</mat-icon>
                  </button>
                </div>
              </div>
            }

            <!-- PESTAÑA 2: VIGUETAS (CON CATÁLOGO COMERCIAL Y SLIDER Sv) -->
            @if (activeTab() === 2) {
              <div class="p-5 space-y-5">
                <!-- Referencia rápida del Paso 0 (Tablero / Triplex) -->
                <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-xs">
                  <div class="min-w-0">
                    <p class="text-blue-900 font-semibold truncate">{{ state.selectedBoard().name }}</p>
                    <p class="text-[11px] text-blue-700 font-mono tabular-nums">
                      Sv máx. tablón: <strong>{{ fmt(state.results().deck.svMax) }} m</strong> ({{ state.results().deck.governing }})
                    </p>
                  </div>
                  <button
                    type="button"
                    (click)="state.applyBoardSv()"
                    class="px-2.5 py-1 text-[11px] font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-md whitespace-nowrap"
                  >
                    Aplicar {{ fmt(state.results().deck.svCommercial) }} m
                  </button>
                </div>

                <!-- Barra de resumen y filtro de nivel de vigas -->
                <div class="space-y-2">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold text-[#0F172A]">Configuración de Vigas de Formaleta</span>
                    <div class="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg text-[11px] font-semibold">
                      <button
                        type="button"
                        (click)="beamEditorTab.set('both')"
                        class="px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                        [class.bg-white]="beamEditorTab() === 'both'"
                        [class.text-[#0F172A]]="beamEditorTab() === 'both'"
                        [class.shadow-xs]="beamEditorTab() === 'both'"
                        [class.text-slate-500]="beamEditorTab() !== 'both'"
                      >
                        Ambas
                      </button>
                      <button
                        type="button"
                        (click)="beamEditorTab.set('secondary')"
                        class="px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                        [class.bg-white]="beamEditorTab() === 'secondary'"
                        [class.text-amber-700]="beamEditorTab() === 'secondary'"
                        [class.shadow-xs]="beamEditorTab() === 'secondary'"
                        [class.text-slate-500]="beamEditorTab() !== 'secondary'"
                      >
                        Secundarias
                      </button>
                      <button
                        type="button"
                        (click)="beamEditorTab.set('primary')"
                        class="px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                        [class.bg-white]="beamEditorTab() === 'primary'"
                        [class.text-orange-700]="beamEditorTab() === 'primary'"
                        [class.shadow-xs]="beamEditorTab() === 'primary'"
                        [class.text-slate-500]="beamEditorTab() !== 'primary'"
                      >
                        Primarias
                      </button>
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono tabular-nums text-slate-600">
                    <span>
                      Peso acumulado vigas:
                      <strong class="text-[#0F172A]">+{{ fmt(state.results().dBeamsTotalKgf, 1) }} kgf/m²</strong>
                      <span class="text-slate-400">
                        (Sec {{ fmt(state.results().dVsKgf, 1) }} + Prim {{ fmt(state.results().dVpKgf, 1) }})
                      </span>
                    </span>
                    <span class="text-[#2563EB] font-semibold">
                      W_acum: {{ fmt(state.results().wtcAccumKgf, 1) }} kgf/m²
                    </span>
                  </div>
                </div>

                @if (!state.results().secondaryActive && !state.results().primaryActive) {
                  <div class="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    Ambas vigas están desactivadas. Los parales se chequearán únicamente con la carga base W_TC sin peso propio de vigas.
                  </div>
                }

                <!-- BLOQUE A: VIGAS SECUNDARIAS (VIGUETAS) -->
                @if (beamEditorTab() === 'both' || beamEditorTab() === 'secondary') {
                  <div
                    class="border rounded-xl p-4 space-y-4 transition-opacity"
                    [class.border-amber-200]="state.results().secondaryActive"
                    [class.bg-white]="state.results().secondaryActive"
                    [class.border-slate-200]="!state.results().secondaryActive"
                    [class.bg-slate-50]="!state.results().secondaryActive"
                    [class.opacity-70]="!state.results().secondaryActive"
                  >
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <label class="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          [checked]="state.results().secondaryActive"
                          (change)="toggleBeamLevel('useSecondaryBeams', $event)"
                          class="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                        />
                        <span class="text-xs font-bold text-[#0F172A]">
                          <span class="inline-block w-2 h-2 rounded-full bg-amber-500 mr-1"></span>
                          Vigas Secundarias (Viguetas)
                        </span>
                      </label>
                      <div class="flex items-center gap-1.5">
                        <span class="text-[11px] font-mono tabular-nums text-slate-500">
                          {{ state.results().secondaryActive ? '+' + fmt(state.results().dVsKgf, 1) + ' kgf/m²' : 'Omitidas' }}
                        </span>
                        <app-info-tip key="beam_self_weight_sec" />
                      </div>
                    </div>

                    @if (state.results().secondaryActive) {
                      <!-- Selector Catálogo + Simple/Doble -->
                      <div class="space-y-2.5">
                        <div>
                          <label for="sel-joist-cat" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Perfil Comercial (Secundaria)</span>
                            <app-info-tip key="joist_catalog" />
                          </label>
                          <select
                            id="sel-joist-cat"
                            [value]="state.inputs().joistCatalogId"
                            (change)="onJoistSelect($event)"
                            class="w-full px-3 py-2 text-sm font-medium text-[#0F172A] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                          >
                            @for (item of catalogs.viguetas; track item.id) {
                              <option [value]="item.id">
                                {{ item.name }}@if (!item.isCustom) { — {{ item.weightKgM }} kg/m · φMn {{ item.phiMn }} · φVn {{ item.phiVn }} }
                              </option>
                            }
                          </select>
                          <p class="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                            {{ state.selectedCommercialJoist().sectionLabel }} · {{ fmt(state.results().secondaryEffWeightKgM, 1) }} kg/m por eje
                          </p>
                        </div>

                        <div class="flex items-center justify-between gap-2 text-xs">
                          <span class="text-slate-600 font-medium inline-flex items-center gap-1">
                            Disposición por eje:
                            <app-info-tip key="beam_multiplier" />
                          </span>
                          <div class="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                            <button
                              type="button"
                              (click)="setBeamMultiplier('secondaryBeamMultiplier', 1)"
                              class="px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors cursor-pointer"
                              [class.bg-white]="state.results().secondaryMultiplier === 1"
                              [class.text-[#0F172A]]="state.results().secondaryMultiplier === 1"
                              [class.shadow-xs]="state.results().secondaryMultiplier === 1"
                              [class.text-slate-500]="state.results().secondaryMultiplier !== 1"
                            >
                              Simple ×1
                            </button>
                            <button
                              type="button"
                              (click)="setBeamMultiplier('secondaryBeamMultiplier', 2)"
                              class="px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors cursor-pointer"
                              [class.bg-amber-600]="state.results().secondaryMultiplier === 2"
                              [class.text-white]="state.results().secondaryMultiplier === 2"
                              [class.shadow-xs]="state.results().secondaryMultiplier === 2"
                              [class.text-slate-500]="state.results().secondaryMultiplier !== 2"
                            >
                              Doble ×2
                            </button>
                          </div>
                        </div>
                      </div>

                      <!-- Luz libre L y Sv -->
                      <div class="grid grid-cols-2 gap-3">
                        <div>
                          <label for="inp-lvig" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Luz máx. (L)</span>
                            <app-info-tip key="lVigueta" />
                          </label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                            <input id="inp-lvig" type="number" step="0.01" min="0" [value]="state.inputs().lVigueta" (input)="onNum('lVigueta', $event)" class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none" />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                          </div>
                        </div>
                        <div>
                          <label for="inp-sv" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Separación (Sv)</span>
                            <app-info-tip key="sv" />
                          </label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                            <input id="inp-sv" type="number" step="0.05" min="0.1" max="2.0" [value]="state.inputs().sv" (input)="onNum('sv', $event)" class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none" />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                          </div>
                        </div>
                      </div>

                      <!-- Deslizador interactivo Sv -->
                      <div class="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                        <div class="flex items-center justify-between">
                          <span class="text-[11px] font-semibold text-slate-700">Selector Dinámico (Sv)</span>
                          <span class="font-mono tabular-nums text-xs font-bold text-[#2563EB]">{{ fmt(state.inputs().sv) }} m</span>
                        </div>
                        <input
                          type="range"
                          min="0.20"
                          max="1.20"
                          step="0.05"
                          [value]="clamp(state.inputs().sv, 0.2, 1.2)"
                          (input)="onNum('sv', $event)"
                          class="w-full tech-slider"
                          aria-label="Separación entre viguetas en metros"
                        />
                        <div class="flex flex-wrap gap-1.5">
                          @for (svOpt of catalogs.separacionesRapidas; track svOpt) {
                            <button
                              type="button"
                              (click)="state.applySv(svOpt)"
                              class="px-2 py-0.5 text-[11px] font-mono tabular-nums font-semibold rounded-md border transition-colors cursor-pointer"
                              [class.bg-[#2563EB]]="isSame(state.inputs().sv, svOpt)"
                              [class.text-white]="isSame(state.inputs().sv, svOpt)"
                              [class.border-[#2563EB]]="isSame(state.inputs().sv, svOpt)"
                              [class.bg-white]="!isSame(state.inputs().sv, svOpt)"
                              [class.text-slate-700]="!isSame(state.inputs().sv, svOpt)"
                              [class.border-slate-300]="!isSame(state.inputs().sv, svOpt)"
                              [class.hover:border-[#2563EB]]="!isSame(state.inputs().sv, svOpt)"
                            >
                              {{ fmt(svOpt) }}m
                            </button>
                          }
                        </div>
                      </div>

                      <!-- Capacidades y peso por pieza (secundaria) -->
                      <div class="grid grid-cols-3 gap-2.5">
                        <div>
                          <label for="inp-phimn" class="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>φMn (1 pza)</span>
                            <app-info-tip key="phiMn" />
                          </label>
                          <div
                            class="flex items-stretch border rounded-lg overflow-hidden"
                            [class.border-slate-300]="state.inputs().joistCatalogId === 'custom'"
                            [class.bg-white]="state.inputs().joistCatalogId === 'custom'"
                            [class.border-slate-200]="state.inputs().joistCatalogId !== 'custom'"
                            [class.bg-slate-100]="state.inputs().joistCatalogId !== 'custom'"
                          >
                            <input
                              id="inp-phimn"
                              type="number"
                              step="0.1"
                              min="0"
                              [disabled]="state.inputs().joistCatalogId !== 'custom'"
                              [value]="state.inputs().phiMn"
                              (input)="onNum('phiMn', $event)"
                              class="w-full px-2 py-1.5 text-xs font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                            />
                            <span class="px-1.5 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500 shrink-0">kN·m</span>
                          </div>
                        </div>
                        <div>
                          <label for="inp-phivn" class="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>φVn (1 pza)</span>
                            <app-info-tip key="phiVn" />
                          </label>
                          <div
                            class="flex items-stretch border rounded-lg overflow-hidden"
                            [class.border-slate-300]="state.inputs().joistCatalogId === 'custom'"
                            [class.bg-white]="state.inputs().joistCatalogId === 'custom'"
                            [class.border-slate-200]="state.inputs().joistCatalogId !== 'custom'"
                            [class.bg-slate-100]="state.inputs().joistCatalogId !== 'custom'"
                          >
                            <input
                              id="inp-phivn"
                              type="number"
                              step="0.1"
                              min="0"
                              [disabled]="state.inputs().joistCatalogId !== 'custom'"
                              [value]="state.inputs().phiVn"
                              (input)="onNum('phiVn', $event)"
                              class="w-full px-2 py-1.5 text-xs font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                            />
                            <span class="px-1.5 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500 shrink-0">kN</span>
                          </div>
                        </div>
                        <div>
                          <label for="inp-sec-wt" class="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Peso (1 pza)</span>
                          </label>
                          <div
                            class="flex items-stretch border rounded-lg overflow-hidden"
                            [class.border-slate-300]="state.inputs().joistCatalogId === 'custom'"
                            [class.bg-white]="state.inputs().joistCatalogId === 'custom'"
                            [class.border-slate-200]="state.inputs().joistCatalogId !== 'custom'"
                            [class.bg-slate-100]="state.inputs().joistCatalogId !== 'custom'"
                          >
                            <input
                              id="inp-sec-wt"
                              type="number"
                              step="0.1"
                              min="0"
                              [disabled]="state.inputs().joistCatalogId !== 'custom'"
                              [value]="state.activeSecondaryWeightKgM()"
                              (input)="onNum('secondaryWeightKgM', $event)"
                              class="w-full px-2 py-1.5 text-xs font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                            />
                            <span class="px-1.5 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500 shrink-0">kg/m</span>
                          </div>
                        </div>
                      </div>
                      @if (state.results().secondaryMultiplier === 2) {
                        <p class="text-[11px] font-mono tabular-nums text-amber-800">
                          Efectivo doble (×2): φMn = <strong>{{ fmt(state.results().secondaryEffPhiMn, 1) }} kN·m</strong> · φVn = <strong>{{ fmt(state.results().secondaryEffPhiVn, 1) }} kN</strong> · Peso = <strong>{{ fmt(state.results().secondaryEffWeightKgM, 1) }} kg/m</strong>
                        </p>
                      }
                    }
                  </div>
                }

                <!-- BLOQUE B: VIGAS PRIMARIAS (CARGUERAS / SOPANDAS) -->
                @if (beamEditorTab() === 'both' || beamEditorTab() === 'primary') {
                  <div
                    class="border rounded-xl p-4 space-y-4 transition-opacity"
                    [class.border-orange-200]="state.results().primaryActive"
                    [class.bg-white]="state.results().primaryActive"
                    [class.border-slate-200]="!state.results().primaryActive"
                    [class.bg-slate-50]="!state.results().primaryActive"
                    [class.opacity-70]="!state.results().primaryActive"
                  >
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <label class="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          [checked]="state.results().primaryActive"
                          (change)="toggleBeamLevel('usePrimaryBeams', $event)"
                          class="w-4 h-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                        />
                        <span class="text-xs font-bold text-[#0F172A]">
                          <span class="inline-block w-2 h-2 rounded-full bg-orange-600 mr-1"></span>
                          Vigas Primarias (Cargueras)
                        </span>
                      </label>
                      <div class="flex items-center gap-1.5">
                        <span class="text-[11px] font-mono tabular-nums text-slate-500">
                          {{ state.results().primaryActive ? '+' + fmt(state.results().dVpKgf, 1) + ' kgf/m²' : 'Omitidas' }}
                        </span>
                        <app-info-tip key="beam_self_weight_prim" />
                      </div>
                    </div>

                    @if (state.results().primaryActive) {
                      <div class="space-y-2.5">
                        <div>
                          <label for="sel-prim-cat" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Perfil Comercial (Primaria)</span>
                            <app-info-tip key="primary_beam_check" />
                          </label>
                          <select
                            id="sel-prim-cat"
                            [value]="state.inputs().primaryBeamCatalogId"
                            (change)="onPrimaryBeamSelect($event)"
                            class="w-full px-3 py-2 text-sm font-medium text-[#0F172A] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                          >
                            @for (item of catalogs.viguetas; track item.id) {
                              <option [value]="item.id">
                                {{ item.name }}@if (!item.isCustom) { — {{ item.weightKgM }} kg/m · φMn {{ item.phiMn }} · φVn {{ item.phiVn }} }
                              </option>
                            }
                          </select>
                          <p class="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                            {{ state.selectedPrimaryBeam().sectionLabel }} · {{ fmt(state.results().primaryEffWeightKgM, 1) }} kg/m por eje
                          </p>
                        </div>

                        <div class="flex items-center justify-between gap-2 text-xs">
                          <span class="text-slate-600 font-medium inline-flex items-center gap-1">
                            Disposición por eje:
                            <app-info-tip key="beam_multiplier" />
                          </span>
                          <div class="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                            <button
                              type="button"
                              (click)="setBeamMultiplier('primaryBeamMultiplier', 1)"
                              class="px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors cursor-pointer"
                              [class.bg-white]="state.results().primaryMultiplier === 1"
                              [class.text-[#0F172A]]="state.results().primaryMultiplier === 1"
                              [class.shadow-xs]="state.results().primaryMultiplier === 1"
                              [class.text-slate-500]="state.results().primaryMultiplier !== 1"
                            >
                              Simple ×1
                            </button>
                            <button
                              type="button"
                              (click)="setBeamMultiplier('primaryBeamMultiplier', 2)"
                              class="px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors cursor-pointer"
                              [class.bg-orange-600]="state.results().primaryMultiplier === 2"
                              [class.text-white]="state.results().primaryMultiplier === 2"
                              [class.shadow-xs]="state.results().primaryMultiplier === 2"
                              [class.text-slate-500]="state.results().primaryMultiplier !== 2"
                            >
                              Doble ×2
                            </button>
                          </div>
                        </div>
                      </div>

                      <!-- Luz Lp y Separación Sp -->
                      <div class="grid grid-cols-2 gap-3">
                        <div>
                          <div class="flex items-center justify-between mb-1">
                            <label for="inp-lprim" class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Luz primaria (Lp)
                            </label>
                            <button
                              type="button"
                              (click)="state.syncPrimarySpanFromSx()"
                              class="text-[10px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                              title="Copiar separación de parales Sx"
                            >
                              Usar Sx ({{ fmt(state.inputs().propSx) }}m)
                            </button>
                          </div>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                            <input
                              id="inp-lprim"
                              type="number"
                              step="0.05"
                              min="0.1"
                              [value]="state.inputs().primarySpanM"
                              (input)="onNum('primarySpanM', $event)"
                              class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none"
                            />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                          </div>
                        </div>

                        <div>
                          <div class="flex items-center justify-between mb-1">
                            <label for="inp-sprim" class="text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Separación (Sp)
                            </label>
                            <label class="inline-flex items-center gap-1 text-[10px] text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                [checked]="state.inputs().primarySyncSpacing !== false"
                                (change)="toggleBeamLevel('primarySyncSpacing', $event)"
                                class="w-3 h-3 rounded border-slate-300 text-[#2563EB]"
                              />
                              <span>= L sec</span>
                            </label>
                          </div>
                          <div
                            class="flex items-stretch border rounded-lg overflow-hidden"
                            [class.border-slate-300]="state.inputs().primarySyncSpacing === false"
                            [class.bg-white]="state.inputs().primarySyncSpacing === false"
                            [class.border-slate-200]="state.inputs().primarySyncSpacing !== false"
                            [class.bg-slate-100]="state.inputs().primarySyncSpacing !== false"
                          >
                            <input
                              id="inp-sprim"
                              type="number"
                              step="0.05"
                              min="0.2"
                              [disabled]="state.inputs().primarySyncSpacing !== false"
                              [value]="state.results().primaryEffSpM"
                              (input)="onNum('primarySpacingM', $event)"
                              class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                            />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m</span>
                          </div>
                        </div>
                      </div>

                      <!-- Capacidades y peso por pieza (primaria) -->
                      <div class="grid grid-cols-3 gap-2.5">
                        <div>
                          <label for="inp-p-phimn" class="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>φMn (1 pza)</span>
                          </label>
                          <div
                            class="flex items-stretch border rounded-lg overflow-hidden"
                            [class.border-slate-300]="state.inputs().primaryBeamCatalogId === 'custom'"
                            [class.bg-white]="state.inputs().primaryBeamCatalogId === 'custom'"
                            [class.border-slate-200]="state.inputs().primaryBeamCatalogId !== 'custom'"
                            [class.bg-slate-100]="state.inputs().primaryBeamCatalogId !== 'custom'"
                          >
                            <input
                              id="inp-p-phimn"
                              type="number"
                              step="0.1"
                              min="0"
                              [disabled]="state.inputs().primaryBeamCatalogId !== 'custom'"
                              [value]="state.inputs().primaryPhiMn"
                              (input)="onNum('primaryPhiMn', $event)"
                              class="w-full px-2 py-1.5 text-xs font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                            />
                            <span class="px-1.5 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500 shrink-0">kN·m</span>
                          </div>
                        </div>
                        <div>
                          <label for="inp-p-phivn" class="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>φVn (1 pza)</span>
                          </label>
                          <div
                            class="flex items-stretch border rounded-lg overflow-hidden"
                            [class.border-slate-300]="state.inputs().primaryBeamCatalogId === 'custom'"
                            [class.bg-white]="state.inputs().primaryBeamCatalogId === 'custom'"
                            [class.border-slate-200]="state.inputs().primaryBeamCatalogId !== 'custom'"
                            [class.bg-slate-100]="state.inputs().primaryBeamCatalogId !== 'custom'"
                          >
                            <input
                              id="inp-p-phivn"
                              type="number"
                              step="0.1"
                              min="0"
                              [disabled]="state.inputs().primaryBeamCatalogId !== 'custom'"
                              [value]="state.inputs().primaryPhiVn"
                              (input)="onNum('primaryPhiVn', $event)"
                              class="w-full px-2 py-1.5 text-xs font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                            />
                            <span class="px-1.5 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500 shrink-0">kN</span>
                          </div>
                        </div>
                        <div>
                          <label for="inp-p-wt" class="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Peso (1 pza)</span>
                          </label>
                          <div
                            class="flex items-stretch border rounded-lg overflow-hidden"
                            [class.border-slate-300]="state.inputs().primaryBeamCatalogId === 'custom'"
                            [class.bg-white]="state.inputs().primaryBeamCatalogId === 'custom'"
                            [class.border-slate-200]="state.inputs().primaryBeamCatalogId !== 'custom'"
                            [class.bg-slate-100]="state.inputs().primaryBeamCatalogId !== 'custom'"
                          >
                            <input
                              id="inp-p-wt"
                              type="number"
                              step="0.1"
                              min="0"
                              [disabled]="state.inputs().primaryBeamCatalogId !== 'custom'"
                              [value]="state.activePrimaryWeightKgM()"
                              (input)="onNum('primaryWeightKgM', $event)"
                              class="w-full px-2 py-1.5 text-xs font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                            />
                            <span class="px-1.5 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500 shrink-0">kg/m</span>
                          </div>
                        </div>
                      </div>
                      @if (state.results().primaryMultiplier === 2) {
                        <p class="text-[11px] font-mono tabular-nums text-orange-800">
                          Efectivo doble (×2): φMn = <strong>{{ fmt(state.results().primaryEffPhiMn, 1) }} kN·m</strong> · φVn = <strong>{{ fmt(state.results().primaryEffPhiVn, 1) }} kN</strong> · Peso = <strong>{{ fmt(state.results().primaryEffWeightKgM, 1) }} kg/m</strong>
                        </p>
                      }
                    }
                  </div>
                }

                <!-- Criterio de cortante y método alternativo -->
                <div class="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span class="text-slate-600 font-medium inline-flex items-center gap-1">Fórmula de cortante: <app-info-tip key="shear_criterion" /></span>
                  <div class="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      (click)="state.patchInputs({ shearCriterion: 'standard' })"
                      class="px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors"
                      [class.bg-white]="state.inputs().shearCriterion === 'standard'"
                      [class.text-[#0F172A]]="state.inputs().shearCriterion === 'standard'"
                      [class.shadow-xs]="state.inputs().shearCriterion === 'standard'"
                      [class.text-slate-500]="state.inputs().shearCriterion !== 'standard'"
                    >
                      wL / 2
                    </button>
                    <button
                      type="button"
                      (click)="state.patchInputs({ shearCriterion: 'conservative' })"
                      class="px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors"
                      [class.bg-white]="state.inputs().shearCriterion === 'conservative'"
                      [class.text-[#0F172A]]="state.inputs().shearCriterion === 'conservative'"
                      [class.shadow-xs]="state.inputs().shearCriterion === 'conservative'"
                      [class.text-slate-500]="state.inputs().shearCriterion !== 'conservative'"
                      title="Criterio conservador (reacción total) usado en el PDF pág. 12-13"
                    >
                      wL (PDF)
                    </button>
                  </div>
                </div>

                <div class="flex items-center justify-between pt-2">
                  <button type="button" (click)="activeTab.set(1)" class="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0F172A]">
                    <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_back</mat-icon>
                    Losa y Vigas
                  </button>
                  <button
                    type="button"
                    (click)="activeTab.set(3)"
                    class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    Siguiente: Parales
                    <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_forward</mat-icon>
                  </button>
                </div>
              </div>
            }

            <!-- PESTAÑA 3: PARALES / PUNTALES POR ALTURA H (2 MODOS) -->
            @if (activeTab() === 3) {
              <div class="p-5 space-y-4">
                <!-- Selector de Modo (Modo 1: Auditoría | Modo 2: Diseño Sx×Sy) -->
                <div>
                  <p class="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    <span>Modo de Análisis de Apuntalamiento</span>
                    <app-info-tip key="prop_mode" />
                  </p>
                  <div class="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      (click)="state.setPropDesignMode('audit')"
                      class="py-2 px-2 rounded-md text-xs font-semibold transition-colors text-center"
                      [class.bg-white]="state.inputs().propDesignMode === 'audit'"
                      [class.text-[#0F172A]]="state.inputs().propDesignMode === 'audit'"
                      [class.shadow-xs]="state.inputs().propDesignMode === 'audit'"
                      [class.text-slate-600]="state.inputs().propDesignMode !== 'audit'"
                    >
                      1. Auditoría de Plano
                    </button>
                    <button
                      type="button"
                      (click)="state.setPropDesignMode('design')"
                      class="py-2 px-2 rounded-md text-xs font-semibold transition-colors text-center"
                      [class.bg-white]="state.inputs().propDesignMode === 'design'"
                      [class.text-[#2563EB]]="state.inputs().propDesignMode === 'design'"
                      [class.shadow-xs]="state.inputs().propDesignMode === 'design'"
                      [class.text-slate-600]="state.inputs().propDesignMode !== 'design'"
                    >
                      2. Diseño Directo Sx×Sy
                    </button>
                  </div>
                </div>

                <div>
                  <label for="sel-prop-cat" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    <span>Referencia de Puntal / Paral</span>
                    <app-info-tip key="prop_catalog" />
                  </label>
                  <select
                    id="sel-prop-cat"
                    [value]="state.inputs().propCatalogId"
                    (change)="onPropSelect($event)"
                    class="w-full px-3 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                  >
                    @for (p of catalogs.parales; track p.id) {
                      <option [value]="p.id">{{ p.name }} ({{ p.summaryLabel }})</option>
                    }
                  </select>
                </div>

                <!-- Altura libre de apuntalamiento H -->
                <div class="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <label for="inp-clear-h" class="flex items-center gap-1 text-xs font-semibold text-slate-700">
                      <span>Altura libre apuntalamiento (H)</span>
                      <app-info-tip key="clearHeight" />
                    </label>
                    <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white w-28">
                      <input
                        id="inp-clear-h"
                        type="number"
                        step="0.05"
                        min="1.0"
                        max="12.0"
                        [value]="state.inputs().clearHeight"
                        (input)="onHeightInput($event)"
                        class="w-full px-2 py-1 text-xs font-mono tabular-nums font-bold text-[#2563EB] outline-none"
                      />
                      <span class="px-2 flex items-center bg-slate-100 border-l border-slate-200 text-[10px] font-mono text-slate-500">m</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="1.50"
                    max="6.50"
                    step="0.05"
                    [value]="clamp(state.inputs().clearHeight, 1.5, 6.5)"
                    (input)="onHeightInput($event)"
                    class="w-full tech-slider"
                    aria-label="Altura libre de apuntalamiento en metros"
                  />
                  <div class="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>1.50 m</span>
                    <span>3.00 m</span>
                    <span>4.50 m</span>
                    <span>6.50 m</span>
                  </div>

                  @if (state.results().propOutOfRange) {
                    <div class="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-700 text-xs font-semibold">
                      <mat-icon class="!text-[16px] !w-[16px] !h-[16px] shrink-0 mt-0.5">error</mat-icon>
                      <span>{{ state.results().propRangeMessage || 'Altura fuera de rango para este puntal' }}</span>
                    </div>
                  }

                  <!-- Regla Ingenieril de Seguridad: Tacos individuales vs Torres de Carga (H vs 3.60m) -->
                  @if (isIndividualProp()) {
                    @if (state.inputs().clearHeight <= 3.6) {
                      <div class="flex items-start gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px]">
                        <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-emerald-600 shrink-0 mt-0.5">verified_user</mat-icon>
                        <span>Altura óptima para apuntalamiento con tacos individuales (H ≤ 3.60 m).</span>
                      </div>
                    } @else {
                      <div class="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] space-y-2">
                        <div class="flex items-start gap-2">
                          <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-amber-600 shrink-0 mt-0.5">warning</mat-icon>
                          <span>
                            <strong>Precaución por esbeltez y pandeo (H &gt; 3.60 m):</strong> En obra se recomienda cambiar a Torres de Carga (Andamiaje) o arriostrar los tacos en ambos sentidos.
                          </span>
                        </div>
                        <button
                          type="button"
                          (click)="state.switchToHeavyTower()"
                          class="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-md transition-colors"
                        >
                          <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">swap_horiz</mat-icon>
                          Cambiar a Torre de Cimbra (5000 kgf)
                        </button>
                      </div>
                    }
                  }

                  @if (state.selectedCommercialProp().tiers.length > 0 && !state.selectedCommercialProp().fixedCapacityKg) {
                    <div class="flex flex-wrap gap-1.5 pt-1 text-[11px] font-mono">
                      @for (tier of state.selectedCommercialProp().tiers; track tier.maxH) {
                        <span
                          class="px-2 py-0.5 rounded border"
                          [class.bg-blue-50]="!state.results().propOutOfRange && state.inputs().phiRn === tier.capacityKg"
                          [class.border-blue-300]="!state.results().propOutOfRange && state.inputs().phiRn === tier.capacityKg"
                          [class.text-[#2563EB]]="!state.results().propOutOfRange && state.inputs().phiRn === tier.capacityKg"
                          [class.font-semibold]="!state.results().propOutOfRange && state.inputs().phiRn === tier.capacityKg"
                          [class.bg-white]="state.results().propOutOfRange || state.inputs().phiRn !== tier.capacityKg"
                          [class.border-slate-200]="state.results().propOutOfRange || state.inputs().phiRn !== tier.capacityKg"
                          [class.text-slate-500]="state.results().propOutOfRange || state.inputs().phiRn !== tier.capacityKg"
                        >
                          ≤{{ fmt(tier.maxH) }}m: {{ tier.capacityKg }} kgf
                        </span>
                      }
                    </div>
                  }
                </div>

                <!-- MODO 1: AUDITORÍA DE PLANO EXISTENTE -->
                @if (state.inputs().propDesignMode === 'audit') {
                  <div class="space-y-3 pt-1">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-semibold text-slate-700 inline-flex items-center gap-1">
                        Entrada de Área Aferente:
                        <app-info-tip [key]="state.inputs().auditInputMode === 'distances' ? 'neighbor_dist' : 'aaf_c'" />
                      </span>
                      <div class="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md text-[11px]">
                        <button
                          type="button"
                          (click)="state.patchInputs({ auditInputMode: 'direct' })"
                          class="px-2 py-1 rounded font-semibold transition-colors"
                          [class.bg-white]="state.inputs().auditInputMode === 'direct'"
                          [class.text-[#0F172A]]="state.inputs().auditInputMode === 'direct'"
                          [class.shadow-xs]="state.inputs().auditInputMode === 'direct'"
                          [class.text-slate-500]="state.inputs().auditInputMode !== 'direct'"
                        >
                          Directa
                        </button>
                        <button
                          type="button"
                          (click)="state.patchInputs({ auditInputMode: 'distances' })"
                          class="px-2 py-1 rounded font-semibold transition-colors"
                          [class.bg-white]="state.inputs().auditInputMode === 'distances'"
                          [class.text-[#0F172A]]="state.inputs().auditInputMode === 'distances'"
                          [class.shadow-xs]="state.inputs().auditInputMode === 'distances'"
                          [class.text-slate-500]="state.inputs().auditInputMode !== 'distances'"
                        >
                          4 Distancias
                        </button>
                      </div>
                    </div>

                    @if (state.inputs().auditInputMode === 'direct') {
                      <div class="grid grid-cols-2 gap-3">
                        <div>
                          <label for="inp-aafc" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Área (A_afc)</span>
                            <app-info-tip key="aaf_c" />
                          </label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                            <input id="inp-aafc" type="number" step="0.05" min="0" [value]="state.inputs().aAfC" (input)="onNum('aAfC', $event)" class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none" />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">m²</span>
                          </div>
                        </div>
                        <div>
                          <label for="inp-phirn" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                            <span>Capacidad (φRn)</span>
                            <app-info-tip key="phiRn" />
                          </label>
                          <div
                            class="flex items-stretch border rounded-lg overflow-hidden"
                            [class.border-slate-300]="state.inputs().propCatalogId === 'custom'"
                            [class.bg-white]="state.inputs().propCatalogId === 'custom'"
                            [class.border-slate-200]="state.inputs().propCatalogId !== 'custom'"
                            [class.bg-slate-100]="state.inputs().propCatalogId !== 'custom'"
                          >
                            <input
                              id="inp-phirn"
                              type="number"
                              step="50"
                              min="0"
                              [disabled]="state.inputs().propCatalogId !== 'custom'"
                              [value]="state.inputs().phiRn"
                              (input)="onNum('phiRn', $event)"
                              class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                            />
                            <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">kgf</span>
                          </div>
                        </div>
                      </div>
                    } @else {
                      <div class="grid grid-cols-2 gap-2.5">
                        <div>
                          <label for="inp-lizq" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">L_izq</label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                            <input id="inp-lizq" type="number" step="0.05" min="0" [value]="state.inputs().lIzq" (input)="onNum('lIzq', $event)" class="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums outline-none" />
                            <span class="px-2 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500">m</span>
                          </div>
                        </div>
                        <div>
                          <label for="inp-lder" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">L_der</label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                            <input id="inp-lder" type="number" step="0.05" min="0" [value]="state.inputs().lDer" (input)="onNum('lDer', $event)" class="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums outline-none" />
                            <span class="px-2 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500">m</span>
                          </div>
                        </div>
                        <div>
                          <label for="inp-lsup" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">L_sup</label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                            <input id="inp-lsup" type="number" step="0.05" min="0" [value]="state.inputs().lSup" (input)="onNum('lSup', $event)" class="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums outline-none" />
                            <span class="px-2 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500">m</span>
                          </div>
                        </div>
                        <div>
                          <label for="inp-linf" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">L_inf</label>
                          <div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">
                            <input id="inp-linf" type="number" step="0.05" min="0" [value]="state.inputs().lInf" (input)="onNum('lInf', $event)" class="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums outline-none" />
                            <span class="px-2 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500">m</span>
                          </div>
                        </div>
                      </div>
                      <div class="px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 font-mono tabular-nums text-[11px] text-blue-900">
                        A_afc = ({{ fmt(state.inputs().lIzq) }}/2 + {{ fmt(state.inputs().lDer) }}/2) · ({{ fmt(state.inputs().lSup) }}/2 + {{ fmt(state.inputs().lInf) }}/2) =
                        <strong class="text-[#2563EB]">{{ fmt(state.results().effectiveAaf) }} m²</strong>
                      </div>
                      <div>
                        <label for="inp-phirn-dist" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                          <span>Capacidad (φRn)</span>
                          <app-info-tip key="phiRn" />
                        </label>
                        <div
                          class="flex items-stretch border rounded-lg overflow-hidden"
                          [class.border-slate-300]="state.inputs().propCatalogId === 'custom'"
                          [class.bg-white]="state.inputs().propCatalogId === 'custom'"
                          [class.border-slate-200]="state.inputs().propCatalogId !== 'custom'"
                          [class.bg-slate-100]="state.inputs().propCatalogId !== 'custom'"
                        >
                          <input
                            id="inp-phirn-dist"
                            type="number"
                            step="50"
                            min="0"
                            [disabled]="state.inputs().propCatalogId !== 'custom'"
                            [value]="state.inputs().phiRn"
                            (input)="onNum('phiRn', $event)"
                            class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                          />
                          <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">kgf</span>
                        </div>
                      </div>
                    }
                  </div>
                } @else {
                  <!-- MODO 2: DISEÑO DIRECTO POR CATÁLOGO (Sx × Sy) -->
                  <div class="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-semibold text-blue-900 inline-flex items-center gap-1">
                        Área Aferente Máx. Permitida <app-info-tip key="aaf_max" />
                      </span>
                      <span class="font-mono tabular-nums text-lg font-bold text-[#2563EB]">
                        {{ fmt(state.results().aAfMax) }} m²
                      </span>
                    </div>
                    <p class="font-mono text-[11px] text-blue-700">
                      A_af,max = φRn / W_TC = {{ state.results().propOutOfRange ? 0 : fmt(state.inputs().phiRn, 0) }} / {{ fmt(state.results().wtcKgf) }}
                    </p>
                    <div class="pt-2 border-t border-blue-200 flex items-center justify-between text-xs">
                      <span class="text-slate-700 font-medium">Modulación activa:</span>
                      <span class="font-mono tabular-nums font-bold text-[#0F172A]">
                        {{ fmt(state.inputs().propSx) }}m × {{ fmt(state.inputs().propSy) }}m ({{ fmt(state.results().effectiveAaf) }} m²)
                      </span>
                    </div>
                    <p class="text-[11px] text-slate-600">
                      Selecciona una celda verde en la <strong>Matriz 6×6 (Sx × Sy)</strong> del panel derecho para fijar la cuadrícula definitiva y actualizar el plano SVG.
                    </p>
                  </div>

                  <div>
                    <label for="inp-phirn-des" class="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      <span>Capacidad del Puntal (φRn)</span>
                      <app-info-tip key="phiRn" />
                    </label>
                    <div
                      class="flex items-stretch border rounded-lg overflow-hidden"
                      [class.border-slate-300]="state.inputs().propCatalogId === 'custom'"
                      [class.bg-white]="state.inputs().propCatalogId === 'custom'"
                      [class.border-slate-200]="state.inputs().propCatalogId !== 'custom'"
                      [class.bg-slate-100]="state.inputs().propCatalogId !== 'custom'"
                    >
                      <input
                        id="inp-phirn-des"
                        type="number"
                        step="50"
                        min="0"
                        [disabled]="state.inputs().propCatalogId !== 'custom'"
                        [value]="state.inputs().phiRn"
                        (input)="onNum('phiRn', $event)"
                        class="w-full px-3 py-2 text-sm font-mono tabular-nums outline-none disabled:bg-slate-100 disabled:text-slate-600"
                      />
                      <span class="px-2.5 flex items-center bg-slate-100 border-l border-slate-200 text-xs font-mono text-slate-500 shrink-0">kgf</span>
                    </div>
                  </div>
                }

                <div class="flex items-center justify-between pt-2">
                  <button type="button" (click)="activeTab.set(2)" class="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0F172A]">
                    <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_back</mat-icon>
                    Viguetas
                  </button>
                  <button
                    type="button"
                    (click)="state.activeView.set('catalog')"
                    class="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    Ver tabla completa del PDF
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">open_in_new</mat-icon>
                  </button>
                </div>
              </div>
            }
          </div>

          <!-- Metadatos del proyecto editables (colapsable) -->
          <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 space-y-3">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-500">Datos para Encabezado de Memoria</h3>
            <div class="grid grid-cols-1 gap-2.5">
              <input
                type="text"
                [value]="state.inputs().projectName"
                (input)="onText('projectName', $event)"
                placeholder="Nombre del proyecto"
                class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
              />
              <div class="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  [value]="state.inputs().slabLabel"
                  (input)="onText('slabLabel', $event)"
                  placeholder="Elemento / Nivel"
                  class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
                <input
                  type="text"
                  [value]="state.inputs().engineer"
                  (input)="onText('engineer', $event)"
                  placeholder="Responsable"
                  class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          </div>
        </aside>

        <!-- PANEL DERECHO (60%): Dashboard en tiempo real -->
        <section class="lg:col-span-7 print-full-width space-y-5">
          <!-- Encabezado formal exclusivo para impresión / PDF -->
          <div class="print-only border-b-2 border-[#0F172A] pb-3 mb-4">
            <div class="flex items-start justify-between">
              <div>
                <h1 class="text-xl font-bold text-[#0F172A]">Memoria de Cálculo — Cargas y Chequeo de Formaletería</h1>
                <p class="text-xs text-slate-600 mt-0.5">
                  {{ state.inputs().projectName }} · {{ state.inputs().slabLabel }}
                </p>
              </div>
              <div class="text-right text-[11px] font-mono text-slate-600">
                <p>{{ state.inputs().engineer }}</p>
                <p>Losa: {{ state.inputs().slabType.toUpperCase() }} · H={{ fmt(state.inputs().clearHeight) }} m</p>
              </div>
            </div>
          </div>

          <!-- 1. VISOR GRÁFICO CAD DINÁMICO (SVG) -->
          <app-cad-diagrams [inputs]="state.inputs()" [results]="state.results()" />

          <!-- 2. FILA DE 4 KPIs HORIZONTALES -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 print-break-avoid">
            <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-sm print-flat">
              <p class="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <span>Carga Muerta Losa (Dc)</span>
                <app-info-tip key="dc" class="no-print" />
              </p>
              <p class="font-mono tabular-nums text-xl font-bold text-[#0F172A] mt-1">
                {{ fmt(state.results().dcKgf) }}
              </p>
              <p class="font-mono tabular-nums text-[11px] text-slate-500 mt-0.5">
                kgf/m² · {{ fmt(state.results().dcKn) }} kN/m²
              </p>
            </div>

            <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-sm print-flat">
              <p class="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <span>Carga Losa (W_TCL)</span>
                <app-info-tip key="wtcl" class="no-print" />
              </p>
              <p class="font-mono tabular-nums text-xl font-bold text-[#0F172A] mt-1">
                {{ fmt(state.results().wtclKgf) }}
              </p>
              <p class="font-mono tabular-nums text-[11px] text-slate-500 mt-0.5">
                kgf/m² · {{ fmt(state.results().wtclKn) }} kN/m²
              </p>
            </div>

            <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-sm print-flat">
              <p class="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <span>Carga Vigas (Dva)</span>
                <app-info-tip key="dva" class="no-print" />
              </p>
              <p class="font-mono tabular-nums text-xl font-bold text-[#0F172A] mt-1">
                {{ fmt(state.results().dvaKgf) }}
              </p>
              <p class="font-mono tabular-nums text-[11px] text-slate-500 mt-0.5">
                kgf/m² · {{ fmt(state.results().dvaKn) }} kN/m²
              </p>
            </div>

            <div class="border-2 border-blue-500 bg-blue-50/40 rounded-xl p-4 shadow-sm print-flat">
              <p class="text-[11px] font-semibold text-blue-700 flex items-center gap-1">
                <span>Carga Total (W_TC)</span>
                <app-info-tip key="wtc" class="no-print" />
              </p>
              <p class="font-mono tabular-nums text-2xl font-bold text-[#0F172A] mt-0.5">
                {{ fmt(state.results().wtcKgf) }}
              </p>
              <p class="font-mono tabular-nums text-[11px] text-blue-700 font-medium mt-0.5">
                kgf/m² · {{ fmt(state.results().wtcKn) }} kN/m²
              </p>
            </div>
          </div>

          <!-- 2B. CASCADA DE PESO ACUMULADO (INCLUYE VIGAS DE FORMALETA) -->
          <div class="bg-white border border-[#E2E8F0] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs print-flat">
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono tabular-nums text-slate-700">
              <span class="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Peso acumulado a parales:
              </span>
              <span>
                W_TC <strong>{{ fmt(state.results().wtcKgf, 1) }}</strong>
              </span>
              <span class="text-slate-400">+</span>
              <span class="inline-flex items-center gap-1" [class.text-slate-400]="!state.results().secondaryActive">
                D_vs
                <strong [class.text-amber-700]="state.results().secondaryActive">{{ fmt(state.results().dVsKgf, 1) }}</strong>
                <app-info-tip key="beam_self_weight_sec" class="no-print" />
              </span>
              <span class="text-slate-400">+</span>
              <span class="inline-flex items-center gap-1" [class.text-slate-400]="!state.results().primaryActive">
                D_vp
                <strong [class.text-orange-700]="state.results().primaryActive">{{ fmt(state.results().dVpKgf, 1) }}</strong>
                <app-info-tip key="beam_self_weight_prim" class="no-print" />
              </span>
            </div>
            <div class="inline-flex items-center gap-1.5 font-mono tabular-nums text-sm font-bold text-[#0F172A]">
              <span class="text-slate-400">=</span>
              <span class="text-[#2563EB]">{{ fmt(state.results().wtcAccumKgf, 1) }} kgf/m²</span>
              <span class="text-[11px] font-normal text-slate-500">({{ fmt(state.results().wtcAccumKn, 2) }} kN/m²)</span>
              <app-info-tip key="wtc_accum" class="no-print" />
            </div>
          </div>

          <!-- 3. MEDIDORES DE CAPACIDAD (GAUGE / BARRAS DE 3 NIVELES) -->
          <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 space-y-5 print-flat print-break-avoid">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                  <span>Verificación Estructural (Demanda / Capacidad)</span>
                  <app-info-tip key="util_pct" class="no-print" />
                </h2>
                <p class="text-[11px] text-slate-500">
                  Sec: {{ state.results().secondaryActive ? state.selectedCommercialJoist().name + ' (×' + state.results().secondaryMultiplier + ')' : 'Omitidas' }}
                  · Prim: {{ state.results().primaryActive ? state.selectedPrimaryBeam().name + ' (×' + state.results().primaryMultiplier + ')' : 'Omitidas' }}
                  · {{ state.selectedCommercialProp().name }}
                </p>
              </div>
              <span
                class="inline-flex items-center gap-1 text-xs font-bold"
                [class.text-emerald-700]="state.results().allOk"
                [class.text-red-600]="!state.results().allOk"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">
                  {{ state.results().allOk ? 'check_circle' : 'warning' }}
                </mat-icon>
                {{ state.results().allOk ? 'SISTEMA CUMPLE' : 'REQUIERE AJUSTE' }}
              </span>
            </div>

            <!-- BLOQUE SECUNDARIAS -->
            <div class="space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span class="font-bold uppercase tracking-wider text-amber-800">
                  Vigas Secundarias (Viguetas) · {{ state.results().secondaryActive ? state.selectedCommercialJoist().name + ' · ×' + state.results().secondaryMultiplier + ' · Sv=' + fmt(state.inputs().sv) + 'm · L=' + fmt(state.inputs().lVigueta) + 'm' : 'Omitidas' }}
                </span>
                @if (state.results().secondaryActive) {
                  <span class="font-mono tabular-nums text-slate-500">
                    w = {{ fmt(state.results().wKgfM, 1) }} kgf/m (incl. {{ fmt(state.results().secondaryEffWeightKgM, 1) }} kg/m propio)
                  </span>
                }
              </div>

              @if (state.results().secondaryActive) {
                <!-- Cortante Secundaria -->
                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span class="font-semibold text-[#0F172A] inline-flex items-center gap-1">
                      Secundaria — Cortante (Vu ≤ φVn)
                      <span class="font-mono font-normal text-slate-400">
                        [{{ state.inputs().shearCriterion === 'standard' ? 'wL/2' : 'wL' }}]
                      </span>
                      <app-info-tip key="vu_joist" class="no-print" />
                    </span>
                    <div class="flex items-center gap-2 font-mono tabular-nums">
                      <span class="text-slate-700">
                        {{ fmt(state.results().vuKn) }} / {{ fmt(state.results().secondaryEffPhiVn) }} kN
                      </span>
                      <span class="font-bold" [class]="statusTextClass(state.results().shearStatus)">
                        {{ fmt(state.results().shearUtilPct, 1) }}% · {{ statusLabel(state.results().shearStatus) }}
                      </span>
                    </div>
                  </div>
                  <div class="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div
                      class="h-full transition-all duration-200"
                      [class]="statusBarClass(state.results().shearStatus)"
                      [style.width.%]="clamp(state.results().shearUtilPct, 0, 100)"
                    ></div>
                  </div>
                </div>

                <!-- Momento Secundaria -->
                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span class="font-semibold text-[#0F172A] inline-flex items-center gap-1">
                      Secundaria — Momento Flector (Mu ≤ φMn)
                      <span class="font-mono font-normal text-slate-400">[wL²/8]</span>
                      <app-info-tip key="mu_joist" class="no-print" />
                    </span>
                    <div class="flex items-center gap-2 font-mono tabular-nums">
                      <span class="text-slate-700">
                        {{ fmt(state.results().muKnm) }} / {{ fmt(state.results().secondaryEffPhiMn) }} kN·m
                      </span>
                      <span class="font-bold" [class]="statusTextClass(state.results().momentStatus)">
                        {{ fmt(state.results().momentUtilPct, 1) }}% · {{ statusLabel(state.results().momentStatus) }}
                      </span>
                    </div>
                  </div>
                  <div class="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div
                      class="h-full transition-all duration-200"
                      [class]="statusBarClass(state.results().momentStatus)"
                      [style.width.%]="clamp(state.results().momentUtilPct, 0, 100)"
                    ></div>
                  </div>
                  @if (!state.results().joistOk && state.results().svMaxRecommended > 0) {
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                      <span class="font-mono tabular-nums">
                        Separación máxima recomendada: <strong>Sv,max = {{ fmt(state.results().svMaxRecommended) }} m</strong>
                      </span>
                      <div class="flex items-center gap-1.5 no-print">
                        @if (state.results().secondaryMultiplier === 1) {
                          <button
                            type="button"
                            (click)="setBeamMultiplier('secondaryBeamMultiplier', 2)"
                            class="px-2.5 py-1 text-[11px] font-semibold bg-white border border-red-300 text-red-700 hover:bg-red-100 rounded-md cursor-pointer"
                          >
                            Probar Doble ×2
                          </button>
                        }
                        <button
                          type="button"
                          (click)="state.applyOptimalSv()"
                          class="px-2.5 py-1 text-[11px] font-semibold bg-red-600 hover:bg-red-700 text-white rounded-md cursor-pointer"
                        >
                          Aplicar Sv óptima
                        </button>
                      </div>
                    </div>
                  }
                </div>
              } @else {
                <p class="text-xs text-slate-500 italic">Nivel desactivado en la configuración de vigas (no aporta peso propio ni piezas al BOM).</p>
              }
            </div>

            <!-- BLOQUE PRIMARIAS -->
            <div class="space-y-3 pt-3 border-t border-slate-100">
              <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span class="font-bold uppercase tracking-wider text-orange-800 inline-flex items-center gap-1">
                  Vigas Primarias (Cargueras) · {{ state.results().primaryActive ? state.selectedPrimaryBeam().name + ' · ×' + state.results().primaryMultiplier + ' · Sp=' + fmt(state.results().primaryEffSpM) + 'm · Lp=' + fmt(state.inputs().primarySpanM) + 'm' : 'Omitidas' }}
                  <app-info-tip key="primary_beam_check" class="no-print" />
                </span>
                @if (state.results().primaryActive) {
                  <span class="font-mono tabular-nums text-slate-500">
                    w_p = {{ fmt(state.results().primaryWKgfM, 1) }} kgf/m (incl. D_vs + {{ fmt(state.results().primaryEffWeightKgM, 1) }} kg/m propio)
                  </span>
                }
              </div>

              @if (state.results().primaryActive) {
                <!-- Cortante Primaria -->
                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span class="font-semibold text-[#0F172A] inline-flex items-center gap-1">
                      Primaria — Cortante (Vu ≤ φVn)
                      <span class="font-mono font-normal text-slate-400">
                        [{{ state.inputs().shearCriterion === 'standard' ? 'w_p·Lp/2' : 'w_p·Lp' }}]
                      </span>
                    </span>
                    <div class="flex items-center gap-2 font-mono tabular-nums">
                      <span class="text-slate-700">
                        {{ fmt(state.results().primaryVuKn) }} / {{ fmt(state.results().primaryEffPhiVn) }} kN
                      </span>
                      <span class="font-bold" [class]="statusTextClass(state.results().primaryShearStatus)">
                        {{ fmt(state.results().primaryShearUtilPct, 1) }}% · {{ statusLabel(state.results().primaryShearStatus) }}
                      </span>
                    </div>
                  </div>
                  <div class="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div
                      class="h-full transition-all duration-200"
                      [class]="statusBarClass(state.results().primaryShearStatus)"
                      [style.width.%]="clamp(state.results().primaryShearUtilPct, 0, 100)"
                    ></div>
                  </div>
                </div>

                <!-- Momento Primaria -->
                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span class="font-semibold text-[#0F172A] inline-flex items-center gap-1">
                      Primaria — Momento Flector (Mu ≤ φMn)
                      <span class="font-mono font-normal text-slate-400">[w_p·Lp²/8]</span>
                    </span>
                    <div class="flex items-center gap-2 font-mono tabular-nums">
                      <span class="text-slate-700">
                        {{ fmt(state.results().primaryMuKnm) }} / {{ fmt(state.results().primaryEffPhiMn) }} kN·m
                      </span>
                      <span class="font-bold" [class]="statusTextClass(state.results().primaryMomentStatus)">
                        {{ fmt(state.results().primaryMomentUtilPct, 1) }}% · {{ statusLabel(state.results().primaryMomentStatus) }}
                      </span>
                    </div>
                  </div>
                  <div class="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div
                      class="h-full transition-all duration-200"
                      [class]="statusBarClass(state.results().primaryMomentStatus)"
                      [style.width.%]="clamp(state.results().primaryMomentUtilPct, 0, 100)"
                    ></div>
                  </div>
                  @if (!state.results().primaryOk) {
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                      <span class="font-mono tabular-nums">
                        Máx. admisible: <strong>Lp,max = {{ fmt(state.results().primaryLpMaxRecommended) }} m</strong>
                        @if (state.results().primarySpMaxRecommended > 0) {
                          · <strong>Sp,max = {{ fmt(state.results().primarySpMaxRecommended) }} m</strong>
                        }
                      </span>
                      @if (state.results().primaryMultiplier === 1) {
                        <button
                          type="button"
                          (click)="setBeamMultiplier('primaryBeamMultiplier', 2)"
                          class="px-2.5 py-1 text-[11px] font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-md no-print cursor-pointer"
                        >
                          Cambiar a Doble ×2
                        </button>
                      }
                    </div>
                  }
                </div>
              } @else {
                <p class="text-xs text-slate-500 italic">Nivel desactivado en la configuración de vigas (no aporta peso propio ni piezas al BOM).</p>
              }
            </div>

            <!-- Paral / Puntal Axial -->
            <div class="space-y-1.5 pt-3 border-t border-slate-100">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="font-semibold text-[#0F172A] inline-flex flex-wrap items-center gap-1">
                  Parales / Puntales — Carga Axial (W_paral ≤ φRn)
                  <span class="font-mono font-normal text-slate-400">
                    [W_acum={{ fmt(state.results().wtcAccumKgf, 1) }} · H={{ fmt(state.inputs().clearHeight) }}m · Aaf={{ fmt(state.results().effectiveAaf) }}m²@if (state.inputs().propDesignMode === 'design') { · {{ fmt(state.inputs().propSx) }}×{{ fmt(state.inputs().propSy) }}m }]
                  </span>
                  <app-info-tip key="w_paral" class="no-print" />
                </span>
                <div class="flex items-center gap-2 font-mono tabular-nums">
                  <span class="text-slate-700">
                    {{ fmt(state.results().wParalKgf) }} / {{ state.results().propOutOfRange ? '0' : fmt(state.inputs().phiRn, 0) }} kgf
                  </span>
                  <span class="font-bold" [class]="statusTextClass(state.results().propStatus)">
                    @if (state.results().propOutOfRange) {
                      FUERA DE RANGO · FALLA
                    } @else {
                      {{ fmt(state.results().propUtilPct, 1) }}% · {{ statusLabel(state.results().propStatus) }}
                    }
                  </span>
                </div>
              </div>
              <div class="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                <div
                  class="h-full transition-all duration-200"
                  [class]="statusBarClass(state.results().propStatus)"
                  [style.width.%]="state.results().propOutOfRange ? 100 : clamp(state.results().propUtilPct, 0, 100)"
                ></div>
              </div>

              @if (state.results().propOutOfRange) {
                <div class="flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-semibold">
                  <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">error_outline</mat-icon>
                  <span>{{ state.results().propRangeMessage }}</span>
                </div>
              } @else if (!state.results().propOk && state.results().aAfMax > 0) {
                <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  <span class="font-mono tabular-nums">
                    A_af,max = <strong>{{ fmt(state.results().aAfMax) }} m²</strong> · Espaciamiento cuadrado sugerido:
                    <strong>{{ fmt(state.results().squareSpacingMax) }} m × {{ fmt(state.results().squareSpacingMax) }} m</strong>
                  </span>
                  <button
                    type="button"
                    (click)="state.applyOptimalAaf()"
                    class="px-2.5 py-1 text-[11px] font-semibold bg-red-600 hover:bg-red-700 text-white rounded-md no-print"
                  >
                    Aplicar A_af óptima
                  </button>
                </div>
              }
            </div>
          </div>

          <!-- 3B. MATRIZ INTERACTIVA 6×6 DE MODULACIONES COMERCIALES (MODO 2: DISEÑO DIRECTO) -->
          @if (state.inputs().propDesignMode === 'design') {
            <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 print-flat print-break-avoid">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 class="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                    <span>Matriz de Modulaciones Comerciales de Parales (Sx × Sy)</span>
                    <app-info-tip key="prop_matrix" class="no-print" />
                  </h2>
                  <p class="text-[11px] text-slate-500 font-mono tabular-nums">
                    A_af,max = φRn / W_TC = <strong class="text-[#2563EB]">{{ fmt(state.results().aAfMax) }} m²</strong>
                    · Activa: <strong>{{ fmt(state.inputs().propSx) }}m × {{ fmt(state.inputs().propSy) }}m</strong>
                  </p>
                </div>
                <span class="text-[11px] text-emerald-700 font-medium no-print">
                  Clic en celda verde para diseñar
                </span>
              </div>

              <div class="overflow-x-auto">
                <table class="w-full text-[11px] border-separate border-spacing-1">
                  <thead>
                    <tr class="text-slate-500 font-mono">
                      <th class="p-1.5 text-left font-sans font-semibold text-[10px] uppercase">Sy / Sx</th>
                      @for (sx of catalogs.modulacionesParales; track sx) {
                        <th class="p-1.5 text-center font-semibold">{{ fmt(sx) }} m</th>
                      }
                    </tr>
                  </thead>
                  <tbody class="font-mono tabular-nums">
                    @for (row of state.propModulationMatrix(); track row[0].sy) {
                      <tr>
                        <th class="p-1.5 text-left font-semibold text-slate-600 whitespace-nowrap">{{ fmt(row[0].sy) }} m</th>
                        @for (cell of row; track cell.sx) {
                          <td class="p-0">
                            <button
                              type="button"
                              [disabled]="!cell.ok"
                              (click)="state.selectPropModulation(cell.sx, cell.sy)"
                              class="w-full py-2 px-1 rounded-lg border text-center transition-all"
                              [class.bg-emerald-50]="cell.ok && !cell.isSelected"
                              [class.border-emerald-200]="cell.ok && !cell.isSelected"
                              [class.text-emerald-900]="cell.ok && !cell.isSelected"
                              [class.hover:bg-emerald-100]="cell.ok && !cell.isSelected"
                              [class.cursor-pointer]="cell.ok"
                              [class.bg-emerald-600]="cell.ok && cell.isSelected"
                              [class.border-[#0F172A]]="cell.ok && cell.isSelected"
                              [class.text-white]="cell.ok && cell.isSelected"
                              [class.ring-2]="cell.isSelected"
                              [class.ring-blue-400]="cell.isSelected"
                              [class.bg-red-50]="!cell.ok"
                              [class.border-red-200]="!cell.ok"
                              [class.text-red-700]="!cell.ok"
                              [class.opacity-75]="!cell.ok"
                              [class.cursor-not-allowed]="!cell.ok"
                            >
                              <div class="font-bold leading-tight">{{ fmt(cell.areaM2) }} m²</div>
                              <div class="text-[10px] leading-tight" [class.text-emerald-100]="cell.ok && cell.isSelected">
                                {{ cell.utilPct >= 999 ? 'OUT' : fmt(cell.utilPct, 0) + '%' }}
                              </div>
                            </button>
                          </td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }

          <!-- 4. TABLA COMPARATIVA DE SEPARACIONES (Sv) CLICKABLE -->
          <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 print-flat print-break-avoid">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 class="text-sm font-bold text-[#0F172A]">Tabla Comparativa de Separaciones (Sv)</h2>
                <p class="text-[11px] text-slate-500">
                  Evaluada en tiempo real con W_TC = {{ fmt(state.results().wtcKgf) }} kgf/m² y L = {{ fmt(state.inputs().lVigueta) }} m
                </p>
              </div>
              <span class="text-[11px] text-[#2563EB] font-medium no-print">
                Haz clic en una fila para aplicar Sv
              </span>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-xs">
                <thead>
                  <tr class="border-b border-slate-200 text-slate-500 text-[11px] uppercase tracking-wider">
                    <th class="py-2 px-2 text-left font-semibold">
                      <span class="inline-flex items-center gap-1">Sv (m) <app-info-tip key="sv" class="no-print" /></span>
                    </th>
                    <th class="py-2 px-2 text-right font-semibold">
                      <span class="inline-flex items-center justify-end gap-1">w (kN/m) <app-info-tip key="w_joist" class="no-print" /></span>
                    </th>
                    <th class="py-2 px-2 text-right font-semibold">
                      <span class="inline-flex items-center justify-end gap-1">Vu (kN) <app-info-tip key="vu_joist" class="no-print" /></span>
                    </th>
                    <th class="py-2 px-2 text-right font-semibold">
                      <span class="inline-flex items-center justify-end gap-1">Mu (kN·m) <app-info-tip key="mu_joist" class="no-print" /></span>
                    </th>
                    <th class="py-2 px-2 text-right font-semibold">
                      <span class="inline-flex items-center justify-end gap-1">% Uso Máx. <app-info-tip key="util_pct" class="no-print" /></span>
                    </th>
                    <th class="py-2 px-2 text-right font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 font-mono tabular-nums">
                  @for (row of state.svComparisonRows(); track row.sv) {
                    <tr
                      (click)="state.applySv(row.sv)"
                      class="cursor-pointer transition-colors"
                      [class.bg-blue-50/70]="row.isCurrent"
                      [class.font-semibold]="row.isCurrent"
                      [class.hover:bg-slate-50]="!row.isCurrent"
                    >
                      <td class="py-2.5 px-2 text-[#0F172A]">
                        {{ fmt(row.sv) }} m
                        @if (row.isCurrent) {
                          <span class="ml-1 text-[10px] font-sans font-semibold text-[#2563EB]">(Activa)</span>
                        }
                      </td>
                      <td class="py-2.5 px-2 text-right text-slate-600">{{ fmt(row.wKnM, 3) }}</td>
                      <td class="py-2.5 px-2 text-right text-slate-600">{{ fmt(row.vuKn) }}</td>
                      <td class="py-2.5 px-2 text-right text-slate-600">{{ fmt(row.muKnm) }}</td>
                      <td class="py-2.5 px-2 text-right" [class]="statusTextClass(row.status)">
                        {{ fmt(row.maxPct, 1) }}%
                      </td>
                      <td class="py-2.5 px-2 text-right">
                        <span
                          class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-sans font-bold"
                          [class.bg-emerald-100]="row.status === 'ok'"
                          [class.text-emerald-800]="row.status === 'ok'"
                          [class.bg-amber-100]="row.status === 'warn'"
                          [class.text-amber-800]="row.status === 'warn'"
                          [class.bg-red-100]="row.status === 'fail'"
                          [class.text-red-800]="row.status === 'fail'"
                        >
                          {{ statusLabel(row.status) }}
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <!-- 5. MEMORIA DE CÁLCULO COLAPSABLE (SIEMPRE EXPANDIDA AL IMPRIMIR) -->
          <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm overflow-hidden print-flat print-break-avoid">
            <button
              type="button"
              (click)="memoExpanded.set(!memoExpanded())"
              class="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors no-print"
              [attr.aria-expanded]="memoExpanded()"
            >
              <div class="flex items-center gap-2">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#2563EB]">functions</mat-icon>
                <span class="text-sm font-bold text-[#0F172A]">Memoria de Cálculo Paso a Paso (Pasos 0 a 6)</span>
              </div>
              <span class="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]">
                {{ memoExpanded() ? 'Contraer' : 'Expandir' }}
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
                  {{ memoExpanded() ? 'expand_less' : 'expand_more' }}
                </mat-icon>
              </span>
            </button>

            <div
              class="bg-[#F1F5F9] border-l-4 border-[#2563EB] p-5 space-y-3 font-mono tabular-nums text-xs text-slate-800 print-always-open"
              [class.hidden]="!memoExpanded()"
            >
              <p class="font-sans text-xs font-bold text-[#0F172A] print-only mb-2">
                Desglose Matemático Paso a Paso (Pasos 0 – 6)
              </p>
              <p class="font-sans text-[11px] text-slate-500 flex items-center gap-1.5 no-print">
                <mat-icon class="!text-[14px] !w-[14px] !h-[14px] text-[#2563EB]">info</mat-icon>
                <span>Pasa el mouse (o toca en móvil) sobre cualquier variable, ecuación o valor subrayado para ver su descripción.</span>
              </p>

              <div class="border-b border-slate-200 pb-2.5 leading-relaxed">
                <p class="font-sans text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <span>Paso 0 · Tablero / Triplex ({{ state.selectedBoard().name }})</span>
                  <app-info-tip key="board_select" class="no-print" />
                </p>
                <p class="mt-1">
                  <app-info-tip [inline]="true" key="board_wt">wt = W_TCL (franja 1 m) = <strong>{{ fmt(state.results().deck.wtKnM, 3) }} kN/m</strong></app-info-tip> ·
                  <app-info-tip [inline]="true" key="board_phiMn">φMn={{ fmt(state.selectedBoard().phiMn) }} kN·m/m</app-info-tip> ·
                  <app-info-tip [inline]="true" key="board_phiVn">φVn={{ fmt(state.selectedBoard().phiVn, 1) }} kN/m</app-info-tip> ·
                  <app-info-tip [inline]="true" key="board_ei">EI={{ fmt(state.selectedBoard().ei, 1) }} kN·m²/m</app-info-tip>
                </p>
                <p>
                  <app-info-tip [inline]="true" key="board_sv_flex">Sv,flex = √(10·φMn / wt) = <strong>{{ fmt(state.results().deck.svFlex) }} m</strong></app-info-tip> ·
                  <app-info-tip [inline]="true" key="board_sv_cort">Sv,cort = φVn / (0.6·wt) = <strong>{{ fmt(state.results().deck.svCort) }} m</strong></app-info-tip> ·
                  <app-info-tip [inline]="true" key="board_sv_def">Sv,def = ∛(145·EI / (270·wt)) = <strong>{{ fmt(state.results().deck.svDef) }} m</strong></app-info-tip>
                </p>
                <p>
                  <app-info-tip [inline]="true" key="board_sv_max">Sv máx. tablón = <strong class="text-[#2563EB]">{{ fmt(state.results().deck.svMax) }} m</strong></app-info-tip>
                  (<app-info-tip [inline]="true" key="board_governing">Rige: {{ state.results().deck.governing }}</app-info-tip> ·
                  <app-info-tip [inline]="true" key="board_sv_rec">Comercial: {{ fmt(state.results().deck.svCommercial) }} m</app-info-tip>)
                </p>
              </div>

              <div class="border-b border-slate-200 pb-2.5 leading-relaxed">
                <p class="font-sans text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <span>Paso 1 · Carga Muerta de Losa (Dc)</span>
                  <app-info-tip key="dc" class="no-print" />
                </p>
                <p class="mt-1">
                  <app-info-tip [inline]="true" key="d_loseta">D_loseta = (ρ · g · hL) / 9.8</app-info-tip> =
                  (<app-info-tip [inline]="true" key="rho">{{ state.inputs().rho }}</app-info-tip> ×
                  <app-info-tip [inline]="true" key="gravity">{{ state.inputs().g }}</app-info-tip> ×
                  <app-info-tip [inline]="true" key="hL">{{ fmt(state.inputs().hL) }}</app-info-tip>) /
                  <app-info-tip [inline]="true" key="conv_kgf_kn">9.8</app-info-tip> =
                  <app-info-tip [inline]="true" key="d_loseta"><strong class="text-[#0F172A]">{{ fmt(state.results().dLosetaKgf) }} kgf/m²</strong> ({{ fmt(state.results().dLosetaKn, 3) }} kN/m²)</app-info-tip>
                </p>
                <p>
                  <app-info-tip [inline]="true" key="d_nervio">D_nervio</app-info-tip> =
                  (<app-info-tip [inline]="true" key="rho">ρ</app-info-tip> ·
                  <app-info-tip [inline]="true" key="gravity">g</app-info-tip> ·
                  <app-info-tip [inline]="true" key="bw">bw</app-info-tip> ·
                  <app-info-tip [inline]="true" key="hn">hn</app-info-tip>) /
                  (<app-info-tip [inline]="true" key="s_nervio">S</app-info-tip> ·
                  <app-info-tip [inline]="true" key="conv_kgf_kn">9.8</app-info-tip>) =
                  <app-info-tip [inline]="true" key="d_nervio"><strong class="text-[#0F172A]">{{ fmt(state.results().dNervioKgf) }} kgf/m²</strong> ({{ fmt(state.results().dNervioKn, 3) }} kN/m²)</app-info-tip>
                </p>
                <p>
                  <app-info-tip [inline]="true" key="dc">Dc</app-info-tip> =
                  <app-info-tip [inline]="true" key="d_loseta">D_loseta</app-info-tip> +
                  <app-info-tip [inline]="true" key="d_nervio">D_nervio</app-info-tip> =
                  <app-info-tip [inline]="true" key="dc"><strong class="text-[#2563EB]">{{ fmt(state.results().dcKgf) }} kgf/m²</strong></app-info-tip>
                </p>
              </div>

              <div class="border-b border-slate-200 pb-2.5 leading-relaxed">
                <p class="font-sans text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <span>Paso 2 · Carga Total de Losa (W_TCL)</span>
                  <app-info-tip key="wtcl" class="no-print" />
                </p>
                <p class="mt-1">
                  <app-info-tip [inline]="true" key="wtcl">W_TCL = Dc + Lc</app-info-tip> =
                  <app-info-tip [inline]="true" key="dc">{{ fmt(state.results().dcKgf) }}</app-info-tip> +
                  <app-info-tip [inline]="true" key="lc">{{ fmt(state.inputs().lc) }}</app-info-tip> =
                  <app-info-tip [inline]="true" key="wtcl"><strong class="text-[#2563EB]">{{ fmt(state.results().wtclKgf) }} kgf/m²</strong> ({{ fmt(state.results().wtclKn, 3) }} kN/m²)</app-info-tip>
                </p>
              </div>

              <div class="border-b border-slate-200 pb-2.5 leading-relaxed">
                <p class="font-sans text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <span>Paso 3 · Carga de Vigas (Dv y Dva)</span>
                  <app-info-tip key="dv_lineal" class="no-print" />
                  <app-info-tip key="dva" class="no-print" />
                </p>
                <p class="mt-1">
                  <app-info-tip [inline]="true" key="dv_lineal">Dv = (ρ · g · bv · hv) / 9.8</app-info-tip> =
                  (<app-info-tip [inline]="true" key="rho">{{ state.inputs().rho }}</app-info-tip> ×
                  <app-info-tip [inline]="true" key="gravity">{{ state.inputs().g }}</app-info-tip> ×
                  <app-info-tip [inline]="true" key="bv">{{ fmt(state.inputs().bv) }}</app-info-tip> ×
                  <app-info-tip [inline]="true" key="hv">{{ fmt(state.inputs().hv) }}</app-info-tip>) /
                  <app-info-tip [inline]="true" key="conv_kgf_kn">9.8</app-info-tip> =
                  <app-info-tip [inline]="true" key="dv_lineal"><strong class="text-[#0F172A]">{{ fmt(state.results().dvKgfM) }} kgf/m</strong> ({{ fmt(state.results().dvKnM, 3) }} kN/m)</app-info-tip>
                </p>
                <p>
                  <app-info-tip [inline]="true" key="dva">Dva = (Dv · ΣL_vigas) / A_tablero</app-info-tip> =
                  (<app-info-tip [inline]="true" key="dv_lineal">{{ fmt(state.results().dvKgfM) }}</app-info-tip> ×
                  <app-info-tip [inline]="true" key="sumLvigas">{{ fmt(state.inputs().sumLvigas) }}</app-info-tip>) /
                  <app-info-tip [inline]="true" key="aTablero">{{ fmt(state.inputs().aTablero) }}</app-info-tip> =
                  <app-info-tip [inline]="true" key="dva"><strong class="text-[#2563EB]">{{ fmt(state.results().dvaKgf) }} kgf/m²</strong> ({{ fmt(state.results().dvaKn, 3) }} kN/m²)</app-info-tip>
                </p>
              </div>

              <div class="border-b border-slate-200 pb-2.5 leading-relaxed">
                <p class="font-sans text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <span>Paso 4 · Carga Total Base (W_TC) y Peso Acumulado (W_acum)</span>
                  <app-info-tip key="wtc_accum" class="no-print" />
                </p>
                <p class="mt-1">
                  <app-info-tip [inline]="true" key="wtc">W_TC = W_TCL + Dva</app-info-tip> =
                  <app-info-tip [inline]="true" key="wtcl">{{ fmt(state.results().wtclKgf) }}</app-info-tip> +
                  <app-info-tip [inline]="true" key="dva">{{ fmt(state.results().dvaKgf) }}</app-info-tip> =
                  <app-info-tip [inline]="true" key="wtc"><strong>{{ fmt(state.results().wtcKgf) }} kgf/m²</strong> ({{ fmt(state.results().wtcKn, 3) }} kN/m²)</app-info-tip>
                </p>
                <p class="mt-0.5">
                  <app-info-tip [inline]="true" key="beam_self_weight_sec">D_vs = {{ fmt(state.results().dVsKgf) }} kgf/m²</app-info-tip> ·
                  <app-info-tip [inline]="true" key="beam_self_weight_prim">D_vp = {{ fmt(state.results().dVpKgf) }} kgf/m²</app-info-tip> →
                  <app-info-tip [inline]="true" key="wtc_accum">W_acum = <strong class="text-[#2563EB]">{{ fmt(state.results().wtcAccumKgf) }} kgf/m²</strong> ({{ fmt(state.results().wtcAccumKn, 3) }} kN/m²)</app-info-tip>
                </p>
              </div>

              <div class="border-b border-slate-200 pb-2.5 leading-relaxed">
                <p class="font-sans text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <span>Paso 5A · Vigas Secundarias ({{ state.selectedCommercialJoist().name }} · ×{{ state.results().secondaryMultiplier }})</span>
                  <app-info-tip key="w_joist" class="no-print" />
                  <app-info-tip key="vu_joist" class="no-print" />
                  <app-info-tip key="mu_joist" class="no-print" />
                </p>
                @if (state.results().secondaryActive) {
                  <p class="mt-1">
                    <app-info-tip [inline]="true" key="w_joist">w = W_TC · Sv + w_prop</app-info-tip> =
                    {{ fmt(state.results().wtcKgf) }} × {{ fmt(state.inputs().sv) }} + {{ fmt(state.results().secondaryEffWeightKgM, 1) }} =
                    <strong>{{ fmt(state.results().wKgfM) }} kgf/m</strong> →
                    <strong>{{ fmt(state.results().wKnM, 3) }} kN/m</strong>
                  </p>
                  <p>
                    <app-info-tip [inline]="true" key="shear_criterion">Vu = {{ state.inputs().shearCriterion === 'standard' ? '(w · L) / 2' : 'w · L' }}</app-info-tip> =
                    <strong>{{ fmt(state.results().vuKn) }} kN</strong> vs
                    φVn_eff = {{ fmt(state.results().secondaryEffPhiVn) }} kN →
                    <strong [class]="statusTextClass(state.results().shearStatus)">{{ statusLabel(state.results().shearStatus) }}</strong>
                  </p>
                  <p>
                    <app-info-tip [inline]="true" key="mu_joist">Mu = (w · L²) / 8</app-info-tip> =
                    ({{ fmt(state.results().wKnM, 3) }} × {{ fmt(state.inputs().lVigueta) }}²) / 8 =
                    <strong>{{ fmt(state.results().muKnm) }} kN·m</strong> vs
                    φMn_eff = {{ fmt(state.results().secondaryEffPhiMn) }} kN·m →
                    <strong [class]="statusTextClass(state.results().momentStatus)">{{ statusLabel(state.results().momentStatus) }}</strong>
                  </p>
                } @else {
                  <p class="mt-1 text-slate-500 italic">Vigas secundarias desactivadas (D_vs = 0 kgf/m²).</p>
                }
              </div>

              <div class="border-b border-slate-200 pb-2.5 leading-relaxed">
                <p class="font-sans text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <span>Paso 5B · Vigas Primarias ({{ state.selectedPrimaryBeam().name }} · ×{{ state.results().primaryMultiplier }})</span>
                  <app-info-tip key="primary_beam_check" class="no-print" />
                </p>
                @if (state.results().primaryActive) {
                  <p class="mt-1">
                    w_p = (W_TC + D_vs) · Sp + w_prop =
                    {{ fmt(state.results().wtcAfterSecKgf) }} × {{ fmt(state.results().primaryEffSpM) }} + {{ fmt(state.results().primaryEffWeightKgM, 1) }} =
                    <strong>{{ fmt(state.results().primaryWKgfM) }} kgf/m</strong> →
                    <strong>{{ fmt(state.results().primaryWKnM, 3) }} kN/m</strong>
                  </p>
                  <p>
                    Vu_p = {{ state.inputs().shearCriterion === 'standard' ? '(w_p · Lp) / 2' : 'w_p · Lp' }} =
                    <strong>{{ fmt(state.results().primaryVuKn) }} kN</strong> vs
                    φVn_eff = {{ fmt(state.results().primaryEffPhiVn) }} kN →
                    <strong [class]="statusTextClass(state.results().primaryShearStatus)">{{ statusLabel(state.results().primaryShearStatus) }}</strong>
                  </p>
                  <p>
                    Mu_p = (w_p · Lp²) / 8 =
                    ({{ fmt(state.results().primaryWKnM, 3) }} × {{ fmt(state.inputs().primarySpanM) }}²) / 8 =
                    <strong>{{ fmt(state.results().primaryMuKnm) }} kN·m</strong> vs
                    φMn_eff = {{ fmt(state.results().primaryEffPhiMn) }} kN·m →
                    <strong [class]="statusTextClass(state.results().primaryMomentStatus)">{{ statusLabel(state.results().primaryMomentStatus) }}</strong>
                  </p>
                } @else {
                  <p class="mt-1 text-slate-500 italic">Vigas primarias desactivadas (D_vp = 0 kgf/m²).</p>
                }
              </div>

              <div class="leading-relaxed">
                <p class="font-sans text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <span>Paso 6 · Chequeo de Parales / Puntales ({{ state.selectedCommercialProp().name }})</span>
                  <app-info-tip key="w_paral" class="no-print" />
                </p>
                @if (state.inputs().propDesignMode === 'audit' && state.inputs().auditInputMode === 'distances') {
                  <p class="mt-1">
                    <app-info-tip [inline]="true" key="neighbor_dist">A_afc = ({{ fmt(state.inputs().lIzq) }}/2 + {{ fmt(state.inputs().lDer) }}/2) · ({{ fmt(state.inputs().lSup) }}/2 + {{ fmt(state.inputs().lInf) }}/2)</app-info-tip> =
                    <app-info-tip [inline]="true" key="aaf_c"><strong>{{ fmt(state.results().effectiveAaf) }} m²</strong></app-info-tip>
                  </p>
                } @else if (state.inputs().propDesignMode === 'design') {
                  <p class="mt-1">
                    <app-info-tip [inline]="true" key="prop_matrix">Modulación directa: Sx × Sy = {{ fmt(state.inputs().propSx) }} × {{ fmt(state.inputs().propSy) }}</app-info-tip> =
                    <app-info-tip [inline]="true" key="aaf_c"><strong>{{ fmt(state.results().effectiveAaf) }} m²</strong></app-info-tip>
                    (<app-info-tip [inline]="true" key="aaf_max">A_af,max = {{ fmt(state.results().aAfMax) }} m²</app-info-tip>)
                  </p>
                }
                <p class="mt-1">
                  <app-info-tip [inline]="true" key="w_paral">W_paral = W_acum · A_afc</app-info-tip> =
                  <app-info-tip [inline]="true" key="wtc_accum">{{ fmt(state.results().wtcAccumKgf) }}</app-info-tip> ×
                  <app-info-tip [inline]="true" key="aaf_c">{{ fmt(state.results().effectiveAaf) }}</app-info-tip> =
                  <app-info-tip [inline]="true" key="w_paral"><strong>{{ fmt(state.results().wParalKgf) }} kgf</strong> ({{ fmt(state.results().wParalKn) }} kN)</app-info-tip> vs
                  <app-info-tip [inline]="true" key="phiRn">φRn = {{ state.results().propOutOfRange ? 'FUERA DE RANGO' : fmt(state.inputs().phiRn, 0) + ' kgf' }}</app-info-tip> →
                  <app-info-tip [inline]="true" key="util_pct"><strong [class]="statusTextClass(state.results().propStatus)">{{ statusLabel(state.results().propStatus) }}</strong></app-info-tip>
                </p>
                @if (!state.results().propOk && !state.results().propOutOfRange && state.results().aAfMax > 0) {
                  <p class="text-red-700 mt-0.5">
                    <app-info-tip [inline]="true" key="aaf_max">A_af,max = φRn / W_acum = {{ fmt(state.results().aAfMax) }} m²</app-info-tip> →
                    <app-info-tip [inline]="true" key="square_spacing">√A_af,max = {{ fmt(state.results().squareSpacingMax) }} m</app-info-tip>
                  </p>
                }
              </div>

              <div class="border-t border-slate-200 pt-2.5 leading-relaxed">
                <p class="font-sans text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                  <span>Resumen · Área de Formaleta, Vacíos y Tableros</span>
                  <app-info-tip key="formwork_area_net" class="no-print" />
                </p>
                <p class="mt-1">
                  <app-info-tip [inline]="true" key="formwork_area_gross">Área bruta = <strong>{{ fmt(state.areaSummary().grossAreaM2) }} m²</strong></app-info-tip> ·
                  <app-info-tip [inline]="true" key="formwork_voids">Vacíos ({{ state.areaSummary().voidCount }}) = <strong class="text-red-700">−{{ fmt(state.areaSummary().voidAreaM2) }} m²</strong></app-info-tip> ·
                  <app-info-tip [inline]="true" key="formwork_area_net">Área neta = <strong class="text-teal-800">{{ fmt(state.areaSummary().netAreaM2) }} m²</strong></app-info-tip>
                </p>
                @if (state.inputs().manualVoids.length > 0) {
                  <p class="text-[11px] text-slate-600 mt-0.5">
                    Descuento:
                    @for (v of state.inputs().manualVoids; track v.id; let last = $last) {
                      <app-info-tip [inline]="true" key="formwork_voids">{{ v.label }} ({{ voidCategoryLabels[v.category] }}: −{{ fmt(v.areaM2) }} m²)</app-info-tip>@if (!last) { · }
                    }
                  </p>
                }
                <p class="mt-0.5">
                  <app-info-tip [inline]="true" key="formwork_sheets">Láminas estándar (1.22×2.44 m = 2.98 m²</app-info-tip>,
                  <app-info-tip [inline]="true" key="formwork_waste">+{{ fmt(state.areaSummary().wastePct, 0) }}% desp.</app-info-tip>) =
                  <app-info-tip [inline]="true" key="formwork_sheets"><strong class="text-[#2563EB]">{{ state.areaSummary().sheetCount }} und</strong></app-info-tip>
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  `,
})
export class CalculatorView {
  readonly state = inject(FormworkState);
  readonly catalogs = CATALOGOS;
  readonly obstacleCategories = OBSTACLE_CATEGORIES;
  readonly voidCategoryLabels = VOID_CATEGORY_LABELS;
  readonly activeTab = signal<FormTab>(1);
  readonly beamEditorTab = signal<'both' | 'secondary' | 'primary'>('both');
  readonly memoExpanded = signal<boolean>(false);

  onGrossAreaInput(event: Event): void {
    const val = parseFloat((event.target as HTMLInputElement).value);
    const safe = Number.isFinite(val) && val >= 0 ? val : 0;
    this.state.patchInputs({ formworkGrossAreaM2: safe, areaSource: 'manual' });
  }

  onVoidCategoryChange(id: string, event: Event): void {
    const category = (event.target as HTMLSelectElement).value as ObstacleCategory;
    this.state.updateManualVoid(id, { category });
  }

  onVoidDimChange(id: string, dim: 'widthM' | 'lengthM', event: Event): void {
    const val = parseFloat((event.target as HTMLInputElement).value);
    const safe = Number.isFinite(val) && val >= 0 ? val : 0;
    this.state.updateManualVoid(id, { [dim]: safe });
  }

  onVoidAreaChange(id: string, event: Event): void {
    const val = parseFloat((event.target as HTMLInputElement).value);
    const safe = Number.isFinite(val) && val >= 0 ? val : 0;
    this.state.updateManualVoid(id, { areaM2: safe });
  }

  readonly slabOptions: { id: SlabType; label: string }[] = [
    { id: 'nervada', label: 'Nervada 1D' },
    { id: 'nervada_2d', label: 'Nervada 2D' },
    { id: 'maciza', label: 'Maciza' },
    { id: 'vigas', label: 'Solo Vigas' },
  ];

  onNum(field: string, event: Event): void {
    const val = parseFloat((event.target as HTMLInputElement).value);
    const safe = Number.isFinite(val) && val >= 0 ? val : 0;
    this.state.patchInputs({ [field]: safe });
  }

  onText(field: string, event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.state.patchInputs({ [field]: val });
  }

  toggleField(field: 'includeLoseta' | 'includeNervios' | 'includeVigas', event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.state.patchInputs({ [field]: checked });
  }

  onBoardSelect(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.state.selectBoard(id);
  }

  toggleBeamLevel(
    field: 'useSecondaryBeams' | 'usePrimaryBeams' | 'primarySyncSpacing',
    event: Event,
  ): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.state.patchInputs({ [field]: checked });
  }

  setBeamMultiplier(
    field: 'secondaryBeamMultiplier' | 'primaryBeamMultiplier',
    mult: 1 | 2,
  ): void {
    this.state.patchInputs({ [field]: mult });
  }

  onJoistSelect(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.state.selectCommercialJoist(id);
  }

  onPrimaryBeamSelect(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.state.selectPrimaryBeam(id);
  }

  onPropSelect(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.state.selectCommercialProp(id);
  }

  isIndividualProp(): boolean {
    const id = this.state.inputs().propCatalogId;
    return id !== 'torre_pesada' && id !== 'custom';
  }

  onHeightInput(event: Event): void {
    const val = parseFloat((event.target as HTMLInputElement).value);
    if (Number.isFinite(val)) {
      this.state.setClearHeight(val);
    }
  }

  downloadStandaloneHtml(): void {
    const html = buildStandaloneHtml(this.state.inputs());
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'calculo_formaleteria_standalone.html';
    a.click();
    URL.revokeObjectURL(url);
    this.state.showToast('Archivo HTML autocontenido descargado.');
  }

  statusLabel(s: GaugeStatus): string {
    if (s === 'idle') return 'OMITIDA';
    if (s === 'ok') return 'CUMPLE';
    if (s === 'warn') return 'PRECAUCIÓN';
    return 'FALLA';
  }

  statusTextClass(s: GaugeStatus): string {
    if (s === 'idle') return 'text-slate-500';
    if (s === 'ok') return 'text-emerald-700';
    if (s === 'warn') return 'text-amber-700';
    return 'text-red-600';
  }

  statusBarClass(s: GaugeStatus): string {
    if (s === 'idle') return 'bg-slate-300';
    if (s === 'ok') return 'bg-[#10B981]';
    if (s === 'warn') return 'bg-[#F59E0B]';
    return 'bg-[#EF4444] fail-bar-pulse';
  }

  clamp(v: number, min: number, max: number): number {
    if (!Number.isFinite(v)) return min;
    return Math.min(max, Math.max(min, v));
  }

  isSame(a: number, b: number): boolean {
    return Math.abs(a - b) < 0.005;
  }

  fmt(n: number, decimals = 2): string {
    return Number.isFinite(n) ? n.toFixed(decimals) : '0.00';
  }
}
