import { useEffect, useState } from 'react';
import { useErp, type Accion } from './estado';
import type { EstadoErp } from './contabilidad/tipos';
import { BotonesExportar } from './componentes/comunes';
import { paqueteCompleto } from './reportes';
import Inicio from './vistas/Inicio';
import Caso from './vistas/Caso';
import Diario from './vistas/Diario';
import Mayor from './vistas/Mayor';
import Balance from './vistas/Balance';
import Resultados from './vistas/Resultados';
import Documentos from './vistas/Documentos';
import Formulario29 from './vistas/Formulario29';
import Tesoreria from './vistas/Tesoreria';
import Conciliacion from './vistas/Conciliacion';
import Configuracion from './vistas/Configuracion';

export type Vista = 'inicio' | 'caso' | 'diario' | 'mayor' | 'balance' | 'resultados' | 'documentos' | 'f29' | 'tesoreria' | 'conciliacion' | 'configuracion';

/** Pedido para abrir el Libro Diario con algo listo: un movimiento del caso o un asiento a editar. */
export interface PedidoDiario {
  movimiento?: number;
  editar?: string;
}

export interface PropsVista {
  estado: EstadoErp;
  despachar: (a: Accion) => void;
  ir: (v: Vista, pedido?: PedidoDiario) => void;
}

const MENU: { grupo: string; vistas: { id: Vista; nombre: string }[] }[] = [
  { grupo: 'Empezar', vistas: [{ id: 'inicio', nombre: 'Resumen gerencial' }, { id: 'caso', nombre: 'Caso práctico' }] },
  { grupo: 'Registro', vistas: [{ id: 'diario', nombre: 'Libro Diario' }, { id: 'documentos', nombre: 'Ventas y compras' }, { id: 'tesoreria', nombre: 'Tesorería' }] },
  {
    grupo: 'Informes',
    vistas: [
      { id: 'mayor', nombre: 'Libro Mayor y cuentas T' },
      { id: 'balance', nombre: 'Balance de 8 columnas' },
      { id: 'resultados', nombre: 'Estado de Resultados' },
      { id: 'f29', nombre: 'Formulario 29 (IVA)' },
      { id: 'conciliacion', nombre: 'Conciliación bancaria' },
    ],
  },
  { grupo: 'Ajustes', vistas: [{ id: 'configuracion', nombre: 'Plan de cuentas y empresa' }] },
];

const VISTAS = MENU.flatMap((g) => g.vistas.map((v) => v.id));

function vistaDeHash(): Vista {
  const h = window.location.hash.replace('#', '') as Vista;
  return VISTAS.includes(h) ? h : 'inicio';
}

export default function App() {
  const [estado, despachar] = useErp();
  const [vista, setVista] = useState<Vista>(vistaDeHash);
  const [pedido, setPedido] = useState<PedidoDiario | null>(null);
  const [menuAbierto, setMenuAbierto] = useState(false);

  useEffect(() => {
    const alCambiar = () => setVista(vistaDeHash());
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const ir = (v: Vista, p?: PedidoDiario) => {
    setPedido(p ?? null);
    setVista(v);
    setMenuAbierto(false);
    if (window.location.hash !== `#${v}`) window.history.pushState(null, '', `#${v}`);
    window.scrollTo?.({ top: 0 });
  };

  const props: PropsVista = { estado, despachar, ir };

  const selectorPeriodo = (
    <input
      type="month"
      value={estado.config.periodo}
      onChange={(e) => e.target.value && despachar({ tipo: 'config', cambios: { periodo: e.target.value } })}
    />
  );

  return (
    <>
      <header className="cabecera">
        <button className="boton-menu" aria-expanded={menuAbierto} aria-controls="menu-principal" onClick={() => setMenuAbierto((x) => !x)}>
          ☰ <span className="oculto-visual">Menú</span>
        </button>
        <div className="marca">
          ERP Contable de Práctica
          <small>{estado.empresa.razonSocial} · RUT {estado.empresa.rut}</small>
        </div>
        <div className="espacio" />
        <label className="ocultar-movil">
          Período
          {selectorPeriodo}
        </label>
      </header>
      <div className="cuerpo">
        <aside id="menu-principal" className={`lateral${menuAbierto ? ' abierto' : ''}`}>
          <label className="periodo-movil">
            Período de los informes
            {selectorPeriodo}
          </label>
          <nav aria-label="Módulos del ERP">
            {MENU.map((g) => (
              <div key={g.grupo} style={{ display: 'contents' }}>
                <div className="grupo">{g.grupo}</div>
                {g.vistas.map((v) => (
                  <button key={v.id} aria-current={vista === v.id ? 'page' : undefined} onClick={() => ir(v.id)}>
                    {v.nombre}
                  </button>
                ))}
              </div>
            ))}
            <div className="grupo">Todo junto</div>
            <div style={{ padding: '0 .7rem' }}>
              <BotonesExportar estado={estado} reportes={() => paqueteCompleto(estado)} nombre={`erp-practica-${estado.config.periodo}`} />
            </div>
            <p className="leyenda" style={{ padding: '.6rem .7rem' }}>
              Documento de práctica, sin validez tributaria. No envía nada al SII ni a ningún banco.
            </p>
          </nav>
        </aside>
        <main className="principal">
          {vista === 'inicio' && <Inicio {...props} />}
          {vista === 'caso' && <Caso {...props} />}
          {vista === 'diario' && <Diario {...props} pedido={pedido} />}
          {vista === 'mayor' && <Mayor {...props} />}
          {vista === 'balance' && <Balance {...props} />}
          {vista === 'resultados' && <Resultados {...props} />}
          {vista === 'documentos' && <Documentos {...props} />}
          {vista === 'f29' && <Formulario29 {...props} />}
          {vista === 'tesoreria' && <Tesoreria {...props} />}
          {vista === 'conciliacion' && <Conciliacion {...props} />}
          {vista === 'configuracion' && <Configuracion {...props} />}
        </main>
      </div>
    </>
  );
}
