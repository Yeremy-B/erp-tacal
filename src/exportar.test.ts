import { describe, expect, it } from 'vitest';
import { crearExcel, crearPdf, hojaExcel } from './exportar';
import { estadoCaso, estadoEjemplo } from './estado';
import { paqueteCompleto, reporteBalance, reporteF29 } from './reportes';

describe('exportación', () => {
  it('arma el paquete completo con 11 reportes, también con el caso en blanco', () => {
    expect(paqueteCompleto(estadoEjemplo())).toHaveLength(11);
    expect(paqueteCompleto(estadoCaso())).toHaveLength(11);
  });

  it('genera un PDF con una página por reporte', () => {
    const e = estadoEjemplo();
    const doc = crearPdf(paqueteCompleto(e), e.empresa);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(11);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(5000);
  });

  it('genera un Excel válido (archivo zip) con una hoja por reporte', async () => {
    const e = estadoEjemplo();
    const blob = await crearExcel(paqueteCompleto(e), e.empresa);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]); // "PK"
    expect(blob.size).toBeGreaterThan(3000);
  });

  it('la hoja de Excel lleva montos como números y nombres de hoja válidos', () => {
    const e = estadoEjemplo();
    const h = hojaExcel(reporteBalance(e), e.empresa);
    expect(h.sheet).toBe('Balance 8 columnas');
    const fila = h.data.find((f) => f[1]?.value === 'Banco');
    expect(fila?.[2]).toMatchObject({ value: 13_970_000, type: Number });
    const f29 = hojaExcel(reporteF29(e), e.empresa);
    expect(f29.data.some((f) => f[0]?.value === 'Total a pagar (IVA + PPM)' && f[1]?.value === 277_200)).toBe(true);
  });
});
