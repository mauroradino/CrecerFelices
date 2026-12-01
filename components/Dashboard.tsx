"use client";

import { useState } from "react";
import type { Resumen } from "@/lib/cajas";
import PagoMercadoPago from "./PagoMercadoPago";

type Orden = "excel" | "faltan";

const pct = (n: number) => Math.round(n * 100);

function Barra({ valor, grande = false }: { valor: number; grande?: boolean }) {
  const completo = valor >= 1;
  return (
    <div
      className={`barra ${grande ? "barra-grande" : ""}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct(valor)}
    >
      <div
        className={`barra-relleno ${completo ? "completo" : ""}`}
        style={{ width: `${Math.max(pct(valor), valor > 0 ? 3 : 0)}%` }}
      />
    </div>
  );
}

export default function Dashboard({ inicial }: { inicial: Resumen }) {
  const [datos, setDatos] = useState<Resumen>(inicial);
  const [orden, setOrden] = useState<Orden>("excel");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function cambiar(id: number, nuevo: number) {
    const g = datos.grupos.find((x) => x.id === id);
    if (!g) return;
    const valor = Math.max(0, nuevo);
    if (valor === g.conseguidas) return;

    // Actualización inmediata en pantalla; después se confirma con el Excel
    const previo = datos;
    setDatos(recalcular(previo, id, valor));
    setError(null);
    setGuardando(true);
    try {
      const res = await fetch("/api/cajas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, conseguidas: valor }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Error al guardar");
      setDatos(json);
    } catch (e) {
      setDatos(previo);
      setError(e instanceof Error ? e.message : "Error al guardar");
    } finally {
      setGuardando(false);
    }
  }

  const grupos =
    orden === "faltan"
      ? [...datos.grupos].sort((a, b) => b.faltan - a.faltan)
      : datos.grupos;

  const completos = datos.grupos.filter((g) => g.faltan === 0 && g.familias > 0).length;

  return (
    <main className="pagina">
      <div className="fondo" aria-hidden>
        <div className="mancha mancha-amarilla" />
        <div className="mancha mancha-rosa" />
        <div className="mancha mancha-centro" />
      </div>

      <div className="contenido">
      <header className="cabecera">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Proyecto Crecer Felices" className="logo" />
        <p className="script">Proyecto Crecer Felices</p>
        <h1>
          Cajas <span className="rosa">navideñas</span> 🎄
        </h1>
      </header>

      <section className="resumen" aria-label="Resumen general">
        <div className="resumen-top">
          <div>
            <p className="etiqueta">Nos faltan conseguir</p>
            <p className="numero-grande">
              {datos.totalFaltan}
              <span className="unidad"> cajas</span>
            </p>
          </div>
          <div className="resumen-pct">
            <span className="resaltado">{pct(datos.progreso)}%</span>
          </div>
        </div>
        <Barra valor={datos.progreso} grande />
        <p className="resumen-detalle">
          <b>{datos.totalConseguidas}</b> conseguidas de <b>{datos.totalFamilias}</b> familias ·{" "}
          <b>{completos}</b> de {datos.grupos.length} grupos completos ⭐️
        </p>
      </section>

      <PagoMercadoPago />

      <div className="barra-acciones">
        <h2>
          Por <span className="script-inline">grupo</span>
        </h2>
        <div className="toggle" role="group" aria-label="Ordenar">
          <button className={orden === "excel" ? "activo" : ""} onClick={() => setOrden("excel")}>
            Orden original
          </button>
          <button className={orden === "faltan" ? "activo" : ""} onClick={() => setOrden("faltan")}>
            Más faltan primero
          </button>
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <section className="grilla">
        {grupos.map((g) => {
          const completo = g.faltan === 0 && g.familias > 0;
          return (
            <article key={g.id} className={`tarjeta ${completo ? "tarjeta-completa" : ""}`}>
              <div className="tarjeta-top">
                <h3>{g.grupo}</h3>
                <span className="familias">{g.familias} familias</span>
              </div>

              <p className="faltan">
                {completo ? (
                  <span className="listo">¡Completo! 🎁</span>
                ) : (
                  <>
                    <span className="faltan-num">{g.faltan}</span>
                    <span className="faltan-txt">
                      {g.faltan === 1 ? "caja falta" : "cajas faltan"}
                    </span>
                  </>
                )}
              </p>

              <Barra valor={g.progreso} />

              <div className="tarjeta-pie">
                <span className="conseguidas">
                  {g.conseguidas} / {g.familias} · {pct(g.progreso)}%
                </span>
                <div className="contador">
                  <button
                    onClick={() => cambiar(g.id, g.conseguidas - 1)}
                    disabled={g.conseguidas <= 0}
                    aria-label={`Restar una caja a ${g.grupo}`}
                  >
                    −
                  </button>
                  <button
                    className="mas"
                    onClick={() => cambiar(g.id, g.conseguidas + 1)}
                    aria-label={`Sumar una caja a ${g.grupo}`}
                  >
                    +
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <footer className="pie">
        <p className="script">¡Gracias por sumar!</p>
        <p className="nota">
          {guardando ? "Guardando…" : "Cada cambio se guarda automáticamente"}
        </p>
      </footer>
      </div>
    </main>
  );
}

function recalcular(r: Resumen, id: number, conseguidas: number): Resumen {
  const grupos = r.grupos.map((g) =>
    g.id === id
      ? {
          ...g,
          conseguidas,
          faltan: Math.max(g.familias - conseguidas, 0),
          progreso: g.familias === 0 ? 0 : Math.min(conseguidas / g.familias, 1),
        }
      : g,
  );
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
