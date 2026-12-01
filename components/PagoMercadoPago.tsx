"use client";

import { useState } from "react";

// Alias de Mercado Pago de Proyecto Crecer Felices
const ALIAS = "pcf.crecerfelices";

// Mercado Pago no tiene un enlace oficial que abra la transferencia con el alias ya cargado.
// Por eso el botón copia el alias y abre Mercado Pago. Si más adelante tenés un link de pago
// propio (Mercado Pago → Cobrar → Link de pago), cargalo en la variable de entorno
// NEXT_PUBLIC_MP_LINK y el botón va a abrir ese link.
const URL_MP = process.env.NEXT_PUBLIC_MP_LINK || "https://www.mercadopago.com.ar/";

async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Alternativa para navegadores que bloquean el portapapeles
    try {
      const el = document.createElement("textarea");
      el.value = texto;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

export default function PagoMercadoPago() {
  const [copiado, setCopiado] = useState<"ok" | "error" | null>(null);

  async function alCopiar() {
    const ok = await copiar(ALIAS);
    setCopiado(ok ? "ok" : "error");
    setTimeout(() => setCopiado(null), 3500);
  }

  return (
    <section className="pago" aria-label="Aportar con Mercado Pago">
      <p className="script pago-titulo">¿Querés ayudarnos a llegar?</p>
      <p className="pago-texto">
        Podés aportar por transferencia a nuestro alias de Mercado Pago:
      </p>

      <div className="pago-alias">
        <code>{ALIAS}</code>
        <button type="button" className="pago-copiar" onClick={alCopiar}>
          {copiado === "ok" ? "¡Copiado!" : "Copiar"}
        </button>
      </div>

      {/* Es un enlace: así abre Mercado Pago aun en navegadores que bloquean ventanas nuevas.
          Al tocarlo también se copia el alias para pegarlo en «Transferir». */}
      <a
        className="pago-boton"
        href={URL_MP}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          void alCopiar();
        }}
      >
        Pagar con Mercado Pago
        <span aria-hidden>→</span>
      </a>

      <p className="pago-nota" role="status" aria-live="polite">
        {copiado === "ok"
          ? `Alias copiado. En Mercado Pago elegí «Transferir» y pegalo.`
          : copiado === "error"
            ? `No pudimos copiarlo solo. Escribí el alias: ${ALIAS}`
            : "Se copia el alias y se abre Mercado Pago."}
      </p>
    </section>
  );
}
