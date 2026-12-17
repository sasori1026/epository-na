export interface GlossaryEntry {
  title: string;
  unit?: string;
  description: string;
  formula?: string;
}

export const FORMWORK_GLOSSARY = {
  // === PASO 0: TABLERO / TRIPLEX ===
  board_select: {
    title: 'Tablero de contacto (Triplex / Metálico)',
    unit: 'mm',
    description:
      'Placa superficial que recibe directamente el concreto fresco y la sobrecarga constructiva, apoyándose sobre las viguetas secundarias.',
  },
  board_phiMn: {
    title: 'Momento resistente del tablero (φMn)',
    unit: 'kN·m / m',
    description:
      'Capacidad admisible a flexión del tablero por cada metro de ancho de franja.',
    formula: 'Sv,flex = √(10 · φMn / wt)',
  },
  board_phiVn: {
    title: 'Cortante resistente del tablero (φVn)',
    unit: 'kN / m',
    description:
      'Capacidad admisible a fuerza cortante del tablero por cada metro de ancho de franja.',
    formula: 'Sv,cort = φVn / (0.6 · wt)',
  },
  board_ei: {
    title: 'Rigidez a flexión del tablero (EI)',
    unit: 'kN·m² / m',
    description:
      'Producto del módulo de elasticidad (E) por la inercia (I) en una franja de 1 m. Controla qué tanto se deforma (flecha) la lámina.',
    formula: 'Sv,def = ∛(145 · EI / (270 · wt))',
  },
  board_wt: {
    title: 'Carga lineal sobre franja de tablero (wt)',
    unit: 'kN / m',
    description:
      'Carga total de losa (WTCL) aplicada sobre una franja unitaria de 1.00 m de ancho del tablero.',
    formula: 'wt = WTCL (kN/m²) × 1.00 m',
  },
  board_sv_flex: {
    title: 'Separación máx. por flexión continua',
    unit: 'm',
    description:
      'Distancia máxima entre viguetas para que el tablero (como viga continua de 3+ apoyos) no falle por flexión.',
    formula: 'Sv = √(10 · φMn / wt)',
  },
  board_sv_cort: {
    title: 'Separación máx. por cortante continuo',
    unit: 'm',
    description:
      'Distancia máxima entre viguetas para que el tablero resista el esfuerzo cortante en los apoyos.',
    formula: 'Sv = φVn / (0.6 · wt)',
  },
  board_sv_def: {
    title: 'Separación máx. por deflexión (L/270)',
    unit: 'm',
    description:
      'Distancia máxima entre viguetas para limitar la flecha del tablero a L/270 y evitar pandeos visibles en el concreto.',
    formula: 'Δ = wt · Sv⁴ / (145 · EI) ≤ Sv / 270',
  },
  board_sv_rec: {
    title: 'Sv recomendada (comercial)',
    unit: 'm',
    description:
      'Menor valor entre flexión, cortante y deflexión, redondeado hacia abajo en múltiplos prácticos de 0.05 m para obra.',
    formula: 'Sv,com = ⌊min(Sv,flex, Sv,cort, Sv,def) / 0.05⌋ × 0.05',
  },

  // === PASO 1: LOSA Y CONSTANTES ===
  slab_type: {
    title: 'Tipología de losa',
    description:
      'Define qué componentes de peso propio entran en el análisis: loseta/torta, nervios en 1 o 2 direcciones, losa maciza o solo vigas.',
  },
  rho: {
    title: 'Densidad del concreto (ρ)',
    unit: 'kg / m³',
    description:
      'Masa unitaria del concreto fresco reforzado. En Colombia (NSR-10) se usa típicamente 2400 kg/m³.',
    formula: 'γc = ρ · g  (≈ 23.5 kN/m³)',
  },
  gravity: {
    title: 'Aceleración de la gravedad (g)',
    unit: 'm / s²',
    description:
      'Factor de conversión entre masa (kg) y fuerza (N). Por convención de clase se adopta 9.8 m/s².',
    formula: '1 kgf = 9.8 N  →  1 kN ≈ 102.04 kgf',
  },
  lc: {
    title: 'Carga viva constructiva (Lc)',
    unit: 'kgf / m²',
    description:
      'Sobrecarga temporal durante el vaciado: cuadrilla de obreros, herramientas, vibradores, carretillas y formaleta (NSR-10 / ACI 347 ≈ 240–250 kgf/m²).',
    formula: 'WTCL = Dc + Lc',
  },
  hL: {
    title: 'Espesor de loseta / torta (hL)',
    unit: 'm',
    description:
      'Espesor de la placa superior en losa nervada (ej. 0.05 m) o espesor total si se trata de losa maciza (ej. 0.15 m).',
    formula: 'D_loseta = ρ · hL  [kgf/m²]',
  },
  bw: {
    title: 'Ancho de nervio (bw)',
    unit: 'm',
    description:
      'Base o espesor horizontal de cada vigueta o nervio de concreto que sostiene la loseta.',
    formula: 'A_nervio = bw · hn',
  },
  hn: {
    title: 'Altura libre del nervio (hn)',
    unit: 'm',
    description:
      'Altura del nervio medida por debajo de la loseta superior (no incluye hL).',
    formula: 'H_total = hL + hn',
  },
  s_nervio: {
    title: 'Separación entre nervios (S)',
    unit: 'm',
    description:
      'Distancia centro a centro entre nervios paralelos. Permite repartir el peso del nervio por m² de losa.',
    formula: 'D_nervio = (bw · hn · ρ) / S',
  },
  sy_nervio: {
    title: 'Separación entre nervios en Y (Sy)',
    unit: 'm',
    description:
      'Distancia centro a centro de los nervios transversales en losas nervadas bidireccionales (reticulares).',
    formula: 'D_nervio,2D = ρ·bw·hn·(1/Sx + 1/Sy − bw/(Sx·Sy))',
  },

  // === PASO 2: VIGAS ===
  bv: {
    title: 'Base de la viga (bv)',
    unit: 'm',
    description: 'Ancho horizontal de la sección transversal de las vigas principales o de borde.',
    formula: 'Dv = bv · hv · ρ  [kgf/m]',
  },
  hv: {
    title: 'Altura de la viga (hv)',
    unit: 'm',
    description: 'Peralte total de la viga que apoya sobre el sistema de formaletería.',
    formula: 'Dv = bv · hv · ρ  [kgf/m]',
  },
  sumLvigas: {
    title: 'Longitud total de vigas (ΣL)',
    unit: 'm',
    description:
      'Suma de las longitudes de todas las vigas contenidas dentro del tablero analizado.',
    formula: 'Dva = (Dv · ΣL) / A_tablero',
  },
  aTablero: {
    title: 'Área del tablero (A)',
    unit: 'm²',
    description:
      'Área en planta del módulo o tablero de losa sobre el cual se reparte equivalentemente el peso de las vigas.',
    formula: 'Dva = (Dv · ΣL) / A_tablero',
  },
  singleBeamL: {
    title: 'Longitud de viga individual (L_viga)',
    unit: 'm',
    description:
      'Luz de una viga representativa para estimar su peso total puntual (Dv puntual).',
    formula: 'Dv,punt = Dv · L_viga  [kgf]',
  },

  // === KPIs / CARGAS RESULTANTES ===
  dc: {
    title: 'Carga muerta de losa (Dc)',
    unit: 'kgf/m² · kN/m²',
    description:
      'Peso propio total del concreto fresco de la losa (loseta + nervios, sin incluir vigas ni carga viva).',
    formula: 'Dc = D_loseta + D_nervios',
  },
  wtcl: {
    title: 'Carga total de losa (WTCL)',
    unit: 'kgf/m² · kN/m²',
    description:
      'Suma del peso propio de la losa (Dc) más la carga viva constructiva (Lc). Se usa para diseñar el tablero.',
    formula: 'WTCL = Dc + Lc',
  },
  dva: {
    title: 'Carga distribuida de vigas (Dva)',
    unit: 'kgf/m² · kN/m²',
    description:
      'Peso total de las vigas del tablero repartido de forma uniforme por cada metro cuadrado.',
    formula: 'Dva = (bv · hv · ρ · ΣL) / A_tablero',
  },
  wtc: {
    title: 'Carga total de diseño (WTC)',
    unit: 'kgf/m² · kN/m²',
    description:
      'Carga superficial total que soporta la formaletería (losa + carga viva constructiva + vigas repartidas).',
    formula: 'WTC = WTCL + Dva = Dc + Lc + Dva',
  },
  dv_lineal: {
    title: 'Peso lineal de viga (Dv)',
    unit: 'kgf/m · kN/m',
    description: 'Peso de concreto fresco por cada metro de longitud de viga.',
    formula: 'Dv = bv · hv · ρ',
  },

  // === PASO 3: VIGUETAS SECUNDARIAS ===
  joist_catalog: {
    title: 'Catálogo comercial de viguetas',
    description:
      'Selecciona una referencia comercial (HT-20, H-20 Heavy Duty o Aluminio) para cargar automáticamente sus capacidades φMn y φVn.',
  },
  lVigueta: {
    title: 'Luz máxima de vigueta (L)',
    unit: 'm',
    description:
      'Distancia libre cara a cara más grande entre las vigas primarias (o bordes de las torres de cimbra) que salva la vigueta.',
    formula: 'L = S_ejes − proy. torre 1 − proy. torre 2',
  },
  sv: {
    title: 'Separación entre viguetas (Sv)',
    unit: 'm',
    description:
      'Distancia centro a centro entre viguetas secundarias consecutivas. Determina el ancho aferente que carga cada vigueta.',
    formula: 'w = WTC · Sv  [kgf/m]',
  },
  w_joist: {
    title: 'Carga lineal en vigueta (w)',
    unit: 'kgf/m · kN/m',
    description: 'Carga uniformemente distribuida que actúa a lo largo de una vigueta secundaria.',
    formula: 'w = WTC · Sv',
  },
  phiMn: {
    title: 'Momento resistente (φMn)',
    unit: 'kN·m',
    description:
      'Máximo momento flector admisible que soporta la vigueta según ficha técnica del fabricante (ej. HT-20 estándar = 5.0 kN·m).',
    formula: 'Chequeo: Mu ≤ φMn',
  },
  phiVn: {
    title: 'Cortante resistente (φVn)',
    unit: 'kN',
    description:
      'Máxima fuerza cortante admisible en los apoyos de la vigueta según ficha técnica (ej. HT-20 estándar = 11.0 kN).',
    formula: 'Chequeo: Vu ≤ φVn',
  },
  mu_joist: {
    title: 'Momento flector actuante (Mu)',
    unit: 'kN·m',
    description: 'Momento máximo en el centro de la luz de una vigueta simplemente apoyada.',
    formula: 'Mu = (w · L²) / 8',
  },
  vu_joist: {
    title: 'Fuerza cortante actuante (Vu)',
    unit: 'kN',
    description:
      'Cortante máximo en el apoyo de la vigueta. Puede evaluarse estándar (w·L/2) o conservador de clase (w·L).',
    formula: 'Estándar: Vu = w·L/2  |  Conservador: Vu = w·L',
  },
  shear_criterion: {
    title: 'Criterio de cortante (Vu)',
    description:
      'Estándar usa la reacción real de viga simplemente apoyada (wL/2). Conservador toma la carga total (wL) como margen adicional de seguridad.',
    formula: 'w·L/2  vs.  w·L',
  },
  joist_check_mode: {
    title: 'Método de verificación de vigueta',
    description:
      'Por resistencia compara Mu vs φMn y Vu vs φVn. Por catálogo compara directamente la carga lineal w (kgf/m) contra la capacidad lineal Rn.',
  },
  joist_rn: {
    title: 'Capacidad lineal de catálogo (Rn)',
    unit: 'kgf / m',
    description: 'Carga distribuida máxima admisible indicada directamente en tablas del fabricante.',
    formula: 'Chequeo: w ≤ Rn',
  },
  util_pct: {
    title: 'Porcentaje de utilización (%)',
    unit: '%',
    description:
      'Relación entre la demanda actuante y la capacidad resistente. ≤ 85% óptimo (verde), 85–100% límite (ámbar), > 100% no cumple (rojo).',
    formula: 'Utilización = (Demanda / Capacidad) × 100%',
  },

  // === PASO 4: PARALES / APUNTALAMIENTO ===
  prop_mode: {
    title: 'Modo de diseño de parales',
    description:
      'Auditoría revisa un plano existente usando su área aferente crítica. Diseño Directo calcula la modulación óptima Sx × Sy desde catálogo.',
  },
  prop_catalog: {
    title: 'Referencia de puntal / torre',
    description:
      'Selecciona el tipo de puntal telescópico o torre de cimbra. Su capacidad φRn se ajusta automáticamente según la altura libre H.',
  },
  clearHeight: {
    title: 'Altura libre de apuntalamiento (H)',
    unit: 'm',
    description:
      'Distancia vertical desde el piso firme hasta el apoyo inferior de la viga primaria. A mayor altura, menor capacidad por pandeo.',
    formula: 'Regla práctica: H > 3.60 m → usar Torre de Cimbra',
  },
  phiRn: {
    title: 'Capacidad axial admisible (φRn)',
    unit: 'kgf',
    description:
      'Carga puntual máxima que resiste un puntal (o pata de torre) a la altura libre H especificada sin pandearse.',
    formula: 'Chequeo: W_paral ≤ φRn',
  },
  aaf_c: {
    title: 'Área aferente crítica (Aaf_c)',
    unit: 'm²',
    description:
      'Superficie de losa en planta que descarga sobre el puntal más solicitado del tablero.',
    formula: 'Aaf = (L_izq/2 + L_der/2) · (L_sup/2 + L_inf/2)',
  },
  neighbor_dist: {
    title: 'Distancias a parales vecinos',
    unit: 'm',
    description:
      'Separaciones medidas desde el paral crítico hacia los 4 parales adyacentes (izquierda, derecha, arriba y abajo).',
    formula: 'Aaf = ((L_izq + L_der)/2) · ((L_sup + L_inf)/2)',
  },
  w_paral: {
    title: 'Carga puntual en paral (W_paral)',
    unit: 'kgf · kN',
    description: 'Fuerza axial que recibe el puntal más cargado del tablero.',
    formula: 'W_paral = WTC · Aaf_c',
  },
  aaf_max: {
    title: 'Área aferente máxima permitida (Aaf,máx)',
    unit: 'm²',
    description:
      'Superficie máxima de losa que puede sostener un solo paral antes de alcanzar el 100% de su capacidad φRn.',
    formula: 'Aaf,máx = φRn / WTC',
  },
  prop_matrix: {
    title: 'Matriz de modulaciones Sx × Sy',
    unit: 'm × m',
    description:
      'Cruza separaciones comerciales en X y en Y. Haz clic en cualquier celda verde/ámbar para aplicar esa grilla de puntales.',
    formula: 'Aaf = Sx · Sy  ≤  φRn / WTC',
  },

  // === EDITOR DE PLANOS ===
  scale_px_m: {
    title: 'Factor de escala (px / m)',
    unit: 'px / m',
    description:
      'Cantidad de píxeles de la imagen o PDF que equivalen a 1.00 metro real en obra. Se obtiene trazando una cota conocida.',
    formula: 'Escala = Longitud trazada (px) / Medida real (m)',
  },
  snap_axes: {
    title: 'Imantado (Snap) a ejes',
    description:
      'Cuando está activo (ON), al acercar una torre, puntal o viga a un cruce de ejes se ajusta automáticamente con precisión CAD. Mantén Alt para mover libre.',
  },
  axis_grid: {
    title: 'Malla de ejes estructurales',
    unit: 'm',
    description:
      'Líneas de referencia (1, 2, 3 en X; A, B, C en Y). Puedes editar las distancias en la tabla o arrastrar cualquier burbuja directamente sobre el plano.',
  },
  axis_origin: {
    title: 'Origen de ejes (0,0)',
    description:
      'Haz clic en el cruce base del plano (por ejemplo 1 / A) para trasladar toda la malla conservando las distancias en metros.',
  },
  tower_anchor: {
    title: 'Anclaje de torre al eje (3×3)',
    description:
      'Define qué punto de la torre coincide con el cruce de ejes: centro (columna interior), borde (borde de losa) o esquina (colindancia).',
  },
  populate_towers: {
    title: 'Poblar cruces automáticamente',
    description:
      'Inserta torres en todas las intersecciones de ejes usando el módulo y el anclaje activos. Reversible en un paso con Ctrl+Z.',
  },
  auto_clear_span: {
    title: 'Luz libre automática (L máx)',
    unit: 'm',
    description:
      'Calcula la mayor distancia libre cara a cara entre torres consecutivas en X e Y, descontando automáticamente sus proyecciones según el anclaje.',
    formula: 'L = S_ejes − proy. torre A − proy. torre B',
  },
  eraser_tool: {
    title: 'Herramienta Borrador (atajo E)',
    description:
      'Haz clic sobre cualquier torre, puntal, viga o medición para eliminarlo al instante. No borra ejes ni el plano base. Reversible con Ctrl+Z.',
  },
  clear_drawing: {
    title: 'Limpiar dibujo',
    description:
      'Elimina únicamente los elementos dibujados (torres, puntales, vigas y mediciones), conservando intactos el plano base, la escala y los ejes.',
  },
  bom_summary: {
    title: 'Cómputo de materiales (BOM)',
    unit: 'und · m · kg',
    description:
      'Conteo en tiempo real de torres (4 puntales c/u), puntales sueltos, metros lineales de vigas HT-20 y peso total estimado en obra.',
  },

  // === CATÁLOGOS ===
  prop_curve: {
    title: 'Curva de capacidad por altura',
    unit: 'kgf vs m',
    description:
      'Muestra cómo disminuye la carga admisible φRn de un puntal telescópico al aumentar su extensión H debido al pandeo elástico.',
  },
  prop_closed: {
    title: 'Longitud cerrada del puntal',
    unit: 'm',
    description: 'Largo mínimo del puntal completamente retraído para transporte y almacenamiento.',
  },
  prop_tubes: {
    title: 'Diámetro y espesor de tubos',
    unit: 'mm',
    description: 'Sección del tubo exterior e interior (diámetro × espesor de pared en milímetros).',
  },
  // === ÁREA DE FORMALETA Y VACÍOS ===
  formwork_area_gross: {
    title: 'Área bruta a encofrar',
    unit: 'm²',
    description:
      'Superficie total en planta de la losa o frente de trabajo antes de descontar buitrones, escaleras, fosos o columnas.',
    formula: 'A_bruta = Σ Áreas de zonas (fórmula de Shoelace)',
  },
  formwork_voids: {
    title: 'Vacíos y obstáculos',
    unit: 'm²',
    description:
      'Aberturas o elementos donde no se tiende obra falsa (escaleras, buitrones, ascensores, columnas). Se descuentan del área neta, omiten torres y recortan viguetas.',
    formula: 'Σ A_vacíos = Σ (ancho × largo) o área de polígono',
  },
  formwork_area_net: {
    title: 'Área neta de formaleta',
    unit: 'm²',
    description:
      'Superficie real de contacto que requiere tablero/triplex y apuntalamiento después de restar todos los vacíos y obstáculos.',
    formula: 'A_neta = máx(0, A_bruta − Σ A_vacíos)',
  },
  formwork_sheets: {
    title: 'Láminas de tablero estimadas',
    unit: 'und',
    description:
      'Cantidad comercial de láminas estándar (1.22 × 2.44 m = 2.98 m²) necesarias para cubrir el área neta, incluyendo porcentaje de desperdicio por cortes.',
    formula: 'Láminas = ⌈ A_neta × (1 + %desp/100) / 2.9768 ⌉',
  },
  formwork_waste: {
    title: 'Factor de desperdicio por cortes',
    unit: '%',
    description:
      'Margen adicional de tablero para compensar recortes en bordes, esquinas y perímetros de vacíos (típico: 8%–12%).',
  },
  zone_tools: {
    title: 'Zonas de formaleta y vacíos',
    description:
      'Dibuja rectángulos (clic y arrastre) o polígonos libres punto a punto (doble clic o Enter para cerrar). Los vacíos excluyen torres/puntales y recortan viguetas.',
  },
  clip_beams_void: {
    title: 'Recortar viguetas en este vacío',
    description:
      'Divide automáticamente cualquier vigueta secundaria existente que atraviese este vacío en subtramos libres a ambos lados. Reversible con Ctrl+Z.',
  },
  board_sv_max: {
    title: 'Separación máxima teórica del tablero',
    unit: 'm',
    description:
      'Valor mínimo exacto entre las tres verificaciones del tablero (flexión, cortante y deflexión) antes de redondear a múltiplo comercial.',
    formula: 'Sv,máx = mín(Sv,flex, Sv,cort, Sv,def)',
  },
  board_governing: {
    title: 'Estado límite que rige',
    description:
      'Indica cuál de los tres criterios (flexión, cortante o deflexión L/270) arroja la menor separación y controla el diseño del tablero.',
  },
  d_loseta: {
    title: 'Peso propio de la loseta / torta (D_loseta)',
    unit: 'kgf/m² · kN/m²',
    description:
      'Carga muerta superficial debida al espesor de la placa superior de concreto fresco (o al espesor total si la losa es maciza).',
    formula: 'D_loseta = (ρ · g · hL) / 9.8  [kgf/m²]',
  },
  d_nervio: {
    title: 'Peso propio de los nervios (D_nervio)',
    unit: 'kgf/m² · kN/m²',
    description:
      'Peso de las viguetas o nervios de concreto fresco repartido equivalentemente por metro cuadrado según su separación S.',
    formula: 'D_nervio = (ρ · g · bw · hn) / (S · 9.8)  [kgf/m²]',
  },
  conv_kgf_kn: {
    title: 'Factor de conversión kgf ↔ kN',
    unit: 'N / kgf',
    description:
      'Convierte fuerza entre kilogramo-fuerza (kgf) y kilonewton (kN) usando g = 9.8 m/s²: 1 kgf = 9.8 N y 1 kN = 1000 N.',
    formula: 'kN = kgf × (9.8 / 1000)  |  kgf = N / 9.8',
  },
  square_spacing: {
    title: 'Espaciamiento cuadrado equivalente',
    unit: 'm',
    description:
      'Lado de una cuadrícula cuadrada (Sx = Sy) cuya área aferente iguala exactamente el máximo permitido A_af,max del puntal.',
    formula: 'S_eq = √A_af,max = √(φRn / W_TC)',
  },
  slab_fronts: {
    title: 'Sectorización por Frentes de Formaleta',
    unit: 'm² · und · m',
    description:
      'Divide la losa en etapas constructivas contiguas para planear armado, vaciado y rotación de equipo. Cada frente calcula automáticamente su área neta, vacíos, láminas, torres, puntales y metros lineales de HT-20.',
    formula: 'A_neta,i = A_bruta,i − Σ A_vacíos,i',
  },
  sheet_layout: {
    title: 'Tendido visual de láminas (Fenólico / Tricapa)',
    unit: 'und · m²',
    description:
      'Dibuja la modulación real de tableros sobre cada frente recortando bordes inclinados y vacíos. Diferencia láminas enteras (borde sólido) de recortes (achurado ámbar discontinuo).',
    formula: 'Entera si A_útil / A_lámina ≥ 98.5%  |  Cortada si < 98.5%',
  },
  sheet_waste_real: {
    title: 'Pedido y desperdicio real por geometría',
    unit: 'und · %',
    description:
      'Estima las láminas comerciales a pedir sumando las enteras más las equivalentes para cubrir los recortes (con 85% de aprovechamiento si se reutilizan sobrantes, o 1 lámina por recorte si no se reutilizan).',
    formula: '%Desp = (Pedir × A_lámina − A_neta) / A_neta × 100',
  },
  ht20_commercial: {
    title: 'Piezas comerciales HT-20 (Primarias vs. Secundarias)',
    unit: 'm · pzas',
    description:
      'Separa siempre las vigas primarias (cargueras) de las secundarias (viguetas de apoyo del tablero) para evitar mezclar longitudes y usos. Estima piezas según el largo comercial seleccionado.',
    formula: 'Piezas_tipo = ⌈ L_total_tipo / L_comercial ⌉',
  },
  cutoff_packing: {
    title: 'Empaquetado de recortes en láminas madre',
    unit: 'und · %',
    description:
      'Agrupa los pedazos cortados de todos los frentes dentro del menor número posible de láminas estándar (con cortes rectos de sierra, margen kerf de 5 mm y rotación 0°/90°) para mostrar exactamente dónde reutilizar cada sobrante.',
    formula: 'Ahorro = Total recortes − Láminas madre usadas',
  },
  reshoring_props: {
    title: 'Tacos (puntales) de reapuntalamiento',
    unit: 'und',
    description:
      'Puntales que permanecen instalados debajo de la losa después de retirar tableros, vigas HT-20 y torres, soportando el peso propio y sobrecargas mientras el concreto alcanza su resistencia de diseño (usualmente 21 a 28 días).',
    formula: 'Tacos = ⌈ Puntales × %reap ⌉  ó  ⌈ A_neta / (Sx_r · Sy_r) ⌉',
  },
  rotation_peak: {
    title: 'Pico simultáneo de puntales al rotar 1 juego',
    unit: 'und',
    description:
      'Al rotar 1 solo juego de formaleta (F1 → F4), los tableros y vigas se reutilizan, pero los tacos de reapuntalamiento de los frentes anteriores siguen ocupados hasta cumplir su curado. El inventario real suma ambos.',
    formula: 'Total puntales obra = Puntales 1 juego + Pico tacos simultáneos',
  },
  beam_self_weight_sec: {
    title: 'Peso propio vigas secundarias (D_vs)',
    unit: 'kgf/m²',
    description:
      'Aporte superficial del peso propio de las viguetas secundarias activas repartido según su separación Sv y multiplicador (×1 simple o ×2 doble).',
    formula: 'D_vs = (w_sec · mult_sec) / Sv  [kgf/m²]',
  },
  beam_self_weight_prim: {
    title: 'Peso propio vigas primarias (D_vp)',
    unit: 'kgf/m²',
    description:
      'Aporte superficial del peso propio de las vigas primarias (cargueras) activas repartido según su separación Sp y multiplicador (×1 simple o ×2 doble).',
    formula: 'D_vp = (w_prim · mult_prim) / Sp  [kgf/m²]',
  },
  wtc_accum: {
    title: 'Carga acumulada sobre parales (W_acum)',
    unit: 'kgf/m² · kN/m²',
    description:
      'Suma la carga total base (losa + viva + vigas de concreto) más el peso propio de las vigas de formaleta secundarias y primarias activas.',
    formula: 'W_acum = W_TC + D_vs + D_vp',
  },
  primary_beam_check: {
    title: 'Chequeo de viga primaria (carguera / sopanda)',
    unit: 'kN · kN·m',
    description:
      'Verifica cortante (Vu) y momento (Mu) en la viga primaria de luz Lp (entre parales/torres) que recibe las secundarias con ancho aferente Sp más su propio peso.',
    formula: 'w_p = (W_TC + D_vs)·Sp + w_prim·mult  |  Vu = w_p·Lp/2  |  Mu = w_p·Lp²/8',
  },
  beam_multiplier: {
    title: 'Viga simple (×1) vs. doble (×2)',
    description:
      'En modo doble se colocan dos vigas paralelas por eje: duplica la capacidad resistente (2·φMn, 2·φVn, 2·Rn), el peso lineal (2·kg/m) y el conteo de metros/piezas comerciales en el BOM.',
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryKey = keyof typeof FORMWORK_GLOSSARY;
