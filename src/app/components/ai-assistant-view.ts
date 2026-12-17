import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SlabType } from '../models/formwork';
import { FormworkState } from '../services/formwork-state';

interface PlanAnalysisResult {
  slabType?: SlabType;
  hL?: number | null;
  bw?: number | null;
  hn?: number | null;
  s?: number | null;
  bv?: number | null;
  hv?: number | null;
  lVigueta?: number | null;
  summary: string;
}

@Component({
  selector: 'app-ai-assistant-view',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-6">
      <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5">
        <h1 class="text-lg font-bold text-[#0F172A]">Asistente de Ingeniería Estructural (Gemini)</h1>
        <p class="text-xs text-slate-500 mt-0.5">
          Extrae dimensiones desde una fotografía o captura de un plano de losa y realiza auditorías técnicas de apuntalamiento con razonamiento profundo sobre tu cálculo actual.
        </p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <!-- 1. ANÁLISIS DE IMAGEN DE PLANO -->
        <section class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 space-y-4">
          <div class="flex items-center gap-2">
            <mat-icon class="text-[#2563EB]">document_scanner</mat-icon>
            <h2 class="text-sm font-bold text-[#0F172A]">Analizar Foto o Captura de Plano</h2>
          </div>
          <p class="text-xs text-slate-600">
            Sube una imagen (<span class="font-mono">PNG / JPG / WebP</span>) de un corte de losa o detalle estructural. El sistema sugerirá las cotas detectadas para revisarlas antes de aplicarlas.
          </p>

          <label class="flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed border-slate-300 hover:border-[#2563EB] rounded-xl bg-slate-50 cursor-pointer transition-colors">
            <mat-icon class="text-slate-400 !text-[28px] !w-[28px] !h-[28px]">add_photo_alternate</mat-icon>
            <span class="text-xs font-semibold text-slate-700">
              {{ imageName() || 'Seleccionar imagen de plano o corte estructural' }}
            </span>
            <input type="file" accept="image/*" class="hidden" (change)="onImagePicked($event)" />
          </label>

          @if (imagePreviewUrl()) {
            <img
              [src]="imagePreviewUrl()!"
              alt="Vista previa del plano a analizar"
              referrerpolicy="no-referrer"
              class="w-full max-h-56 object-contain rounded-lg border border-slate-200 bg-white"
            />
          }

          <button
            type="button"
            (click)="analyzePlanImage()"
            [disabled]="!imageBase64() || analyzing()"
            class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg disabled:opacity-50"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">auto_fix_high</mat-icon>
            {{ analyzing() ? 'Analizando plano...' : 'Extraer dimensiones con Gemini' }}
          </button>

          @if (analyzeError()) {
            <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {{ analyzeError() }}
            </div>
          }

          @if (analysis(); as res) {
            <div class="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-3">
              <p class="text-xs text-slate-700 leading-relaxed">{{ res.summary }}</p>
              <div class="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                @if (res.hL) { <div class="bg-white p-2 rounded border border-slate-200">hL: <b>{{ res.hL }} m</b></div> }
                @if (res.bw) { <div class="bg-white p-2 rounded border border-slate-200">bw: <b>{{ res.bw }} m</b></div> }
                @if (res.hn) { <div class="bg-white p-2 rounded border border-slate-200">hn: <b>{{ res.hn }} m</b></div> }
                @if (res.s) { <div class="bg-white p-2 rounded border border-slate-200">S: <b>{{ res.s }} m</b></div> }
                @if (res.bv) { <div class="bg-white p-2 rounded border border-slate-200">bv: <b>{{ res.bv }} m</b></div> }
                @if (res.hv) { <div class="bg-white p-2 rounded border border-slate-200">hv: <b>{{ res.hv }} m</b></div> }
                @if (res.lVigueta) { <div class="bg-white p-2 rounded border border-slate-200">L: <b>{{ res.lVigueta }} m</b></div> }
              </div>
              <button
                type="button"
                (click)="applyAnalysisToCalc(res)"
                class="w-full py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg"
              >
                Aplicar dimensiones detectadas a la Calculadora
              </button>
            </div>
          }
        </section>

        <!-- 2. CONSULTOR ESTRUCTURAL (HIGH THINKING) -->
        <section class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 space-y-4">
          <div class="flex items-center gap-2">
            <mat-icon class="text-[#2563EB]">psychology</mat-icon>
            <h2 class="text-sm font-bold text-[#0F172A]">Consultor de Apuntalamiento y Formaletería</h2>
          </div>
          <p class="text-xs text-slate-600">
            Envía automáticamente tu contexto actual (<span class="font-mono">W_TC={{ fmt(state.results().wtcKgf) }} kgf/m² · Sv={{ fmt(state.inputs().sv) }} m · H={{ fmt(state.inputs().clearHeight) }} m</span>) para recibir recomendaciones precisas de obra.
          </p>

          <div class="flex flex-wrap gap-1.5">
            @for (q of quickPrompts; track q) {
              <button
                type="button"
                (click)="question.set(q)"
                class="px-2.5 py-1 text-[11px] text-slate-700 bg-slate-50 hover:bg-blue-50 hover:text-[#2563EB] border border-slate-200 rounded-md text-left"
              >
                {{ q }}
              </button>
            }
          </div>

          <textarea
            rows="3"
            [value]="question()"
            (input)="onQuestionInput($event)"
            placeholder="Escribe tu consulta técnica sobre formaletería, redistribución de puntales o descimbrado..."
            class="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#2563EB]"
          ></textarea>

          <button
            type="button"
            (click)="askConsultant()"
            [disabled]="!question().trim() || consulting()"
            class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg disabled:opacity-50"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">send</mat-icon>
            {{ consulting() ? 'Razonando análisis...' : 'Consultar con razonamiento profundo' }}
          </button>

          @if (consultError()) {
            <div class="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {{ consultError() }}
            </div>
          }

          @if (answer()) {
            <div class="p-4 rounded-xl bg-[#F1F5F9] border-l-4 border-[#2563EB] text-xs text-slate-800 whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto">
              {{ answer() }}
            </div>
          }
        </section>
      </div>
    </div>
  `,
})
export class AiAssistantView {
  readonly state = inject(FormworkState);

  readonly imageName = signal<string>('');
  readonly imagePreviewUrl = signal<string | null>(null);
  readonly imageBase64 = signal<string | null>(null);
  readonly imageMime = signal<string>('image/png');
  readonly analyzing = signal<boolean>(false);
  readonly analyzeError = signal<string | null>(null);
  readonly analysis = signal<PlanAnalysisResult | null>(null);

  readonly question = signal<string>(
    'El paral actual está fallando por carga axial. ¿Cómo me recomiendas redistribuir las torres cimbra o puntales para cumplir con margen de seguridad?',
  );
  readonly consulting = signal<boolean>(false);
  readonly consultError = signal<string | null>(null);
  readonly answer = signal<string | null>(null);

  readonly quickPrompts = [
    '¿Cómo resolver la falla de parales con menor costo?',
    'Audita mis cálculos de losa, viguetas y puntales.',
    'Recomienda secuencia de descimbrado y reapuntalamiento.',
  ];

  onImagePicked(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.imageName.set(file.name);
    this.imageMime.set(file.type || 'image/png');
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      this.imagePreviewUrl.set(dataUrl);
      const comma = dataUrl.indexOf(',');
      this.imageBase64.set(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl);
    };
    reader.readAsDataURL(file);
  }

  async analyzePlanImage(): Promise<void> {
    const data = this.imageBase64();
    if (!data) return;
    this.analyzing.set(true);
    this.analyzeError.set(null);
    this.analysis.set(null);
    try {
      const res = await fetch('/api/gemini/analyze-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: data, mimeType: this.imageMime() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || `Error HTTP ${res.status}`);
      this.analysis.set(json as PlanAnalysisResult);
    } catch (err) {
      this.analyzeError.set(err instanceof Error ? err.message : 'No se pudo analizar la imagen.');
    } finally {
      this.analyzing.set(false);
    }
  }

  applyAnalysisToCalc(res: PlanAnalysisResult): void {
    if (res.slabType) this.state.setSlabType(res.slabType);
    const patch: Record<string, number> = {};
    if (typeof res.hL === 'number' && res.hL > 0) patch['hL'] = res.hL;
    if (typeof res.bw === 'number' && res.bw > 0) patch['bw'] = res.bw;
    if (typeof res.hn === 'number' && res.hn > 0) patch['hn'] = res.hn;
    if (typeof res.s === 'number' && res.s > 0) patch['s'] = res.s;
    if (typeof res.bv === 'number' && res.bv > 0) patch['bv'] = res.bv;
    if (typeof res.hv === 'number' && res.hv > 0) patch['hv'] = res.hv;
    if (typeof res.lVigueta === 'number' && res.lVigueta > 0) patch['lVigueta'] = res.lVigueta;
    this.state.patchInputs(patch);
    this.state.activeView.set('calculator');
    this.state.showToast('Dimensiones sugeridas aplicadas en la calculadora.');
  }

  onQuestionInput(e: Event): void {
    this.question.set((e.target as HTMLTextAreaElement).value);
  }

  async askConsultant(): Promise<void> {
    const q = this.question().trim();
    if (!q) return;
    this.consulting.set(true);
    this.consultError.set(null);
    this.answer.set(null);
    try {
      const res = await fetch('/api/gemini/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          inputs: this.state.inputs(),
          results: this.state.results(),
          bom: this.state.planBom(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || `Error HTTP ${res.status}`);
      this.answer.set(json.answer ?? '');
    } catch (err) {
      this.consultError.set(err instanceof Error ? err.message : 'Error al consultar al asistente.');
    } finally {
      this.consulting.set(false);
    }
  }

  fmt(n: number, d = 2): string {
    return Number.isFinite(n) ? n.toFixed(d) : '0.00';
  }
}
