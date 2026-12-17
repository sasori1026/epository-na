import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import firebaseConfig from '../../../firebase-applet-config.json';
import { CalculationResults, FormworkInputs, PROP_CATALOG, PlanBomSummary } from '../models/formwork';

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

export interface SheetReadPreview {
  title: string;
  sheetNames: string[];
  activeSheet: string;
  rows: string[][];
}

@Injectable({ providedIn: 'root' })
export class GoogleSheets {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private app: FirebaseApp | null = null;
  private auth: Auth | null = null;
  private provider: GoogleAuthProvider | null = null;
  private isSigningIn = false;
  // In-memory cache ONLY — never persisted to localStorage or sessionStorage
  private cachedAccessToken: string | null = null;

  readonly user = signal<User | null>(null);
  readonly needsAuth = signal<boolean>(true);
  readonly isLoggingIn = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  constructor() {
    if (this.isBrowser) {
      this.initFirebase();
    }
  }

  private initFirebase(): void {
    try {
      this.app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
      this.auth = getAuth(this.app);
      this.provider = new GoogleAuthProvider();
      for (const scope of SCOPES) {
        this.provider.addScope(scope);
      }

      onAuthStateChanged(this.auth, (u) => {
        if (u && this.cachedAccessToken) {
          this.user.set(u);
          this.needsAuth.set(false);
        } else if (!this.isSigningIn) {
          this.cachedAccessToken = null;
          this.user.set(null);
          this.needsAuth.set(true);
        }
      });
    } catch (err) {
      console.error('Firebase init error:', err);
      this.error.set('No se pudo inicializar la autenticación de Google.');
    }
  }

  async signIn(): Promise<boolean> {
    if (!this.auth || !this.provider) return false;
    this.isLoggingIn.set(true);
    this.error.set(null);
    try {
      this.isSigningIn = true;
      const result = await signInWithPopup(this.auth, this.provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('No se recibió el token de acceso de Google Sheets.');
      }
      this.cachedAccessToken = credential.accessToken;
      this.user.set(result.user);
      this.needsAuth.set(false);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al iniciar sesión con Google.';
      this.error.set(msg);
      return false;
    } finally {
      this.isSigningIn = false;
      this.isLoggingIn.set(false);
    }
  }

  async signOut(): Promise<void> {
    if (!this.auth) return;
    await this.auth.signOut();
    this.cachedAccessToken = null;
    this.user.set(null);
    this.needsAuth.set(true);
  }

  extractSpreadsheetId(input: string): string {
    const trimmed = input.trim();
    const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : trimmed;
  }

  private getTokenOrFail(): string {
    if (!this.cachedAccessToken) {
      this.needsAuth.set(true);
      throw new Error('Debes iniciar sesión con Google para continuar.');
    }
    return this.cachedAccessToken;
  }

