/* =========================================================
   DASHBOARD PLANTA TRANSMETAL
   Grupo AG · División Industrial
   Versión Senior — Enfoque industrial / directivo
========================================================= */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { supabase } from "../supabaseClient";
import { catalogo } from "../data/catalogo";

/* =========================================================
   1. CONFIGURACIÓN DE NEGOCIO
========================================================= */

const METAS = Object.freeze({
  OEE: 0.6557,
  DISPONIBILIDAD: 0.97,
  CALIDAD: 0.995,
  DESEMPENO: 0.95,
});

const UMBRALES = Object.freeze({
  VERDE: 0.99,
  AMARILLO: 0.92,
});

const FECHA_ULTIMO_CPT = new Date(2023, 8, 19);

const MESES = Object.freeze([
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
]);

/* =========================================================
   PALETA CORPORATIVA GRUPO AG
========================================================= */

const MARCA = Object.freeze({
  primario: "#003DA5",
  primarioDark: "#002B73",
  primarioLight: "#E6EDF9",
  primarioBorder: "#B3C7E6",
  secundario: "#1E5BC6",
  secundarioLight: "#DCE7F7",
  gris: "#64748B",
  grisSuave: "#94A3B8",
  acento: "#F5C518",
});

const TEMA = Object.freeze({
  verde: {
    text: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    badge: "bg-emerald-100 text-emerald-800",
    dot: "bg-emerald-500",
  },
  amarillo: {
    text: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
    badge: "bg-amber-100 text-amber-800",
    dot: "bg-amber-500",
  },
  rojo: {
    text: "text-rose-700",
    bg: "bg-rose-50",
    border: "border-rose-200",
    badge: "bg-rose-100 text-rose-800",
    dot: "bg-rose-500",
  },
  gris: {
    text: "text-slate-500",
    bg: "bg-slate-50",
    border: "border-slate-200",
    badge: "bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
  },
});

/* =========================================================
   TEMA MODO TV — CLARO CORPORATIVO GRUPO AG
========================================================= */

const TV = Object.freeze({
  bg: "#F5F8FC",
  bgGrad: "linear-gradient(135deg, #F5F8FC 0%, #E6EDF9 50%, #F5F8FC 100%)",
  headerBg: "#003DA5",
  headerText: "#FFFFFF",
  acento: "#F5C518",
  panel: "#FFFFFF",
  panelBorder: "#B3C7E6",
  textoPrimario: "#001F4D",
  textoSecundario: "#64748B",
  textoMuted: "#94A3B8",
});

const TEMA_TV = Object.freeze({
  verde: {
    text: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-300",
    badge: "bg-emerald-100 text-emerald-800",
    dot: "bg-emerald-500",
  },
  amarillo: {
    text: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-300",
    badge: "bg-amber-100 text-amber-800",
    dot: "bg-amber-500",
  },
  rojo: {
    text: "text-rose-700",
    bg: "bg-rose-50",
    border: "border-rose-300",
    badge: "bg-rose-100 text-rose-800",
    dot: "bg-rose-500",
  },
  gris: {
    text: "text-slate-600",
    bg: "bg-slate-50",
    border: "border-slate-300",
    badge: "bg-slate-100 text-slate-700",
    dot: "bg-slate-400",
  },
});

/* =========================================================
   2. UTILIDADES
========================================================= */

const pad = (n) => String(n).padStart(2, "0");

const fechaISO = (a, m, d) => `${a}-${pad(m + 1)}-${pad(d)}`;

const formatearFecha = (f) => {
  if (!f) return "—";
  const partes = f.split("-");
  if (partes.length !== 3) return "—";
  const [a, m, d] = partes;
  return `${d}/${m}/${a}`;
};

const diasEnMes = (a, m) => new Date(a, m + 1, 0).getDate();

const numero = (v) => Number(v || 0).toLocaleString("es-GT");

const normalize = (txt) =>
  txt
    ? txt.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim()
    : "";

function estadoKPI(valor, meta) {
  if (valor == null || meta == null || meta === 0) return "gris";
  const c = valor / meta;
  if (c >= UMBRALES.VERDE) return "verde";
  if (c >= UMBRALES.AMARILLO) return "amarillo";
  return "rojo";
}

function cumplimiento(valor, meta) {
  if (valor == null || !meta) return null;
  return valor / meta;
}

function variacion(actual, anterior) {
  if (actual == null || anterior == null || anterior === 0) return null;
  return (actual - anterior) / anterior;
}

function calcularRango(anio, mes, hoy = new Date()) {
  const sel = anio * 12 + mes;
  const act = hoy.getFullYear() * 12 + hoy.getMonth();
  const inicio = fechaISO(anio, mes, 1);

  if (sel > act) return { inicio, fin: null, futuro: true };

  if (sel === act) {
    const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
    if (ayer.getMonth() !== mes || ayer.getFullYear() !== anio) {
      return { inicio, fin: null, futuro: false, sinDiasCerrados: true };
    }
    return {
      inicio,
      fin: fechaISO(ayer.getFullYear(), ayer.getMonth(), ayer.getDate()),
      futuro: false,
    };
  }

  return {
    inicio,
    fin: fechaISO(anio, mes, diasEnMes(anio, mes)),
    futuro: false,
  };
}

function rangoMesAnterior(anio, mes) {
  const d = new Date(anio, mes - 1, 1);
  return {
    inicio: fechaISO(d.getFullYear(), d.getMonth(), 1),
    fin: fechaISO(
      d.getFullYear(),
      d.getMonth(),
      diasEnMes(d.getFullYear(), d.getMonth())
    ),
  };
}

/* =========================================================
   3. CÁLCULO OEE
========================================================= */

function buildCatalogoMap() {
  const map = new Map();
  catalogo.forEach((m) => {
    map.set(`${normalize(m.maquina)}|${normalize(m.proceso)}`, {
      eph: Number(m.eph) || 1,
    });
  });
  return map;
}

const CATALOGO_MAP = buildCatalogoMap();

function calcularTiempos(registro, catalogoMap) {
  const {
    maquina,
    proceso,
    inicio,
    fin,
    piezastotales,
    piezasbuenas,
    paros,
  } = registro;
  if (!maquina || !proceso || !inicio || !fin) return null;
  if (piezastotales == null || piezasbuenas == null) return null;
  if (!/^\d{2}:\d{2}$/.test(inicio) || !/^\d{2}:\d{2}$/.test(fin)) return null;

  const eph =
    catalogoMap.get(`${normalize(maquina)}|${normalize(proceso)}`)?.eph || 1;

  const t0 = new Date(`1970-01-01T${inicio}:00`);
  const t1 = new Date(`1970-01-01T${fin}:00`);
  const tiempoProgramado = (t1 - t0) / 60000;
  if (tiempoProgramado <= 0) return null;

  const planeados = (paros || [])
    .filter((p) => p.tipo === "Planeado")
    .reduce((a, b) => a + Number(b.minutos || 0), 0);

  const noPlaneados = (paros || [])
    .filter((p) => p.tipo !== "Planeado")
    .reduce((a, b) => a + Number(b.minutos || 0), 0);

  const piezasMalas = Math.max(0, piezastotales - piezasbuenas);
  const tiempoOperativo = tiempoProgramado - noPlaneados - planeados;
  const tiempoOperativoNeto = piezastotales / eph;
  const tiempoUtil = tiempoOperativoNeto - piezasMalas / eph;

  return { tiempoProgramado, tiempoOperativo, tiempoOperativoNeto, tiempoUtil, minutosInterrupciones: planeados + noPlaneados };
}

/* OEE agregado por tiempos (no promedio de ratios) */
function agregarOEE(calculos) {
  let tp = 0, to = 0, ton = 0, tu = 0, ti = 0;
  calculos.forEach((c) => {
    tp += c.tiempoProgramado;
    ti += c.minutosInterrupciones;
    to += c.tiempoOperativo;
    ton += c.tiempoOperativoNeto;
    tu += c.tiempoUtil;
  });

  if (tp <= 0)
    return { disponibilidad: null, desempeno: null, calidad: null, oee: null, interrupciones: null };

  const disponibilidad = to / tp;
  const desempeno = to > 0 ? ton / to : null;
  const calidad = ton > 0 ? tu / ton : null;
  const oee =
    disponibilidad != null && desempeno != null && calidad != null
      ? disponibilidad * desempeno * calidad
      : null;

  return { disponibilidad, desempeno, calidad, oee, interrupciones: ti / tp };
}

/* =========================================================
   4. HOOKS
========================================================= */

// Cada mes se consulta por separado: no incluye meses intermedios no elegidos.
async function consultarRangos(tabla, columnas, rangos) {
  const pagina = 500;
  const grupos = await Promise.all(rangos.map(async r => {
    const filas = [];
    for (let offset = 0; ; offset += pagina) {
      let q = supabase.from(tabla).select(columnas).gte("fecha", r.inicio)
        .lte("fecha", r.fin).order("fecha", { ascending: true });
      if (tabla === "registros") q = q.order("id", { ascending: true });
      const { data, error } = await q.range(offset, offset + pagina - 1);
      if (error) return { data: null, error };
      filas.push(...(data || []));
      if (!data || data.length < pagina) return { data: filas, error: null };
    }
  }));
  const fallo = grupos.find(g => g.error);
  return fallo || { data: grupos.flatMap(g => g.data), error: null };
}

