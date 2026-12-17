import { CATALOGOS, FormworkInputs } from '../models/formwork';

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Genera un archivo HTML5 autocontenido (Tailwind CSS CDN + JavaScript puro)
 * con diseño "Architectural Blueprint & Slate", Paso 0 (Tablero/Triplex),
 * base de datos const CATALOGOS, selector dinámico de separaciones,
 * Parales con Modo 1 (Auditoría directa o 4 distancias) y Modo 2 (Matriz 6×6 Sx×Sy),
 * regla ingenieril de seguridad H > 3.60m, SVG CAD dinámico y memoria @media print.
 */
export function buildStandaloneHtml(initial: FormworkInputs): string {
  const safeJson = JSON.stringify(initial).replaceAll('</script>', '<\\/script>');
  const safeCatalogs = JSON.stringify(CATALOGOS).replaceAll('</script>', '<\\/script>');
  const title = escapeHtml(initial.projectName || 'FormaLosa — Cálculo de Formaletería');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    body {
      font-family: 'Inter', system-ui, sans-serif;
      background-color: #F8FAFC;
      background-image: radial-gradient(#cbd5e1 1px, transparent 1px);
      background-size: 20px 20px;
      color: #0F172A;
    }
    .mono { font-family: 'JetBrains Mono', monospace; font-variant-numeric: tabular-nums; }
    @keyframes failPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.72; } }
    .fail-pulse { animation: failPulse 1.8s ease-in-out infinite; }
    @media print {
      @page { size: letter portrait; margin: 11mm; }
      body { background: #fff !important; background-image: none !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      .no-print { display: none !important; }
      .print-full { width: 100% !important; max-width: 100% !important; grid-column: 1 / -1 !important; }
      .print-open { display: block !important; }
      .card { box-shadow: none !important; break-inside: avoid; }
    }
  </style>
</head>
<body class="min-h-screen">
  <header class="bg-[#0F172A] text-white border-b border-slate-800 no-print sticky top-0 z-30">
    <div class="max-w-7xl mx-auto px-5 py-3 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <svg viewBox="0 0 36 36" class="w-8 h-8 text-blue-400 shrink-0" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="6" width="30" height="5" fill="#2563EB" stroke="#93C5FD" stroke-width="1.2"/>
          <path d="M5 11v19M18 11v19M31 11v19M5 24l13-13 13 13M3 30h30"/>
        </svg>
        <div>
          <h1 class="text-base font-bold tracking-tight leading-tight">FormaLosa · Formaletería y Cimbra</h1>
          <p class="text-[11px] text-slate-300">Architectural Blueprint · 1 kgf = 9.8 N · 1000 N = 1 kN</p>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button onclick="loadExample()" class="px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800/90 hover:bg-slate-700 border border-slate-600 rounded-lg">Cargar Ejemplo de Clase</button>
        <button onclick="clearAll()" class="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg">Limpiar Datos</button>
        <button onclick="window.print()" class="px-3.5 py-1.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 border border-blue-500 rounded-lg">Exportar Memoria (PDF)</button>
      </div>
    </div>
  </header>

  <main class="max-w-7xl mx-auto px-5 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <!-- Panel Izquierdo 40% -->
    <section class="lg:col-span-5 no-print space-y-4">
      <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm overflow-hidden">
        <div class="grid grid-cols-4 border-b border-[#E2E8F0] bg-slate-50 text-[11px] font-semibold">
          <button id="tb-0" onclick="showTab(0)" class="py-3 px-1 border-b-2 border-transparent text-slate-600">0. Tablero</button>
          <button id="tb-1" onclick="showTab(1)" class="py-3 px-1 border-b-2 border-[#2563EB] text-[#2563EB] bg-white">1. Losa</button>
          <button id="tb-2" onclick="showTab(2)" class="py-3 px-1 border-b-2 border-transparent text-slate-600">2. Viguetas</button>
          <button id="tb-3" onclick="showTab(3)" class="py-3 px-1 border-b-2 border-transparent text-slate-600">3. Parales</button>
        </div>

        <!-- Tab 0: Tablero / Triplex -->
        <div id="tab-0" class="p-5 space-y-4 hidden">
          <div>
            <label for="sel-board" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Paso 0 · Selección de Tablero / Triplex</label>
            <select id="sel-board" onchange="onBoardChange(this.value)" class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"></select>
          </div>
          <div id="board-specs" class="grid grid-cols-3 gap-2 text-center"></div>
          <div id="board-checks" class="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs"></div>
          <div id="board-rec" class="p-3.5 bg-blue-50 border border-blue-200 rounded-lg space-y-2"></div>
        </div>

        <!-- Tab 1: Losa y Vigas -->
        <div id="tab-1" class="p-5 space-y-4">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Tipo de losa</p>
            <div class="grid grid-cols-3 gap-2 text-xs">
              <button onclick="setType('nervada')" id="tp-nervada" class="py-2 rounded-lg border font-semibold">Nervada</button>
              <button onclick="setType('maciza')" id="tp-maciza" class="py-2 rounded-lg border font-semibold">Maciza</button>
              <button onclick="setType('vigas')" id="tp-vigas" class="py-2 rounded-lg border font-semibold">Solo Vigas</button>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3" id="f-losa"></div>
          <div class="pt-3 border-t border-slate-200">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Vigas del tablero</p>
            <div class="grid grid-cols-2 gap-3" id="f-vigas"></div>
          </div>
          <div class="pt-3 border-t border-slate-200">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Constantes</p>
            <div class="grid grid-cols-3 gap-2" id="f-const"></div>
          </div>
        </div>

        <!-- Tab 2: Viguetas -->
        <div id="tab-2" class="p-5 space-y-4 hidden">
          <div id="board-banner" class="p-2.5 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between gap-2 text-xs"></div>
          <div>
            <label for="sel-joist" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Catálogo de Viguetas</label>
            <select id="sel-joist" onchange="onJoistChange(this.value)" class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"></select>
          </div>
          <div class="grid grid-cols-2 gap-3" id="f-vig-top"></div>
          <div class="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Separación entre viguetas (Sv)</span>
              <span class="mono text-sm font-bold text-[#2563EB]" id="sv-lbl">0.40 m</span>
            </div>
            <input id="sv-slider" type="range" min="0.20" max="1.20" step="0.05" value="0.40" oninput="setSv(parseFloat(this.value))" class="w-full accent-[#2563EB]" />
            <div class="flex flex-wrap gap-1.5" id="sv-quick"></div>
          </div>
          <div class="grid grid-cols-2 gap-3" id="f-vig-cap"></div>
        </div>

        <!-- Tab 3: Parales (2 Modos + Regla H > 3.60m) -->
        <div id="tab-3" class="p-5 space-y-4 hidden">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Modo de Análisis</p>
            <div class="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs font-semibold">
              <button id="pm-audit" onclick="setPropMode('audit')" class="py-1.5 rounded-md">1. Auditoría de Plano</button>
              <button id="pm-design" onclick="setPropMode('design')" class="py-1.5 rounded-md">2. Diseño Directo Sx×Sy</button>
            </div>
          </div>
          <div>
            <label for="sel-prop" class="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Referencia de Puntal / Paral</label>
            <select id="sel-prop" onchange="onPropChange(this.value)" class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"></select>
          </div>
          <div class="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Altura libre apuntalamiento (H)</span>
              <span class="mono text-sm font-bold text-[#2563EB]" id="h-lbl">3.60 m</span>
            </div>
            <input id="h-slider" type="range" min="1.50" max="6.50" step="0.05" value="3.60" oninput="setHeight(parseFloat(this.value))" class="w-full accent-[#2563EB]" />
            <div id="prop-range-alert" class="hidden text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5"></div>
            <div id="prop-safety-alert" class="hidden text-[11px] rounded px-2.5 py-2"></div>
          </div>
          <div id="prop-mode-body" class="space-y-3"></div>
        </div>
      </div>
    </section>

    <!-- Panel Derecho 60% -->
    <section class="lg:col-span-7 print-full space-y-5">
      <div class="hidden print:block border-b-2 border-[#0F172A] pb-3">
        <h1 class="text-xl font-bold">Memoria de Cálculo — Cargas y Chequeo de Formaletería</h1>
        <p class="text-xs text-slate-600" id="print-sub"></p>
      </div>

      <!-- Visor SVG CAD Dinámico -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 card">
        <div class="flex items-center justify-between mb-2">
          <h2 class="text-sm font-bold text-[#0F172A]">Diagrama Técnico Interactivo (CAD 2D)</h2>
          <span class="mono text-[11px] text-slate-500" id="svg-meta"></span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div id="svg-sec" class="border border-slate-200 rounded-lg bg-slate-50/70 p-1.5"></div>
          <div id="svg-pln" class="border border-slate-200 rounded-lg bg-slate-50/70 p-1.5"></div>
        </div>
      </div>

      <!-- 4 KPIs -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3" id="kpis"></div>

      <!-- Semáforos de verificación -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 card space-y-4" id="gauges"></div>

      <!-- Matriz 6x6 de Modulaciones Comerciales (Modo 2) -->
      <div id="prop-matrix-card" class="hidden bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 card">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 class="text-sm font-bold text-[#0F172A]">Matriz de Modulaciones Comerciales (Sx × Sy)</h2>
            <p class="mono text-[11px] text-slate-500" id="prop-matrix-sub"></p>
          </div>
          <span class="text-[11px] text-emerald-700 font-medium no-print">Clic en celda verde para diseñar</span>
        </div>
        <div class="overflow-x-auto" id="prop-matrix-wrap"></div>
      </div>

      <!-- Tabla comparativa de separaciones -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-5 card">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-sm font-bold text-[#0F172A]">Tabla Comparativa de Separaciones (Sv)</h2>
          <span class="text-[11px] text-slate-500 no-print">Haz clic en una fila para aplicar</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs">
            <thead>
              <tr class="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <th class="py-2 text-left">Sv (m)</th>
                <th class="py-2 text-right">w (kN/m)</th>
                <th class="py-2 text-right">Vu / φVn</th>
                <th class="py-2 text-right">Mu / φMn</th>
                <th class="py-2 text-right">Estado</th>
              </tr>
            </thead>
            <tbody id="sv-matrix" class="divide-y divide-slate-100 mono"></tbody>
          </table>
        </div>
      </div>

      <!-- Memoria de cálculo colapsable -->
      <div class="bg-white border border-[#E2E8F0] rounded-xl shadow-sm overflow-hidden card">
        <button onclick="toggleMemo()" class="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 no-print">
          <span class="text-sm font-bold text-[#0F172A]">Memoria de Cálculo Paso a Paso (Pasos 0 – 6)</span>
          <span id="memo-arrow" class="text-xs font-semibold text-[#2563EB]">Expandir / Contraer</span>
        </button>
        <div id="memo-body" class="bg-[#F1F5F9] border-l-4 border-[#2563EB] p-5 print-open mono text-xs space-y-2 text-slate-800"></div>
      </div>
    </section>
  </main>

  <script>
    const CATALOGOS = ${safeCatalogs};
    const EXAMPLE = {
      projectName: 'Proyecto Formaletería — Semestre 2026-2',
      slabLabel: 'Placa Piso 2',
      boardCatalogId: 'triplex_18',
      slabType: 'nervada',
      rho: 2400, g: 9.8, lc: 200,
      hL: 0.05, bw: 0.12, hn: 0.40, s: 0.80,
      bv: 0.30, hv: 0.45, sumLvigas: 19.84, aTablero: 27.26,
      joistCatalogId: 'ht20_std', lVigueta: 3.27, sv: 0.40, phiMn: 5.0, phiVn: 11.0,
      propDesignMode: 'audit', auditInputMode: 'direct',
      lIzq: 3.12, lDer: 2.0, lSup: 2.0, lInf: 3.27,
      propSx: 1.5, propSy: 1.5,
      propCatalogId: 'puntal_6m', clearHeight: 3.60, aAfC: 5.46, phiRn: 2450
    };
    let state = Object.assign({}, EXAMPLE, ${safeJson});
    let memoOpen = false;
    let lastBoardSvComm = 0.40;

    function f(n, d=2) { return Number.isFinite(n) ? n.toFixed(d) : '0.00'; }

    function techInput(key, label, unit, step, tip, locked=false) {
      return '<div>' +
        '<label class="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">' +
        '<span>' + label + '</span>' +
        (tip ? '<span title="' + tip + '" class="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-slate-200 text-slate-600 text-[9px] cursor-help">?</span>' : '') +
        '</label>' +
        '<div class="flex items-stretch border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:border-[#2563EB]">' +
        '<input type="number" step="' + step + '" min="0" value="' + (state[key] ?? 0) + '" ' + (locked ? 'disabled ' : '') +
        'oninput="onIn(\\'' + key + '\\', this.value)" class="mono w-full px-2.5 py-1.5 text-sm outline-none ' + (locked ? 'bg-slate-100 text-slate-500' : '') + '" />' +
        '<span class="mono px-2 flex items-center bg-slate-100 border-l border-slate-200 text-[11px] text-slate-500 shrink-0">' + unit + '</span>' +
        '</div></div>';
    }

    function lookupProp(id, h, manual) {
      const p = CATALOGOS.parales.find(x => x.id === id);
      if (!p || p.isCustom) return { cap: manual, out: false, msg: '' };
      if (p.fixedCapacityKg) return h > p.maxH ? { cap: 0, out: true, msg: 'Altura fuera de rango para este puntal' } : { cap: p.fixedCapacityKg, out: false, msg: '' };
      if (h > p.maxH || (h > 0 && h < p.minH)) return { cap: 0, out: true, msg: 'Altura fuera de rango para este puntal (' + f(p.minH) + 'm – ' + f(p.maxH) + 'm)' };
      for (const t of p.tiers) { if (h <= t.maxH + 1e-6) return { cap: t.capacityKg, out: false, msg: '' }; }
      return { cap: 0, out: true, msg: 'Altura fuera de rango para este puntal' };
    }

    function renderForm() {
      const sb = document.getElementById('sel-board');
      sb.innerHTML = CATALOGOS.tableros.map(b => '<option value="' + b.id + '"' + (b.id === state.boardCatalogId ? ' selected' : '') + '>' + b.name + '</option>').join('');

      document.getElementById('f-losa').innerHTML =
        (state.slabType !== 'vigas' ? techInput('hL', 'Loseta hL', 'm', '0.01', 'Espesor de torta superior o losa maciza') : '') +
        (state.slabType === 'nervada'
          ? techInput('bw', 'Nervio bw', 'm', '0.01', 'Ancho del alma del nervio en obra') +
            techInput('hn', 'Altura hn', 'm', '0.01', 'Altura libre del nervio bajo la loseta') +
            techInput('s', 'Ejes S', 'm', '0.05', 'Separación centro a centro entre nervios')
          : '');
      document.getElementById('f-vigas').innerHTML =
        techInput('bv', 'Base bv', 'm', '0.01', 'Base de la viga estructural') +
        techInput('hv', 'Altura hv', 'm', '0.01', 'Peralte total de la viga') +
        techInput('sumLvigas', 'Σ Long. vigas', 'm', '0.05', 'Suma de longitudes de vigas del tablero') +
        techInput('aTablero', 'Área tablero', 'm²', '0.1', 'Área bruta del tablero analizado');
      document.getElementById('f-const').innerHTML =
        techInput('rho', 'ρ', 'kg/m³', '10') +
        techInput('g', 'g', 'm/s²', '0.1') +
        techInput('lc', 'Lc', 'kgf/m²', '10');

      const sj = document.getElementById('sel-joist');
      sj.innerHTML = CATALOGOS.viguetas.map(j => '<option value="' + j.id + '"' + (j.id === state.joistCatalogId ? ' selected' : '') + '>' + j.name + (j.isCustom ? '' : ' (' + j.phiMn + ' kN·m / ' + j.phiVn + ' kN)') + '</option>').join('');
      const jCustom = state.joistCatalogId === 'custom';
      document.getElementById('f-vig-top').innerHTML =
        techInput('lVigueta', 'Luz máx. L', 'm', '0.01', 'Luz libre entre apoyos primarios') +
        techInput('sv', 'Separación Sv', 'm', '0.05', 'Distancia entre ejes de viguetas');
      document.getElementById('f-vig-cap').innerHTML =
        techInput('phiMn', 'φMn', 'kN·m', '0.1', 'Capacidad a momento', !jCustom) +
        techInput('phiVn', 'φVn', 'kN', '0.1', 'Capacidad a cortante', !jCustom);
      document.getElementById('sv-quick').innerHTML = CATALOGOS.separacionesRapidas.map(v =>
        '<button onclick="setSv(' + v + ')" class="mono px-2.5 py-1 text-xs rounded border ' + (Math.abs(state.sv - v) < 0.005 ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white text-slate-700 border-slate-300') + '">' + f(v) + 'm</button>'
      ).join('');

      document.getElementById('pm-audit').className = 'py-1.5 rounded-md ' + (state.propDesignMode === 'audit' ? 'bg-white text-[#0F172A] shadow' : 'text-slate-600');
      document.getElementById('pm-design').className = 'py-1.5 rounded-md ' + (state.propDesignMode === 'design' ? 'bg-white text-[#2563EB] shadow' : 'text-slate-600');

      const sp = document.getElementById('sel-prop');
      sp.innerHTML = CATALOGOS.parales.map(p => '<option value="' + p.id + '"' + (p.id === state.propCatalogId ? ' selected' : '') + '>' + p.name + ' (' + p.summaryLabel + ')</option>').join('');
      const pCustom = state.propCatalogId === 'custom';
      const pmBody = document.getElementById('prop-mode-body');
      if (state.propDesignMode === 'audit') {
        pmBody.innerHTML =
          '<div class="flex items-center justify-between text-xs">' +
          '<span class="font-semibold text-slate-700">Entrada A_afc:</span>' +
          '<div class="flex gap-1 p-0.5 bg-slate-100 rounded text-[11px]">' +
          '<button onclick="setAuditMode(\\'direct\\')" class="px-2 py-0.5 rounded font-semibold ' + (state.auditInputMode === 'direct' ? 'bg-white text-[#0F172A] shadow' : 'text-slate-500') + '">Directa</button>' +
          '<button onclick="setAuditMode(\\'distances\\')" class="px-2 py-0.5 rounded font-semibold ' + (state.auditInputMode === 'distances' ? 'bg-white text-[#0F172A] shadow' : 'text-slate-500') + '">4 Distancias</button>' +
          '</div></div>' +
          (state.auditInputMode === 'direct'
            ? '<div class="grid grid-cols-2 gap-3">' +
              techInput('aAfC', 'Área Aafc', 'm²', '0.05', 'Área aferente crítica soportada por un paral') +
              techInput('phiRn', 'φRn catálogo', 'kgf', '50', 'Carga axial admisible del puntal', !pCustom) + '</div>'
            : '<div class="grid grid-cols-2 gap-2.5">' +
              techInput('lIzq', 'L_izq', 'm', '0.05') +
              techInput('lDer', 'L_der', 'm', '0.05') +
              techInput('lSup', 'L_sup', 'm', '0.05') +
              techInput('lInf', 'L_inf', 'm', '0.05') + '</div>' +
              '<div id="dist-preview" class="mono text-[11px] px-3 py-2 rounded bg-blue-50 border border-blue-200 text-blue-900"></div>' +
              techInput('phiRn', 'φRn catálogo', 'kgf', '50', 'Carga axial admisible del puntal', !pCustom));
      } else {
        pmBody.innerHTML =
          '<div id="design-summary" class="p-3.5 rounded-lg bg-blue-50 border border-blue-200 text-xs space-y-1.5"></div>' +
          techInput('phiRn', 'φRn catálogo', 'kgf', '50', 'Carga axial admisible del puntal', !pCustom);
      }

      ['nervada','maciza','vigas'].forEach(t => {
        document.getElementById('tp-' + t).className = 'py-2 rounded-lg border text-xs font-semibold ' +
          (state.slabType === t ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-slate-200 text-slate-600');
      });
    }

    function showTab(n) {
      [0,1,2,3].forEach(i => {
        document.getElementById('tab-' + i).classList.toggle('hidden', i !== n);
        document.getElementById('tb-' + i).className = 'py-3 px-1 border-b-2 ' + (i === n ? 'border-[#2563EB] text-[#2563EB] bg-white' : 'border-transparent text-slate-600');
      });
    }
    function toggleMemo() { memoOpen = !memoOpen; document.getElementById('memo-body').classList.toggle('hidden', !memoOpen); }
    function onBoardChange(id) { state.boardCatalogId = id; recalc(); }
    function applyBoardSv() { if (lastBoardSvComm > 0) { state.sv = lastBoardSvComm; renderForm(); recalc(); } }
    function setPropMode(m) { state.propDesignMode = m; renderForm(); recalc(); }
    function setAuditMode(m) { state.auditInputMode = m; renderForm(); recalc(); }
    function selectMod(sx, sy) { state.propSx = sx; state.propSy = sy; state.aAfC = Number((sx*sy).toFixed(2)); recalc(); }
    function switchToTower() { onPropChange('torre_pesada'); }
    function setType(t) { state.slabType = t; renderForm(); recalc(); }
    function onIn(k, v) { state[k] = Math.max(0, parseFloat(v) || 0); recalc(); }
    function onJoistChange(id) {
      const j = CATALOGOS.viguetas.find(x => x.id === id);
      state.joistCatalogId = id;
      if (j && !j.isCustom) { state.phiMn = j.phiMn; state.phiVn = j.phiVn; }
      renderForm(); recalc();
    }
    function onPropChange(id) {
      state.propCatalogId = id;
      const lk = lookupProp(id, state.clearHeight, state.phiRn);
      if (id !== 'custom') state.phiRn = lk.cap;
      renderForm(); recalc();
    }
    function setHeight(h) {
      state.clearHeight = h;
      const lk = lookupProp(state.propCatalogId, h, state.phiRn);
      if (state.propCatalogId !== 'custom') state.phiRn = lk.cap;
      renderForm(); recalc();
    }
    function setSv(v) { state.sv = v; renderForm(); recalc(); }
    function loadExample() { state = Object.assign({}, EXAMPLE); renderForm(); recalc(); }
    function clearAll() { ['hL','bw','hn','s','bv','hv','sumLvigas','aTablero','lVigueta','aAfC'].forEach(k => state[k] = 0); renderForm(); recalc(); }

    function gauge(label, dem, cap, unit, pct, fail, extra) {
      const w = Math.min(100, Math.max(0, pct));
      const color = fail || pct > 100 ? 'bg-[#EF4444] fail-pulse' : (pct >= 85 ? 'bg-[#F59E0B]' : 'bg-[#10B981]');
      const badge = fail || pct > 100
        ? '<span class="text-red-700 font-bold">FALLA</span>'
        : (pct >= 85 ? '<span class="text-amber-700 font-bold">PRECAUCIÓN</span>' : '<span class="text-emerald-700 font-bold">CUMPLE</span>');
      return '<div class="space-y-1.5">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 text-xs">' +
        '<span class="font-semibold text-slate-800">' + label + '</span>' +
        '<span class="mono">' + f(dem) + ' / ' + f(cap) + ' ' + unit + ' · <b>' + (fail && cap===0 ? 'OUT' : f(pct,1)+'%') + '</b> · ' + badge + '</span>' +
        '</div>' +
        '<div class="h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">' +
        '<div class="h-full transition-all duration-200 ' + color + '" style="width:' + w + '%"></div></div>' +
        (extra ? '<p class="mono text-[11px] text-red-700">' + extra + '</p>' : '') +
        '</div>';
    }

    function recalc() {
      document.getElementById('sv-lbl').textContent = f(state.sv) + ' m';
      document.getElementById('sv-slider').value = Math.min(1.2, Math.max(0.2, state.sv));
      document.getElementById('h-lbl').textContent = f(state.clearHeight) + ' m';
      document.getElementById('h-slider').value = Math.min(6.5, Math.max(1.5, state.clearHeight));

      const lk = lookupProp(state.propCatalogId, state.clearHeight, state.phiRn);
      const alertEl = document.getElementById('prop-range-alert');
      alertEl.classList.toggle('hidden', !lk.out);
      alertEl.textContent = lk.msg;

      const isIndiv = state.propCatalogId !== 'torre_pesada' && state.propCatalogId !== 'custom';
      const safetyEl = document.getElementById('prop-safety-alert');
      if (isIndiv) {
        safetyEl.classList.remove('hidden');
        if (state.clearHeight <= 3.6) {
          safetyEl.className = 'text-[11px] rounded px-2.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800';
          safetyEl.innerHTML = '✓ Altura óptima para apuntalamiento con tacos individuales (H ≤ 3.60 m).';
        } else {
          safetyEl.className = 'text-[11px] rounded px-2.5 py-2 bg-amber-50 border border-amber-300 text-amber-900 space-y-2';
          safetyEl.innerHTML = '<div><b>Precaución por esbeltez y pandeo (H > 3.60 m):</b> En obra se recomienda cambiar a Torres de Carga (Andamiaje) o arriostrar los tacos en ambos sentidos.</div>' +
            '<button onclick="switchToTower()" class="w-full py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded">Cambiar a Torre de Cimbra (5000 kgf)</button>';
        }
      } else {
        safetyEl.classList.add('hidden');
      }

      const rho = state.rho, g = state.g || 9.8, lc = state.lc;
      const dLos = state.slabType === 'vigas' ? 0 : (rho * g * state.hL) / 9.8;
      const dNer = (state.slabType === 'nervada' && state.s > 0) ? (rho * g * state.bw * state.hn) / (state.s * 9.8) : 0;
      const dc = dLos + dNer;
      const wtcl = dc + lc;
      const wtclKn = wtcl * 9.8 / 1000;
      const dv = (rho * g * state.bv * state.hv) / 9.8;
      const dva = state.aTablero > 0 ? (dv * state.sumLvigas) / state.aTablero : 0;
      const wtc = wtcl + dva;
      const wtcKn = wtc * 9.8 / 1000;

      // Paso 0: Tablero
      const board = CATALOGOS.tableros.find(b => b.id === state.boardCatalogId) || CATALOGOS.tableros[1];
      const svFlex = wtclKn > 0 ? Math.sqrt((10 * board.phiMn) / wtclKn) : 0;
      const svCort = wtclKn > 0 ? board.phiVn / (0.6 * wtclKn) : 0;
      const svDef = wtclKn > 0 ? Math.cbrt((145 * board.ei) / (270 * wtclKn)) : 0;
      const svBoardMax = wtclKn > 0 ? Math.min(svFlex, svCort, svDef) : 0;
      const svBoardComm = wtclKn > 0 ? Math.max(0.15, Math.floor(svBoardMax * 20) / 20) : 0;
      const gov = wtclKn <= 0 ? 'Sin carga' : (svDef <= svFlex && svDef <= svCort ? 'Deflexión (L/270)' : (svFlex <= svCort ? 'Flexión continua' : 'Cortante continuo'));
      lastBoardSvComm = Number(svBoardComm.toFixed(2));

      document.getElementById('board-specs').innerHTML =
        '<div class="p-2 rounded bg-slate-50 border border-slate-200"><p class="text-[10px] text-slate-500">φMn</p><p class="mono font-bold">' + f(board.phiMn) + '</p><p class="text-[9px] text-slate-400">kN·m/m</p></div>' +
        '<div class="p-2 rounded bg-slate-50 border border-slate-200"><p class="text-[10px] text-slate-500">φVn</p><p class="mono font-bold">' + f(board.phiVn,1) + '</p><p class="text-[9px] text-slate-400">kN/m</p></div>' +
        '<div class="p-2 rounded bg-slate-50 border border-slate-200"><p class="text-[10px] text-slate-500">EI</p><p class="mono font-bold">' + f(board.ei,1) + '</p><p class="text-[9px] text-slate-400">kN·m²/m</p></div>';
      document.getElementById('board-checks').innerHTML =
        '<div class="flex justify-between font-semibold"><span>Franja 1.0 m (W_TCL)</span><span class="mono">wt = ' + f(wtclKn,3) + ' kN/m</span></div>' +
        '<div class="flex justify-between bg-white px-2 py-1 rounded border"><span>Flexión continua</span><b class="mono">' + f(svFlex) + ' m</b></div>' +
        '<div class="flex justify-between bg-white px-2 py-1 rounded border"><span>Cortante continuo</span><b class="mono">' + f(svCort) + ' m</b></div>' +
        '<div class="flex justify-between bg-white px-2 py-1 rounded border"><span>Deflexión (L/270)</span><b class="mono">' + f(svDef) + ' m</b></div>';
      document.getElementById('board-rec').innerHTML =
        '<p class="text-xs font-semibold text-blue-900">Separación máxima recomendada por el tablón: <span class="mono text-[#2563EB]">' + f(svBoardMax) + ' m</span></p>' +
        '<p class="text-[11px] text-blue-700">Rige: <b>' + gov + '</b> · Comercial: <b class="mono">' + f(svBoardComm) + ' m</b></p>' +
        '<button onclick="applyBoardSv()" class="w-full py-2 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg">Aplicar este Sv (' + f(svBoardComm) + ' m) a las viguetas</button>';
      document.getElementById('board-banner').innerHTML =
        '<div><b>' + board.name + '</b><div class="mono text-[11px] text-blue-700">Sv máx. tablón: ' + f(svBoardMax) + ' m</div></div>' +
        '<button onclick="applyBoardSv()" class="px-2.5 py-1 text-[11px] font-semibold bg-[#2563EB] text-white rounded">Aplicar ' + f(svBoardComm) + ' m</button>';

      // Paso 5: Viguetas
      const wKgf = wtc * state.sv;
      const wKn = wKgf * 9.8 / 1000;
      const vu = (wKn * state.lVigueta) / 2;
      const mu = (wKn * state.lVigueta * state.lVigueta) / 8;
      const vPct = state.phiVn > 0 ? vu / state.phiVn * 100 : 0;
      const mPct = state.phiMn > 0 ? mu / state.phiMn * 100 : 0;
      const svMaxV = (wtcKn > 0 && state.lVigueta > 0) ? (2 * state.phiVn) / (wtcKn * state.lVigueta) : 0;
      const svMaxM = (wtcKn > 0 && state.lVigueta > 0) ? (8 * state.phiMn) / (wtcKn * state.lVigueta * state.lVigueta) : 0;
      const svMax = Math.min(svMaxV || Infinity, svMaxM || Infinity);

      // Paso 6: Parales (Modo 1 / Modo 2)
      let effAaf = state.aAfC;
      if (state.propDesignMode === 'audit' && state.auditInputMode === 'distances') {
        effAaf = (state.lIzq/2 + state.lDer/2) * (state.lSup/2 + state.lInf/2);
        const dp = document.getElementById('dist-preview');
        if (dp) dp.innerHTML = 'A_afc = ('+f(state.lIzq)+'/2 + '+f(state.lDer)+'/2)·('+f(state.lSup)+'/2 + '+f(state.lInf)+'/2) = <b>'+f(effAaf)+' m²</b>';
      } else if (state.propDesignMode === 'design') {
        effAaf = state.propSx * state.propSy;
      }
      const effRn = lk.out ? 0 : lk.cap;
      const wPar = wtc * effAaf;
      const pPct = lk.out ? 100 : (effRn > 0 ? wPar / effRn * 100 : 0);
      const aAfMax = effRn > 0 && wtc > 0 ? effRn / wtc : 0;

      const ds = document.getElementById('design-summary');
      if (ds) {
        ds.innerHTML =
          '<div class="flex justify-between font-semibold text-blue-900"><span>Área Aferente Máx. Permitida</span><span class="mono text-base text-[#2563EB]">' + f(aAfMax) + ' m²</span></div>' +
          '<div class="mono text-[11px] text-blue-700">A_af,max = ' + f(effRn,0) + ' / ' + f(wtc) + '</div>' +
          '<div class="pt-1 border-t border-blue-200 flex justify-between"><span>Modulación activa:</span><b class="mono">' + f(state.propSx) + 'm × ' + f(state.propSy) + 'm (' + f(effAaf) + ' m²)</b></div>';
      }

      // Matriz 6x6
      const mc = document.getElementById('prop-matrix-card');
      mc.classList.toggle('hidden', state.propDesignMode !== 'design');
      if (state.propDesignMode === 'design') {
        document.getElementById('prop-matrix-sub').textContent = 'A_af,max = ' + f(aAfMax) + ' m² · Activa: ' + f(state.propSx) + 'm × ' + f(state.propSy) + 'm';
        const mods = CATALOGOS.modulacionesParales;
        let tbl = '<table class="w-full text-[11px] border-separate border-spacing-1 mono"><thead><tr class="text-slate-500"><th class="p-1 text-left font-sans">Sy \\ Sx</th>' +
          mods.map(sx => '<th class="p-1 text-center">' + f(sx) + 'm</th>').join('') + '</tr></thead><tbody>';
        for (const sy of mods) {
          tbl += '<tr><th class="p-1 text-left text-slate-600">' + f(sy) + 'm</th>';
          for (const sx of mods) {
            const area = sx * sy;
            const load = wtc * area;
            const pct = lk.out ? 999 : (effRn > 0 ? load / effRn * 100 : 0);
            const ok = !lk.out && effRn > 0 && load <= effRn;
            const sel = Math.abs(state.propSx - sx) < 0.005 && Math.abs(state.propSy - sy) < 0.005;
            const cls = ok
              ? (sel ? 'bg-emerald-600 text-white border-[#0F172A] ring-2 ring-blue-400' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200')
              : 'bg-red-50 text-red-700 border-red-200 opacity-75 cursor-not-allowed';
            tbl += '<td><button ' + (ok ? 'onclick="selectMod(' + sx + ',' + sy + ')"' : 'disabled') + ' class="w-full py-1.5 px-1 rounded border text-center ' + cls + '"><div class="font-bold">' + f(area) + ' m²</div><div class="text-[10px]">' + (pct >= 999 ? 'OUT' : f(pct,0) + '%') + '</div></button></td>';
          }
          tbl += '</tr>';
        }
        tbl += '</tbody></table>';
        document.getElementById('prop-matrix-wrap').innerHTML = tbl;
      }

      document.getElementById('print-sub').textContent = state.projectName + ' · ' + state.slabLabel + ' · H=' + f(state.clearHeight) + ' m';
      document.getElementById('svg-meta').textContent = 'hL=' + f(state.hL) + 'm · hn=' + f(state.hn) + 'm · Sv=' + f(state.sv) + 'm';

      document.getElementById('kpis').innerHTML = [
        ['Carga Muerta Losa (Dc)', dc, false],
        ['Carga Losa (WTCL)', wtcl, false],
        ['Carga Vigas (Dva)', dva, false],
        ['Carga Total (WTC)', wtc, true]
      ].map(k =>
        '<div class="rounded-xl p-3.5 border card ' + (k[2] ? 'border-blue-500 bg-blue-50/40' : 'border-[#E2E8F0] bg-white shadow-sm') + '">' +
        '<p class="text-[11px] font-medium text-slate-500">' + k[0] + '</p>' +
        '<p class="mono ' + (k[2] ? 'text-2xl text-[#0F172A]' : 'text-xl text-[#0F172A]') + ' font-bold mt-1">' + f(k[1]) + '</p>' +
        '<p class="mono text-[11px] text-slate-500">kgf/m² · ' + f(k[1]*9.8/1000) + ' kN/m²</p></div>'
      ).join('');

      document.getElementById('gauges').innerHTML =
        '<h2 class="text-sm font-bold text-[#0F172A]">Medidores de Capacidad Estructural</h2>' +
        gauge('Viguetas — Cortante (Vu ≤ φVn)', vu, state.phiVn, 'kN', vPct, vPct > 100, vPct > 100 && Number.isFinite(svMax) ? 'Sv máx. recomendada: ' + f(svMax) + ' m' : '') +
        gauge('Viguetas — Momento (Mu ≤ φMn)', mu, state.phiMn, 'kN·m', mPct, mPct > 100, mPct > 100 && Number.isFinite(svMax) ? 'Sv máx. recomendada: ' + f(svMax) + ' m' : '') +
        gauge('Parales — Carga Axial (Aaf=' + f(effAaf) + ' m²)', wPar, effRn, 'kgf', pPct, lk.out || pPct > 100, lk.out ? lk.msg : (pPct > 100 ? 'Aaf,max = ' + f(aAfMax) + ' m² · Cuadrícula sugerida: ' + f(Math.sqrt(aAfMax)) + ' m × ' + f(Math.sqrt(aAfMax)) + ' m' : ''));

      document.getElementById('sv-matrix').innerHTML = CATALOGOS.separacionesMatriz.map(sv => {
        const wk = wtc * sv * 9.8 / 1000;
        const v = wk * state.lVigueta / 2;
        const m = wk * state.lVigueta * state.lVigueta / 8;
        const vp = state.phiVn > 0 ? v / state.phiVn * 100 : 0;
        const mp = state.phiMn > 0 ? m / state.phiMn * 100 : 0;
        const mx = Math.max(vp, mp);
        const cur = Math.abs(state.sv - sv) < 0.005;
        const st = mx > 100 ? '<span class="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold text-[10px]">FALLA</span>'
          : (mx >= 85 ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">PRECAUCIÓN</span>'
          : '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">CUMPLE</span>');
        return '<tr onclick="setSv(' + sv + ')" class="cursor-pointer ' + (cur ? 'bg-blue-50 font-semibold' : 'hover:bg-slate-50') + '">' +
          '<td class="py-2">' + f(sv) + ' m' + (cur ? ' ★' : '') + '</td>' +
          '<td class="py-2 text-right">' + f(wk, 2) + '</td>' +
          '<td class="py-2 text-right">' + f(vp, 1) + '%</td>' +
          '<td class="py-2 text-right">' + f(mp, 1) + '%</td>' +
          '<td class="py-2 text-right">' + st + '</td></tr>';
      }).join('');

      document.getElementById('memo-body').innerHTML =
        '<p><b>Paso 0 (' + board.name + '):</b> wt=' + f(wtclKn,3) + ' kN/m · Sv,flex=' + f(svFlex) + 'm · Sv,cort=' + f(svCort) + 'm · Sv,def=' + f(svDef) + 'm → <b>Sv,max=' + f(svBoardMax) + 'm</b> (' + gov + ')</p>' +
        '<p><b>Paso 1:</b> Dloseta = ('+rho+'×'+g+'×'+state.hL+')/9.8 = '+f(dLos)+' kgf/m² · Dnervio = '+f(dNer)+' kgf/m² · <b>Dc = '+f(dc)+' kgf/m²</b></p>' +
        '<p><b>Paso 2:</b> WTCL = '+f(dc)+' + '+lc+' = <b>'+f(wtcl)+' kgf/m²</b></p>' +
        '<p><b>Paso 3:</b> Dv = '+f(dv)+' kgf/m · Dva = ('+f(dv)+'×'+state.sumLvigas+')/'+state.aTablero+' = <b>'+f(dva)+' kgf/m²</b></p>' +
        '<p><b>Paso 4:</b> WTC = '+f(wtcl)+' + '+f(dva)+' = <b>'+f(wtc)+' kgf/m²</b> ('+f(wtcKn)+' kN/m²)</p>' +
        '<p><b>Paso 5:</b> w = '+f(wKgf)+' kgf/m ('+f(wKn,3)+' kN/m) · Vu = '+f(vu)+' kN · Mu = '+f(mu)+' kN·m</p>' +
        '<p><b>Paso 6:</b> Wparal = '+f(wtc)+'×'+f(effAaf)+' = <b>'+f(wPar)+' kgf</b> ('+f(wPar*9.8/1000)+' kN) vs φRn = '+f(effRn,0)+' kgf</p>';

      const hlPx = Math.max(8, Math.min(34, state.hL * 180));
      const hnPx = state.slabType === 'nervada' ? Math.max(18, Math.min(60, state.hn * 120)) : 0;
      const bwPx = Math.max(10, Math.min(28, state.bw * 110));
      document.getElementById('svg-sec').innerHTML =
        '<svg viewBox="0 0 320 165" class="w-full h-40">' +
        '<defs><pattern id="ch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#64748B" stroke-width="1"/></pattern></defs>' +
        '<rect x="26" y="26" width="268" height="'+hlPx+'" fill="url(#ch)" stroke="#0F172A" stroke-width="1.5"/>' +
        (state.slabType === 'nervada'
          ? [52,144,236].map(x => '<rect x="'+x+'" y="'+(26+hlPx)+'" width="'+bwPx+'" height="'+hnPx+'" fill="url(#ch)" stroke="#0F172A" stroke-width="1.5"/>').join('')
          : '') +
        '<rect x="22" y="'+(28+hlPx+hnPx)+'" width="276" height="8" fill="#D97706" stroke="#92400E" stroke-width="1"/>' +
        [60,160,260].map(x => '<line x1="'+x+'" y1="'+(36+hlPx+hnPx)+'" x2="'+x+'" y2="144" stroke="#2563EB" stroke-width="4"/>').join('') +
        '<line x1="16" y1="144" x2="304" y2="144" stroke="#0F172A" stroke-width="1.5"/>' +
        '<text x="160" y="158" text-anchor="middle" font-size="9" font-family="JetBrains Mono" fill="#0F172A">hL='+f(state.hL)+'m · hn='+f(state.hn)+'m · H='+f(state.clearHeight)+'m</text>' +
        '</svg>';

      const nVig = Math.max(2, Math.min(18, state.sv > 0 ? Math.round(4.0 / state.sv) : 6));
      let jLines = '';
      for (let i = 0; i <= nVig; i++) {
        const x = 32 + (i * 256) / nVig;
        jLines += '<line x1="'+x+'" y1="24" x2="'+x+'" y2="124" stroke="#D97706" stroke-width="1.6" stroke-opacity="0.8"/>';
      }
      if (state.propDesignMode === 'design') {
        const cols = Math.max(2, Math.min(6, Math.floor(5.0 / Math.max(0.8, state.propSx)) + 1));
        const rows = Math.max(2, Math.min(4, Math.floor(3.0 / Math.max(0.8, state.propSy)) + 1));
        const xs = Array.from({length: cols}, (_, i) => 42 + (i * 236) / (cols - 1));
        const ys = Array.from({length: rows}, (_, i) => 34 + (i * 80) / (rows - 1));
        const prim = ys.map(y => '<line x1="20" y1="'+y+'" x2="300" y2="'+y+'" stroke="#0F172A" stroke-width="3"/>').join('');
        const dotColor = (!lk.out && pPct <= 100) ? '#10B981' : '#EF4444';
        let dots = '';
        for (const y of ys) for (const x of xs) dots += '<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+dotColor+'" stroke="#fff" stroke-width="1.2"/>';
        document.getElementById('svg-pln').innerHTML =
          '<svg viewBox="0 0 320 165" class="w-full h-40">' +
          '<rect x="28" y="34" width="264" height="80" fill="#ECFDF5" stroke="#10B981" stroke-dasharray="4 3"/>' +
          jLines + prim + dots +
          '<text x="160" y="158" text-anchor="middle" font-size="9" font-family="JetBrains Mono" fill="#0F172A">Sx='+f(state.propSx)+'m × Sy='+f(state.propSy)+'m · Aaf='+f(effAaf)+' m²</text>' +
          '</svg>';
      } else {
        document.getElementById('svg-pln').innerHTML =
          '<svg viewBox="0 0 320 165" class="w-full h-40">' +
          '<rect x="28" y="34" width="264" height="80" fill="#EFF6FF" stroke="#2563EB" stroke-dasharray="4 3"/>' +
          jLines +
          '<line x1="20" y1="34" x2="300" y2="34" stroke="#0F172A" stroke-width="3.5"/>' +
          '<line x1="20" y1="114" x2="300" y2="114" stroke="#0F172A" stroke-width="3.5"/>' +
          [48,160,272].map(x => '<circle cx="'+x+'" cy="34" r="4.5" fill="#2563EB" stroke="#fff" stroke-width="1.2"/><circle cx="'+x+'" cy="114" r="4.5" fill="#2563EB" stroke="#fff" stroke-width="1.2"/>').join('') +
          '<text x="160" y="158" text-anchor="middle" font-size="9" font-family="JetBrains Mono" fill="#0F172A">L='+f(state.lVigueta)+'m · Sv='+f(state.sv)+'m · Aaf='+f(effAaf)+' m²</text>' +
          '</svg>';
      }
    }

    document.getElementById('memo-body').classList.add('hidden');
    renderForm();
    recalc();
  </script>
</body>
</html>`;
}
