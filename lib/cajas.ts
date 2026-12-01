import { promises as fs } from "node:fs";
import path from "node:path";

export type Grupo = {
  id: number;
  grupo: string;
  familias: number;
  conseguidas: number;
  faltan: number;
  progreso: number; // 0..1
};

export type Resumen = {
  grupos: Grupo[];
  totalFamilias: number;
  totalConseguidas: number;
  totalFaltan: number;
  progreso: number;
};

type Guardado = {
  grupos: { grupo: string; familias: number; conseguidas: number }[];
};

export const ARCHIVO = path.join(process.cwd(), "data", "cajas.json");

// Se usa solo si data/cajas.json no existe (por ejemplo si lo borrás)
const INICIAL: Guardado = {
  grupos: [
    ["Gotitas de Miel", 16],
    ["Mi Angelito", 10],
    ["Picardías", 21],
    ["Mi Solcito", 18],
    ["Renacer", 13],
    ["Multicolores (tarde)", 20],
    ["Mundo Explorador", 21],
    ["Multicolores (mañana)", 19],
    ["Peques Favorita", 30],
    ["Rinconcito", 55],
  ].map(([grupo, familias]) => ({
    grupo: grupo as string,
    familias: familias as number,
    conseguidas: 0,
  })),
};

// ---------------------------------------------------------------------------
// Dónde se guardan las cajas conseguidas
//
//  - En tu computadora: en el archivo data/cajas.json.
//  - Publicada en Vercel (el disco es de solo lectura): en una base Redis
//    (Upstash). Se activa sola cuando están las variables de entorno que
//    Vercel agrega al conectar la base. data/cajas.json queda como la lista
//    de grupos y familias.
// ---------------------------------------------------------------------------

const REDIS_KEY = "cajas-navidenas:conseguidas";

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

async function redis(comando: (string | number)[]): Promise<unknown> {
  const cfg = redisConfig();
  if (!cfg) throw new Error("Redis no está configurado.");
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(comando),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { result?: unknown; error?: string };
  if (!res.ok || json.error) {
    throw new Error(`No se pudo usar la base de datos: ${json.error ?? res.status}`);
  }
  return json.result;
}

const SIN_BASE_EN_VERCEL =
  "Para que los cambios se guarden en Vercel falta conectar una base de datos. En tu proyecto de Vercel: Storage → Create Database → Upstash Redis → Connect Project, y después volvé a desplegar.";

// ---------------------------------------------------------------------------
// Archivo data/cajas.json
// ---------------------------------------------------------------------------

async function escribirArchivo(datos: Guardado) {
  await fs.mkdir(path.dirname(ARCHIVO), { recursive: true });
  const texto = JSON.stringify(datos, null, 2) + "\n";
  const tmp = `${ARCHIVO}.tmp`;
  try {
    // Se escribe a un temporal y se renombra, así el archivo nunca queda a medias
    await fs.writeFile(tmp, texto, "utf-8");
    await fs.rename(tmp, ARCHIVO);
  } catch {
    await fs.writeFile(ARCHIVO, texto, "utf-8");
    await fs.rm(tmp, { force: true });
  }
}

async function leerArchivo(): Promise<Guardado> {
  let texto: string;
  try {
    texto = await fs.readFile(ARCHIVO, "utf-8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") {
      // Si el disco no se puede escribir (Vercel), se usan los grupos iniciales en memoria
      await escribirArchivo(INICIAL).catch(() => {});
      return INICIAL;
    }
    throw e;
  }

  try {
    const datos = JSON.parse(texto) as Guardado;
    if (!Array.isArray(datos.grupos)) throw new Error("falta «grupos»");
    return datos;
  } catch (e) {
    throw new Error(
      `El archivo data/cajas.json no tiene un formato válido (${e instanceof Error ? e.message : e}). Corregilo o borralo para que se vuelva a crear.`,
    );
  }
}

// ---------------------------------------------------------------------------
// Cálculo del resumen
// ---------------------------------------------------------------------------

const entero = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
};

export function armarResumen(datos: Guardado): Resumen {
  const grupos: Grupo[] = datos.grupos.map((g, id) => {
    const familias = entero(g.familias);
    const conseguidas = entero(g.conseguidas);
    return {
      id,
      grupo: String(g.grupo ?? "").trim(),
      familias,
      conseguidas,
      faltan: Math.max(familias - conseguidas, 0),
      progreso: familias === 0 ? 0 : Math.min(conseguidas / familias, 1),
    };
  });

  const totalFamilias = grupos.reduce((a, g) => a + g.familias, 0);
  const totalConseguidas = grupos.reduce((a, g) => a + g.conseguidas, 0);
  const totalFaltan = grupos.reduce((a, g) => a + g.faltan, 0);
  return {
    grupos,
    totalFamilias,
    totalConseguidas,
    totalFaltan,
    progreso: totalFamilias === 0 ? 0 : Math.min(totalConseguidas / totalFamilias, 1),
  };
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

/** Lee los grupos y, si hay base Redis, pisa «conseguidas» con lo guardado ahí. */
async function leerDatos(): Promise<Guardado> {
  const datos = await leerArchivo();
  if (!redisConfig()) return datos;

  const plano = (await redis(["HGETALL", REDIS_KEY])) as string[] | null;
  const guardadas = new Map<string, number>();
  for (let i = 0; plano && i + 1 < plano.length; i += 2) {
    guardadas.set(plano[i], entero(plano[i + 1]));
  }
  return {
    grupos: datos.grupos.map((g) => ({
      ...g,
      conseguidas: guardadas.get(g.grupo) ?? g.conseguidas,
    })),
  };
}

export async function leerCajas(): Promise<Resumen> {
  return armarResumen(await leerDatos());
}

// En el archivo local las escrituras se hacen de a una, para que dos clics seguidos no se pisen
let cola: Promise<unknown> = Promise.resolve();

/** Guarda las cajas conseguidas de un grupo y devuelve el resumen actualizado. */
export function guardarConseguidas(id: number, conseguidas: number): Promise<Resumen> {
  const tarea = cola.then(async () => {
    const valor = entero(conseguidas);

    if (redisConfig()) {
      const { grupos } = await leerArchivo();
      if (!grupos[id]) throw new Error("Ese grupo no existe.");
      await redis(["HSET", REDIS_KEY, grupos[id].grupo, valor]);
      return leerCajas();
    }

    // Publicada en Vercel pero sin base de datos conectada: el disco no se puede escribir
    if (process.env.VERCEL) throw new Error(SIN_BASE_EN_VERCEL);

    const datos = await leerArchivo();
    if (!datos.grupos[id]) throw new Error("Ese grupo no existe.");
    datos.grupos[id].conseguidas = valor;
    await escribirArchivo(datos);
    return armarResumen(datos);
  });
  cola = tarea.catch(() => {});
  return tarea;
}