function useDashboardData(anio, meses, diaSeleccionado = null) {
  const hoy = useMemo(() => new Date(), []);
  const rangos = useMemo(() => meses.map(m => {
    const base = calcularRango(anio, m, hoy);
    if (meses.length === 1 && base.fin && diaSeleccionado) {
      const diaMax = Number(base.fin.split("-")[2]);
      return { ...base, fin: fechaISO(anio, m, Math.min(Math.max(diaSeleccionado, 1), diaMax)) };
    }
    return base;
  }), [anio, meses, hoy, diaSeleccionado]);
  const rangosActivos = useMemo(() => rangos.filter(r => r.fin), [rangos]);
  const rango = useMemo(() => ({
    inicio: rangosActivos[0]?.inicio || rangos[0]?.inicio || null,
    fin: rangosActivos[rangosActivos.length - 1]?.fin || null,
    futuro: rangos.length > 0 && rangos.every(r => r.futuro),
  }), [rangos, rangosActivos]);
  // La comparación con el mes anterior solo es válida para una selección mensual.
  const rangosPrev = useMemo(() => meses.length === 1 ? [rangoMesAnterior(anio, meses[0])] : [], [anio, meses]);
  const cacheKey = useMemo(() => {
    const vista = diaSeleccionado == null ? "mes" : `dia-${pad(diaSeleccionado)}`;
    return `transmetal_dashboard:v2:${anio}:${meses.map(m => pad(m+1)).join(",")}:${vista}:${rango.fin || "sin-datos"}`;
  }, [anio, meses, diaSeleccionado, rango.fin]);
  const solicitud = React.useRef(0);
  const datosVacios = {
    registros: [],
    produccion: [],
    registrosPrev: [],
    produccionPrev: [],
  };

  const leerCache = useCallback(() => {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.data ? parsed : null;
    } catch (err) {
      console.warn("No se pudo leer el cache del Dashboard:", err);
      return null;
    }
  }, [cacheKey]);

  const [data, setData] = useState(datosVacios);
  const [estado, setEstado] = useState({
    loading: true,
    error: null,
    sinConexion: false,
    ultimaActualizacion: null,
  });

  const cargar = useCallback(async () => {
    const id = ++solicitud.current;
    if (!rango.fin) {
      setData(datosVacios);
      setEstado({
        loading: false,
        error: null,
        sinConexion: false,
        ultimaActualizacion: null,
      });
      return;
    }

    const cache = leerCache();

    if (cache) {
      setData(cache.data);
      setEstado({
        loading: false,
        error: null,
        sinConexion: !navigator.onLine,
        ultimaActualizacion: cache.guardadoEn || null,
      });
    } else {
      setData(datosVacios);
      setEstado((prev) => ({ ...prev, loading: true, error: null }));
    }

    try {
      const [reg, prod, regPrev, prodPrev] = await Promise.all([
        consultarRangos("registros", "*", rangosActivos),
        consultarRangos("produccion_diaria", "fecha, meta_carretas, real_carretas", rangosActivos),
        consultarRangos("registros", "*", rangosPrev),
        consultarRangos("produccion_diaria", "fecha, meta_carretas, real_carretas", rangosPrev),
      ]);
      if (id !== solicitud.current) return;

      const respuestas = [reg, prod, regPrev, prodPrev];
      const errores = respuestas.filter((r) => r.error);

      if (errores.length) {
        console.error("Errores Supabase:", errores.map((r) => r.error));

        if (cache) {
          setData(cache.data);
          setEstado({
            loading: false,
            error: null,
            sinConexion: true,
            ultimaActualizacion: cache.guardadoEn || null,
          });
          return;
        }

        setEstado({
          loading: false,
          error: "No fue posible cargar los datos y no existe una copia local para este período.",
          sinConexion: true,
          ultimaActualizacion: null,
        });
        return;
      }

      const nuevosDatos = {
        registros: reg.data || [],
        produccion: prod.data || [],
        registrosPrev: regPrev.data || [],
        produccionPrev: prodPrev.data || [],
      };

      const guardadoEn = new Date().toISOString();
      setData(nuevosDatos);

      try {
        localStorage.setItem(
          cacheKey,
          JSON.stringify({ data: nuevosDatos, guardadoEn })
        );
      } catch (err) {
        console.warn("No se pudo guardar el cache del Dashboard:", err);
      }

      setEstado({
        loading: false,
        error: null,
        sinConexion: false,
        ultimaActualizacion: guardadoEn,
      });
    } catch (err) {
      if (id !== solicitud.current) return;
      console.error("Error de conexión al cargar Dashboard:", err);

      if (cache) {
        setData(cache.data);
        setEstado({
          loading: false,
          error: null,
          sinConexion: true,
          ultimaActualizacion: cache.guardadoEn || null,
        });
      } else {
        setEstado({
          loading: false,
          error: "Sin conexión y todavía no hay información guardada para este período.",
          sinConexion: true,
          ultimaActualizacion: null,
        });
      }
    }
  }, [rango, rangosActivos, rangosPrev, cacheKey, leerCache]);

  useEffect(() => {
    cargar();
    return () => { solicitud.current++; };
  }, [cargar]);

  useEffect(() => {
    const alVolverInternet = () => cargar();
    window.addEventListener("online", alVolverInternet);
    return () => window.removeEventListener("online", alVolverInternet);
  }, [cargar]);

  return { rango, ...data, ...estado, recargar: cargar };
}

function useOEE(registros, registrosPrev = []) {
  return useMemo(() => {
    const actuales = registros
      .map((r) => calcularTiempos(r, CATALOGO_MAP))
      .filter(Boolean);
    const anteriores = registrosPrev
      .map((r) => calcularTiempos(r, CATALOGO_MAP))
      .filter(Boolean);

    const kpis = agregarOEE(actuales);
    const kpisPrev = agregarOEE(anteriores);

    return {
      ...kpis,
      tendencia: {
        oee: variacion(kpis.oee, kpisPrev.oee),
        disponibilidad: variacion(kpis.disponibilidad, kpisPrev.disponibilidad),
        desempeno: variacion(kpis.desempeno, kpisPrev.desempeno),
        calidad: variacion(kpis.calidad, kpisPrev.calidad),
      },
    };
  }, [registros, registrosPrev]);
}

function useAutoRefresh(activo, callback, intervaloMs = 300000) {
  const cbRef = React.useRef(callback);
  useEffect(() => {
    cbRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!activo) return;
    const id = setInterval(() => cbRef.current(), intervaloMs);
    return () => clearInterval(id);
  }, [activo, intervaloMs]);
}

/* =========================================================
   5. COMPONENTES UI (modo normal)
========================================================= */

function KpiCard({
  titulo,
  valor,
  unidad,
  variacion,
  estado = "gris",
  destacado = false,
}) {
  const tema = TEMA[estado];
  const flecha = variacion == null ? null : variacion >= 0 ? "▲" : "▼";
  const colorVar =
    variacion == null
      ? "text-slate-400"
      : variacion >= 0
      ? "text-emerald-600"
      : "text-rose-600";

  return (
    <div
      className={`rounded-xl border ${tema.border} ${
        destacado ? tema.bg : "bg-white"
      } p-3.5 transition-shadow hover:shadow-sm`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
          {titulo}
        </p>
        <span className={`h-1.5 w-1.5 rounded-full ${tema.dot}`} aria-hidden />
      </div>

      <p
        className={`mt-1.5 text-2xl font-black tabular-nums tracking-tight ${tema.text}`}
      >
        {valor}
        {unidad && (
          <span className="ml-1 text-xs font-semibold text-slate-400">
            {unidad}
          </span>
        )}
      </p>

      {variacion != null && (
        <p className={`mt-0.5 text-[11px] font-semibold tabular-nums ${colorVar}`}>
          {flecha} {(Math.abs(variacion) * 100).toFixed(1)}% vs mes anterior
        </p>
      )}
    </div>
  );
}

const GAUGE = { CX: 130, CY: 130, R: 96, GROSOR: 14, ANGULO: 220 };

function gaugePolar(deg) {
  const rad = ((deg - 90 - 110) * Math.PI) / 180;
  return {
    x: GAUGE.CX + GAUGE.R * Math.cos(rad),
    y: GAUGE.CY + GAUGE.R * Math.sin(rad),
  };
}

function gaugeArc(start, end) {
  const s = gaugePolar(start);
  const e = gaugePolar(end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${GAUGE.R} ${GAUGE.R} 0 ${large} 1 ${e.x} ${e.y}`;
}

function Gauge({ valor, meta, titulo, subtitulo }) {
  const estado = estadoKPI(valor, meta);
  const tema = TEMA[estado];

  const clamp = (v) => Math.min(Math.max(v ?? 0, 0), 1);
  const posRojo = 0.92 * GAUGE.ANGULO;
  const posVerde = 0.99 * GAUGE.ANGULO;
  const cump = valor == null ? 0 : clamp(valor / meta);
  const angulo = cump * GAUGE.ANGULO;
  const aguja = gaugePolar(angulo);

  return (
    <figure
      className="flex flex-col items-center"
      role="img"
      aria-label={`${titulo}: ${
        valor != null ? (valor * 100).toFixed(1) + "%" : "sin datos"
      }. Meta ${(meta * 100).toFixed(2)}%.`}
    >
      <figcaption className="w-full text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">
          {titulo}
        </p>
        {subtitulo && (
          <p className="text-xs text-slate-500 mt-0.5">{subtitulo}</p>
        )}
      </figcaption>

      <svg viewBox="0 0 260 180" className="w-full max-w-[280px] mt-2">
        <path
          d={gaugeArc(0, GAUGE.ANGULO)}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={GAUGE.GROSOR}
          strokeLinecap="round"
        />
        <path
          d={gaugeArc(0, posRojo)}
          fill="none"
          stroke="#fb7185"
          strokeWidth={GAUGE.GROSOR}
          strokeLinecap="round"
        />
        <path
          d={gaugeArc(posRojo, posVerde)}
          fill="none"
          stroke="#f59e0b"
          strokeWidth={GAUGE.GROSOR}
        />
        <path
          d={gaugeArc(posVerde, GAUGE.ANGULO)}
          fill="none"
          stroke="#10b981"
          strokeWidth={GAUGE.GROSOR}
          strokeLinecap="round"
        />

        <line
          x1={GAUGE.CX}
          y1={GAUGE.CY}
          x2={aguja.x}
          y2={aguja.y}
          stroke={MARCA.primario}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx={GAUGE.CX} cy={GAUGE.CY} r="7" fill={MARCA.primario} />
        <circle cx={GAUGE.CX} cy={GAUGE.CY} r="3" fill="white" />

        <text
          x={GAUGE.CX}
          y={GAUGE.CY + 48}
          textAnchor="middle"
          className={tema.text}
          style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em" }}
        >
          {valor != null ? `${(valor * 100).toFixed(1)}%` : "—"}
        </text>
      </svg>

      <div className="flex items-center gap-3 mt-1">
        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
          Meta {(meta * 100).toFixed(2)}%
        </span>
        {valor != null && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tema.badge}`}
          >
            {((valor / meta) * 100).toFixed(1)}% de meta
          </span>
        )}
      </div>
    </figure>
  );
}

