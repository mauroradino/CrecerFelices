import { NextResponse } from "next/server";
import { guardarConseguidas, leerCajas } from "@/lib/cajas";

export const dynamic = "force-dynamic";

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function GET() {
  try {
    return NextResponse.json(await leerCajas());
  } catch (e) {
    return NextResponse.json({ error: mensaje(e) }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { id, conseguidas } = await req.json();
    if (!Number.isInteger(id) || id < 0 || typeof conseguidas !== "number") {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }
    return NextResponse.json(await guardarConseguidas(id, conseguidas));
  } catch (e) {
    return NextResponse.json({ error: mensaje(e) }, { status: 500 });
  }
}
