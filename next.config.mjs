/** @type {import('next').NextConfig} */
const nextConfig = {
  // Asegura que data/cajas.json viaje con el despliegue en Vercel
  outputFileTracingIncludes: {
    "/": ["./data/**/*"],
    "/api/cajas": ["./data/**/*"],
  },
};

export default nextConfig;
