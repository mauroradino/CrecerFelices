# Cajas navideñas · Proyecto Crecer Felices

Tablero para ver cuántas cajas navideñas faltan conseguir en cada grupo, con barras de
progreso. Los datos se guardan en un archivo: **`data/cajas.json`**. Cada vez que tocás `+` o
`−` se actualiza ese archivo y queda guardado, aunque cierres la página o apagues el servidor.

## Correr

```
npm install
npm run dev
```

Abrí <http://localhost:3000>.

## El archivo de datos

`data/cajas.json` tiene un grupo por línea:

```json
{ "grupo": "Rinconcito", "familias": 55, "conseguidas": 20 }
```

- `familias`: cuántas cajas hacen falta en ese grupo.
- `conseguidas`: cuántas ya se consiguieron (es lo que cambia la app con los botones).
- Las cajas que faltan y el porcentaje se calculan solos.

Podés editarlo a mano (con la app cerrada o recargando la página después): cambiar la cantidad
de familias, renombrar un grupo o agregar uno nuevo copiando una línea. Si lo borrás, la app lo
vuelve a crear con los 10 grupos iniciales y todo en cero.

## Notas

- **Copia de seguridad:** copiá `data/cajas.json` de vez en cuando; es lo único que tiene tus
  números.
- Funciona en tu computadora (o cualquier servidor donde la carpeta se pueda escribir). En
  hostings como Vercel el disco no se conserva, así que ahí no serviría.
- Si usás la app desde varios dispositivos a la vez, se guarda en la computadora donde corre
  el servidor.
