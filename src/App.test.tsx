import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { CLAVE_GUARDADO, estadoEjemplo } from './estado';

function abrir(hash = '') {
  window.location.hash = hash;
  return render(<App />);
}

describe('la aplicación', () => {
  it('parte en el resumen gerencial con el caso en blanco y N/D', () => {
    abrir();
    expect(screen.getByRole('heading', { name: 'Resumen gerencial' })).toBeTruthy();
    expect(screen.getByText(/0 de 10 movimientos correctos/)).toBeTruthy();
    expect(screen.getAllByText('N/D').length).toBeGreaterThan(3);
  });

  it('registra el movimiento 1 desde el caso y el corrector lo marca correcto', async () => {
    const u = userEvent.setup();
    abrir('#caso');
    const mov1 = screen.getByRole('article', { name: 'Movimiento 1' });
    await u.click(within(mov1).getByRole('button', { name: 'Registrar' }));
    expect(screen.getByRole('heading', { name: 'Libro Diario' })).toBeTruthy();
    const form = screen.getByRole('form', { name: 'Nuevo asiento' });
    expect((within(form).getByLabelText('Glosa') as HTMLInputElement).value).toBe('Aporte inicial de los socios');
    // 5 líneas: Banco, Caja, Mercaderías, Muebles y Capital.
    await u.click(within(form).getByRole('button', { name: '+ Agregar línea' }));
    await u.click(within(form).getByRole('button', { name: '+ Agregar línea' }));
    await u.click(within(form).getByRole('button', { name: '+ Agregar línea' }));
    const datos: [string, number, number][] = [
      ['1.1.02', 10_000_000, 0],
      ['1.1.01', 500_000, 0],
      ['1.1.04', 3_000_000, 0],
      ['1.2.01', 1_500_000, 0],
      ['3.1.01', 0, 15_000_000],
    ];
    for (const [i, [cuenta, debe, haber]] of datos.entries()) {
      await u.selectOptions(within(form).getByLabelText(`Cuenta de la línea ${i + 1}`), cuenta);
      if (debe) await u.type(within(form).getByLabelText(`Debe de la línea ${i + 1}`), String(debe));
      if (haber) await u.type(within(form).getByLabelText(`Haber de la línea ${i + 1}`), String(haber));
    }
    expect(within(form).getByText('✔ Cuadra: Debe = Haber')).toBeTruthy();
    await u.click(within(form).getByRole('button', { name: 'Guardar asiento' }));
    expect(screen.getByText(/Asiento guardado/)).toBeTruthy();

    await u.click(screen.getByRole('button', { name: 'Caso práctico' }));
    expect(screen.getByText('1 de 10 correctos')).toBeTruthy();
    expect(within(screen.getByRole('article', { name: 'Movimiento 1' })).getByText('✔ Correcto')).toBeTruthy();
    // Quedó guardado en el navegador.
    expect(JSON.parse(localStorage.getItem(CLAVE_GUARDADO)!).asientos).toHaveLength(1);
  });

  it('no deja guardar un asiento que no cuadra y explica por qué', async () => {
    const u = userEvent.setup();
    abrir('#diario');
    await u.click(screen.getByRole('button', { name: '+ Nuevo asiento' }));
    const form = screen.getByRole('form', { name: 'Nuevo asiento' });
    await u.type(within(form).getByLabelText('Glosa'), 'Prueba');
    await u.selectOptions(within(form).getByLabelText('Cuenta de la línea 1'), '5.2.07');
    await u.type(within(form).getByLabelText('Debe de la línea 1'), '1000');
    await u.selectOptions(within(form).getByLabelText('Cuenta de la línea 2'), '1.1.01');
    await u.type(within(form).getByLabelText('Haber de la línea 2'), '900');
    expect(within(form).getByText(/Diferencia: 100 \(falta Haber\)/)).toBeTruthy();
    await u.click(within(form).getByRole('button', { name: 'Guardar asiento' }));
    expect(within(form).getByRole('alert').textContent).toMatch(/No cuadra/);
    expect(localStorage.getItem(CLAVE_GUARDADO) && JSON.parse(localStorage.getItem(CLAVE_GUARDADO)!).asientos).toHaveLength(0);
  });

  it('con el caso resuelto, los informes cuadran', async () => {
    localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(estadoEjemplo('Ana Pérez')));
    const u = userEvent.setup();
    abrir('#balance');
    expect(screen.getByText(/✔ Cuadra: Débitos = Créditos/)).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Estado de Resultados' }));
    expect(screen.getByText(/Utilidad del ejercicio:/).textContent).toMatch(/\$778\.000/);
    await u.click(screen.getByRole('button', { name: 'Formulario 29 (IVA)' }));
    expect(screen.getByText(/coincide con la contabilidad/)).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Conciliación bancaria' }));
    expect(screen.getByText(/La conciliación cuadra/)).toBeTruthy();
    expect(screen.getByText(/Cheque girado no cobrado/)).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Caso práctico' }));
    expect(screen.getByText('10 de 10 correctos')).toBeTruthy();
  });

  it('empezar de nuevo deja el caso en blanco', async () => {
    localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(estadoEjemplo()));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const u = userEvent.setup();
    abrir('#caso');
    await u.click(screen.getByRole('button', { name: 'Empezar de nuevo' }));
    expect(screen.getByText('0 de 10 correctos')).toBeTruthy();
    vi.restoreAllMocks();
  });

  it('registra una factura de venta con su asiento y el IVA calculado', async () => {
    const u = userEvent.setup();
    abrir('#documentos');
    await u.click(screen.getByRole('button', { name: '+ Venta' }));
    const form = screen.getByRole('form', { name: 'Documento' });
    await u.type(within(form).getByLabelText('Folio'), '200');
    await u.clear(within(form).getByLabelText('Fecha'));
    await u.type(within(form).getByLabelText('Fecha'), '2026-11-12');
    await u.type(within(form).getByLabelText('RUT'), '77120345-0');
    await u.type(within(form).getByLabelText(/razón social/), 'Restaurante El Mirador Ltda.');
    await u.type(within(form).getByLabelText('Neto'), '100000');
    expect(within(form).getByText('19.000')).toBeTruthy();
    await u.click(within(form).getByLabelText(/Crear también el asiento/));
    await u.click(within(form).getByRole('button', { name: 'Guardar documento' }));
    expect(screen.getByText(/asiento creado/)).toBeTruthy();
    const guardado = JSON.parse(localStorage.getItem(CLAVE_GUARDADO)!);
    expect(guardado.documentos[0]).toMatchObject({ rut: '77.120.345-0', neto: 100_000, iva: 19_000, total: 119_000 });
    expect(guardado.asientos[0].lineas).toEqual([
      { cuenta: '1.1.03', debe: 119_000, haber: 0 },
      { cuenta: '4.1.01', debe: 0, haber: 100_000 },
      { cuenta: '2.1.02', debe: 0, haber: 19_000 },
    ]);
  });

  it('rechaza un RUT con dígito verificador malo', async () => {
    const u = userEvent.setup();
    abrir('#documentos');
    await u.click(screen.getByRole('button', { name: '+ Compra' }));
    const form = screen.getByRole('form', { name: 'Documento' });
    await u.type(within(form).getByLabelText('Folio'), '1');
    await u.type(within(form).getByLabelText('RUT'), '77120345-1');
    await u.type(within(form).getByLabelText(/razón social/), 'X');
    await u.type(within(form).getByLabelText('Neto'), '1000');
    await u.click(within(form).getByRole('button', { name: 'Guardar documento' }));
    expect(within(form).getByRole('alert').textContent).toMatch(/RUT no es válido/);
  });
});
