# ERP Contable de Práctica (TACAL)

Aplicación web para practicar contabilidad chilena con un ERP simple. Usa la empresa ficticia **Comercializadora Andina Gourmet SpA** y la estética TACAL (azul `#002060`, naranja `#E36C0A`).

Es un **documento de práctica**: no tiene validez tributaria y no envía nada al SII ni a ningún banco.

## Qué incluye

- **Caso práctico** de noviembre 2026 con 10 movimientos que se corrige solo: el ERP dice qué movimiento está bien y da pistas cuando algo no cuadra. Botón **Empezar de nuevo** y **Ver el caso resuelto**.
- **Libro Diario** con partida doble validada (el Debe y el Haber deben sumar lo mismo).
- **Libro Mayor** y **cuentas T**.
- **Balance de 8 columnas** y **Estado de Resultados**.
- **Formulario 29** (IVA 19 % y PPM) con cuadratura contra el registro de compras y ventas.
- **Ventas y compras**: facturas, boletas, facturas exentas y notas de crédito, con validación de RUT.
- **Tesorería**: saldos de caja y banco, ingresos y gastos rápidos.
- **Conciliación bancaria** contra la cartola del banco.
- **Plan de cuentas** editable y datos de la empresa.
- **Exportar a PDF y Excel** cada informe, o todo junto.
- Etiquetas que distinguen **Dato** (del enunciado), **Cálculo** (hecho por el ERP), **Supuesto** (por ejemplo la tasa de PPM de 1 %) y **N/D** (sin datos, que no es lo mismo que $0).

Todo se guarda en el navegador de cada alumno (localStorage). No hay servidor ni base de datos. Para entregar, el alumno usa **Descargar mi trabajo** (archivo JSON) y el profesor lo abre con **Abrir un trabajo**.

## Cómo usarlo en tu computador

Necesitas Node.js 20 o más nuevo.

```bash
npm install
npm run dev
```

Abre la dirección que aparece (por ejemplo http://localhost:5173).

Otros comandos:

```bash
npm test          # pruebas automáticas
npm run build     # versión final en la carpeta dist
npm run preview   # ver la versión final
```

## Publicarlo en GitHub Pages (opcional)

1. Ejecuta `npm run build`.
2. Sube el contenido de la carpeta `dist` a una rama `gh-pages`, o usa una acción de GitHub para Pages con Vite.
3. En el repositorio: **Settings → Pages**, elige la rama `gh-pages`.

La app usa rutas relativas (`base: './'`), así que funciona en cualquier carpeta.

## Cómo está hecho

- React + TypeScript + Vite.
- `src/contabilidad/`: el motor contable (validación de asientos, mayor, balance, resultados, F29, conciliación), el caso práctico y el corrector.
- `src/vistas/`: una pantalla por módulo.
- `src/exportar.ts`: PDF (jsPDF) y Excel (write-excel-file).
- El Libro Diario es la única fuente: todos los informes se recalculan desde los asientos.