function TrendChart({ datos, dark = false, fill = false }) {
  if (!datos.length) {
    return (
      <div
        className={`${
          fill ? "h-full" : "h-56"
        } flex items-center justify-center text-sm ${
          dark ? "text-slate-500" : "text-slate-400"
        }`}
      >
        Sin datos de producción en el período
      </div>
    );
  }

  const W = 820, H = 260;
  const PL = 58, PR = 20, PT = 24, PB = 36;
  const AW = W - PL - PR;
  const AH = H - PT - PB;

  const maxValor = Math.max(
    ...datos.map((d) => Math.max(d.metaAcumulada, d.realAcumulado)),
    1
  );
  const maxEscala = maxValor * 1.12;

  const x = (i) =>
    datos.length === 1 ? PL + AW / 2 : PL + (i / (datos.length - 1)) * AW;
  const y = (v) => PT + AH - (v / maxEscala) * AH;

  const pathMeta = datos
    .map((d, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(d.metaAcumulada)}`)
    .join(" ");
  const pathReal = datos
    .map((d, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(d.realAcumulado)}`)
    .join(" ");

  const last = datos[datos.length - 1];
  const brecha = last.realAcumulado - last.metaAcumulada;

  const gridColor = "#f1f5f9";
  const axisTextColor = "#94a3b8";
  const realColor = MARCA.primario;

  return (
    <div className={`w-full ${fill ? "h-full flex flex-col" : ""}`}>
      <div className="flex items-center justify-between mb-2 text-xs shrink-0">
        <div className="flex items-center gap-5 font-medium text-slate-600">
          <span className="inline-flex items-center gap-2">
            <span
              className="w-4 h-0.5 rounded"
              style={{ backgroundColor: realColor }}
            />{" "}
            Real
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-0.5 rounded bg-slate-400" /> Meta
          </span>
        </div>
        <span
          className={`font-bold tabular-nums ${
            brecha >= 0 ? "text-emerald-500" : "text-rose-500"
          }`}
        >
          Brecha acumulada: {brecha >= 0 ? "+" : ""}
          {numero(brecha)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className={`w-full ${fill ? "flex-1 min-h-0" : "h-auto"}`}
        role="img"
        aria-label="Producción acumulada vs meta"
      >
        <defs>
          <linearGradient id="areaReal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={realColor} stopOpacity="0.12" />
            <stop offset="100%" stopColor={realColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {Array.from({ length: 5 }).map((_, i) => {
          const v = (maxEscala / 4) * i;
          const yy = y(v);
          return (
            <g key={i}>
              <line
                x1={PL}
                x2={W - PR}
                y1={yy}
                y2={yy}
                stroke={gridColor}
                strokeWidth="1"
              />
              <text
                x={PL - 10}
                y={yy + 4}
                textAnchor="end"
                fontSize="11"
                fill={axisTextColor}
              >
                {numero(Math.round(v))}
              </text>
            </g>
          );
        })}

        <path
          d={`${pathReal} L ${x(datos.length - 1)} ${PT + AH} L ${x(0)} ${
            PT + AH
          } Z`}
          fill="url(#areaReal)"
        />

        <path
          d={pathMeta}
          fill="none"
          stroke="#64748b"
          strokeWidth="2"
          strokeDasharray="8 6"
          strokeLinecap="round"
        />

        <path
          d={pathReal}
          fill="none"
          stroke={realColor}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {datos.map((d, i) => (
          <circle
            key={`r-${d.fecha}-${i}`}
            cx={x(i)}
            cy={y(d.realAcumulado)}
            r="3.5"
            fill={realColor}
          />
        ))}

        {datos.map((d, i) => {
          const paso = Math.max(2, Math.ceil(datos.length / 10));
          const mostrar = i === 0 || i === datos.length - 1 || i % paso === 0;
          if (!mostrar) return null;
          return (
            <text
              key={`x-${d.fecha}-${i}`}
              x={x(i)}
              y={H - 12}
              textAnchor="middle"
              fontSize="11"
              fill="#64748b"
            >
              {d.fecha ? formatearFecha(d.fecha).slice(0, 5) : d.dia}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

/* ---------- Safety Banner (modo normal) ---------- */
function SafetyBanner({ anios, dias, dark = false }) {
  return (
    <section
      className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-7 ${
        dark
          ? "border-emerald-900 bg-gradient-to-br from-emerald-950 via-slate-800 to-emerald-950"
          : "border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-emerald-50"
      }`}
      aria-label="Tiempo sin Accidentes CPT"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white text-lg shadow-sm">
          🛡️
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-500">
            Seguridad Industrial
          </p>
          <h3
            className={`text-base font-bold ${
              dark ? "text-slate-100" : "text-slate-800"
            }`}
          >
            Tiempo sin Accidentes CPT
          </h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center py-3">
        <p
          className={`text-[9rem] sm:text-[11rem] xl:text-[13rem] font-black tabular-nums leading-[0.85] ${
            dark ? "text-emerald-400" : "text-emerald-700"
          }`}
        >
          {anios}
        </p>
        <p
          className={`text-sm sm:text-base font-bold uppercase tracking-[0.3em] ${
            dark ? "text-emerald-400" : "text-emerald-700"
          }`}
        >
          {anios === 1 ? "Año" : "Años"}
        </p>

        {dias > 0 && (
          <>
            <p
              className={`mt-2 text-5xl sm:text-6xl xl:text-7xl font-black tabular-nums leading-none ${
                dark ? "text-emerald-500" : "text-emerald-600"
              }`}
            >
              +{dias}
            </p>
            <p
              className={`mt-1 text-xs font-bold uppercase tracking-[0.3em] ${
                dark ? "text-emerald-500" : "text-emerald-600"
              }`}
            >
              {dias === 1 ? "Día" : "Días"}
            </p>
          </>
        )}
      </div>

      <p
        className={`text-center text-[11px] font-medium ${
          dark ? "text-emerald-500/80" : "text-emerald-700/80"
        }`}
      >
        Record vigente desde el 19 de septiembre de 2023
      </p>
    </section>
  );
}

// Selector compacto: los cambios se aplican juntos, no por cada casilla.
function SelectorMeses({ anio, meses, onApply }) {
  const [abierto, setAbierto] = useState(false);
  const [borrador, setBorrador] = useState(meses);
  const [anioBorrador, setAnioBorrador] = useState(anio);
  const ref = React.useRef(null);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setAbierto(false);
    };
    const escape = (e) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("pointerdown", cerrar);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", cerrar);
      document.removeEventListener("keydown", escape);
    };
  }, [abierto]);
  const resumen = meses.length === 12 ? "Todos los meses" : meses.length === 0
    ? "Seleccionar meses" : meses.length <= 2 ? meses.map(m => MESES[m]).join(", ")
    : `${meses.length} meses seleccionados`;
  const ultimoAnio = Math.max(new Date().getFullYear() + 1, anio);
  const primerAnio = Math.min(2015, anio);
  return (
    <div ref={ref} className="relative inline-block">
      <button type="button" aria-expanded={abierto} aria-label="Seleccionar meses"
        title={meses.map(m => MESES[m]).join(", ")}
        onClick={() => {
          if (!abierto) { setBorrador([...meses]); setAnioBorrador(anio); }
          setAbierto(!abierto);
        }}
        className="flex h-10 max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
        <span aria-hidden>▦</span><span>{resumen}{meses.length ? ` · ${anio}` : ""}</span>
        <span aria-hidden>{abierto ? "▴" : "▾"}</span>
      </button>
      {abierto && (
        <div className="absolute left-0 top-full z-50 mt-1 w-60 max-w-[85vw] rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <label className="mb-2 flex items-center justify-between gap-2 text-xs font-medium text-slate-600">
            Año
            <select value={anioBorrador} onChange={e => setAnioBorrador(Number(e.target.value))}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-sm">
              {Array.from({length: ultimoAnio - primerAnio + 1}, (_, i) => ultimoAnio - i).map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 border-b border-slate-100 pb-2 text-sm font-semibold text-slate-700">
            <input type="checkbox" checked={borrador.length === 12} onChange={e => setBorrador(e.target.checked ? MESES.map((_, i) => i) : [])} className="accent-indigo-600" />
            Todos los meses
          </label>
          <div className="max-h-60 overflow-y-auto py-1">
            {MESES.map((nombre, m) => (
              <label key={m} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
                <input type="checkbox" className="accent-indigo-600" checked={borrador.includes(m)}
                  onChange={e => { const checked = e.target.checked; setBorrador(prev => checked ? [...new Set([...prev, m])].sort((a,b) => a-b) : prev.filter(x => x !== m)); }} />
                {nombre}
              </label>
            ))}
          </div>
          <button type="button" disabled={!borrador.length} onClick={() => { onApply(anioBorrador, [...borrador]); setAbierto(false); }}
            className="mt-2 w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">
            Aplicar selección
          </button>
        </div>
      )}
    </div>
  );
}

function DayNavigator({ mes, rango, diaSeleccionado, onChange }) {
  if (!rango.fin) return null;

  const diaMax = Number(rango.fin.split("-")[2]);
  const diaActual = diaSeleccionado ?? diaMax;
  const enMesCompleto = diaSeleccionado === null;

  const ir = (delta) => {
    const nuevo = diaActual + delta;
    if (nuevo > diaMax) {
      onChange(null);
      return;
    }
    if (nuevo < 1) return;
    onChange(nuevo === diaMax ? null : nuevo);
  };

  const puedeAvanzar = !enMesCompleto;
  const puedeRetroceder = diaActual > 1 || !enMesCompleto;

  const texto = enMesCompleto
    ? "Mes completo"
    : `Al ${String(diaActual).padStart(2, "0")}/${String(mes + 1).padStart(2, "0")}`;

  return (
    <div
      className="flex items-center gap-1 rounded-lg border bg-white px-1 py-0.5 shadow-sm"
      style={{ borderColor: MARCA.primarioBorder }}
    >
      <button
        onClick={() => ir(-1)}
        disabled={!puedeRetroceder}
        aria-label="Día anterior"
        className="flex h-9 w-9 items-center justify-center rounded-md text-sm font-bold transition hover:bg-slate-100 disabled:opacity-30"
        style={{ color: MARCA.primario }}
      >
        ◀
      </button>

      <div className="min-w-[120px] px-2 text-center">
        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
          Producción
        </p>
        <p className="text-xs font-bold tabular-nums text-slate-800">
          {texto}
        </p>
      </div>

      <button
        onClick={() => ir(1)}
        disabled={!puedeAvanzar}
        aria-label="Día siguiente"
        className="flex h-9 w-9 items-center justify-center rounded-md text-sm font-bold transition hover:bg-slate-100 disabled:opacity-30"
        style={{ color: MARCA.primario }}
      >
        ▶
      </button>

      {!enMesCompleto && (
        <button
          onClick={() => onChange(null)}
          aria-label="Volver al mes completo"
          className="ml-1 flex h-9 items-center gap-1 rounded-md px-3 text-[10px] font-bold uppercase tracking-wider text-white transition hover:opacity-90"
          style={{ backgroundColor: MARCA.primario }}
          title="Volver a mostrar el mes completo"
        >
          ⏮ Mes
        </button>
      )}
    </div>
  );
}

function Skeleton({ className = "" }) {
  return <div className={`animate-pulse rounded-lg bg-slate-100 ${className}`} />;
}

function SkeletonDash() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <Skeleton className="h-24" />
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Skeleton className="h-72" />
        <div className="xl:col-span-2">
          <Skeleton className="h-72" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}

function RelojEnVivo({ claro = false }) {
  const [ahora, setAhora] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const hora = ahora.toLocaleTimeString("es-GT", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const fecha = ahora.toLocaleDateString("es-GT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  if (claro) {
    return (
      <div className="text-right">
        <p
          className="font-black tabular-nums leading-none"
          style={{ fontSize: "clamp(1.2rem, 3.5vh, 2.5rem)", color: TV.headerText }}
        >
          {hora}
        </p>
        <p
          className="uppercase tracking-widest"
          style={{
            fontSize: "clamp(0.6rem, 1.2vh, 0.9rem)",
            color: "rgba(255,255,255,0.7)",
            marginTop: "0.25vh",
          }}
        >
          {fecha}
        </p>
      </div>
    );
  }

  return (
    <div className="text-right">
      <p className="text-3xl font-black tabular-nums leading-none text-white">
        {hora}
      </p>
      <p className="text-[11px] uppercase tracking-widest text-slate-400 mt-1">
        {fecha}
      </p>
    </div>
  );
}

/* =========================================================
   6. HELPERS DE CÁLCULO
========================================================= */

function calcularSeguridad(fechaReferencia) {
  const f0 = new Date(
    fechaReferencia.getFullYear(),
    fechaReferencia.getMonth(),
    fechaReferencia.getDate()
  );
  let anios = f0.getFullYear() - FECHA_ULTIMO_CPT.getFullYear();
  let aniv = new Date(
    FECHA_ULTIMO_CPT.getFullYear() + anios,
    FECHA_ULTIMO_CPT.getMonth(),
    FECHA_ULTIMO_CPT.getDate()
  );
  if (f0 < aniv) {
    anios -= 1;
    aniv = new Date(
      FECHA_ULTIMO_CPT.getFullYear() + anios,
      FECHA_ULTIMO_CPT.getMonth(),
      FECHA_ULTIMO_CPT.getDate()
    );
  }
  const dias = Math.round((f0 - aniv) / 86400000);
  return { anios, dias };
}

function acumularProduccion(produccion) {
  let metaAcum = 0, realAcum = 0;
  return produccion.map((fila) => {
    const meta = Number(fila.meta_carretas) || 0;
    const real = Number(fila.real_carretas) || 0;
    metaAcum += meta;
    realAcum += real;
    const dia = fila.fecha ? Number(fila.fecha.split("-")[2]) || 0 : 0;
    return {
      ...fila,
      dia,
      meta,
      real,
      metaAcumulada: metaAcum,
      realAcumulado: realAcum,
    };
  });
}

function totalProduccion(produccion) {
  return produccion.reduce(
    (acc, f) => {
      acc.meta += Number(f.meta_carretas) || 0;
      acc.real += Number(f.real_carretas) || 0;
      return acc;
    },
    { meta: 0, real: 0 }
  );
}

function produccionUltimoDia(produccionAcumulada) {
  if (!produccionAcumulada.length) {
    return {
      fecha: null,
      dia: null,
      meta: 0,
      real: 0,
      cumplimiento: null,
      brecha: 0,
    };
  }

  let ultimo = null;
  for (let i = produccionAcumulada.length - 1; i >= 0; i--) {
    const fila = produccionAcumulada[i];
    if (Number(fila.real) > 0 || Number(fila.meta) > 0) {
      ultimo = fila;
      break;
    }
  }
  if (!ultimo) ultimo = produccionAcumulada[produccionAcumulada.length - 1];

  const metaDia = Number(ultimo.meta) || 0;
  const realDia = Number(ultimo.real) || 0;
  const cumplimientoDia = metaDia > 0 ? realDia / metaDia : null;
  const brechaDia = realDia - metaDia;

  return {
    fecha: ultimo.fecha,
    dia: Number(ultimo.dia) || null,
    meta: metaDia,
    real: realDia,
    cumplimiento: cumplimientoDia,
    brecha: brechaDia,
  };
}

/* =========================================================
   7. COMPONENTES EXCLUSIVOS MODO TV
========================================================= */

function KpiTV({ titulo, valor, unidad, estado = "gris" }) {
  const tema = TEMA_TV[estado];
  return (
    <div
      className={`rounded-2xl border-2 ${tema.border} ${tema.bg}`}
      style={{ padding: "1.5vh 1vw" }}
    >
      <p
        className="font-bold uppercase tracking-[0.2em] text-slate-600"
        style={{
          fontSize: "clamp(0.6rem, 1.2vh, 0.9rem)",
          marginBottom: "0.5vh",
        }}
      >
        {titulo}
      </p>
      <p
        className={`font-black tabular-nums tracking-tight leading-none ${tema.text}`}
        style={{ fontSize: "clamp(1.5rem, 4vh, 3.5rem)" }}
      >
        {valor}
      </p>
      {unidad && (
        <p
          className="font-semibold text-slate-500"
          style={{
            fontSize: "clamp(0.65rem, 1.3vh, 1rem)",
            marginTop: "0.5vh",
          }}
        >
          {unidad}
        </p>
      )}
    </div>
  );
}

function SubKpiTV({ titulo, valor, estado = "gris", variacion }) {
  const tema = TEMA_TV[estado];
  const flecha = variacion == null ? null : variacion >= 0 ? "▲" : "▼";
  const colorVar =
    variacion == null
      ? "text-slate-500"
      : variacion >= 0
      ? "text-emerald-600"
      : "text-rose-600";

  return (
    <div
      className={`rounded-2xl border-2 ${tema.border} ${tema.bg}`}
      style={{
        padding: "2vh 1.5vw",
        minWidth: "clamp(160px, 15vw, 260px)",
      }}
    >
      <p
        className="font-bold uppercase tracking-[0.2em] text-slate-600"
        style={{
          fontSize: "clamp(0.65rem, 1.2vh, 0.95rem)",
          marginBottom: "0.5vh",
        }}
      >
        {titulo}
      </p>
      <p
        className={`font-black tabular-nums leading-none ${tema.text}`}
        style={{ fontSize: "clamp(2rem, 5.5vh, 4rem)" }}
      >
        {valor}
      </p>
      {variacion != null && (
        <p
          className={`font-bold ${colorVar}`}
          style={{
            fontSize: "clamp(0.7rem, 1.4vh, 1.1rem)",
            marginTop: "0.5vh",
          }}
        >
          {flecha} {(Math.abs(variacion) * 100).toFixed(1)}% vs mes ant.
        </p>
      )}
    </div>
  );
}

function GaugeTV({ valor, meta }) {
  const clamp = (v) => Math.min(Math.max(v ?? 0, 0), 1);
  const ANGULO = 220;
  const CX = 130, CY = 130, R = 96, GROSOR = 14;

  const polar = (deg) => {
    const rad = ((deg - 90 - 110) * Math.PI) / 180;
    return { x: CX + R * Math.cos(rad), y: CY + R * Math.sin(rad) };
  };

  const arc = (start, end) => {
    const s = polar(start);
    const e = polar(end);
    const large = end - start > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${R} ${R} 0 ${large} 1 ${e.x} ${e.y}`;
  };

  const posRojo = 0.92 * ANGULO;
  const posVerde = 0.99 * ANGULO;
  const cump = valor == null ? 0 : clamp(valor / meta);
  const angulo = cump * ANGULO;
  const aguja = polar(angulo);

  return (
    <svg
      viewBox="0 0 260 200"
      className="h-full w-full"
      preserveAspectRatio="xMidYMid meet"
    >
      <path
        d={arc(0, ANGULO)}
        fill="none"
        stroke="#E2E8F0"
        strokeWidth={GROSOR}
        strokeLinecap="round"
      />
      <path
        d={arc(0, posRojo)}
        fill="none"
        stroke="#fb7185"
        strokeWidth={GROSOR}
        strokeLinecap="round"
      />
      <path
        d={arc(posRojo, posVerde)}
        fill="none"
        stroke="#f59e0b"
        strokeWidth={GROSOR}
      />
      <path
        d={arc(posVerde, ANGULO)}
        fill="none"
        stroke="#10b981"
        strokeWidth={GROSOR}
        strokeLinecap="round"
      />

      <line
        x1={CX}
        y1={CY}
        x2={aguja.x}
        y2={aguja.y}
        stroke={TV.headerBg}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx={CX} cy={CY} r="7" fill={TV.headerBg} />
      <circle cx={CX} cy={CY} r="3" fill="#FFFFFF" />

      <text
        x={CX}
        y={CY + 46}
        textAnchor="middle"
        fill={TV.textoPrimario}
        style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em" }}
      >
        {valor != null ? `${(valor * 100).toFixed(1)}%` : "—"}
      </text>

      <text
        x={CX}
        y={CY + 68}
        textAnchor="middle"
        fill={TV.textoSecundario}
        style={{ fontSize: 11, fontWeight: 600 }}
      >
        Meta {(meta * 100).toFixed(2)}%
      </text>
    </svg>
  );
}

/* =========================================================
   8. PANTALLAS DEL CARRUSEL TV
========================================================= */

function PantallaSeguridad({ seguridad }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center text-center">
      <div className="mb-[2vh] flex items-center" style={{ gap: "1.5vw" }}>
        <div
          className="flex items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg"
          style={{
            width: "clamp(3rem, 8vh, 5rem)",
            height: "clamp(3rem, 8vh, 5rem)",
            fontSize: "clamp(1.5rem, 4vh, 2.5rem)",
          }}
        >
          🛡️
        </div>
        <div className="text-left">
          <p
            className="font-bold uppercase tracking-[0.28em] text-emerald-600"
            style={{ fontSize: "clamp(0.7rem, 1.6vh, 1.1rem)" }}
          >
            Seguridad Industrial
          </p>
          <p
            className="font-bold text-slate-800"
            style={{ fontSize: "clamp(1rem, 2.4vh, 1.75rem)" }}
          >
            Tiempo sin Accidentes CPT
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center">
        <p
          className="font-black tabular-nums leading-[0.85] text-emerald-600"
          style={{ fontSize: "min(28vh, 22vw)" }}
        >
          {seguridad.anios}
        </p>
        <p
          className="font-bold uppercase text-emerald-700"
          style={{
            fontSize: "clamp(1rem, 3vh, 3rem)",
            letterSpacing: "0.3em",
            marginTop: "1vh",
          }}
        >
          {seguridad.anios === 1 ? "Año" : "Años"}
        </p>

        {seguridad.dias > 0 && (
          <>
            <p
              className="font-black tabular-nums leading-none text-emerald-500"
              style={{ fontSize: "min(12vh, 9vw)", marginTop: "3vh" }}
            >
              +{seguridad.dias}
            </p>
            <p
              className="font-bold uppercase text-emerald-600"
              style={{
                fontSize: "clamp(0.8rem, 2vh, 2rem)",
                letterSpacing: "0.3em",
                marginTop: "1vh",
              }}
            >
              {seguridad.dias === 1 ? "Día" : "Días"}
            </p>
          </>
        )}
      </div>

      <p
        className="text-emerald-700/80"
        style={{
          fontSize: "clamp(0.7rem, 1.4vh, 1.1rem)",
          marginTop: "3vh",
        }}
      >
        Record vigente desde el 19 de septiembre de 2023
      </p>
    </div>
  );
}

function PantallaProduccion({
  totalActual,
  cumplimientoProd,
  brechaProd,
  estadoProd,
  ultimoDia,
  estadoUltimoDia,
  produccionAcumulada,
  diaSeleccionado,
}) {
  return (
    <div className="flex h-full w-full flex-col">
      <div className="mb-[2vh] flex items-center justify-between">
        <div>
          <p
            className="font-bold uppercase tracking-[0.28em] text-slate-500"
            style={{ fontSize: "clamp(0.7rem, 1.4vh, 1rem)" }}
          >
            Producción · Carretas
          </p>
          <h2
            className="font-black text-slate-900"
            style={{ fontSize: "clamp(1.25rem, 3.2vh, 2.25rem)" }}
          >
            {diaSeleccionado
              ? `Cumplimiento acumulado al día ${diaSeleccionado}`
              : "Cumplimiento acumulado del período"}
          </h2>
        </div>
        <span
          className={`rounded-full font-black ${TEMA_TV[estadoProd].badge}`}
          style={{
            padding: "0.75vh 1.25vw",
            fontSize: "clamp(1rem, 2.4vh, 1.75rem)",
          }}
        >
          {cumplimientoProd != null
            ? `${(cumplimientoProd * 100).toFixed(1)}%`
            : "—"}
        </span>
      </div>

      <div
        className="grid mb-[2vh]"
        style={{
          gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
          gap: "1vw",
        }}
      >
        <KpiTV
          titulo="Real acumulado"
          valor={numero(totalActual.real)}
          unidad="carretas"
          estado="gris"
        />
        <KpiTV
          titulo="Meta acumulada"
          valor={numero(totalActual.meta)}
          unidad="carretas"
          estado="gris"
        />
        <KpiTV
          titulo="Cumplimiento"
          valor={
            cumplimientoProd != null
              ? `${(cumplimientoProd * 100).toFixed(1)}%`
              : "—"
          }
          estado={estadoProd}
        />
        <KpiTV
          titulo="Brecha"
          valor={
            brechaProd > 0 ? `+${numero(brechaProd)}` : numero(brechaProd)
          }
          unidad="carretas"
          estado={brechaProd >= 0 ? "verde" : "rojo"}
        />
        <KpiTV
          titulo={ultimoDia.dia ? `${formatearFecha(ultimoDia.fecha).slice(0, 5)} · cierre` : "Último día"}
          valor={
            ultimoDia.cumplimiento != null
              ? `${(ultimoDia.cumplimiento * 100).toFixed(1)}%`
              : "—"
          }
          unidad={
            ultimoDia.real
              ? `${numero(ultimoDia.real)}/${numero(ultimoDia.meta)}`
              : undefined
          }
          estado={estadoUltimoDia}
        />
      </div>

      <div
        className="flex-1 min-h-0 rounded-2xl border"
        style={{
          borderColor: TV.panelBorder,
          backgroundColor: TV.panel,
          padding: "1.5vh 1.5vw",
          boxShadow: "0 2px 12px rgba(0, 61, 165, 0.06)",
        }}
      >
        <TrendChart datos={produccionAcumulada} dark={false} fill />
      </div>
    </div>
  );
}

function PantallaOEE({ oee, estadoOEE, estadoDisp, estadoDes, estadoCal }) {
  return (
    <div className="flex h-full w-full flex-col">
      <div className="mb-[1.5vh] flex items-center justify-between">
        <div>
          <p
            className="font-bold uppercase tracking-[0.28em] text-slate-500"
            style={{ fontSize: "clamp(0.7rem, 1.4vh, 1rem)" }}
          >
            Eficiencia global
          </p>
          <h2
            className="font-black text-slate-900"
            style={{ fontSize: "clamp(1.25rem, 3.2vh, 2.25rem)" }}
          >
            OEE Global · Overall Equipment Effectiveness
          </h2>
        </div>
        <span
          className={`rounded-full ${TEMA_TV[estadoOEE].dot}`}
          style={{
            width: "clamp(0.75rem, 1.6vh, 1.25rem)",
            height: "clamp(0.75rem, 1.6vh, 1.25rem)",
          }}
          aria-hidden
        />
      </div>

      <div
        className="flex flex-1 min-h-0 items-center justify-center"
        style={{ gap: "clamp(1.5rem, 5vw, 5rem)" }}
      >
        <div
          className="h-full"
          style={{ maxHeight: "65vh", aspectRatio: "1 / 1" }}
        >
          <GaugeTV valor={oee.oee} meta={METAS.OEE} />
        </div>

        <div className="grid grid-cols-1" style={{ gap: "1.5vh" }}>
          <SubKpiTV
            titulo="Disponibilidad"
            valor={
              oee.disponibilidad != null
                ? `${(oee.disponibilidad * 100).toFixed(1)}%`
                : "—"
            }
            estado={estadoDisp}
            variacion={oee.tendencia.disponibilidad}
          />
          <SubKpiTV
            titulo="Desempeño"
            valor={
              oee.desempeno != null
                ? `${(oee.desempeno * 100).toFixed(1)}%`
                : "—"
            }
            estado={estadoDes}
            variacion={oee.tendencia.desempeno}
          />
          <SubKpiTV
            titulo="Calidad"
            valor={
              oee.calidad != null
                ? `${(oee.calidad * 100).toFixed(1)}%`
                : "—"
            }
            estado={estadoCal}
            variacion={oee.tendencia.calidad}
          />
        </div>
      </div>
    </div>
  );
}

function PantallaDisponibilidad({ oee, estadoDisp }) {
  const lectura =
    oee.disponibilidad == null
      ? "Sin información suficiente para evaluar la disponibilidad del período."
      : oee.disponibilidad >= METAS.DISPONIBILIDAD
      ? "La planta opera dentro del estándar de confiabilidad definido por la dirección."
      : oee.disponibilidad >= METAS.DISPONIBILIDAD * 0.98
      ? "Desempeño cercano a la meta. Vigilar paros no planeados recurrentes."
      : "Por debajo de la meta: revisar plan de mantenimiento y causas de paro.";

  return (
    <div className="flex h-full w-full flex-col">
      <div className="mb-[1.5vh] flex items-center justify-between">
        <div>
          <p
            className="font-bold uppercase tracking-[0.28em] text-slate-500"
            style={{ fontSize: "clamp(0.7rem, 1.4vh, 1rem)" }}
          >
            Mantenimiento
          </p>
          <h2
            className="font-black text-slate-900"
            style={{ fontSize: "clamp(1.25rem, 3.2vh, 2.25rem)" }}
          >
            Disponibilidad Operativa
          </h2>
        </div>
        <span
          className={`rounded-full ${TEMA_TV[estadoDisp].dot}`}
          style={{
            width: "clamp(0.75rem, 1.6vh, 1.25rem)",
            height: "clamp(0.75rem, 1.6vh, 1.25rem)",
          }}
          aria-hidden
        />
      </div>

      <div
        className="flex flex-1 min-h-0 items-center justify-center"
        style={{ gap: "clamp(1.5rem, 5vw, 5rem)" }}
      >
        <div
          className="h-full"
          style={{ maxHeight: "65vh", aspectRatio: "1 / 1" }}
        >
          <GaugeTV valor={oee.disponibilidad} meta={METAS.DISPONIBILIDAD} />
        </div>

        <div
          className="flex-1 rounded-2xl border"
          style={{
            maxWidth: "700px",
            borderColor: TV.panelBorder,
            backgroundColor: TV.panel,
            padding: "3vh 2vw",
            boxShadow: "0 2px 12px rgba(0, 61, 165, 0.06)",
          }}
        >
          <p
            className="font-bold uppercase tracking-[0.28em] text-slate-500"
            style={{
              fontSize: "clamp(0.65rem, 1.3vh, 0.95rem)",
              marginBottom: "1.5vh",
            }}
          >
            Lectura ejecutiva
          </p>
          <p
            className="font-semibold leading-snug text-slate-800"
            style={{ fontSize: "clamp(1.1rem, 2.8vh, 2rem)" }}
          >
            {lectura}
          </p>

          <div
            className="grid grid-cols-3"
            style={{ gap: "1vw", marginTop: "3vh" }}
          >
            <SubKpiTV
              titulo="Meta"
              valor={`${(METAS.DISPONIBILIDAD * 100).toFixed(2)}%`}
              estado="gris"
            />
            <SubKpiTV
              titulo="Actual"
              valor={
                oee.disponibilidad != null
                  ? `${(oee.disponibilidad * 100).toFixed(2)}%`
                  : "—"
              }
              estado={estadoDisp}
            />
            <SubKpiTV
              titulo="Tendencia"
              valor={
                oee.tendencia.disponibilidad != null
                  ? `${oee.tendencia.disponibilidad >= 0 ? "+" : ""}${(
                      oee.tendencia.disponibilidad * 100
                    ).toFixed(1)}%`
                  : "—"
              }
              estado={
                oee.tendencia.disponibilidad == null
                  ? "gris"
                  : oee.tendencia.disponibilidad >= 0
                  ? "verde"
                  : "rojo"
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   9. DASHBOARD PRINCIPAL
========================================================= */

export default function Dashboard() {
  const hoy = useMemo(() => new Date(), []);
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [meses, setMeses] = useState([hoy.getMonth()]);
  const mes = meses[0];
  const [diaSeleccionado, setDiaSeleccionado] = useState(null);
  const [modoTV, setModoTV] = useState(false);
  const [pantalla, setPantalla] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [controlesVisibles, setControlesVisibles] = useState(true);

  const DURACION = 10000;
  const TOTAL_PANTALLAS = 4;

  const {
    rango,
    registros,
    produccion,
    registrosPrev,
    produccionPrev,
    loading,
    error,
    recargar,
  } = useDashboardData(anio, meses, diaSeleccionado);

  useAutoRefresh(modoTV, recargar, 300000);

  const oee = useOEE(registros, registrosPrev);

  const produccionAcumulada = useMemo(
    () => acumularProduccion(produccion),
    [produccion]
  );
  const totalActual = useMemo(() => totalProduccion(produccion), [produccion]);
  const totalPrev = useMemo(
    () => totalProduccion(produccionPrev),
    [produccionPrev]
  );

  const cumplimientoProd = cumplimiento(totalActual.real, totalActual.meta);
  const tendenciaProd = variacion(totalActual.real, totalPrev.real);
  const brechaProd = totalActual.real - totalActual.meta;

  const ultimoDia = useMemo(
    () => produccionUltimoDia(produccionAcumulada),
    [produccionAcumulada]
  );

  const estadoUltimoDia =
    ultimoDia.cumplimiento == null
      ? "gris"
      : ultimoDia.cumplimiento >= 1
      ? "verde"
      : ultimoDia.cumplimiento >= UMBRALES.AMARILLO
      ? "amarillo"
      : "rojo";

  const seguridad = useMemo(() => {
    if (!rango.fin) return calcularSeguridad(hoy);
    const [a, m, d] = rango.fin.split("-").map(Number);
    return calcularSeguridad(new Date(a, m - 1, d));
  }, [rango.fin, hoy]);

  const estadoProd =
    cumplimientoProd == null
      ? "gris"
      : cumplimientoProd >= 1
      ? "verde"
      : cumplimientoProd >= UMBRALES.AMARILLO
      ? "amarillo"
      : "rojo";

  const estadoOEE = estadoKPI(oee.oee, METAS.OEE);
  const estadoDisp = estadoKPI(oee.disponibilidad, METAS.DISPONIBILIDAD);
  const estadoCal = estadoKPI(oee.calidad, METAS.CALIDAD);
  const estadoDes = estadoKPI(oee.desempeno, METAS.DESEMPENO);

  const aplicarMeses = (a, ms) => {
    setAnio(a);
    setMeses([...new Set(ms)].sort((x,y) => x-y));
    setDiaSeleccionado(null);
  };
  const etiquetaPeriodo = meses.length === 12 ? `Todos los meses · ${anio}` : `${meses.map(m => MESES[m].slice(0, 3)).join(", ")} · ${anio}`;

  const sinDatos = !rango.fin;

  /* Rotación automática */
  useEffect(() => {
    if (!modoTV || pausado) return;
    const id = setInterval(() => {
      setPantalla((p) => (p + 1) % TOTAL_PANTALLAS);
    }, DURACION);
    return () => clearInterval(id);
  }, [modoTV, pausado]);

  /* Controles que se ocultan */
  useEffect(() => {
    if (!modoTV) return;
    let timer;
    const resetear = () => {
      setControlesVisibles(true);
      clearTimeout(timer);
      timer = setTimeout(() => setControlesVisibles(false), 4000);
    };
    resetear();
    window.addEventListener("mousemove", resetear);
    return () => {
      window.removeEventListener("mousemove", resetear);
      clearTimeout(timer);
    };
  }, [modoTV]);

  /* Salir de fullscreen cierra el modo TV */
  useEffect(() => {
    if (!modoTV) return;
    const onFsChange = () => {
      if (!document.fullscreenElement) setModoTV(false);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [modoTV]);

  /* Teclado */
  useEffect(() => {
    if (!modoTV) return;
    const onKey = (e) => {
      if (e.key === "Escape") setModoTV(false);
      if (e.key === "ArrowRight")
        setPantalla((p) => (p + 1) % TOTAL_PANTALLAS);
      if (e.key === "ArrowLeft")
        setPantalla((p) => (p - 1 + TOTAL_PANTALLAS) % TOTAL_PANTALLAS);
      if (e.key === " ") {
        e.preventDefault();
        setPausado((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modoTV]);

  /* =========================================================
     MODO NORMAL
  ========================================================= */
  if (!modoTV) {
    return (
      <div className="w-full bg-slate-50">
        <div className="mx-auto w-full max-w-[1400px] p-4 sm:p-6 lg:p-8">
          <header className="mb-6 flex flex-col gap-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                  style={{ backgroundColor: MARCA.primario }}
                >
                  <span className="text-xl font-black">◈</span>
                </div>
                <div>
                  <p
                    className="text-[10px] font-bold uppercase tracking-[0.28em]"
                    style={{ color: MARCA.primario }}
                  >
                    Grupo AG · División Industrial
                  </p>
                  <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900 sm:text-3xl">
                    Dashboard Planta Transmetal
                  </h1>
                  <p className="text-sm text-slate-500">
                    Seguridad · Producción · Eficiencia global de equipos
                  </p>
                </div>
              </div>

              <button
                onClick={async () => {
                  try {
                    if (!document.fullscreenElement) {
                      await document.documentElement.requestFullscreen();
                    }
                  } catch (err) {
                    console.warn("Fullscreen no disponible:", err);
                  }
                  setModoTV(true);
                  setPantalla(0);
                }}
                aria-label="Activar modo TV rotativo"
                className="h-11 shrink-0 self-start rounded-lg px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:opacity-90 sm:self-center"
                style={{ backgroundColor: MARCA.primario }}
              >
                📺 Modo TV
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <SelectorMeses anio={anio} meses={meses} onApply={aplicarMeses} />
              {meses.length === 1 && (
                <DayNavigator mes={mes} rango={rango} diaSeleccionado={diaSeleccionado} onChange={setDiaSeleccionado} />
              )}
              <button type="button" onClick={recargar} disabled={loading} aria-label="Actualizar datos"
                className="h-10 rounded-lg px-3 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
                style={{ backgroundColor: MARCA.primario }}>{loading ? "…" : "↻"}</button>
            </div>
          </header>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          {loading && !error && <SkeletonDash />}

          {!loading && sinDatos && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-base font-semibold text-slate-700">
                {rango.futuro
                  ? "El período seleccionado aún no ha ocurrido."
                  : "Aún no hay días cerrados para el período."}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Selecciona otros meses o vuelve al período actual.
              </p>
            </div>
          )}

          {!loading && !sinDatos && (
            <>
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-[380px_1fr]">
                <SafetyBanner
                  anios={seguridad.anios}
                  dias={seguridad.dias}
                  dark={false}
                />

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                        Producción · Carretas
                      </p>
                      <h2 className="text-xl font-black text-slate-900">
                        {diaSeleccionado
                          ? `Cumplimiento acumulado al día ${diaSeleccionado}`
                          : "Cumplimiento acumulado del período"}
                      </h2>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${TEMA[estadoProd].badge}`}
                    >
                      {cumplimientoProd != null
                        ? `${(cumplimientoProd * 100).toFixed(1)}% cumplimiento`
                        : "Sin datos"}
                    </span>
                  </div>

                  <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    <KpiCard
                      titulo="Real acumulado"
                      valor={numero(totalActual.real)}
                      unidad="carr."
                      variacion={tendenciaProd}
                      estado="gris"
                    />
                    <KpiCard
                      titulo="Meta acumulada"
                      valor={numero(totalActual.meta)}
                      unidad="carr."
                      estado="gris"
                    />
                    <KpiCard
                      titulo="Cumplimiento"
                      valor={
                        cumplimientoProd != null
                          ? `${(cumplimientoProd * 100).toFixed(1)}%`
                          : "—"
                      }
                      estado={estadoProd}
                      destacado
                    />
                    <KpiCard
                      titulo="Brecha"
                      valor={
                        brechaProd > 0
                          ? `+${numero(brechaProd)}`
                          : numero(brechaProd)
                      }
                      unidad="carr."
                      estado={brechaProd >= 0 ? "verde" : "rojo"}
                    />
                    <KpiCard
                      titulo={
                        ultimoDia.dia
                          ? `${formatearFecha(ultimoDia.fecha).slice(0, 5)} (últ. cierre)`
                          : "Último día"
                      }
                      valor={
                        ultimoDia.cumplimiento != null
                          ? `${(ultimoDia.cumplimiento * 100).toFixed(1)}%`
                          : "—"
                      }
                      unidad={
                        ultimoDia.real
                          ? `${numero(ultimoDia.real)}/${numero(ultimoDia.meta)}`
                          : undefined
                      }
                      estado={estadoUltimoDia}
                      destacado
                    />
                  </div>

                  {ultimoDia.fecha && (
                    <div
                      className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${TEMA[estadoUltimoDia].border} ${TEMA[estadoUltimoDia].bg}`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`h-2 w-2 rounded-full ${TEMA[estadoUltimoDia].dot}`}
                        />
                        <p className="text-sm font-semibold text-slate-700">
                          Cierre del {formatearFecha(ultimoDia.fecha)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm tabular-nums">
                        <span className="text-slate-600">
                          Real:{" "}
                          <b className="text-slate-900">
                            {numero(ultimoDia.real)}
                          </b>{" "}
                          carr.
                        </span>
                        <span className="text-slate-600">
                          Meta:{" "}
                          <b className="text-slate-900">
                            {numero(ultimoDia.meta)}
                          </b>{" "}
                          carr.
                        </span>
                        <span className="text-slate-600">
                          Cumplimiento:{" "}
                          <b className={TEMA[estadoUltimoDia].text}>
                            {ultimoDia.cumplimiento != null
                              ? `${(ultimoDia.cumplimiento * 100).toFixed(1)}%`
                              : "—"}
                          </b>
                        </span>
                        <span className="text-slate-600">
                          Brecha:{" "}
                          <b
                            className={
                              ultimoDia.brecha >= 0
                                ? "text-emerald-600"
                                : "text-rose-600"
                            }
                          >
                            {ultimoDia.brecha >= 0 ? "+" : ""}
                            {numero(ultimoDia.brecha)}
                          </b>
                        </span>
                      </div>
                    </div>
                  )}

                  <TrendChart datos={produccionAcumulada} dark={false} />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
                <section
                  className={`rounded-2xl border bg-white p-6 shadow-sm ${TEMA[estadoOEE].border}`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                        Eficiencia global
                      </p>
                      <h2 className="text-xl font-black text-slate-900">
                        OEE Global
                      </h2>
                    </div>
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${TEMA[estadoOEE].dot}`}
                      aria-hidden
                    />
                  </div>

                  <Gauge
                    valor={oee.oee}
                    meta={METAS.OEE}
                    titulo="Overall Equipment Effectiveness"
                    subtitulo="Disponibilidad × Desempeño × Calidad"
                  />

                  <div className="mt-5 grid grid-cols-3 gap-3">
                    <KpiCard
                      titulo="Disponibilidad"
                      valor={
                        oee.disponibilidad != null
                          ? `${(oee.disponibilidad * 100).toFixed(1)}%`
                          : "—"
                      }
                      variacion={oee.tendencia.disponibilidad}
                      estado={estadoDisp}
                    />
                    <KpiCard
                      titulo="Desempeño"
                      valor={
                        oee.desempeno != null
                          ? `${(oee.desempeno * 100).toFixed(1)}%`
                          : "—"
                      }
                      variacion={oee.tendencia.desempeno}
                      estado={estadoDes}
                    />
                    <KpiCard
                      titulo="Calidad"
                      valor={
                        oee.calidad != null
                          ? `${(oee.calidad * 100).toFixed(1)}%`
                          : "—"
                      }
                      variacion={oee.tendencia.calidad}
                      estado={estadoCal}
                    />
                  </div>
                </section>

                <section
                  className={`rounded-2xl border bg-white p-6 shadow-sm ${TEMA[estadoDisp].border}`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                        Mantenimiento
                      </p>
                      <h2 className="text-xl font-black text-slate-900">
                        Disponibilidad Operativa
                      </h2>
                    </div>
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${TEMA[estadoDisp].dot}`}
                      aria-hidden
                    />
                  </div>

                  <Gauge
                    valor={oee.disponibilidad}
                    meta={METAS.DISPONIBILIDAD}
                    titulo="Tiempo operativo vs programado"
                    subtitulo="Indicador clave de confiabilidad"
                  />

                  <div className="mt-4">
                    <KpiCard
                      titulo="% de Interrupciones · Meta ≤ 3%"
                      valor={oee.interrupciones == null ? "—" : `${(oee.interrupciones * 100).toFixed(1)}%`}
                      estado={oee.interrupciones == null ? "gris" : oee.interrupciones <= 1 - METAS.DISPONIBILIDAD + 1e-12 ? "verde" : "rojo"}
                    />
                  </div>
                  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                      Lectura ejecutiva
                    </p>
                    <p className="mt-1 text-sm text-slate-700">
                      {oee.disponibilidad == null
                        ? "Sin información suficiente para evaluar la disponibilidad del período."
                        : oee.disponibilidad >= METAS.DISPONIBILIDAD
                        ? "La planta opera dentro del estándar de confiabilidad definido por la dirección."
                        : oee.disponibilidad >= METAS.DISPONIBILIDAD * 0.98
                        ? "Desempeño cercano a la meta. Vigilar paros no planeados recurrentes."
                        : "Por debajo de la meta: revisar plan de mantenimiento y causas de paro."}
                    </p>
                  </div>
                </section>
              </div>

              <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-400">
                <span>
                  Metas: OEE {(METAS.OEE * 100).toFixed(2)}% · Disponibilidad{" "}
                  {(METAS.DISPONIBILIDAD * 100).toFixed(2)}% · Calidad{" "}
                  {(METAS.CALIDAD * 100).toFixed(2)}% · Desempeño{" "}
                  {(METAS.DESEMPENO * 100).toFixed(2)}%
                </span>
                {rango.fin && (
                  <span className="tabular-nums">
                    Información validada al {formatearFecha(rango.fin)}
                  </span>
                )}
              </footer>
            </>
          )}
        </div>
      </div>
    );
  }

  /* =========================================================
     MODO TV — PORTAL A BODY, OCUPA TODO EL VIEWPORT
  ========================================================= */
  return createPortal(
    <main
      className="fixed inset-0 overflow-hidden"
      style={{
        background: TV.bgGrad,
        color: TV.textoPrimario,
        zIndex: 9999,
        width: "100vw",
        height: "100vh",
      }}
    >
      {/* Barra de progreso */}
      {!pausado && (
        <div
          className="absolute top-0 left-0 right-0 z-30 h-1"
          style={{ backgroundColor: TV.panelBorder }}
        >
          <div
            key={pantalla}
            className="h-full"
            style={{
              backgroundColor: TV.acento,
              animation: `progreso ${DURACION}ms linear forwards`,
            }}
          />
        </div>
      )}

      {/* Grid: header arriba, contenido debajo */}
      <div
        className="grid h-full w-full"
        style={{ gridTemplateRows: "auto 1fr" }}
      >
        {/* Header */}
        <header
          className="z-20 flex items-center justify-between"
          style={{
            padding: "1.5vh 2vw",
            backgroundColor: TV.headerBg,
            borderBottom: `3px solid ${TV.acento}`,
          }}
        >
          <div className="flex items-center" style={{ gap: "1vw" }}>
            <div
              className="flex items-center justify-center rounded-xl"
              style={{
                width: "clamp(2.5rem, 4vh, 4rem)",
                height: "clamp(2.5rem, 4vh, 4rem)",
                backgroundColor: TV.acento,
                color: TV.headerBg,
              }}
            >
              <span
                className="font-black"
                style={{ fontSize: "clamp(1rem, 2vh, 1.75rem)" }}
              >
                ◈
              </span>
            </div>
            <div>
              <p
                className="font-bold uppercase"
                style={{
                  color: TV.acento,
                  fontSize: "clamp(0.6rem, 1.2vh, 0.9rem)",
                  letterSpacing: "0.28em",
                }}
              >
                Grupo AG · Planta Transmetal
              </p>
              <p
                style={{
                  color: TV.headerText,
                  fontSize: "clamp(0.7rem, 1.4vh, 1rem)",
                }}
              >
                {etiquetaPeriodo}
              </p>
            </div>
          </div>

          <RelojEnVivo claro />
        </header>

        {/* Contenido rotativo */}
        <div
          className="relative flex min-h-0 w-full items-center justify-center"
          style={{
            paddingLeft: "3vw",
            paddingRight: "3vw",
            paddingTop: "2vh",
            paddingBottom: "10vh",
          }}
        >
          <div
            className="h-full w-full"
            style={{ maxWidth: "min(1700px, 94vw)", margin: "0 auto" }}
          >
            {loading ? (
              <div className="flex h-full items-center justify-center">
                <p className="text-slate-500 text-2xl">Cargando datos…</p>
              </div>
            ) : sinDatos ? (
              <div className="flex h-full items-center justify-center">
                <p className="text-slate-500 text-2xl text-center">
                  {rango.futuro
                    ? "El período seleccionado aún no ha ocurrido."
                    : "Aún no hay días cerrados para el período."}
                </p>
              </div>
            ) : (
              <div
                key={pantalla}
                className="flex h-full w-full items-stretch"
                style={{ animation: "fadeIn 600ms ease-out" }}
              >
                {pantalla === 0 && <PantallaSeguridad seguridad={seguridad} />}
                {pantalla === 1 && (
                  <PantallaProduccion
                    totalActual={totalActual}
                    cumplimientoProd={cumplimientoProd}
                    brechaProd={brechaProd}
                    estadoProd={estadoProd}
                    ultimoDia={ultimoDia}
                    estadoUltimoDia={estadoUltimoDia}
                    produccionAcumulada={produccionAcumulada}
                    diaSeleccionado={diaSeleccionado}
                  />
                )}
                {pantalla === 2 && (
                  <PantallaOEE
                    oee={oee}
                    estadoOEE={estadoOEE}
                    estadoDisp={estadoDisp}
                    estadoDes={estadoDes}
                    estadoCal={estadoCal}
                  />
                )}
                {pantalla === 3 && (
                  <PantallaDisponibilidad oee={oee} estadoDisp={estadoDisp} />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Controles inferiores */}
      <div
        className={`absolute left-1/2 z-30 flex -translate-x-1/2 items-center rounded-full transition-opacity duration-500 ${
          controlesVisibles ? "opacity-100" : "opacity-0"
        }`}
        style={{
          bottom: "2vh",
          gap: "1vw",
          padding: "0.75vh 1.5vw",
          backgroundColor: "rgba(255, 255, 255, 0.95)",
          border: `1px solid ${TV.panelBorder}`,
          boxShadow: "0 8px 24px rgba(0, 61, 165, 0.15)",
          backdropFilter: "blur(8px)",
        }}
      >
        <button
          onClick={() =>
            setPantalla((p) => (p - 1 + TOTAL_PANTALLAS) % TOTAL_PANTALLAS)
          }
          aria-label="Pantalla anterior"
          className="hover:opacity-70 text-lg"
          style={{ color: TV.headerBg }}
        >
          ◀
        </button>

        <div className="flex items-center gap-2">
          {Array.from({ length: TOTAL_PANTALLAS }).map((_, i) => (
            <button
              key={i}
              onClick={() => setPantalla(i)}
              aria-label={`Ir a pantalla ${i + 1}`}
              aria-current={i === pantalla ? "true" : undefined}
              className={`h-2 rounded-full transition-all ${
                i === pantalla ? "w-8" : "w-2 hover:opacity-70"
              }`}
              style={{
                backgroundColor: i === pantalla ? TV.headerBg : TV.panelBorder,
              }}
            />
          ))}
        </div>

        <button
          onClick={() => setPausado((p) => !p)}
          aria-label={pausado ? "Reanudar rotación" : "Pausar rotación"}
          className="hover:opacity-70 text-sm"
          style={{ color: TV.headerBg }}
        >
          {pausado ? "▶" : "⏸"}
        </button>

        <button
          onClick={() => setPantalla((p) => (p + 1) % TOTAL_PANTALLAS)}
          aria-label="Pantalla siguiente"
          className="hover:opacity-70 text-lg"
          style={{ color: TV.headerBg }}
        >
          ▶
        </button>

        <div className="h-5 w-px" style={{ backgroundColor: TV.panelBorder }} />

        <button
          onClick={async () => {
            try {
              if (document.fullscreenElement) await document.exitFullscreen();
            } catch (err) {
              console.warn(err);
            }
            setModoTV(false);
          }}
          aria-label="Salir de modo TV"
          className="text-xs font-bold uppercase tracking-wider hover:opacity-70"
          style={{ color: "#E11D48" }}
        >
          ✕ Salir
        </button>
      </div>

      <style>{`
        @keyframes progreso {
          from { width: 0%; }
          to { width: 100%; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </main>,
    document.body
  );
}
