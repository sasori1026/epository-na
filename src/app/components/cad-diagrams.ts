import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { CalculationResults, FormworkInputs } from '../models/formwork';

@Component({
  selector: 'app-cad-diagrams',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 print-flat print-break-avoid">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 class="text-sm font-bold text-[#0F172A]">Diagrama Técnico Interactivo (CAD 2D)</h2>
          <p class="text-[11px] text-slate-500 font-mono tabular-nums">
            hL={{ fmt(inputs().hL) }}m · hn={{ fmt(inputs().hn) }}m · Sv={{ fmt(inputs().sv) }}m · H={{ fmt(inputs().clearHeight) }}m
          </p>
        </div>
        <div class="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-[11px] font-medium no-print">
          <button
            type="button"
            (click)="mode.set('both')"
            class="px-2.5 py-1 rounded-md transition-colors whitespace-nowrap"
            [class.bg-white]="mode() === 'both'"
            [class.text-[#0F172A]]="mode() === 'both'"
            [class.shadow-xs]="mode() === 'both'"
            [class.text-slate-600]="mode() !== 'both'"
          >
            Corte + Planta
          </button>
          <button
            type="button"
            (click)="mode.set('diagrams')"
            class="px-2.5 py-1 rounded-md transition-colors whitespace-nowrap"
            [class.bg-white]="mode() === 'diagrams'"
            [class.text-[#0F172A]]="mode() === 'diagrams'"
            [class.shadow-xs]="mode() === 'diagrams'"
            [class.text-slate-600]="mode() !== 'diagrams'"
          >
            Esfuerzos V / M
          </button>
        </div>
      </div>

      @if (mode() === 'both') {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <!-- 1. SECCIÓN TRANSVERSAL CAD -->
          <div class="border border-slate-200 rounded-lg cad-grid-subtle p-2">
            <div class="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-1 mb-1">
              <span>Sección Transversal · {{ slabTypeLabel() }}</span>
              <span class="font-mono text-[#2563EB]">Esc. proporcional</span>
            </div>
            <svg viewBox="0 0 360 190" class="w-full h-44 select-none" role="img" aria-label="Sección transversal de losa y apuntalamiento">
              <defs>
                <pattern id="concreteHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="8" height="8" fill="#E2E8F0" />
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#64748B" stroke-width="1" />
                  <circle cx="4" cy="4" r="0.6" fill="#475569" />
                </pattern>
                <marker id="arrowBlue" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                  <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#2563EB" />
                </marker>
                <marker id="arrowDark" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
                  <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#334155" />
                </marker>
              </defs>

              <!-- Viga de borde izquierda si includeVigas -->
              @if (inputs().includeVigas) {
                <rect
                  x="38"
                  [attr.y]="slabTopY()"
                  [attr.width]="bvPx()"
                  [attr.height]="hvPx()"
                  fill="url(#concreteHatch)"
                  stroke="#0F172A"
                  stroke-width="1.5"
                />
                <text
                  [attr.x]="38 + bvPx() / 2"
                  [attr.y]="slabTopY() + hvPx() + 11"
                  text-anchor="middle"
                  font-size="8"
                  font-family="JetBrains Mono, monospace"
                  fill="#0F172A"
                >
                  bv={{ fmt(inputs().bv) }}
                </text>
              }

              <!-- Loseta / Torta superior o Losa maciza -->
              @if (inputs().includeLoseta) {
                <rect
                  x="38"
                  [attr.y]="slabTopY()"
                  width="274"
                  [attr.height]="hlPx()"
                  fill="url(#concreteHatch)"
                  stroke="#0F172A"
                  stroke-width="1.5"
                />
              }

              <!-- Nervios (si es losa nervada) -->
              @if (showRibs()) {
                @for (rx of ribPositions(); track rx) {
                  <rect
                    [attr.x]="rx"
                    [attr.y]="slabTopY() + hlPx()"
                    [attr.width]="bwPx()"
                    [attr.height]="hnPx()"
                    fill="url(#concreteHatch)"
                    stroke="#0F172A"
                    stroke-width="1.4"
                  />
                }
                <!-- Cota S entre ejes de los dos últimos nervios -->
                @if (ribPositions().length >= 2) {
                  <line
                    [attr.x1]="ribPositions()[0] + bwPx() / 2"
                    [attr.y1]="slabTopY() - 10"
                    [attr.x2]="ribPositions()[1] + bwPx() / 2"
                    [attr.y2]="slabTopY() - 10"
                    stroke="#2563EB"
                    stroke-width="1"
                    marker-start="url(#arrowBlue)"
                    marker-end="url(#arrowBlue)"
                  />
                  <text
                    [attr.x]="(ribPositions()[0] + ribPositions()[1] + bwPx()) / 2"
                    [attr.y]="slabTopY() - 14"
                    text-anchor="middle"
                    font-size="8.5"
                    font-weight="600"
                    font-family="JetBrains Mono, monospace"
                    fill="#2563EB"
                  >
                    S={{ fmt(inputs().s) }}m
                  </text>
                }
              }

              <!-- Tablero / Entablado formaleta -->
              <rect
                x="32"
                [attr.y]="soffitY()"
                width="286"
                height="4"
                fill="#92400E"
              />

              <!-- Viguetas HT-20 secundarias (ámbar / madera #D97706) -->
              @for (jx of sectionJoistXs(); track jx) {
                <rect
                  [attr.x]="jx - 4"
                  [attr.y]="soffitY() + 4"
                  width="8"
                  height="11"
                  rx="1"
                  fill="#D97706"
                  stroke="#78350F"
                  stroke-width="0.9"
                />
              }

              <!-- Viga primaria HT-20 longitudinal -->
              <rect
                x="28"
                [attr.y]="soffitY() + 15"
                width="294"
                height="9"
                fill="#B45309"
                stroke="#78350F"
                stroke-width="1"
              />

              <!-- Parales / Puntales telescópicos (azul acero #2563EB) -->
              @for (px of [68, 175, 282]; track px) {
                <rect [attr.x]="px - 7" [attr.y]="soffitY() + 24" width="14" height="3.5" fill="#1E40AF" />
                <line [attr.x1]="px" [attr.y1]="soffitY() + 27" [attr.x2]="px" y2="164" stroke="#2563EB" stroke-width="4" />
                <line [attr.x1]="px" [attr.y1]="soffitY() + 27" [attr.x2]="px" [attr.y2]="soffitY() + 44" stroke="#60A5FA" stroke-width="2" />
                <rect [attr.x]="px - 8" y="162" width="16" height="3.5" fill="#1E3A8A" />
              }

              <!-- Piso / Losa inferior -->
              <line x1="16" y1="166" x2="342" y2="166" stroke="#0F172A" stroke-width="1.8" />

              <!-- Cota hL a la derecha -->
              @if (inputs().includeLoseta) {
                <line
                  x1="322"
                  [attr.y1]="slabTopY()"
                  x2="322"
                  [attr.y2]="slabTopY() + hlPx()"
                  stroke="#334155"
                  stroke-width="1"
                />
                <text
                  x="326"
                  [attr.y]="slabTopY() + hlPx() / 2 + 3"
                  font-size="7.5"
                  font-family="JetBrains Mono, monospace"
                  fill="#0F172A"
                >
                  hL={{ fmt(inputs().hL) }}
                </text>
              }

              <!-- Cota hn a la derecha -->
              @if (showRibs()) {
                <line
                  x1="322"
                  [attr.y1]="slabTopY() + hlPx()"
                  x2="322"
                  [attr.y2]="soffitY()"
                  stroke="#2563EB"
                  stroke-width="1"
                  marker-start="url(#arrowBlue)"
                  marker-end="url(#arrowBlue)"
                />
                <text
                  x="326"
                  [attr.y]="slabTopY() + hlPx() + hnPx() / 2 + 3"
                  font-size="7.5"
                  font-family="JetBrains Mono, monospace"
                  fill="#2563EB"
                >
                  hn={{ fmt(inputs().hn) }}
                </text>
              }

              <!-- Cota Altura Libre H a la izquierda -->
              <line
                x1="18"
                [attr.y1]="soffitY()"
                x2="18"
                y2="165"
                stroke="#2563EB"
                stroke-width="1"
                marker-start="url(#arrowBlue)"
                marker-end="url(#arrowBlue)"
              />
              <text
                x="14"
                [attr.y]="(soffitY() + 165) / 2"
                text-anchor="middle"
                font-size="7.5"
                font-weight="600"
                font-family="JetBrains Mono, monospace"
                fill="#2563EB"
                [attr.transform]="'rotate(-90 14 ' + ((soffitY() + 165) / 2) + ')'"
              >
                H={{ fmt(inputs().clearHeight) }}m
              </text>

              <!-- Leyenda inferior -->
              <rect x="38" y="174" width="8" height="6" fill="#D97706" />
              <text x="50" y="180" font-size="7.5" fill="#475569">Viguetas HT-20</text>
              <rect x="132" y="174" width="8" height="6" fill="#2563EB" />
              <text x="144" y="180" font-size="7.5" fill="#475569">Puntales</text>
              <rect x="204" y="174" width="8" height="6" fill="url(#concreteHatch)" stroke="#0F172A" stroke-width="0.6" />
              <text x="216" y="180" font-size="7.5" fill="#475569">Concreto</text>
            </svg>
          </div>

          <!-- 2. PLANTA ESQUEMÁTICA CAD (VIGUETAS + PARALES) -->
          <div class="border border-slate-200 rounded-lg cad-grid-subtle p-2">
            <div class="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-1 mb-1">
              <span>
                @if (inputs().propDesignMode === 'design') {
                  Planta Modulación {{ fmt(inputs().propSx) }}×{{ fmt(inputs().propSy) }} m
                } @else {
                  Planta de Cimbra (Tablero 4.0m)
                }
              </span>
              <span class="font-mono text-[#D97706]">{{ planJoistXs().length }} viguetas</span>
            </div>
            <svg viewBox="0 0 360 190" class="w-full h-44 select-none" role="img" aria-label="Planta esquemática de viguetas y parales">
              <defs>
                <pattern id="tribHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                  <line x1="0" y1="0" x2="0" y2="6" stroke="#2563EB" stroke-opacity="0.35" stroke-width="1.2" />
                </pattern>
              </defs>

              <!-- Contorno tablero -->
              <rect x="38" y="34" width="268" height="106" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1" stroke-dasharray="4 3" />

              @if (inputs().propDesignMode === 'design') {
                <!-- Área aferente Sx × Sy centrada en primer nodo interior -->
                <rect
                  [attr.x]="designTribRect().x"
                  [attr.y]="designTribRect().y"
                  [attr.width]="designTribRect().w"
                  [attr.height]="designTribRect().h"
                  fill="url(#tribHatch)"
                  stroke="#10B981"
                  stroke-width="1.3"
                  stroke-dasharray="3 2"
                />
                <!-- Viguetas secundarias -->
                @for (vx of planJoistXs(); track vx) {
                  <line [attr.x1]="vx" y1="26" [attr.x2]="vx" y2="148" stroke="#D97706" stroke-width="1.6" stroke-opacity="0.7" />
                }
                <!-- Vigas primarias según filas Sy -->
                @for (py of designPropYs(); track py) {
                  <line x1="28" [attr.y1]="py" x2="316" [attr.y2]="py" stroke="#0F172A" stroke-width="3.2" />
                }
                <!-- Parales en retícula Sx × Sy -->
                @for (py of designPropYs(); track py) {
                  @for (px of designPropXs(); track px) {
                    <circle
                      [attr.cx]="px"
                      [attr.cy]="py"
                      r="4.5"
                      [attr.fill]="results().propOk ? '#10B981' : '#EF4444'"
                      stroke="#FFFFFF"
                      stroke-width="1.3"
                    />
                  }
                }
                <!-- Cota Sx superior -->
                @if (designPropXs().length >= 2) {
                  <line
                    [attr.x1]="designPropXs()[0]"
                    y1="19"
                    [attr.x2]="designPropXs()[1]"
                    y2="19"
                    stroke="#2563EB"
                    stroke-width="1.1"
                    marker-start="url(#arrowBlue)"
                    marker-end="url(#arrowBlue)"
                  />
                  <text
                    [attr.x]="(designPropXs()[0] + designPropXs()[1]) / 2"
                    y="13"
                    text-anchor="middle"
                    font-size="8"
                    font-weight="700"
                    font-family="JetBrains Mono, monospace"
                    fill="#1D4ED8"
                  >
                    Sx={{ fmt(inputs().propSx) }}m
                  </text>
                }
                <!-- Cota Sy derecha -->
                @if (designPropYs().length >= 2) {
                  <line
                    x1="326"
                    [attr.y1]="designPropYs()[0]"
                    x2="326"
                    [attr.y2]="designPropYs()[1]"
                    stroke="#2563EB"
                    stroke-width="1.1"
                    marker-start="url(#arrowBlue)"
                    marker-end="url(#arrowBlue)"
                  />
                  <text
                    x="338"
                    [attr.y]="(designPropYs()[0] + designPropYs()[1]) / 2"
                    text-anchor="middle"
                    font-size="8"
                    font-weight="700"
                    font-family="JetBrains Mono, monospace"
                    fill="#1D4ED8"
                    [attr.transform]="'rotate(-90 338 ' + ((designPropYs()[0] + designPropYs()[1]) / 2) + ')'"
                  >
                    Sy={{ fmt(inputs().propSy) }}m
                  </text>
                }
                <text
                  x="172"
                  y="160"
                  text-anchor="middle"
                  font-size="8"
                  font-weight="700"
                  font-family="JetBrains Mono, monospace"
                  [attr.fill]="results().propOk ? '#047857' : '#DC2626'"
                >
                  Aaf = Sx·Sy = {{ fmt(results().effectiveAaf) }} m² ({{ fmt(results().propUtilPct, 1) }}%)
                </text>
              } @else {
                <!-- Área aferente crítica Aaf resaltada en paral central superior -->
                <rect
                  [attr.x]="172 - tribBoxW() / 2"
                  [attr.y]="44 - tribBoxH() / 2"
                  [attr.width]="tribBoxW()"
                  [attr.height]="tribBoxH()"
                  fill="url(#tribHatch)"
                  stroke="#2563EB"
                  stroke-width="1.2"
                  stroke-dasharray="3 2"
                />
                <text
                  x="172"
                  [attr.y]="44 + tribBoxH() / 2 - 4"
                  text-anchor="middle"
                  font-size="7.5"
                  font-weight="600"
                  font-family="JetBrains Mono, monospace"
                  fill="#1D4ED8"
                >
                  Aaf={{ fmt(results().effectiveAaf) }}m²
                </text>

                <!-- Viguetas secundarias (cantidad proporcional a Sv) -->
                @for (vx of planJoistXs(); track vx) {
                  <line [attr.x1]="vx" y1="26" [attr.x2]="vx" y2="148" stroke="#D97706" stroke-width="2" />
                }

                <!-- Cota Sv entre primeras dos viguetas -->
                @if (planJoistXs().length >= 2) {
                  <line
                    [attr.x1]="planJoistXs()[0]"
                    y1="19"
                    [attr.x2]="planJoistXs()[1]"
                    y2="19"
                    stroke="#D97706"
                    stroke-width="1"
                  />
                  <line [attr.x1]="planJoistXs()[0]" y1="15" [attr.x2]="planJoistXs()[0]" y2="23" stroke="#D97706" stroke-width="1" />
                  <line [attr.x1]="planJoistXs()[1]" y1="15" [attr.x2]="planJoistXs()[1]" y2="23" stroke="#D97706" stroke-width="1" />
                  <text
                    [attr.x]="(planJoistXs()[0] + planJoistXs()[1]) / 2 + 12"
                    y="14"
                    text-anchor="middle"
                    font-size="8"
                    font-weight="700"
                    font-family="JetBrains Mono, monospace"
                    fill="#B45309"
                  >
                    Sv={{ fmt(inputs().sv) }}m
                  </text>
                }

                <!-- Vigas primarias (apoyos) -->
                <line x1="28" y1="44" x2="316" y2="44" stroke="#0F172A" stroke-width="4" />
                <line x1="28" y1="130" x2="316" y2="130" stroke="#0F172A" stroke-width="4" />

                <!-- Parales / Puntales (azul acero #2563EB) -->
                @for (px of [64, 172, 280]; track px) {
                  <circle [attr.cx]="px" cy="44" r="5" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.5" />
                  <circle [attr.cx]="px" cy="130" r="5" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.5" />
                }

                <!-- Cota Luz libre L a la derecha -->
                <line
                  x1="326"
                  y1="44"
                  x2="326"
                  y2="130"
                  stroke="#2563EB"
                  stroke-width="1.1"
                  marker-start="url(#arrowBlue)"
                  marker-end="url(#arrowBlue)"
                />
                <text
                  x="338"
                  y="88"
                  text-anchor="middle"
                  font-size="8"
                  font-weight="600"
                  font-family="JetBrains Mono, monospace"
                  fill="#2563EB"
                  transform="rotate(-90 338 88)"
                >
                  L={{ fmt(inputs().lVigueta) }}m
                </text>
              }

              <!-- Leyenda inferior -->
              <line x1="38" y1="177" x2="52" y2="177" stroke="#0F172A" stroke-width="3" />
              <text x="56" y="180" font-size="7.5" fill="#475569">Primarias</text>
              <line x1="114" y1="177" x2="128" y2="177" stroke="#D97706" stroke-width="2" />
              <text x="132" y="180" font-size="7.5" fill="#475569">Secundarias</text>
              <circle cx="204" cy="177" r="3.5" fill="#2563EB" />
              <text x="212" y="180" font-size="7.5" fill="#475569">Parales (φRn={{ fmt(inputs().phiRn, 0) }} kgf)</text>
            </svg>
          </div>
        </div>
      } @else {
        <!-- DIAGRAMAS DE CORTANTE V(x) Y MOMENTO M(x) -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div class="border border-slate-200 rounded-lg cad-grid-subtle p-3">
            <div class="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
              <span>Cortante V(x) · Viga simplemente apoyada</span>
              <span class="font-mono" [class.text-emerald-700]="results().shearOk" [class.text-red-600]="!results().shearOk">
                Vu = {{ fmt(results().vuKn) }} kN
              </span>
            </div>
            <svg viewBox="0 0 320 145" class="w-full h-36">
              <line x1="30" y1="72" x2="290" y2="72" stroke="#0F172A" stroke-width="1.4" />
              <!-- Línea de capacidad ±φVn -->
              <line x1="30" y1="24" x2="290" y2="24" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1" />
              <line x1="30" y1="120" x2="290" y2="120" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1" />
              <text x="292" y="27" font-size="7.5" font-family="JetBrains Mono" fill="#64748B">+φVn</text>
              <!-- Polígono cortante -->
              <polygon
                [attr.points]="'30,72 30,' + (72 - shearPeakPx()) + ' 160,72 290,' + (72 + shearPeakPx()) + ' 290,72'"
                [attr.fill]="results().shearOk ? 'rgba(37,99,235,0.18)' : 'rgba(239,68,68,0.22)'"
                [attr.stroke]="results().shearOk ? '#2563EB' : '#EF4444'"
                stroke-width="2"
              />
              <text x="36" [attr.y]="72 - shearPeakPx() - 4" font-size="8.5" font-family="JetBrains Mono" font-weight="600" fill="#0F172A">
                +{{ fmt(results().vuKn) }} kN
              </text>
              <text x="160" y="138" text-anchor="middle" font-size="8" font-family="JetBrains Mono" fill="#475569">
                L = {{ fmt(inputs().lVigueta) }} m · w = {{ fmt(results().wKnM, 3) }} kN/m
              </text>
            </svg>
          </div>

          <div class="border border-slate-200 rounded-lg cad-grid-subtle p-3">
            <div class="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
              <span>Momento M(x) = wL² / 8</span>
              <span class="font-mono" [class.text-emerald-700]="results().momentOk" [class.text-red-600]="!results().momentOk">
                Mu = {{ fmt(results().muKnm) }} kN·m
              </span>
            </div>
            <svg viewBox="0 0 320 145" class="w-full h-36">
              <line x1="30" y1="28" x2="290" y2="28" stroke="#0F172A" stroke-width="1.4" />
              <!-- Línea de capacidad φMn -->
              <line x1="30" y1="108" x2="290" y2="108" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1" />
              <text x="292" y="111" font-size="7.5" font-family="JetBrains Mono" fill="#64748B">φMn</text>
              <!-- Parábola momento -->
              <path
                [attr.d]="'M 30 28 Q 160 ' + (28 + momentPeakPx() * 2) + ' 290 28 Z'"
                [attr.fill]="results().momentOk ? 'rgba(16,185,129,0.18)' : 'rgba(239,68,68,0.22)'"
                [attr.stroke]="results().momentOk ? '#10B981' : '#EF4444'"
                stroke-width="2"
              />
              <text x="160" [attr.y]="28 + momentPeakPx() + 12" text-anchor="middle" font-size="8.5" font-family="JetBrains Mono" font-weight="600" fill="#0F172A">
                {{ fmt(results().muKnm) }} kN·m
              </text>
              <text x="160" y="138" text-anchor="middle" font-size="8" font-family="JetBrains Mono" fill="#475569">
                φMn = {{ fmt(inputs().phiMn) }} kN·m ({{ fmt(results().momentUtilPct, 1) }}%)
              </text>
            </svg>
          </div>
        </div>
      }
    </div>
  `,
})
export class CadDiagrams {
  readonly inputs = input.required<FormworkInputs>();
  readonly results = input.required<CalculationResults>();
  readonly mode = signal<'both' | 'diagrams'>('both');

  readonly slabTypeLabel = computed(() => {
    const t = this.inputs().slabType;
    if (t === 'nervada') return 'Nervada 1D';
    if (t === 'nervada_2d') return 'Nervada 2D';
    if (t === 'maciza') return 'Maciza';
    return 'Solo Vigas';
  });

  readonly showRibs = computed(() => {
    const d = this.inputs();
    return d.includeNervios && (d.slabType === 'nervada' || d.slabType === 'nervada_2d');
  });

  readonly slabTopY = computed(() => 30);

  readonly hlPx = computed(() => {
    const hL = this.inputs().hL;
    if (!this.inputs().includeLoseta || hL <= 0) return 0;
    return Math.max(8, Math.min(42, hL * 165));
  });

  readonly hnPx = computed(() => {
    if (!this.showRibs()) return 0;
    return Math.max(18, Math.min(58, this.inputs().hn * 120));
  });

  readonly bwPx = computed(() => {
    return Math.max(10, Math.min(28, this.inputs().bw * 115));
  });

  readonly bvPx = computed(() => {
    return Math.max(20, Math.min(44, this.inputs().bv * 100));
  });

  readonly hvPx = computed(() => {
    const maxH = this.hlPx() + (this.showRibs() ? this.hnPx() : 28);
    return Math.max(maxH, Math.min(72, this.inputs().hv * 125));
  });

  readonly soffitY = computed(() => {
    const fromSlab = this.slabTopY() + this.hlPx() + this.hnPx();
    const fromBeam = this.inputs().includeVigas ? this.slabTopY() + this.hvPx() : fromSlab;
    return Math.min(106, Math.max(fromSlab, fromBeam, 48));
  });

  readonly ribPositions = computed(() => {
    const s = Math.max(0.35, Math.min(1.6, this.inputs().s || 0.8));
    const startX = this.inputs().includeVigas ? 38 + this.bvPx() + 34 : 58;
    const endX = 294;
    const stepPx = Math.max(40, Math.min(96, s * 96));
    const xs: number[] = [];
    for (let x = startX; x <= endX - this.bwPx(); x += stepPx) {
      xs.push(Math.round(x));
      if (xs.length >= 5) break;
    }
    return xs.length > 0 ? xs : [115, 205];
  });

  readonly sectionJoistXs = computed(() => {
    const sv = Math.max(0.2, Math.min(1.2, this.inputs().sv || 0.4));
    const count = Math.max(3, Math.min(14, Math.round(3.6 / sv) + 1));
    const xs: number[] = [];
    for (let i = 0; i < count; i++) {
      xs.push(44 + (i * 262) / Math.max(1, count - 1));
    }
    return xs;
  });

  readonly planJoistXs = computed(() => {
    const sv = Math.max(0.2, Math.min(1.5, this.inputs().sv || 0.4));
    const count = Math.max(3, Math.min(19, Math.round(4.0 / sv) + 1));
    const xs: number[] = [];
    for (let i = 0; i < count; i++) {
      xs.push(44 + (i * 256) / Math.max(1, count - 1));
    }
    return xs;
  });

  readonly tribBoxW = computed(() => {
    const side = Math.sqrt(Math.max(0.5, this.results().effectiveAaf || 1));
    return Math.max(46, Math.min(118, side * 38));
  });

  readonly tribBoxH = computed(() => {
    const side = Math.sqrt(Math.max(0.5, this.results().effectiveAaf || 1));
    return Math.max(32, Math.min(82, side * 26));
  });

  readonly designPropXs = computed(() => {
    const sx = Math.max(0.8, Math.min(3.0, this.inputs().propSx || 1.5));
    const cols = Math.max(2, Math.min(6, Math.floor(5.0 / sx) + 1));
    const xs: number[] = [];
    for (let i = 0; i < cols; i++) {
      xs.push(Math.round(52 + (i * 240) / Math.max(1, cols - 1)));
    }
    return xs;
  });

  readonly designPropYs = computed(() => {
    const sy = Math.max(0.8, Math.min(3.0, this.inputs().propSy || 1.5));
    const rows = Math.max(2, Math.min(4, Math.floor(3.0 / sy) + 1));
    const ys: number[] = [];
    for (let i = 0; i < rows; i++) {
      ys.push(Math.round(44 + (i * 88) / Math.max(1, rows - 1)));
    }
    return ys;
  });

  readonly designTribRect = computed(() => {
    const xs = this.designPropXs();
    const ys = this.designPropYs();
    const dx = xs.length >= 2 ? xs[1] - xs[0] : 80;
    const dy = ys.length >= 2 ? ys[1] - ys[0] : 44;
    const cx = xs.length >= 2 ? xs[1] : xs[0];
    const cy = ys.length >= 2 ? ys[Math.min(1, ys.length - 1)] : ys[0];
    return { x: cx - dx / 2, y: cy - dy / 2, w: dx, h: dy };
  });

  readonly shearPeakPx = computed(() => {
    const pct = this.results().shearUtilPct;
    return Math.max(4, Math.min(48, (pct / 100) * 46));
  });

  readonly momentPeakPx = computed(() => {
    const pct = this.results().momentUtilPct;
    return Math.max(4, Math.min(80, (pct / 100) * 78));
  });

  fmt(n: number, decimals = 2): string {
    return Number.isFinite(n) ? n.toFixed(decimals) : '0.00';
  }
}
