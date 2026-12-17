/**
 * Lee una ficha pegada (JSON o texto "Campo: valor", como la devuelven Gemini
 * o ChatGPT) y la deja como pares etiqueta → valor normalizados, listos para
 * repartir en los campos del formulario.
 */

/** Minúsculas, sin acentos, sin asteriscos ni signos sueltos. */
export function normalizarEtiqueta(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[_*#"“”]/g, ' ')
    .replace(/[^a-z0-9ñ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Valor como texto: listas unidas con coma, números tal cual. */
function aTexto(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) {
    const partes = v.map(aTexto).filter((x): x is string => !!x);
    return partes.length ? partes.join(', ') : null;
  }
  if (typeof v === 'string') return v.trim() || null;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return null;
}

/** Aplana objetos anidados ({ "Ficha técnica": { ... } }) en un solo nivel. */
function aplanar(obj: Record<string, unknown>, out: Map<string, string>): void {
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      aplanar(v as Record<string, unknown>, out);
      continue;
    }
    const t = aTexto(v);
    const clave = normalizarEtiqueta(k);
    if (t && clave) out.set(clave, t);
  }
}

function leerJson(texto: string): Map<string, string> | null {
  // Gemini suele envolverlo en ```json ... ```: se toma del primer { al último }.
  const i = texto.indexOf('{');
  const j = texto.lastIndexOf('}');
  if (i < 0 || j <= i) return null;
  try {
    const data: unknown = JSON.parse(texto.slice(i, j + 1));
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const out = new Map<string, string>();
    aplanar(data as Record<string, unknown>, out);
    return out;
  } catch {
    return null;
  }
}

const LINEA = /^\s*(?:[-*•·]\s*)?\**([^:\n]{1,60}?)\**\s*:\s*(.*)$/;

function leerLineas(texto: string): Map<string, string> {
  const out = new Map<string, string>();
  const lineas = texto.split(/\r?\n/);
  for (let i = 0; i < lineas.length; i++) {
    const m = LINEA.exec(lineas[i]);
    if (!m) continue;
    const clave = normalizarEtiqueta(m[1]);
    let valor = m[2].replace(/^\**\s*|\s*\**$/g, '').trim();
    // "Descripción para la web:" con el texto en la línea de abajo.
    if (!valor) {
      for (let k = i + 1; k < lineas.length; k++) {
        const sig = lineas[k].trim();
        if (!sig) continue;
        if (!LINEA.exec(sig)) {
          valor = sig;
          i = k;
        }
        break;
      }
    }
    if (clave && valor) out.set(clave, valor);
  }
  return out;
}

/** Pares etiqueta normalizada → valor. Vacío si no se reconoce nada. */
export function leerFichaPegada(texto: string): Map<string, string> {
  return leerJson(texto) ?? leerLineas(texto);
}

/** "Hombre", "Masculino", "Men"… → valor del selector de género. */
export function generoDe(v: string): 'Femenino' | 'Masculino' | 'Unisex' | null {
  const n = normalizarEtiqueta(v);
  if (/unisex|compartid/.test(n)) return 'Unisex';
  if (/mujer|femenin|dama|women|female/.test(n)) return 'Femenino';
  if (/hombre|masculin|caballero|\bmen\b|male/.test(n)) return 'Masculino';
  return null;
}

/** Quita el punto final que suelen poner las IA ("105 ml." → "105 ml"). */
export function sinPuntoFinal(v: string): string {
  return v.replace(/\.\s*$/, '').trim();
}

const RE_CONCENTRACION =
  /\b(eau\s+de\s+parfum|eau\s+de\s+toilette|eau\s+de\s+cologne|extrait\s+de\s+parfum|extract\s+de\s+parfum|parfum|edp|edt|edc)\b/i;

const CONCENTRACION_LABEL: Record<string, string> = {
  'eau de parfum': 'Eau de Parfum',
  edp: 'Eau de Parfum',
  'eau de toilette': 'Eau de Toilette',
  edt: 'Eau de Toilette',
  'eau de cologne': 'Eau de Cologne',
  edc: 'Eau de Cologne',
  'extrait de parfum': 'Extrait de Parfum',
  'extract de parfum': 'Extrait de Parfum',
  parfum: 'Parfum',
};

/**
 * Separa la concentración del nombre de un perfume:
 * "Light Blue Eau De Toilette" → { nombre: "Light Blue", concentracion: "Eau de Toilette" }.
 * La concentración va en su campo de la ficha, nunca en el nombre.
 */
export function separarConcentracion(nombre: string): { nombre: string; concentracion: string | null } {
  const m = RE_CONCENTRACION.exec(nombre);
  if (!m) return { nombre: nombre.trim(), concentracion: null };
  const limpio = nombre
    .replace(new RegExp(`\\s*[-–—(]?\\s*${RE_CONCENTRACION.source}\\s*\\)?`, 'gi'), ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s\-–—,]+$/g, '')
    .trim();
  // Si el nombre era solo la concentración, no se toca.
  if (!limpio) return { nombre: nombre.trim(), concentracion: null };
  return { nombre: limpio, concentracion: CONCENTRACION_LABEL[m[1].toLowerCase().replace(/\s+/g, ' ')] ?? null };
}

/** Nombre sin la concentración ("Club de Nuit Iconic Eau de Parfum" → "Club de Nuit Iconic"). */
export function nombreSinConcentracion(nombre: string): string {
  return separarConcentracion(nombre).nombre;
}

/**
 * Separa el género del nombre: "Yara Candy (femenino)" → { nombre: "Yara Candy", genero: "Femenino" }.
 * "Femme", "Pour Homme" o "For Men" no se tocan: son parte del nombre comercial.
 */
export function separarGenero(nombre: string): { nombre: string; genero: 'Femenino' | 'Masculino' | 'Unisex' | null } {
  const re = /\s*\(?\s*\b(femenino|femenina|masculino|masculina|unisex)\b\s*\)?\s*/gi;
  const m = /\b(femenin|masculin|unisex)/i.exec(nombre);
  if (!m) return { nombre: nombre.trim(), genero: null };
  const limpio = nombre.replace(re, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!limpio) return { nombre: nombre.trim(), genero: null };
  const g = m[1].toLowerCase();
  return { nombre: limpio, genero: g === 'femenin' ? 'Femenino' : g === 'masculin' ? 'Masculino' : 'Unisex' };
}

/**
 * Lee la respuesta de Gemini para varios productos: un array de objetos
 * (o un objeto que tenga un array adentro). Cada elemento queda como pares
 * etiqueta normalizada → valor. Null si no hay un JSON válido.
 */
export function leerLote(texto: string): Map<string, string>[] | null {
  const i = texto.indexOf('[');
  const j = texto.lastIndexOf(']');
  const candidatos: string[] = [];
  if (i >= 0 && j > i) candidatos.push(texto.slice(i, j + 1));
  const a = texto.indexOf('{');
  const b = texto.lastIndexOf('}');
  if (a >= 0 && b > a) candidatos.push(texto.slice(a, b + 1));
  for (const c of candidatos) {
    let data: unknown;
    try {
      data = JSON.parse(c);
    } catch {
      continue;
    }
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      data = Object.values(data).find(Array.isArray) ?? null;
    }
    if (!Array.isArray(data)) continue;
    return data
      .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
      .map((x) => {
        const m = new Map<string, string>();
        aplanar(x, m);
        return m;
      });
  }
  return null;
}
