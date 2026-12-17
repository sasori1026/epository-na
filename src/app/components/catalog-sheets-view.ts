import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  CATALOGOS,
  PROP_CATALOG,
  REFERENCE_PDF_URL,
  interpolatePropCapacity,
} from '../models/formwork';
import { FormworkState } from '../services/formwork-state';
import { GoogleSheets, SheetReadPreview } from '../services/google-sheets';
import { buildStandaloneHtml } from '../utils/standalone-html';
import { InfoTip } from './info-tip';

@Component({
  selector: 'app-catalog-sheets-view',
  imports: [MatIconModule, InfoTip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-6">
      <!-- Encabezado y descargas locales -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-lg font-bold text-[#0F172A]">Catálogos Técnicos y Sincronización con Google Sheets</h1>
          <p class="text-xs text-slate-500 mt-0.5">
            Base comercial de viguetas y puntales, tabla oficial del documento de referencia (Pág. 15) y exportación en vivo.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="downloadCsv()"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">table_view</mat-icon>
            Descargar CSV
          </button>
          <button
            type="button"
            (click)="downloadHtml()"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">code</mat-icon>
            Descargar HTML Único
          </button>
          <a
            [href]="pdfUrl"
            download="Calculo_de_cargas_de_Formaleteria_2026-2.pdf"
            class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">picture_as_pdf</mat-icon>
            PDF de Clase
          </a>
        </div>
      </div>

      <!-- Panel de Google Sheets -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-sm font-bold text-[#0F172A]">Sincronización con Google Sheets</h2>
            <p class="text-xs text-slate-500">
              Exporta 3 pestañas completas (<span class="font-mono">Memoria_Calculo</span>, <span class="font-mono">Despiece_Plano</span>, <span class="font-mono">Catalogo_Puntales</span>) o consulta una hoja existente.
            </p>
          </div>

          @if (sheets.needsAuth()) {
            <button
              type="button"
              class="gsi-material-button"
              [disabled]="sheets.isLoggingIn()"
              (click)="sheets.signIn()"
            >
              <span class="gsi-material-button-icon">
                <svg viewBox="0 0 48 48" style="display:block;">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
              </span>
              <span>{{ sheets.isLoggingIn() ? 'Conectando...' : 'Sign in with Google' }}</span>
            </button>
          } @else {
            <div class="flex items-center gap-3 text-xs">
              <span class="text-slate-600">
                Conectado como <strong class="text-[#0F172A]">{{ sheets.user()?.email }}</strong>
              </span>
              <button
                type="button"
                (click)="sheets.signOut()"
                class="px-2.5 py-1 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50"
              >
                Cerrar sesión
              </button>
            </div>
          }
        </div>

        @if (sheets.error() || actionError()) {
          <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {{ actionError() || sheets.error() }}
          </div>
        }

        @if (!sheets.needsAuth()) {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div class="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <h3 class="text-xs font-bold text-[#0F172A]">Exportar a nueva hoja de Google Sheets</h3>
              <p class="text-xs text-slate-600">
                Crea un archivo nuevo en tu cuenta con la memoria actual (W_TC = {{ fmt(state.results().wtcKgf) }} kgf/m²), el BOM del plano vectorial y el catálogo de puntales.
              </p>
              <button
                type="button"
                (click)="confirmCreateOpen.set(true)"
                [disabled]="busy()"
                class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg disabled:opacity-50"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">cloud_upload</mat-icon>
                {{ busy() ? 'Exportando...' : 'Exportar a Google Sheets' }}
              </button>
              @if (createdSheetUrl()) {
                <p class="text-xs text-emerald-700 font-medium break-all">
                  Hoja creada: <a [href]="createdSheetUrl()!" target="_blank" rel="noopener noreferrer" class="underline font-semibold">Abrir en Google Sheets</a>
                </p>
              }
            </div>

            <div class="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <h3 class="text-xs font-bold text-[#0F172A]">Leer hoja de Google Sheets existente</h3>
              <div class="flex gap-2">
                <input
                  type="text"
                  [value]="sheetUrlInput()"
                  (input)="onSheetUrlInput($event)"
                  placeholder="Pega el enlace o ID de tu Google Sheet..."
                  class="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  (click)="readSheet()"
                  [disabled]="busy() || !sheetUrlInput().trim()"
                  class="px-3 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg disabled:opacity-50"
                >
                  Leer
                </button>
              </div>
            </div>
          </div>

          @if (preview(); as pv) {
            <div class="pt-3 border-t border-slate-100 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-xs font-bold text-[#0F172A]">{{ pv.title }} · {{ pv.rows.length }} filas</p>
                <div class="flex flex-wrap gap-1">
                  @for (tab of pv.sheetNames; track tab) {
                    <button
                      type="button"
                      (click)="readSheet(tab)"
                      class="px-2.5 py-1 text-[11px] font-medium rounded-md border"
                      [class.bg-[#2563EB]]="pv.activeSheet === tab"
                      [class.text-white]="pv.activeSheet === tab"
                      [class.border-[#2563EB]]="pv.activeSheet === tab"
                      [class.border-slate-200]="pv.activeSheet !== tab"
                      [class.text-slate-600]="pv.activeSheet !== tab"
                    >
                      {{ tab }}
                    </button>
                  }
                </div>
              </div>
              <div class="overflow-x-auto max-h-72 border border-slate-200 rounded-lg">
                <table class="w-full text-[11px] font-mono tabular-nums">
                  <tbody class="divide-y divide-slate-100">
                    @for (row of pv.rows; track $index) {
                      <tr [class.bg-slate-100]="$index === 0" [class.font-bold]="$index === 0">
                        @for (cell of row; track $index) {
                          <td class="px-2.5 py-1.5 whitespace-nowrap border-r border-slate-100 last:border-r-0">{{ cell }}</td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }
        }
      </div>

      <!-- Tablas de Catálogos Comerciales -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5">
          <h2 class="text-sm font-bold text-[#0F172A] mb-3">Catálogo Comercial de Viguetas</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr class="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <th class="py-2 text-left">Referencia</th>
                  <th class="py-2 text-right">
                    <span class="inline-flex items-center justify-end gap-1">φMn (kN·m) <app-info-tip key="phiMn" /></span>
                  </th>
                  <th class="py-2 text-right">
                    <span class="inline-flex items-center justify-end gap-1">φVn (kN) <app-info-tip key="phiVn" /></span>
                  </th>
                  <th class="py-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (j of catalogs.viguetas; track j.id) {
                  @if (!j.isCustom) {
                    <tr class="hover:bg-slate-50">
                      <td class="py-2.5">
                        <p class="font-semibold text-[#0F172A]">{{ j.name }}</p>
                        <p class="text-[11px] text-slate-500">{{ j.sectionLabel }}</p>
                      </td>
                      <td class="py-2.5 text-right font-mono tabular-nums">{{ fmt(j.phiMn, 1) }}</td>
                      <td class="py-2.5 text-right font-mono tabular-nums">{{ fmt(j.phiVn, 1) }}</td>
                      <td class="py-2.5 text-right">
                        <button
                          type="button"
                          (click)="useJoist(j.id)"
                          class="px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-50 border border-blue-200 rounded-md"
                        >
                          Aplicar
                        </button>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5">
          <h2 class="text-sm font-bold text-[#0F172A] mb-3 flex items-center gap-1.5">
            <span>Catálogo Comercial de Puntales por Altura (H)</span>
            <app-info-tip key="clearHeight" />
          </h2>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr class="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <th class="py-2 text-left">Referencia</th>
                  <th class="py-2 text-left">
                    <span class="inline-flex items-center gap-1">Rango / Tramos (φRn) <app-info-tip key="phiRn" /></span>
                  </th>
                  <th class="py-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (p of catalogs.parales; track p.id) {
                  @if (!p.isCustom) {
                    <tr class="hover:bg-slate-50">
                      <td class="py-2.5 font-semibold text-[#0F172A]">{{ p.name }}</td>
                      <td class="py-2.5 font-mono text-[11px] text-slate-600">
                        @if (p.fixedCapacityKg) {
                          Fija: {{ p.fixedCapacityKg }} kgf
                        } @else {
                          @for (t of p.tiers; track t.maxH; let last = $last) {
                            ≤{{ fmt(t.maxH) }}m: {{ t.capacityKg }}kgf@if (!last) { · }
                          }
                        }
                      </td>
                      <td class="py-2.5 text-right">
                        <button
                          type="button"
                          (click)="useProp(p.id)"
                          class="px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-50 border border-blue-200 rounded-md"
                        >
                          Aplicar
                        </button>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Tabla oficial del PDF Página 15 -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
              <span>Catálogo de Referencia — Documento de Clase (PDF Pág. 15)</span>
              <app-info-tip key="prop_curve" />
            </h2>
            <p class="text-xs text-slate-500">
              Interpolación lineal para altura de prueba <span class="font-mono font-semibold">H = {{ fmt(testHeight()) }} m</span>
            </p>
          </div>
          <div class="flex items-center gap-2 text-xs">
            <span class="text-slate-600 font-medium">Altura H:</span>
            <input
              type="number"
              step="0.05"
              min="1.0"
              max="6.0"
              [value]="testHeight()"
              (input)="onTestHeight($event)"
              class="w-20 px-2 py-1 font-mono border border-slate-300 rounded-lg"
            />
            <span class="font-mono text-slate-500">m</span>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs">
            <thead>
              <tr class="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <th class="py-2 text-left">Tipo de Puntal</th>
                <th class="py-2 text-left">Código</th>
                <th class="py-2 text-right">
                  <span class="inline-flex items-center justify-end gap-1">H mín–máx <app-info-tip key="prop_closed" /></span>
                </th>
                <th class="py-2 text-right">
                  <span class="inline-flex items-center justify-end gap-1">Ø Tubo / Esp. <app-info-tip key="prop_tubes" /></span>
                </th>
                <th class="py-2 text-right">
                  <span class="inline-flex items-center justify-end gap-1">Ø Caña / Esp. <app-info-tip key="prop_tubes" /></span>
                </th>
                <th class="py-2 text-right">Peso</th>
                <th class="py-2 text-right">
                  <span class="inline-flex items-center justify-end gap-1">φRn a H={{ fmt(testHeight()) }}m <app-info-tip key="phiRn" /></span>
                </th>
                <th class="py-2 text-right">Usar</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 font-mono tabular-nums">
              @for (item of pdfCatalog; track item.code) {
                @let interp = interpolate(item, testHeight());
                <tr class="hover:bg-slate-50">
                  <td class="py-2.5 font-sans font-semibold text-[#0F172A]">{{ item.name }}</td>
                  <td class="py-2.5 text-slate-600">{{ item.code }}</td>
                  <td class="py-2.5 text-right text-slate-600">{{ fmt(item.minHeightM) }}–{{ fmt(item.maxHeightM) }} m</td>
                  <td class="py-2.5 text-right text-slate-600">{{ item.outerTubeMm }} / {{ item.outerThickMm }} mm</td>
                  <td class="py-2.5 text-right text-slate-600">{{ item.innerTubeMm }} / {{ item.innerThickMm }} mm</td>
                  <td class="py-2.5 text-right text-slate-600">{{ fmt(item.weightKg) }} kg</td>
                  <td class="py-2.5 text-right font-bold" [class.text-red-600]="interp.outOfRange !== null" [class.text-emerald-700]="interp.outOfRange === null">
                    @if (interp.outOfRange !== null) {
                      Fuera de rango
                    } @else {
                      {{ interp.capacityKg }} kgf
                    }
                  </td>
                  <td class="py-2.5 text-right">
                    <button
                      type="button"
                      (click)="applyPdfProp(item.code)"
                      class="px-2.5 py-1 font-sans text-[11px] font-semibold text-[#2563EB] border border-blue-200 rounded-md hover:bg-blue-50"
                    >
                      Aplicar
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal de confirmación explícita antes de escribir en Google Sheets -->
    @if (confirmCreateOpen()) {
      <div class="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4">
        <div class="bg-white border border-slate-200 rounded-xl shadow-xl max-w-md w-full p-5 space-y-4">
          <div class="flex items-start gap-3">
            <mat-icon class="text-[#2563EB] shrink-0">cloud_upload</mat-icon>
            <div>
              <h3 class="text-sm font-bold text-[#0F172A]">Confirmar exportación a Google Sheets</h3>
              <p class="text-xs text-slate-600 mt-1">
                Se creará una nueva hoja de cálculo en tu cuenta <strong>{{ sheets.user()?.email }}</strong> titulada
                <span class="font-mono">"FormaLosa — {{ state.inputs().projectName }}"</span> con 3 pestañas:
                <span class="font-mono">Memoria_Calculo</span>, <span class="font-mono">Despiece_Plano</span> y
                <span class="font-mono">Catalogo_Puntales</span>.
              </p>
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              (click)="confirmCreateOpen.set(false)"
              class="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="button"
              (click)="confirmAndCreateSheet()"
              class="px-4 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg"
            >
              Confirmar y exportar
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class CatalogSheetsView {
  readonly state = inject(FormworkState);
  readonly sheets = inject(GoogleSheets);
  readonly catalogs = CATALOGOS;
  readonly pdfCatalog = PROP_CATALOG;
  readonly pdfUrl = REFERENCE_PDF_URL;
  readonly interpolate = interpolatePropCapacity;

  readonly testHeight = signal<number>(3.6);
  readonly sheetUrlInput = signal<string>('');
  readonly busy = signal<boolean>(false);
  readonly actionError = signal<string | null>(null);
  readonly createdSheetUrl = signal<string | null>(null);
  readonly preview = signal<SheetReadPreview | null>(null);
  readonly confirmCreateOpen = signal<boolean>(false);

  onTestHeight(e: Event): void {
    const v = parseFloat((e.target as HTMLInputElement).value);
    if (Number.isFinite(v) && v >= 0.5 && v <= 10) this.testHeight.set(v);
  }

  onSheetUrlInput(e: Event): void {
    this.sheetUrlInput.set((e.target as HTMLInputElement).value);
  }

  useJoist(id: string): void {
    this.state.selectCommercialJoist(id);
    this.state.activeView.set('calculator');
    this.state.showToast('Vigueta aplicada en la calculadora.');
  }

  useProp(id: string): void {
    this.state.selectCommercialProp(id);
    this.state.activeView.set('calculator');
    this.state.showToast('Puntal aplicado en la calculadora.');
  }

  applyPdfProp(code: string): void {
    this.state.selectPropFromPdfCatalog(code, this.testHeight());
    this.state.activeView.set('calculator');
  }

  async confirmAndCreateSheet(): Promise<void> {
    this.confirmCreateOpen.set(false);
    this.busy.set(true);
    this.actionError.set(null);
    try {
      const res = await this.sheets.createReportSpreadsheet(
        this.state.inputs(),
        this.state.results(),
        this.state.planBom(),
      );
      this.createdSheetUrl.set(res.spreadsheetUrl);
      this.state.showToast('Memoria exportada a Google Sheets correctamente.');
    } catch (err) {
      this.actionError.set(err instanceof Error ? err.message : 'Error al exportar a Google Sheets.');
    } finally {
      this.busy.set(false);
    }
  }

  async readSheet(tab?: string): Promise<void> {
    this.busy.set(true);
    this.actionError.set(null);
    try {
      const data = await this.sheets.readSpreadsheet(this.sheetUrlInput(), tab);
      this.preview.set(data);
    } catch (err) {
      this.actionError.set(err instanceof Error ? err.message : 'No se pudo leer la hoja.');
    } finally {
      this.busy.set(false);
    }
  }

  downloadCsv(): void {
    const i = this.state.inputs();
    const r = this.state.results();
    const rows = [
      ['Parametro', 'Valor', 'Unidad'],
      ['Proyecto', i.projectName, ''],
      ['Tipo de Losa', i.slabType, ''],
      ['D_loseta', r.dLosetaKgf.toFixed(2), 'kgf/m2'],
      ['D_nervio', r.dNervioKgf.toFixed(2), 'kgf/m2'],
      ['Dc', r.dcKgf.toFixed(2), 'kgf/m2'],
      ['W_TCL', r.wtclKgf.toFixed(2), 'kgf/m2'],
      ['Dv', r.dvKgfM.toFixed(2), 'kgf/m'],
      ['Dva', r.dvaKgf.toFixed(2), 'kgf/m2'],
      ['W_TC', r.wtcKgf.toFixed(2), 'kgf/m2'],
      ['w_vigueta', r.wKnM.toFixed(3), 'kN/m'],
      ['Vu', r.vuKn.toFixed(2), 'kN'],
      ['Mu', r.muKnm.toFixed(2), 'kN.m'],
      ['Sv_max', r.svMaxRecommended.toFixed(2), 'm'],
      ['W_paral', r.wParalKgf.toFixed(2), 'kgf'],
      ['A_af_max', r.aAfMax.toFixed(2), 'm2'],
      ['Area_bruta_formaleta', this.state.areaSummary().grossAreaM2.toFixed(2), 'm2'],
      ['Area_vacios_obstaculos', this.state.areaSummary().voidAreaM2.toFixed(2), 'm2'],
      ['Area_neta_formaleta', this.state.areaSummary().netAreaM2.toFixed(2), 'm2'],
      ['Desperdicio_tablero', this.state.areaSummary().wastePct.toFixed(0), '%'],
      ['Laminas_tablero_1.22x2.44', String(this.state.areaSummary().sheetCount), 'und'],
    ];
    const csv = rows.map((row) => row.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'memoria_formaleteria.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.state.showToast('CSV descargado.');
  }

  downloadHtml(): void {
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

  fmt(n: number, d = 2): string {
    return Number.isFinite(n) ? n.toFixed(d) : '0.00';
  }
}
