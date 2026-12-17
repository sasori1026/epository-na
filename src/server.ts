import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

app.use(express.json({ limit: '12mb' }));

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no está configurada en Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.post('/api/gemini/analyze-plan', async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body as {
      imageBase64?: string;
      mimeType?: string;
    };
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Falta la imagen en formato base64.' });
      return;
    }

    const ai = createGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType || 'image/png',
              data: imageBase64,
            },
          },
          {
            text:
              'Eres un ingeniero civil estructural. Analiza esta imagen de plano o corte de losa y extrae en metros cualquier dimensión legible: ' +
              'tipo de losa (nervada, nervada_2d, maciza o vigas), espesor loseta hL, ancho nervio bw, altura nervio bajo loseta hn, ' +
              'separación entre ejes de nervios s, base viga bv, altura viga hv y luz libre lVigueta. Si un dato no es legible, devuélvelo en null. ' +
              'Incluye un resumen técnico conciso en español.',
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            slabType: { type: Type.STRING, description: 'nervada | nervada_2d | maciza | vigas' },
            hL: { type: Type.NUMBER, nullable: true },
            bw: { type: Type.NUMBER, nullable: true },
            hn: { type: Type.NUMBER, nullable: true },
            s: { type: Type.NUMBER, nullable: true },
            bv: { type: Type.NUMBER, nullable: true },
            hv: { type: Type.NUMBER, nullable: true },
            lVigueta: { type: Type.NUMBER, nullable: true },
            summary: { type: Type.STRING },
          },
          required: ['summary'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al analizar la imagen con Gemini.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/gemini/consult', async (req, res) => {
  try {
    const { question, inputs, results, bom } = req.body as {
      question?: string;
      inputs?: unknown;
      results?: unknown;
      bom?: unknown;
    };
    if (!question || typeof question !== 'string') {
      res.status(400).json({ error: 'Falta la consulta técnica.' });
      return;
    }

    const ai = createGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        `Consulta del usuario: ${question}`,
        `Entradas actuales (JSON): ${JSON.stringify(inputs ?? {})}`,
        `Resultados calculados (JSON): ${JSON.stringify(results ?? {})}`,
        `Resumen del plano vectorial (JSON): ${JSON.stringify(bom ?? {})}`,
      ].join('\n\n'),
      config: {
        systemInstruction:
          'Eres un ingeniero civil estructural senior especialista en formaletería y cimbra (ACI 347 / NSR-10). ' +
          'Responde en español, con rigor numérico, unidades claras (kgf/m², kN/m, kN·m, m, m²) y recomendaciones prácticas de obra. ' +
          'Sé claro, directo y estructurado.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.HIGH,
        },
      },
    });

    res.json({ answer: response.text ?? '' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al consultar con Gemini.';
    res.status(500).json({ error: message });
  }
});

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
