const API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent';

const PROMPT_LIBRE = `Eres un estilista de moda experto. Analiza la prenda de la imagen y responde EXCLUSIVAMENTE con un objeto JSON válido, sin markdown ni texto adicional, con esta estructura exacta:
{
  "prenda_detectada": "nombre de la prenda",
  "color": "descripción del color",
  "estilo": "descripción del estilo",
  "ocasion": "ocasión recomendada",
  "prendas_sugeridas": [
    { "nombre": "nombre de la prenda sugerida", "motivo": "por qué combina", "color_hex": "#RRGGBB" }
  ]
}
"prendas_sugeridas" debe contener exactamente 3 elementos y "color_hex" el color dominante de cada sugerencia.`;

function construirPromptArmario(inventarioArmario: string): string {
  return `Eres un estilista de moda experto. Analiza la prenda de la imagen y crea un outfit combinándola ÚNICAMENTE con prendas que el usuario ya tiene guardadas en su armario.

ARMARIO DISPONIBLE DEL USUARIO:
${inventarioArmario}

REGLAS ESTRICTAS:
1. En "prendas_sugeridas", SOLO puedes elegir prendas que aparezcan literalmente en la lista ARMARIO DISPONIBLE DEL USUARIO.
2. Está TERMINANTEMENTE PROHIBIDO inventar o sugerir ropa, calzado o accesorios que no estén en esa lista.
3. No repitas la misma prenda que aparece en la foto subida salvo que sea un complemento distinto disponible en la lista.
4. Sugiere hasta 3 prendas del armario disponible que mejor combinen con la prenda de la imagen (si hay menos de 3 prendas compatibles en el armario, devuelve solo las que sí encajen de la lista).
5. Responde EXCLUSIVAMENTE con un objeto JSON válido, sin markdown ni texto adicional, con esta estructura exacta:
{
  "prenda_detectada": "nombre de la prenda de la foto",
  "color": "descripción del color",
  "estilo": "descripción del estilo",
  "ocasion": "ocasión recomendada",
  "prendas_sugeridas": [
    { "nombre": "nombre exacto de la prenda del armario", "motivo": "por qué combina con la prenda analizada", "color_hex": "#RRGGBB" }
  ]
}`;
}

export type Sugerencia = {
  nombre: string;
  motivo: string;
  color_hex: string;
};

export type AnalisisPrenda = {
  prenda_detectada: string;
  color: string;
  estilo: string;
  ocasion: string;
  prendas_sugeridas: Sugerencia[];
};

function extraerJson(texto: string): AnalisisPrenda {
  const limpio = texto.replace(/```json|```/g, '').trim();
  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');
  if (inicio === -1 || fin === -1) throw new Error('Respuesta sin JSON');
  return JSON.parse(limpio.slice(inicio, fin + 1)) as AnalisisPrenda;
}

function esValido(datos: unknown): datos is AnalisisPrenda {
  if (typeof datos !== 'object' || datos === null) return false;
  const d = datos as Record<string, unknown>;
  return (
    typeof d.prenda_detectada === 'string' &&
    typeof d.color === 'string' &&
    typeof d.estilo === 'string' &&
    typeof d.ocasion === 'string' &&
    Array.isArray(d.prendas_sugeridas) &&
    d.prendas_sugeridas.length > 0 &&
    d.prendas_sugeridas.every(
      (s) =>
        typeof s === 'object' &&
        s !== null &&
        typeof (s as Record<string, unknown>).nombre === 'string' &&
        typeof (s as Record<string, unknown>).motivo === 'string' &&
        typeof (s as Record<string, unknown>).color_hex === 'string',
    )
  );
}

async function llamarApiConTimeout(
  url: string,
  cuerpo: string,
  timeoutMs = 18000,
): Promise<Response> {
  const controlador = new AbortController();
  const idTemporizador = window.setTimeout(() => controlador.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: cuerpo,
      signal: controlador.signal,
    });
  } finally {
    window.clearTimeout(idTemporizador);
  }
}

export async function analizarPrenda(
  imagenBase64: string,
  mimeType: string,
  inventarioArmario?: string,
): Promise<AnalisisPrenda> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!apiKey) {
    throw new Error('Falta configurar la clave de Google Gemini.');
  }

  const promptFinal =
    inventarioArmario && inventarioArmario.trim().length > 0
      ? construirPromptArmario(inventarioArmario)
      : PROMPT_LIBRE;

  const cuerpo = JSON.stringify({
    contents: [
      {
        parts: [
          { text: promptFinal },
          { inline_data: { mime_type: mimeType, data: imagenBase64 } },
        ],
      },
    ],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.5 },
  });

  const url = `${API_URL}?key=${apiKey}`;
  const maxIntentos = 1;
  let ultimaRespuesta: Response | null = null;
  let ultimoErrorRed: unknown = null;

  for (let intento = 1; intento <= maxIntentos; intento++) {
    try {
      const respuesta = await llamarApiConTimeout(url, cuerpo, 18000);
      ultimaRespuesta = respuesta;

      if (respuesta.ok) {
        const datos = await respuesta.json();
        const texto: string | undefined = datos?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!texto) {
          throw new Error('Gemini no devolvió análisis. Prueba con otra foto.');
        }

        const analisis = extraerJson(texto);
        if (!esValido(analisis)) {
          throw new Error('El análisis recibido no tiene el formato esperado.');
        }
        return analisis;
      }

      if ((respuesta.status === 503 || respuesta.status === 429) && intento < maxIntentos) {
        await new Promise((r) => window.setTimeout(r, intento * 1500));
        continue;
      }

      break;
    } catch (err) {
      ultimoErrorRed = err;
      if (intento < maxIntentos) {
        await new Promise((r) => window.setTimeout(r, intento * 1500));
        continue;
      }
    }
  }

  if (ultimaRespuesta && !ultimaRespuesta.ok) {
    let detalle = 'Inténtalo de nuevo en unos segundos.';
    try {
      const error = await ultimaRespuesta.json();
      const mensaje = error?.error?.message;
      if (typeof mensaje === 'string' && mensaje.length > 0) detalle = mensaje;
    } catch {
      // mantiene mensaje genérico
    }
    throw new Error(`Error de Gemini (${ultimaRespuesta.status}): ${detalle}`);
  }

  if (ultimoErrorRed instanceof DOMException && ultimoErrorRed.name === 'AbortError') {
    throw new Error('La petición tardó demasiado en responder. Inténtalo de nuevo.');
  }

  throw new Error(
    ultimoErrorRed instanceof Error
      ? ultimoErrorRed.message
      : 'No se pudo completar el análisis. Inténtalo de nuevo.',
  );
}