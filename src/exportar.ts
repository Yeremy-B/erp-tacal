// Exportación de reportes a PDF (jsPDF) y Excel (.xlsx), todo en el navegador.
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import writeXlsxFile from 'write-excel-file/browser';
import type { Empresa } from './contabilidad/tipos';
import { numero } from './contabilidad/formato';
import { descargar } from './utilidades';

export type Celda = string | number | null;

export interface Columna {
  titulo: string;
  tipo: 'texto' | 'monto';
  ancho?: number;
}

/** Un reporte tabular que se ve en pantalla y se exporta igual a PDF y Excel. */
export interface Reporte {
  titulo: string;
  nombreHoja: string;
  subtitulo?: string;
  columnas: Columna[];
  filas: Celda[][];
  totales?: Celda[];
  notas?: string[];
}

export const LEYENDA = 'Documento de práctica, sin validez tributaria. Empresa y datos ficticios.';
const AZUL: [number, number, number] = [0, 32, 96];
const NARANJA: [number, number, number] = [227, 108, 10];

function textoCelda(c: Celda, col: Columna | undefined): string {
  if (c === null || c === undefined) return '';
  if (typeof c === 'number' && col?.tipo === 'monto') return numero(c);
  return String(c);
}

function hoy(): string {
  return new Date().toLocaleDateString('es-CL');
}

function nombreSeguro(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

export function crearPdf(reportes: Reporte[], empresa: Empresa): jsPDF {
  const ancho = reportes.some((r) => r.columnas.length > 6);
  const doc = new jsPDF({ orientation: ancho ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const anchoPagina = doc.internal.pageSize.getWidth();
  reportes.forEach((r, i) => {
    if (i > 0) doc.addPage();
    doc.setFillColor(...AZUL);
    doc.rect(0, 0, anchoPagina, 22, 'F');
    doc.setFillColor(...NARANJA);
    doc.rect(0, 22, anchoPagina, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(empresa.razonSocial, 12, 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`RUT ${empresa.rut}${empresa.alumno ? `  ·  Alumno: ${empresa.alumno}` : ''}`, 12, 16);
    doc.setTextColor(...AZUL);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(r.titulo, 12, 32);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    let y = 37;
    if (r.subtitulo) {
      doc.text(r.subtitulo, 12, y);
      y += 5;
    }
    doc.setTextColor(...NARANJA);
    doc.text(`${LEYENDA} Generado el ${hoy()}.`, 12, y);
    y += 4;
    const alinear: Record<number, { halign: 'right' }> = {};
    r.columnas.forEach((c, k) => {
      if (c.tipo === 'monto') alinear[k] = { halign: 'right' };
    });
    autoTable(doc, {
      startY: y,
      head: [r.columnas.map((c) => c.titulo)],
      body: r.filas.map((f) => f.map((c, k) => textoCelda(c, r.columnas[k]))),
      foot: r.totales ? [r.totales.map((c, k) => textoCelda(c, r.columnas[k]))] : undefined,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.6 },
      headStyles: { fillColor: AZUL, textColor: 255 },
      footStyles: { fillColor: [253, 236, 220], textColor: AZUL, fontStyle: 'bold' },
      columnStyles: alinear,
      showFoot: 'lastPage',
      margin: { left: 12, right: 12, bottom: 14 },
    });
    if (r.notas?.length) {
      const fin = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y;
      doc.setFontSize(8);
      doc.setTextColor(60, 60, 60);
      const texto = doc.splitTextToSize(r.notas.join('\n'), anchoPagina - 24);
      doc.text(texto, 12, fin + 6);
    }
  });
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    const altoPagina = doc.internal.pageSize.getHeight();
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text(`${empresa.razonSocial} · ${LEYENDA}`, 12, altoPagina - 6);
    doc.text(`Página ${p} de ${paginas}`, anchoPagina - 12, altoPagina - 6, { align: 'right' });
  }
  return doc;
}

export function exportarPdf(reportes: Reporte[], empresa: Empresa, nombre: string) {
  const doc = crearPdf(reportes, empresa);
  descargar(doc.output('blob'), `${nombreSeguro(nombre)}.pdf`);
}

type CeldaExcel = { value: string | number; type?: NumberConstructor | StringConstructor; fontWeight?: 'bold'; color?: string; backgroundColor?: string; format?: string } | null;

export function hojaExcel(r: Reporte, empresa: Empresa) {
  const fila = (texto: string, extra: Partial<NonNullable<CeldaExcel>> = {}): CeldaExcel[] => [{ value: texto, type: String, ...extra }];
  const data: CeldaExcel[][] = [
    fila(r.titulo, { fontWeight: 'bold', color: '#002060' }),
    fila(`${empresa.razonSocial} · RUT ${empresa.rut}${empresa.alumno ? ` · Alumno: ${empresa.alumno}` : ''}`),
  ];
  if (r.subtitulo) data.push(fila(r.subtitulo));
  data.push(fila(LEYENDA, { color: '#E36C0A' }));
  data.push([]);
  data.push(r.columnas.map((c) => ({ value: c.titulo, type: String, fontWeight: 'bold', color: '#FFFFFF', backgroundColor: '#002060' })));
  const celda = (c: Celda, col: Columna | undefined, negrita = false): CeldaExcel => {
    if (c === null || c === '') return null;
    if (typeof c === 'number') return { value: c, type: Number, format: col?.tipo === 'monto' ? '#,##0' : undefined, fontWeight: negrita ? 'bold' : undefined };
    return { value: c, type: String, fontWeight: negrita ? 'bold' : undefined };
  };
  for (const f of r.filas) data.push(f.map((c, k) => celda(c, r.columnas[k])));
  if (r.totales) data.push(r.totales.map((c, k) => celda(c, r.columnas[k], true)));
  if (r.notas?.length) {
    data.push([]);
    for (const n of r.notas) data.push(fila(n));
  }
  return {
    sheet: r.nombreHoja.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31),
    data,
    columns: r.columnas.map((c) => ({ width: c.ancho ?? (c.tipo === 'monto' ? 15 : 28) })),
  };
}

export async function crearExcel(reportes: Reporte[], empresa: Empresa): Promise<Blob> {
  const hojas = reportes.map((r) => hojaExcel(r, empresa));
  // write-excel-file acepta celdas null para dejar vacíos.
  return writeXlsxFile(hojas as never).toBlob();
}

export async function exportarExcel(reportes: Reporte[], empresa: Empresa, nombre: string) {
  descargar(await crearExcel(reportes, empresa), `${nombreSeguro(nombre)}.xlsx`);
}
