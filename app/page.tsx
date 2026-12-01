import Dashboard from "@/components/Dashboard";
import { leerCajas, type Resumen } from "@/lib/cajas";

export const dynamic = "force-dynamic";

export default async function Home() {
  let resumen: Resumen | null = null;
  let error: string | null = null;
  try {
    resumen = await leerCajas();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  if (!resumen) {
    return (
      <main style={{ maxWidth: 560, margin: "15vh auto", padding: 24, textAlign: "center" }}>
        <h1 style={{ fontSize: 28 }}>
          No pudimos leer la <span className="rosa">planilla</span>
        </h1>
        <p style={{ color: "#7a6671", lineHeight: 1.5 }}>{error}</p>
      </main>
    );
  }
  return <Dashboard inicial={resumen} />;
}
