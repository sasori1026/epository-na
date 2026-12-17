import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { HT20_COMMERCIAL_LENGTHS, ReshoringMode } from '../models/formwork';
import { FormworkState } from '../services/formwork-state';
import { InfoTip } from './info-tip';

@Component({
  selector: 'app-rotation-dashboard-view',
  imports: [MatIconModule, InfoTip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      <!-- Encabezado ejecutivo -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div class="space-y-1">
          <h1 class="text-lg font-bold tracking-tight text-[#0F172A] flex items-center gap-1.5">
            <span>Dashboard Final · Rotación y Reapuntalamiento</span>
            <app-info-tip key="rotation_peak" />
          </h1>
          <p class="text-xs text-slate-500">
            1 juego fijo rotando secuencialmente ({{ dash().sectors.length }} frentes) · {{ dash().formatLabel }} ({{ dash().boardThicknessLabel }}) · HT-20 comercial {{ fmt(dash().ht20CommercialLengthM, 2) }} m
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            (click)="goToCutoffs()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">content_cut</mat-icon>
            Ver recortes
          </button>
          <button
            type="button"
            (click)="state.exportRotationDashboardCsv()"
            [disabled]="dash().sectors.length === 0"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] bg-white hover:bg-slate-50 border border-slate-300 rounded-lg whitespace-nowrap disabled:opacity-40 cursor-pointer"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">download</mat-icon>
            Exportar CSV
          </button>
          <button
            type="button"
            (click)="printDashboard()"
            [disabled]="dash().sectors.length === 0"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg whitespace-nowrap disabled:opacity-40 cursor-pointer"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">print</mat-icon>
            Imprimir
          </button>
        </div>
      </div>

      @if (dash().sectors.length === 0) {
        <div class="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center space-y-4">
          <div class="mx-auto w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500">
            <mat-icon>dashboard</mat-icon>
          </div>
          <div class="space-y-1 max-w-md mx-auto">
            <h2 class="text-sm font-semibold text-[#0F172A]">No hay sectores o frentes definidos</h2>
            <p class="text-xs text-slate-500 leading-relaxed">
              Carga la losa de 700 m² dividida en 4 frentes o dibuja tus zonas en el Plano Vectorial para generar el tablero de rotación, separaciones, cantidades por elemento y tacos de reapuntalamiento.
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
      } @else {
        <!-- 4 KPIs ejecutivos globales -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-1">
            <p class="text-xs text-slate-500">Área neta total ({{ dash().sectors.length }} frentes)</p>
            <p class="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
              {{ fmt(dash().totalNetAreaM2, 1) }} <span class="text-xs font-normal text-slate-400">m²</span>
            </p>
            <p class="text-[11px] text-slate-500 font-mono tabular-nums">
              Bruta {{ fmt(dash().totalGrossAreaM2, 1) }} m² · Vacíos −{{ fmt(dash().totalVoidAreaM2, 1) }} m²
            </p>
          </div>

          <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-1">
            <p class="text-xs text-slate-500">1 Juego base (máx. frente)</p>
            <p class="text-2xl font-bold font-mono tabular-nums text-[#2563EB]">
              {{ dash().baseSetSheets }} <span class="text-xs font-normal text-slate-400">lám.</span>
            </p>
            <p class="text-[11px] text-slate-500 font-mono tabular-nums">
              Prim: {{ dash().baseSetPrimaryPieces }} pzas · Sec: {{ dash().baseSetSecondaryPieces }} pzas · {{ fmt(dash().baseSetBeamsWeightKg / 1000, 2) }} t
            </p>
          </div>

          <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-1">
            <p class="text-xs text-slate-500 flex items-center gap-1">
              <span>Total puntales + tacos en obra</span>
              <app-info-tip key="reshoring_props" />
            </p>
            <p class="text-2xl font-bold font-mono tabular-nums text-amber-700">
              {{ dash().totalPropsOnSite }} <span class="text-xs font-normal text-slate-400">und</span>
            </p>
            <p class="text-[11px] text-slate-500 font-mono tabular-nums">
              {{ dash().baseSetAssemblyProps }} armado + {{ dash().reshoringPeakProps }} tacos (pico día {{ dash().reshoringPeakDay }})
            </p>
          </div>

          <div class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-1">
            <p class="text-xs text-slate-500">Ciclo total (hasta retiro tacos)</p>
            <p class="text-2xl font-bold font-mono tabular-nums text-teal-800">
              {{ dash().totalDurationDays }} <span class="text-xs font-normal text-slate-400">días</span>
            </p>
            <p class="text-[11px] text-slate-500 font-mono tabular-nums">
              Rotación cada {{ dash().cycleStepDays }} días · {{ dash().sectors.length }} vaciados
            </p>
          </div>
        </div>

        <!-- Resumen de configuración activa de vigas y peso acumulado -->
        <div class="bg-white border border-[#E2E8F0] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
            <span class="font-semibold text-[#0F172A]">Configuración de vigas:</span>
            <span class="font-mono tabular-nums text-[11px]">
              <strong class="text-orange-700 font-sans">Primarias:</strong>
              @if (dash().primaryBeamActive) {
                {{ dash().primaryBeamLabel }} · ×{{ dash().primaryBeamMultiplier }} · {{ fmt(dash().primaryBeamWeightKgM, 1) }} kg/m
              } @else {
                Omitidas
              }
            </span>
            <span class="text-slate-300" aria-hidden="true">·</span>
            <span class="font-mono tabular-nums text-[11px]">
              <strong class="text-amber-700 font-sans">Secundarias:</strong>
              @if (dash().secondaryBeamActive) {
                {{ dash().secondaryBeamLabel }} · ×{{ dash().secondaryBeamMultiplier }} · {{ fmt(dash().secondaryBeamWeightKgM, 1) }} kg/m
              } @else {
                Omitidas
              }
            </span>
            <span class="text-slate-300" aria-hidden="true">·</span>
            <span class="font-mono tabular-nums text-[11px] text-[#2563EB] font-semibold">
              W_acum {{ fmt(state.results().wtcAccumKgf, 1) }} kgf/m²
            </span>
          </div>
          <button
            type="button"
            (click)="state.activeView.set('calculator')"
            class="text-[11px] font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0 cursor-pointer no-print"
          >
            Cambiar en Calculadora →
          </button>
        </div>

        <!-- Controles de Rotación y Tacos de Reapuntalamiento -->
        <section class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
              <span>Parámetros de Rotación (1 Juego) y Tacos de Reapuntalamiento</span>
              <app-info-tip key="reshoring_props" />
            </h2>
            <span class="text-[11px] text-slate-500">
              Los tacos permanecen instalados tras retirar tablero y vigas hasta cumplir el curado.
            </span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            <label class="space-y-1">
              <span class="block text-[11px] text-slate-500">Armado + vaciado (días)</span>
              <input
                type="number"
                min="1"
                max="30"
                [value]="state.rotationConfig().assemblePourDays"
                (change)="onNumChange('assemblePourDays', $event, 1, 30)"
                class="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums text-xs"
              />
            </label>

            <label class="space-y-1">
              <span class="block text-[11px] text-slate-500">Curado con formaleta (días)</span>
              <input
                type="number"
                min="1"
                max="28"
                [value]="state.rotationConfig().mainFormworkDays"
                (change)="onNumChange('mainFormworkDays', $event, 1, 28)"
                class="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums text-xs"
              />
            </label>

            <label class="space-y-1">
              <span class="block text-[11px] text-slate-500">Retiro total de tacos (días)</span>
              <input
                type="number"
                min="1"
                max="60"
                [value]="state.rotationConfig().reshoringTotalDays"
                (change)="onNumChange('reshoringTotalDays', $event, 1, 60)"
                class="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums text-xs"
              />
            </label>

            <label class="space-y-1">
              <span class="block text-[11px] text-slate-500">Largo comercial HT-20</span>
              <select
                [value]="state.plan().ht20CommercialLengthM"
                (change)="onHt20LenChange($event)"
                class="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-mono tabular-nums text-xs"
              >
                @for (len of ht20Lengths; track len) {
                  <option [value]="len">{{ fmt(len, 2) }} m</option>
                }
              </select>
            </label>

            <div class="space-y-1">
              <span class="block text-[11px] text-slate-500">Cálculo de tacos</span>
              <div class="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  (click)="setReshoringMode('percent')"
                  class="flex-1 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  [class.bg-white]="state.rotationConfig().reshoringMode === 'percent'"
                  [class.text-[#0F172A]]="state.rotationConfig().reshoringMode === 'percent'"
                  [class.text-slate-600]="state.rotationConfig().reshoringMode !== 'percent'"
                >
                  % Puntales
                </button>
                <button
                  type="button"
                  (click)="setReshoringMode('grid')"
                  class="flex-1 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  [class.bg-white]="state.rotationConfig().reshoringMode === 'grid'"
                  [class.text-[#0F172A]]="state.rotationConfig().reshoringMode === 'grid'"
                  [class.text-slate-600]="state.rotationConfig().reshoringMode !== 'grid'"
                >
                  Grilla Sx×Sy
                </button>
              </div>
            </div>

            @if (state.rotationConfig().reshoringMode === 'percent') {
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Porcentaje tacos</span>
                  <span class="space-x-1 font-mono">
                    @for (p of pctPresets; track p) {
                      <button
                        type="button"
                        (click)="state.updateRotationConfig({ reshoringPct: p })"
                        class="underline hover:text-[#2563EB] cursor-pointer"
                        [class.text-[#2563EB]]="state.rotationConfig().reshoringPct === p"
                        [class.font-bold]="state.rotationConfig().reshoringPct === p"
                      >
                        {{ p }}%
                      </button>
                    }
                  </span>
                </div>
                <input
                  type="number"
                  min="10"
                  max="100"
                  step="5"
                  [value]="state.rotationConfig().reshoringPct"
                  (change)="onNumChange('reshoringPct', $event, 10, 100)"
                  class="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums text-xs"
                />
              </div>
            } @else {
              <div class="grid grid-cols-2 gap-1.5">
                <label class="space-y-1">
                  <span class="block text-[11px] text-slate-500">Sx (m)</span>
                  <input
                    type="number"
                    min="0.5"
                    max="6"
                    step="0.1"
                    [value]="state.rotationConfig().reshoringSxM"
                    (change)="onFloatChange('reshoringSxM', $event, 0.5, 6)"
                    class="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums text-xs"
                  />
                </label>
                <label class="space-y-1">
                  <span class="block text-[11px] text-slate-500">Sy (m)</span>
                  <input
                    type="number"
                    min="0.5"
                    max="6"
                    step="0.1"
                    [value]="state.rotationConfig().reshoringSyM"
                    (change)="onFloatChange('reshoringSyM', $event, 0.5, 6)"
                    class="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono tabular-nums text-xs"
                  />
                </label>
              </div>
            }
          </div>
        </section>

        <!-- 1. TABLA MATRIZ: SEPARACIONES Y CANTIDADES POR SECTOR (POR ELEMENTO) -->
        <section class="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-xs font-semibold text-[#0F172A]">
              1. Separaciones y cantidades por sector (desglosado por elemento)
            </h2>
            @if (dash().hasTheoreticalBeams || dash().hasTheoreticalSupports) {
              <span class="text-[11px] text-amber-700">
                * Frentes sin vigas/torres dibujadas en el plano muestran estimación teórica desde las separaciones de la calculadora.
              </span>
            }
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left border-collapse">
              <thead class="bg-slate-50 border-b border-slate-200 text-[10.5px] text-slate-500">
                <tr>
                  <th class="py-2.5 px-3 font-semibold">Sector / Frente</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Área neta</th>
                  <th class="py-2.5 px-3 font-semibold text-center">Separaciones (Sv / L / Sx×Sy)</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Láminas (Ent/Cort/Ped)</th>
                  <th class="py-2.5 px-3 font-semibold text-right text-orange-700">Primarias HT-20</th>
                  <th class="py-2.5 px-3 font-semibold text-right text-amber-700">Secundarias HT-20</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Torres</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Puntales armado</th>
                  <th class="py-2.5 px-3 font-semibold text-right text-amber-800">Tacos reapunt.</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 font-mono tabular-nums">
                @for (s of dash().sectors; track s.id) {
                  <tr class="hover:bg-slate-50/70">
                    <td class="py-2.5 px-3 font-sans whitespace-nowrap">
                      <div class="flex items-center gap-2">
                        <span class="w-2.5 h-2.5 rounded-xs shrink-0" [style.background]="s.color"></span>
                        <div>
                          <span class="font-semibold text-[#0F172A]">{{ s.label }}</span>
                          <span class="block text-[10px] text-slate-400 font-mono">
                            {{ fmt(s.widthM, 1) }} m · {{ fmt(s.sharePct, 1) }}% · Vacíos −{{ fmt(s.voidAreaM2, 1) }} m²
                          </span>
                        </div>
                      </div>
                    </td>
                    <td class="py-2.5 px-3 text-right font-semibold text-teal-800 whitespace-nowrap">
                      {{ fmt(s.netAreaM2, 1) }} m²
                    </td>
                    <td class="py-2.5 px-3 text-center text-[11px] text-slate-600 whitespace-nowrap">
                      {{ fmt(s.svM, 2) }}m · {{ fmt(s.spM, 2) }}m · {{ fmt(s.sxM, 2) }}×{{ fmt(s.syM, 2) }}m
                    </td>
                    <td class="py-2.5 px-3 text-right whitespace-nowrap">
                      <span class="text-slate-700">{{ s.fullSheetCount }}</span>
                      <span class="text-slate-300">/</span>
                      <span class="text-amber-700">{{ s.cutSheetCount }}</span>
                      <span class="text-slate-300">/</span>
                      <strong class="text-[#2563EB]">{{ s.sheetPurchaseCount }}</strong>
                      <span class="block text-[9.5px] text-slate-400">Desp. {{ fmt(s.sheetWastePct, 1) }}%</span>
                    </td>
                    <td class="py-2.5 px-3 text-right text-orange-700 font-semibold whitespace-nowrap">
                      @if (dash().primaryBeamActive) {
                        {{ fmt(s.primaryLengthM, 1) }} m · {{ s.primaryPieces }} pzas
                        <span class="block text-[9.5px] font-normal text-slate-400">
                          {{ fmt(s.primaryWeightKg, 0) }} kg · <span class="font-sans">{{ s.beamSource === 'plan' ? 'Plano' : 'Teórico*' }}</span>
                        </span>
                      } @else {
                        <span class="font-sans font-normal text-slate-400">Omitidas</span>
                      }
                    </td>
                    <td class="py-2.5 px-3 text-right text-amber-700 font-semibold whitespace-nowrap">
                      @if (dash().secondaryBeamActive) {
                        {{ fmt(s.secondaryLengthM, 1) }} m · {{ s.secondaryPieces }} pzas
                        <span class="block text-[9.5px] font-normal text-slate-400">
                          {{ fmt(s.secondaryWeightKg, 0) }} kg · <span class="font-sans">{{ s.beamSource === 'plan' ? 'Plano' : 'Teórico*' }}</span>
                        </span>
                      } @else {
                        <span class="font-sans font-normal text-slate-400">Omitidas</span>
                      }
                    </td>
                    <td class="py-2.5 px-3 text-right text-slate-700 whitespace-nowrap">
                      {{ s.towerCount }}
                      <span class="block font-sans text-[9.5px] text-slate-400">
                        {{ s.supportSource === 'plan' ? 'Plano' : 'Teórico*' }}
                      </span>
                    </td>
                    <td class="py-2.5 px-3 text-right font-semibold text-[#0F172A] whitespace-nowrap">
                      {{ s.assemblyProps }} und
                    </td>
                    <td class="py-2.5 px-3 text-right font-bold text-amber-800 whitespace-nowrap">
                      {{ s.reshoringProps }} und
                    </td>
                  </tr>
                }
              </tbody>
              <tfoot class="border-t-2 border-slate-200 font-mono tabular-nums text-xs">
                <tr class="bg-slate-50 font-semibold text-[#0F172A]">
                  <td class="py-2.5 px-3 font-sans">Total Losa (todos los frentes)</td>
                  <td class="py-2.5 px-3 text-right">{{ fmt(dash().totalNetAreaM2, 1) }} m²</td>
                  <td class="py-2.5 px-3 text-center text-slate-400">—</td>
                  <td class="py-2.5 px-3 text-right">{{ sumSheets() }} und</td>
                  <td class="py-2.5 px-3 text-right text-orange-700">
                    {{ fmt(sumPrimaryM(), 1) }} m · {{ sumPrimaryM() > 0 ? Math.ceil(sumPrimaryM() / dash().ht20CommercialLengthM) : 0 }} pzas
                    <span class="block text-[9.5px] font-normal text-slate-500">{{ fmt(dash().allPrimaryWeightKg, 0) }} kg</span>
                  </td>
                  <td class="py-2.5 px-3 text-right text-amber-700">
                    {{ fmt(sumSecondaryM(), 1) }} m · {{ sumSecondaryM() > 0 ? Math.ceil(sumSecondaryM() / dash().ht20CommercialLengthM) : 0 }} pzas
                    <span class="block text-[9.5px] font-normal text-slate-500">{{ fmt(dash().allSecondaryWeightKg, 0) }} kg</span>
                  </td>
                  <td class="py-2.5 px-3 text-right">{{ sumTowers() }}</td>
                  <td class="py-2.5 px-3 text-right">{{ sumAssemblyProps() }} und</td>
                  <td class="py-2.5 px-3 text-right text-amber-800">{{ sumReshoringProps() }} und</td>
                </tr>
                <tr class="bg-[#0F172A] text-white font-bold">
                  <td class="py-2.5 px-3 font-sans">1 Juego Base a Rotar (máx. frente)</td>
                  <td class="py-2.5 px-3 text-right text-emerald-300">{{ fmt(maxNetArea(), 1) }} m²</td>
                  <td class="py-2.5 px-3 text-center text-slate-400 font-sans font-normal text-[10.5px]">Rotación F1→F{{ dash().sectors.length }}</td>
                  <td class="py-2.5 px-3 text-right text-sky-300">{{ dash().baseSetSheets }} und</td>
                  <td class="py-2.5 px-3 text-right text-orange-300">
                    {{ fmt(dash().baseSetPrimaryM, 1) }} m · {{ dash().baseSetPrimaryPieces }} pzas
                    <span class="block text-[9.5px] font-normal text-orange-200/80">{{ fmt(dash().baseSetPrimaryWeightKg, 0) }} kg</span>
                  </td>
                  <td class="py-2.5 px-3 text-right text-amber-300">
                    {{ fmt(dash().baseSetSecondaryM, 1) }} m · {{ dash().baseSetSecondaryPieces }} pzas
                    <span class="block text-[9.5px] font-normal text-amber-200/80">{{ fmt(dash().baseSetSecondaryWeightKg, 0) }} kg</span>
                  </td>
                  <td class="py-2.5 px-3 text-right">{{ dash().baseSetTowers }}</td>
                  <td class="py-2.5 px-3 text-right">{{ dash().baseSetAssemblyProps }} und</td>
                  <td class="py-2.5 px-3 text-right text-amber-300">{{ dash().reshoringPeakProps }} pico</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <!-- 2. CRONOGRAMA VISUAL DE ROTACIÓN (GANTT 1 JUEGO F1 -> F4) -->
        <section class="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-xs font-semibold text-[#0F172A]">
                2. Cronograma de rotación (1 juego fijo: F1 → F{{ dash().sectors.length }})
              </h2>
              <p class="text-[11px] text-slate-500">
                Al terminar el curado con formaleta en cada frente, tablero, vigas HT-20 y torres pasan al siguiente frente mientras quedan los tacos de reapuntalamiento.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span class="inline-flex items-center gap-1.5">
                <span class="w-3 h-2.5 rounded-xs bg-[#2563EB] inline-block"></span>
                Armado y vaciado
              </span>
              <span aria-hidden="true">·</span>
              <span class="inline-flex items-center gap-1.5">
                <span class="w-3 h-2.5 rounded-xs bg-[#0F766E] inline-block"></span>
                Curado con formaleta
              </span>
              <span aria-hidden="true">·</span>
              <span class="inline-flex items-center gap-1.5">
                <span class="w-3 h-2.5 rounded-xs bg-[#D97706] inline-block"></span>
                Tacos de reapuntalamiento
              </span>
            </div>
          </div>

          <div class="space-y-3">
            @for (s of dash().sectors; track s.id) {
              @let totD = Math.max(1, dash().totalDurationDays);
              @let leftAssemble = ((s.startDay - 1) / totD) * 100;
              @let widthAssemble = ((s.pourDay - s.startDay + 1) / totD) * 100;
              @let leftMain = (s.pourDay / totD) * 100;
              @let widthMain = ((s.stripMainDay - s.pourDay) / totD) * 100;
              @let leftReshore = (s.stripMainDay / totD) * 100;
              @let widthReshore = ((s.removeReshoringDay - s.stripMainDay) / totD) * 100;
              <div class="grid grid-cols-1 lg:grid-cols-12 items-center gap-2">
                <div class="lg:col-span-3 flex items-center justify-between lg:block text-xs">
                  <span class="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                    <span class="w-2.5 h-2.5 rounded-xs shrink-0" [style.background]="s.color"></span>
                    {{ s.label }}
                  </span>
                  <span class="block text-[10.5px] font-mono tabular-nums text-slate-500">
                    D{{ s.startDay }}–D{{ s.pourDay }} · Desc. D{{ s.stripMainDay }} · Ret. D{{ s.removeReshoringDay }}
                  </span>
                </div>

                <div class="lg:col-span-7 relative h-7 bg-slate-100 rounded-md overflow-hidden border border-slate-200">
                  <div
                    class="absolute top-0.5 bottom-0.5 bg-[#2563EB] rounded-l-xs flex items-center justify-center text-[9px] font-mono font-bold text-white overflow-hidden"
                    [style.left.%]="leftAssemble"
                    [style.width.%]="widthAssemble"
                    [title]="s.label + ' · Armado y vaciado: Día ' + s.startDay + ' a ' + s.pourDay"
                  >
                    @if (widthAssemble >= 6) { V }
                  </div>
                  @if (widthMain > 0) {
                    <div
                      class="absolute top-0.5 bottom-0.5 bg-[#0F766E] flex items-center justify-center text-[9px] font-mono font-semibold text-white overflow-hidden"
                      [style.left.%]="leftMain"
                      [style.width.%]="widthMain"
                      [title]="s.label + ' · Curado con formaleta principal: Día ' + (s.pourDay + 1) + ' a ' + s.stripMainDay"
                    >
                      @if (widthMain >= 8) { {{ s.assemblyProps }}p }
                    </div>
                  }
                  @if (widthReshore > 0) {
                    <div
                      class="absolute top-0.5 bottom-0.5 bg-[#D97706] rounded-r-xs flex items-center justify-center text-[9px] font-mono font-semibold text-white overflow-hidden"
                      [style.left.%]="leftReshore"
                      [style.width.%]="widthReshore"
                      [title]="s.label + ' · Reapuntalamiento activo (' + s.reshoringProps + ' tacos): Día ' + (s.stripMainDay + 1) + ' a ' + s.removeReshoringDay"
                    >
                      @if (widthReshore >= 10) { {{ s.reshoringProps }} tacos }
                    </div>
                  }
                </div>

                <div class="lg:col-span-2 text-right text-[10.5px] font-mono tabular-nums text-slate-600 whitespace-nowrap">
                  @if (s.simultaneousReshoringPropsDuringMain > 0) {
                    <span>{{ s.assemblyProps }} + <strong class="text-amber-700">{{ s.simultaneousReshoringPropsDuringMain }}</strong> = <strong>{{ s.assemblyProps + s.simultaneousReshoringPropsDuringMain }}</strong></span>
                  } @else {
                    <span><strong>{{ s.assemblyProps }}</strong> puntales</span>
                  }
                </div>
              </div>
            }
          </div>

          <div class="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span>
              Día de mayor demanda de reapuntalamiento: <strong class="font-mono text-[#0F172A]">Día {{ dash().reshoringPeakDay }}</strong>
              @if (dash().reshoringPeakZones.length > 0) {
                <span> ({{ dash().reshoringPeakZones.join(' + ') }} reapuntalados simultáneamente)</span>
              }
            </span>
            <span class="font-mono tabular-nums font-semibold text-amber-800">
              Pico tacos: {{ dash().reshoringPeakProps }} und · Total en obra: {{ dash().totalPropsOnSite }} und
            </span>
          </div>
        </section>

        <!-- 3. CUADRO FINAL DE PEDIDO / ALQUILER (4 FRENTES VS 1 JUEGO ROTADO) -->
        <section class="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-xs font-semibold text-[#0F172A]">
              3. Inventario final a pedir o alquilar por elemento (sin rotación vs. 1 juego rotado)
            </h2>
            <span class="text-[11px] text-slate-500">
              Incluye separación de vigas HT-20 primarias/secundarias y tacos de reapuntalamiento
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left border-collapse">
              <thead class="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <tr>
                  <th class="py-2.5 px-4 font-semibold">Elemento</th>
                  <th class="py-2.5 px-3 font-semibold">Referencia</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Toda la losa a la vez</th>
                  <th class="py-2.5 px-3 font-semibold text-right">Rotando 1 juego (F1→F{{ dash().sectors.length }})</th>
                  <th class="py-2.5 px-4 font-semibold text-right">Ahorro en equipo</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (r of dash().comparisonRows; track r.element) {
                  <tr
                    [class.bg-[#0F172A]]="r.accent === 'total'"
                    [class.text-white]="r.accent === 'total'"
                    [class.font-bold]="r.accent === 'total'"
                    [class.bg-amber-50/60]="r.accent === 'reshoring'"
                    [class.hover:bg-slate-50]="r.accent !== 'total' && r.accent !== 'reshoring'"
                  >
                    <td
                      class="py-2.5 px-4 font-medium whitespace-nowrap"
                      [class.text-orange-700]="r.accent === 'primary'"
                      [class.text-amber-700]="r.accent === 'secondary'"
                      [class.text-amber-900]="r.accent === 'reshoring'"
                      [class.text-[#0F172A]]="r.accent === 'default'"
                      [class.text-white]="r.accent === 'total'"
                    >
                      {{ r.element }}
                    </td>
                    <td
                      class="py-2.5 px-3 text-[11px] whitespace-nowrap"
                      [class.text-slate-300]="r.accent === 'total'"
                      [class.text-slate-500]="r.accent !== 'total'"
                    >
                      {{ r.detail }}
                    </td>
                    <td class="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {{ r.unit === 'm' ? fmt(r.allAtOnce, 1) : Math.round(r.allAtOnce) }} {{ r.unit }}
                    </td>
                    <td
                      class="py-2.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap"
                      [class.text-emerald-300]="r.accent === 'total'"
                      [class.text-amber-800]="r.accent === 'reshoring'"
                      [class.text-[#2563EB]]="r.accent === 'default'"
                      [class.text-orange-700]="r.accent === 'primary'"
                      [class.text-amber-700]="r.accent === 'secondary'"
                    >
                      {{ r.unit === 'm' ? fmt(r.oneSetRotated, 1) : Math.round(r.oneSetRotated) }} {{ r.unit }}
                    </td>
                    <td
                      class="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap"
                      [class.text-emerald-300]="r.accent === 'total'"
                      [class.text-emerald-700]="r.accent !== 'total' && r.savingsQty > 0"
                      [class.text-slate-400]="r.accent !== 'total' && r.savingsQty === 0"
                    >
                      @if (r.savingsQty > 0) {
                        −{{ r.unit === 'm' ? fmt(r.savingsQty, 1) : Math.round(r.savingsQty) }} {{ r.unit }} ({{ fmt(r.savingsPct, 0) }}%)
                      } @else {
                        0 {{ r.unit }}
                      }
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
export class RotationDashboardView {
  readonly state = inject(FormworkState);
  protected readonly Math = Math;

  readonly dash = this.state.rotationDashboard;
  readonly ht20Lengths = HT20_COMMERCIAL_LENGTHS;
  readonly pctPresets = [33, 50, 67];

  setReshoringMode(mode: ReshoringMode): void {
    this.state.updateRotationConfig({ reshoringMode: mode });
  }

  onNumChange(
    field: 'assemblePourDays' | 'mainFormworkDays' | 'reshoringTotalDays' | 'reshoringPct',
    event: Event,
    min: number,
    max: number,
  ): void {
    const raw = parseInt((event.target as HTMLInputElement).value, 10);
    if (!Number.isFinite(raw)) return;
    const clamped = Math.max(min, Math.min(max, raw));
    this.state.updateRotationConfig({ [field]: clamped });
  }

  onFloatChange(
    field: 'reshoringSxM' | 'reshoringSyM',
    event: Event,
    min: number,
    max: number,
  ): void {
    const raw = parseFloat((event.target as HTMLInputElement).value);
    if (!Number.isFinite(raw)) return;
    const clamped = Number(Math.max(min, Math.min(max, raw)).toFixed(2));
    this.state.updateRotationConfig({ [field]: clamped });
  }

  onHt20LenChange(event: Event): void {
    const raw = parseFloat((event.target as HTMLSelectElement).value);
    if (Number.isFinite(raw) && raw > 0.5) {
      this.state.setHt20CommercialLength(raw);
    }
  }

  sumSheets(): number {
    return this.dash().sectors.reduce((acc, s) => acc + s.sheetPurchaseCount, 0);
  }

  sumPrimaryM(): number {
    return this.dash().sectors.reduce((acc, s) => acc + s.primaryLengthM, 0);
  }

  sumSecondaryM(): number {
    return this.dash().sectors.reduce((acc, s) => acc + s.secondaryLengthM, 0);
  }

  sumTowers(): number {
    return this.dash().sectors.reduce((acc, s) => acc + s.towerCount, 0);
  }

  sumAssemblyProps(): number {
    return this.dash().sectors.reduce((acc, s) => acc + s.assemblyProps, 0);
  }

  sumReshoringProps(): number {
    return this.dash().sectors.reduce((acc, s) => acc + s.reshoringProps, 0);
  }

  maxNetArea(): number {
    const secs = this.dash().sectors;
    return secs.length > 0 ? Math.max(...secs.map((s) => s.netAreaM2)) : 0;
  }

  goToEditor(): void {
    this.state.activeView.set('editor');
  }

  goToCutoffs(): void {
    this.state.activeView.set('cutoffs');
  }

  loadSlab700Here(): void {
    this.state.loadSlab700Preset(700);
  }

  printDashboard(): void {
    window.print();
  }

  fmt(v: number, digits = 2): string {
    return Number.isFinite(v) ? v.toFixed(digits) : '0.00';
  }
}