  async readSpreadsheet(rawIdOrUrl: string, requestedTab?: string): Promise<SheetReadPreview> {
    const token = this.getTokenOrFail();
    const spreadsheetId = this.extractSpreadsheetId(rawIdOrUrl);
    if (!spreadsheetId) throw new Error('Ingresa un ID o enlace válido de Google Sheets.');

    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!metaRes.ok) {
      if (metaRes.status === 401) {
        this.cachedAccessToken = null;
        this.needsAuth.set(true);
      }
      const errData = await metaRes.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Error HTTP ${metaRes.status} al leer metadatos.`);
    }
    const meta = (await metaRes.json()) as {
      properties?: { title?: string };
      sheets?: { properties?: { title?: string } }[];
    };
    const sheetNames = (meta.sheets ?? [])
      .map((s) => s.properties?.title ?? '')
      .filter((n) => n.length > 0);
    if (sheetNames.length === 0) throw new Error('El libro no contiene pestañas visibles.');

    const activeSheet =
      requestedTab && sheetNames.includes(requestedTab) ? requestedTab : sheetNames[0];
    const range = encodeURIComponent(`'${activeSheet}'!A1:Z100`);
    const valRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!valRes.ok) {
      const errData = await valRes.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Error HTTP ${valRes.status} al leer valores.`);
    }
    const valJson = (await valRes.json()) as { values?: string[][] };
    return {
      title: meta.properties?.title ?? 'Hoja de cálculo',
      sheetNames,
      activeSheet,
      rows: valJson.values ?? [],
    };
  }

  async createReportSpreadsheet(
    inputs: FormworkInputs,
    results: CalculationResults,
    bom: PlanBomSummary,
  ): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
    const token = this.getTokenOrFail();
    const title = `FormaLosa — ${inputs.projectName || 'Memoria de Cálculo'}`;

    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: { title },
        sheets: [
          { properties: { title: 'Memoria_Calculo' } },
          { properties: { title: 'Despiece_Plano' } },
          { properties: { title: 'Catalogo_Puntales' } },
        ],
      }),
    });

    if (!createRes.ok) {
      if (createRes.status === 401) {
        this.cachedAccessToken = null;
        this.needsAuth.set(true);
      }
      const errData = await createRes.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Error HTTP ${createRes.status} al crear hoja.`);
    }

    const created = (await createRes.json()) as {
      spreadsheetId: string;
      spreadsheetUrl: string;
    };

    const memoriaRows: (string | number)[][] = [
      ['MEMORIA DE CÁLCULO — CARGAS Y CHEQUEO DE FORMALETERÍA (CIMBRA)'],
      ['Proyecto', inputs.projectName, 'Elemento', inputs.slabLabel],
      ['Responsable', inputs.engineer, 'Tipo de losa', inputs.slabType],
      [],
      ['Paso', 'Parámetro / Ecuación', 'Valor', 'Unidad', 'Equivalente SI', 'Estado'],
      ['Constante', 'Densidad concreto (ρ)', inputs.rho, 'kg/m³', '', ''],
      ['Constante', 'Gravedad (g)', inputs.g, 'm/s²', '', ''],
      ['Constante', 'Carga viva construcción (Lc)', inputs.lc, 'kgf/m²', Number(((inputs.lc * 9.8) / 1000).toFixed(3)), 'kN/m²'],
      ['1.1', 'D_loseta = (ρ·g·hL)/9.8', Number(results.dLosetaKgf.toFixed(2)), 'kgf/m²', Number(results.dLosetaKn.toFixed(3)), 'kN/m²'],
      ['1.2', 'D_nervio = (ρ·g·bw·hn)/(S·9.8)', Number(results.dNervioKgf.toFixed(2)), 'kgf/m²', Number(results.dNervioKn.toFixed(3)), 'kN/m²'],
      ['1', 'Carga muerta losa (Dc)', Number(results.dcKgf.toFixed(2)), 'kgf/m²', Number(results.dcKn.toFixed(3)), 'kN/m²'],
      ['2', 'Carga total losa (W_TCL = Dc + Lc)', Number(results.wtclKgf.toFixed(2)), 'kgf/m²', Number(results.wtclKn.toFixed(3)), 'kN/m²'],
      ['3.1', 'Carga lineal vigas (Dv)', Number(results.dvKgfM.toFixed(2)), 'kgf/m', Number(results.dvKnM.toFixed(3)), 'kN/m'],
      ['3.2', 'Carga equiv. vigas (Dva)', Number(results.dvaKgf.toFixed(2)), 'kgf/m²', Number(results.dvaKn.toFixed(3)), 'kN/m²'],
      ['4', 'Carga total sistema (W_TC)', Number(results.wtcKgf.toFixed(2)), 'kgf/m²', Number(results.wtcKn.toFixed(3)), 'kN/m²'],
      ['5.1', `Vigueta (${inputs.joistName}) — Carga w`, Number(results.wKgfM.toFixed(2)), 'kgf/m', Number(results.wKnM.toFixed(3)), 'kN/m'],
      ['5.2', 'Cortante actuante (Vu)', Number(results.vuKn.toFixed(2)), 'kN', `${results.shearUtilPct.toFixed(1)}% de φVn=${inputs.phiVn}`, results.shearOk ? 'CUMPLE' : 'FALLA'],
      ['5.3', 'Momento actuante (Mu)', Number(results.muKnm.toFixed(2)), 'kN·m', `${results.momentUtilPct.toFixed(1)}% de φMn=${inputs.phiMn}`, results.momentOk ? 'CUMPLE' : 'FALLA'],
      ['5.4', 'Sv máxima recomendada', Number(results.svMaxRecommended.toFixed(2)), 'm', '', ''],
      ['6.1', `Paral (H=${inputs.clearHeight} m) — W_paral`, Number(results.wParalKgf.toFixed(2)), 'kgf', Number(results.wParalKn.toFixed(2)), results.propOk ? 'CUMPLE' : 'FALLA'],
      ['6.2', 'Área aferente máx. (A_af,max)', Number(results.aAfMax.toFixed(2)), 'm²', `Lado: ${results.squareSpacingMax.toFixed(2)} m`, ''],
    ];

    const bomRows: (string | number)[][] = [
      ['DESPIECE Y CÓMPUTO DEL PLANO VECTORIAL'],
      ['Concepto', 'Cantidad', 'Unidad', 'Peso Est. (kg)'],
      ['Torres cimbra', bom.towerCount, 'und', ''],
      ['Puntales en torres (4/torre)', bom.towerPropsCount, 'und', ''],
      ['Puntales individuales', bom.singlePropCount, 'und', ''],
      ['Total puntales', bom.totalPropsCount, 'und', Number(bom.estimatedPropsWeightKg.toFixed(1))],
      ['Vigas primarias HT-20 (piezas)', bom.primaryBeamCount, 'und', ''],
      ['Vigas primarias HT-20 (longitud)', Number(bom.primaryTotalLengthM.toFixed(2)), 'm', ''],
      ['Vigas secundarias HT-20 (piezas)', bom.secondaryBeamCount, 'und', ''],
      ['Vigas secundarias HT-20 (longitud)', Number(bom.secondaryTotalLengthM.toFixed(2)), 'm', ''],
      ['Total HT-20 acumulado', Number(bom.totalHt20LengthM.toFixed(2)), 'm', Number(bom.estimatedHt20WeightKg.toFixed(1))],
      ['PESO TOTAL ESTIMADO FORMALETA', '', '', Number(bom.totalFormworkWeightKg.toFixed(1))],
    ];

    const catalogRows: (string | number)[][] = [
      ['CATÁLOGO DE PUNTALES (REFERENCIA PDF PÁG. 15)'],
      ['Código', 'Tipo', 'H mín (m)', 'H máx (m)', 'Ø Tubo (mm)', 'Ø Caña (mm)', 'Peso (kg)', 'Curva H → kg'],
      ...PROP_CATALOG.map((p) => [
        p.code,
        p.name,
        p.minHeightM,
        p.maxHeightM,
        p.outerTubeMm,
        p.innerTubeMm,
        p.weightKg,
        p.curve.map((c) => `${c.heightM}m: ${c.capacityKg}kg`).join(' | '),
      ]),
    ];

    const updateRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: [
            { range: 'Memoria_Calculo!A1', values: memoriaRows },
            { range: 'Despiece_Plano!A1', values: bomRows },
            { range: 'Catalogo_Puntales!A1', values: catalogRows },
          ],
        }),
      },
    );

    if (!updateRes.ok) {
      const errData = await updateRes.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Error HTTP ${updateRes.status} al escribir datos.`);
    }

    return created;
  }
}
