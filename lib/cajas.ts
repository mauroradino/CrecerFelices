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
// Lectura / escritura del archivo
// ---------------------------------------------------------------------------

async function escribir(datos: Guardado) {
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
      await escribir(INICIAL);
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

export async function leerCajas(): Promise<Resumen> {
  return armarResumen(await leerArchivo());
}

// Las escrituras se hacen de a una, para que dos clics seguidos no se pisen
let cola: Promise<unknown> = Promise.resolve();

/** Guarda las cajas conseguidas de un grupo y devuelve el resumen actualizado. */
export function guardarConseguidas(id: number, conseguidas: number): Promise<Resumen> {
  const tarea = cola.then(async () => {
    const datos = await leerArchivo();
    if (!datos.grupos[id]) throw new Error("Ese grupo no existe.");
    datos.grupos[id].conseguidas = entero(conseguidas);
    await escribir(datos);
    return armarResumen(datos);
  });
  cola = tarea.catch(() => {});
  return tarea;
}
