import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Sparkles,
  Upload,
  ImageIcon,
  X,
  Search,
  Palette,
  CalendarDays,
  ScanSearch,
  Shirt,
  AlertCircle,
  Trash2,
  UserRound,
} from 'lucide-react';
import { analizarPrenda, type AnalisisPrenda, type Sugerencia } from '@/gemini';
import {
  cerrarSesion,
  comprimirMiniatura,
  eliminarPrenda,
  entrar,
  guardarPrenda,
  leerArmario,
  leerSesion,
  obtenerResumenArmario,
  prepararImagenParaGemini,
  renombrar,
  type PrendaGuardada,
  type Usuario,
} from '@/armario';

type Pestana = 'analizar' | 'armario';

type Pendiente = {
  miniatura: string;
  analisis: AnalisisPrenda;
};

function formatearFecha(iso: string) {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function inicial(nombre: string) {
  return nombre.trim().charAt(0).toLocaleUpperCase('es') || '?';
}

function LogoArmario() {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-8 w-8 shrink-0"
      aria-hidden="true"
    >
      {/* Estructura del armario */}
      <rect
        x="3.5"
        y="2.5"
        width="25"
        height="25"
        rx="3.5"
        fill="#132d52"
        stroke="#2dd4bf"
        strokeWidth="2"
      />
      {/* Patas */}
      <path
        d="M8 27.5v2.5M24 27.5v2.5"
        stroke="#2dd4bf"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Signo de interrogación en tono intermedio */}
      <path
        d="M12.2 10.2a3.9 3.9 0 0 1 7.6 1.1c0 2.5-3.8 3.2-3.8 5.6"
        stroke="#14b8a6"
        strokeOpacity="0.75"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle
        cx="16"
        cy="21.5"
        r="1.75"
        fill="#14b8a6"
        fillOpacity="0.75"
      />
      {/* División central marcada de las puertas */}
      <line
        x1="16"
        y1="2.5"
        x2="16"
        y2="27.5"
        stroke="#2dd4bf"
        strokeWidth="1.8"
        strokeOpacity="0.9"
      />
      {/* Tiradores de las puertas */}
      <path
        d="M13.3 14v3M18.7 14v3"
        stroke="#2dd4bf"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
    </svg>
  );
}
function IconoPrenda() {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/25">
      <Shirt className="h-5 w-5 text-white" strokeWidth={1.5} />
    </div>
  );
}

function TarjetaSugerencia({
  sugerencia,
  desdeArmario,
}: {
  sugerencia: Sugerencia;
  desdeArmario?: boolean;
}) {
  const abrirBusqueda = () => {
    const query = encodeURIComponent(sugerencia.nombre);
    window.open(`https://www.google.com/search?tbm=shop&q=${query}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#cde3e6] bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#14b8a6] hover:shadow-lg">
      <div
        className="relative flex h-36 items-center justify-center transition-transform duration-300"
        style={{ backgroundColor: sugerencia.color_hex }}
      >
        <IconoPrenda />
        {desdeArmario && (
          <span className="absolute left-3 top-3 rounded-full bg-[#0b1f3a]/85 px-2.5 py-1 text-[11px] font-medium text-[#5eead4] backdrop-blur-sm">
            En tu armario
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-medium leading-snug tracking-tight text-[#0b1f3a]">
          {sugerencia.nombre}
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-[#3b556e]">{sugerencia.motivo}</p>
        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={abrirBusqueda}
            className="inline-flex items-center gap-2 rounded-full border border-[#99d5db] px-4 py-2 text-xs font-medium text-[#0b1f3a] transition-all duration-200 group-hover:border-[#0d9488] group-hover:bg-[#0d9488] group-hover:text-white active:scale-95"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={2} />
            {desdeArmario ? 'Ver referencias' : 'Buscar similar'}
          </button>
          <span
            className="h-6 w-6 rounded-full border border-[#cde3e6]"
            style={{ backgroundColor: sugerencia.color_hex }}
            title={sugerencia.color_hex}
          />
        </div>
      </div>
    </article>
  );
}

function BloqueAnalisis({
  analisis,
  desdeArmario,
}: {
  analisis: AnalisisPrenda;
  desdeArmario?: boolean;
}) {
  return (
    <div className="space-y-10">
      <div className="rounded-2xl border border-[#cde3e6] bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0b1f3a]">
            <ScanSearch className="h-5 w-5 text-[#2dd4bf]" strokeWidth={1.5} />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-[#0b1f3a]">
            Análisis de la prenda
          </h2>
        </div>
        <div className="grid gap-6 sm:grid-cols-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.15em] text-[#0d9488]">
              <Shirt className="h-4 w-4" strokeWidth={1.5} /> Prenda
            </div>
            <p className="text-sm leading-relaxed text-[#0b1f3a]">{analisis.prenda_detectada}</p>
          </div>
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.15em] text-[#0d9488]">
              <Palette className="h-4 w-4" strokeWidth={1.5} /> Color
            </div>
            <p className="text-sm leading-relaxed text-[#0b1f3a]">{analisis.color}</p>
          </div>
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.15em] text-[#0d9488]">
              <Sparkles className="h-4 w-4" strokeWidth={1.5} /> Estilo
            </div>
            <p className="text-sm leading-relaxed text-[#0b1f3a]">{analisis.estilo}</p>
          </div>
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.15em] text-[#0d9488]">
              <CalendarDays className="h-4 w-4" strokeWidth={1.5} /> Ocasión
            </div>
            <p className="text-sm leading-relaxed text-[#0b1f3a]">{analisis.ocasion}</p>
          </div>
        </div>
      </div>

      <div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-[#0b1f3a]">
            {desdeArmario ? 'Outfit creado con prendas de tu armario' : 'Prendas sugeridas para ti'}
          </h2>
          {desdeArmario && (
            <span className="rounded-full bg-[#0d9488] px-3.5 py-1 text-xs font-medium text-white shadow-sm">
              Modo Mi Armario activo
            </span>
          )}
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          {analisis.prendas_sugeridas.map((sugerencia, idx) => (
            <TarjetaSugerencia
              key={`${sugerencia.nombre}-${sugerencia.color_hex}-${idx}`}
              sugerencia={sugerencia}
              desdeArmario={desdeArmario}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [pestana, setPestana] = useState<Pestana>('analizar');
  const [usuario, setUsuario] = useState<Usuario | null>(() => leerSesion());
  const [prendas, setPrendas] = useState<PrendaGuardada[]>(() => {
    const sesion = leerSesion();
    return sesion ? leerArmario(sesion.id) : [];
  });
  const [soloArmario, setSoloArmario] = useState<boolean>(false);
  const [ultimoAnalisisFueArmario, setUltimoAnalisisFueArmario] = useState<boolean>(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [nombrePerfil, setNombrePerfil] = useState('');
  const [errorPerfil, setErrorPerfil] = useState('');
  const [imagen, setImagen] = useState<string | null>(null);
  const [analisis, setAnalisis] = useState<AnalisisPrenda | null>(null);
  const [analizando, setAnalizando] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [seleccion, setSeleccion] = useState<PrendaGuardada | null>(null);
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const perfilRef = useRef<HTMLDivElement>(null);
  const usuarioRef = useRef(usuario);
  usuarioRef.current = usuario;
  const soloArmarioRef = useRef(soloArmario);
  soloArmarioRef.current = soloArmario;

  const armarioDisponible = Boolean(usuario && prendas.length > 0);

  useEffect(() => {
    if (!armarioDisponible && soloArmario) {
      setSoloArmario(false);
    }
  }, [armarioDisponible, soloArmario]);

  useEffect(() => {
    if (!perfilAbierto) return;
    const cerrarSiFuera = (evento: MouseEvent) => {
      if (!perfilRef.current?.contains(evento.target as Node)) setPerfilAbierto(false);
    };
    document.addEventListener('mousedown', cerrarSiFuera);
    return () => document.removeEventListener('mousedown', cerrarSiFuera);
  }, [perfilAbierto]);

  useEffect(() => {
    if (!aviso) return;
    const temporizador = window.setTimeout(() => setAviso(''), 3500);
    return () => window.clearTimeout(temporizador);
  }, [aviso]);

  const guardarEnCuenta = useCallback((cuenta: Usuario, lote: Pendiente[]) => {
    let lista = leerArmario(cuenta.id);
    for (const item of [...lote].reverse()) {
      lista = guardarPrenda(cuenta.id, item);
    }
    setPrendas(lista);
    setAviso(
      lote.length === 1
        ? `Guardada en el armario de ${cuenta.nombre}`
        : `${lote.length} prendas guardadas en el armario de ${cuenta.nombre}`,
    );
  }, []);

  const procesarArchivo = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setError('Ese archivo no es una imagen. Prueba con JPG o PNG.');
        return;
      }
      if (file.size > 10_000_000) {
        setError('La foto supera los 10 MB. Sube una imagen más ligera.');
        return;
      }

      const cuenta = usuarioRef.current;
      const usarModoArmario = soloArmarioRef.current;

      if (usarModoArmario && (!cuenta || leerArmario(cuenta.id).length === 0)) {
        setError(
          'Activa tu sesión y guarda al menos 1 prenda antes, o desmarca "Combinar solo con ropa de Mi Armario".',
        );
        return;
      }

      setError('');
      setAnalisis(null);
      setAviso('');
      setAnalizando(true);
      setPestana('analizar');

      const url = URL.createObjectURL(file);
      setImagen((anterior) => {
        if (anterior) URL.revokeObjectURL(anterior);
        return url;
      });

      try {
        const { base64, mimeType } = await prepararImagenParaGemini(file);
        const resumenArmario =
          usarModoArmario && cuenta ? obtenerResumenArmario(cuenta.id) : undefined;

        const resultado = await analizarPrenda(base64, mimeType, resumenArmario);
        setUltimoAnalisisFueArmario(Boolean(resumenArmario));
        setAnalisis(resultado);

        const miniatura = await comprimirMiniatura(file);
        const pendiente = { miniatura, analisis: resultado };
        if (cuenta) {
          guardarEnCuenta(cuenta, [pendiente]);
        } else {
          setPendientes((previas) => [pendiente, ...previas]);
          setPerfilAbierto(true);
          setAviso('Entra con tu nombre para guardar esta prenda en el armario.');
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo analizar la foto. Inténtalo de nuevo.');
      } finally {
        setAnalizando(false);
      }
    },
    [guardarEnCuenta],
  );

  const limpiar = () => {
    if (imagen) URL.revokeObjectURL(imagen);
    setImagen(null);
    setAnalisis(null);
    setError('');
    setAviso('');
  };

  const enviarPerfil = (evento: FormEvent) => {
    evento.preventDefault();
    try {
      if (usuario) {
        const actualizado = renombrar(usuario.id, nombrePerfil);
        if (pendientes.length > 0) {
          guardarEnCuenta(actualizado, pendientes);
          setPendientes([]);
        }
        setUsuario(actualizado);
        setPerfilAbierto(false);
        setErrorPerfil('');
        setAviso(`Perfil actualizado: ${actualizado.nombre}`);
        return;
      }
      const cuenta = entrar(nombrePerfil);
      if (pendientes.length > 0) guardarEnCuenta(cuenta, pendientes);
      else setPrendas(leerArmario(cuenta.id));
      setPendientes([]);
      setUsuario(cuenta);
      setPerfilAbierto(false);
      setNombrePerfil('');
      setErrorPerfil('');
    } catch (e) {
      setErrorPerfil(e instanceof Error ? e.message : 'No se pudo guardar el perfil.');
    }
  };

  const salir = () => {
    cerrarSesion();
    setUsuario(null);
    setPrendas([]);
    setSoloArmario(false);
    setSeleccion(null);
    setPerfilAbierto(false);
    setNombrePerfil('');
  };

  const quitarPrenda = (prenda: PrendaGuardada) => {
    if (!usuario) return;
    const lista = eliminarPrenda(usuario.id, prenda.id);
    setPrendas(lista);
    setSeleccion((actual) => (actual?.id === prenda.id ? null : actual));
  };

  const abrirPerfil = () => {
    setNombrePerfil(usuario?.nombre ?? '');
    setErrorPerfil('');
    setPerfilAbierto((abierto) => !abierto);
  };

  return (
    <div className="min-h-screen bg-[#f2f8fa] text-[#0b1f3a]">
      <header className="sticky top-0 z-20 border-b border-[#16345c] bg-[#0b1f3a]/95 text-white backdrop-blur">
        <div className="mx-auto grid max-w-5xl grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-4 py-3 sm:grid-cols-[auto_1fr_auto] sm:px-6">
          <div className="flex items-center gap-2.5">
            <LogoArmario />
            <span className="text-lg font-semibold tracking-tight text-white">Style up</span>
          </div>

          <nav className="col-span-2 flex justify-center sm:col-span-1 sm:col-start-2" aria-label="Secciones">
            <div className="flex items-center gap-1 rounded-full bg-[#132d52] p-1">
              <button
                type="button"
                onClick={() => setPestana('analizar')}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  pestana === 'analizar'
                    ? 'bg-[#0d9488] font-medium text-white shadow-sm'
                    : 'text-[#cbd5e1] hover:text-white'
                }`}
              >
                Analizar Prenda
              </button>
              <button
                type="button"
                onClick={() => setPestana('armario')}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm transition ${
                  pestana === 'armario'
                    ? 'bg-[#0d9488] font-medium text-white shadow-sm'
                    : 'text-[#cbd5e1] hover:text-white'
                }`}
              >
                Mi Armario
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#0b1f3a] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[#2dd4bf]">
                  {prendas.length}
                </span>
              </button>
            </div>
          </nav>

          <div className="relative justify-self-end" ref={perfilRef}>
            <button
              type="button"
              onClick={abrirPerfil}
              className="inline-flex items-center gap-2 rounded-full border border-[#23487a] bg-[#132d52] py-1.5 pl-1.5 pr-3 text-sm text-white transition hover:border-[#2dd4bf]"
              aria-expanded={perfilAbierto}
              aria-haspopup="dialog"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0d9488] text-xs font-semibold text-white">
                {usuario ? inicial(usuario.nombre) : <UserRound className="h-4 w-4" strokeWidth={1.75} />}
              </span>
              <span className="max-w-28 truncate">{usuario ? usuario.nombre : 'Entrar'}</span>
            </button>

            {perfilAbierto && (
              <div className="absolute right-0 top-12 w-72 rounded-2xl border border-[#cde3e6] bg-white p-4 text-[#0b1f3a] shadow-xl">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#0d9488]">Tu perfil</p>
                <p className="mt-2 text-sm leading-relaxed text-[#3b556e]">
                  {usuario
                    ? 'Tu armario se guarda en este navegador, solo para este nombre.'
                    : pendientes.length > 0
                      ? 'Escribe tu nombre y la prenda que acabas de analizar se guardará en tu armario.'
                      : 'Entra con tu nombre para guardar y ver tus prendas.'}
                </p>
                <form onSubmit={enviarPerfil} className="mt-4 space-y-3">
                  <label className="block text-xs text-[#3b556e]" htmlFor="nombre-perfil">
                    Nombre
                  </label>
                  <input
                    id="nombre-perfil"
                    value={nombrePerfil}
                    onChange={(evento) => setNombrePerfil(evento.target.value)}
                    placeholder="Cómo quieres aparecer"
                    autoFocus
                    className="w-full rounded-xl border border-[#99d5db] px-3 py-2 text-sm outline-none transition focus:border-[#0d9488]"
                  />
                  {errorPerfil && <p className="text-sm text-red-700">{errorPerfil}</p>}
                  <button
                    type="submit"
                    className="w-full rounded-full bg-[#0b1f3a] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#0d9488]"
                  >
                    {usuario ? 'Guardar nombre' : 'Iniciar sesión'}
                  </button>
                </form>
                {usuario && (
                  <button
                    type="button"
                    onClick={salir}
                    className="mt-2 w-full rounded-full px-4 py-2 text-sm text-[#3b556e] transition hover:bg-[#e6f4f5] hover:text-[#0b1f3a]"
                  >
                    Cerrar sesión
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        {pestana === 'analizar' ? (
          <>
            <section className="pt-16 pb-10 text-center sm:pt-24">
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.3em] text-[#0d9488]">
                Tu armario, reinterpretado
              </p>
              <h1 className="mx-auto max-w-2xl text-4xl font-semibold leading-[1.15] tracking-tight text-[#0b1f3a] sm:text-6xl">
                Descubre qué ponerte
                <span className="block italic font-normal text-[#0d9488]">cada mañana</span>
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#3b556e]">
                Sube una foto de tu prenda y la inteligencia artificial de Google Gemini creará un conjunto ideal para ti.
              </p>

              <div className="mt-7 flex justify-center">
                <label
                  title={
                    !armarioDisponible
                      ? 'Guarda al menos una prenda en Mi Armario para activar esta opción'
                      : undefined
                  }
                  className={`inline-flex items-center gap-3 rounded-full border px-5 py-2.5 text-sm shadow-sm transition ${
                    armarioDisponible
                      ? 'cursor-pointer border-[#99d5db] bg-white hover:border-[#0d9488]'
                      : 'cursor-not-allowed border-[#cde3e6] bg-white/60 opacity-60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={soloArmario}
                    disabled={!armarioDisponible}
                    onChange={(e) => setSoloArmario(e.target.checked)}
                    className="h-4 w-4 accent-[#0d9488] disabled:cursor-not-allowed"
                  />
                  <span className="font-medium text-[#0b1f3a]">
                    Combinar solo con ropa de Mi Armario
                  </span>
                  <span className="rounded-full bg-[#e6f4f5] px-2.5 py-0.5 text-xs font-medium text-[#0d9488]">
                    {prendas.length} disponibles
                  </span>
                </label>
              </div>
            </section>

            <section
              onDragOver={(e) => {
                e.preventDefault();
                setArrastrando(true);
              }}
              onDragLeave={() => setArrastrando(false)}
              onDrop={(e) => {
                e.preventDefault();
                setArrastrando(false);
                procesarArchivo(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-2xl border-2 border-dashed bg-white/85 p-8 transition-all duration-300 sm:p-12 ${
                arrastrando
                  ? 'border-[#0d9488] bg-[#e6f4f5] scale-[1.01]'
                  : 'border-[#99d5db] hover:border-[#0d9488]'
              }`}
            >
              {!imagen ? (
                <div className="flex flex-col items-center text-center">
                  <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#0b1f3a] shadow-md">
                    <Upload className="h-7 w-7 text-[#2dd4bf]" strokeWidth={1.75} />
                  </div>
                  <h2 className="text-xl font-medium tracking-tight text-[#0b1f3a]">
                    Arrastra y suelta o sube una foto de tu prenda
                  </h2>
                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#3b556e]">
                    JPG o PNG, hasta 10 MB. Cuanto más nítida sea la foto, mejor será el análisis.
                  </p>
                  <button
                    onClick={() => inputRef.current?.click()}
                    className="mt-6 rounded-full bg-[#0b1f3a] px-7 py-3 text-sm font-medium text-white transition-all duration-200 hover:bg-[#0d9488] hover:shadow-lg active:scale-95"
                  >
                    Elegir foto
                  </button>
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => procesarArchivo(e.target.files?.[0])}
                  />
                  {error && (
                    <p className="mt-4 flex items-center gap-2 text-sm text-red-700">
                      <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} /> {error}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-stretch">
                  <div className="relative w-full max-w-xs shrink-0 overflow-hidden rounded-xl border border-[#cde3e6] shadow-md">
                    <img src={imagen} alt="Prenda subida" className="aspect-[4/5] w-full object-cover" />
                    <button
                      onClick={limpiar}
                      aria-label="Quitar foto"
                      className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#0b1f3a]/90 text-white shadow transition hover:bg-[#0d9488] active:scale-90"
                    >
                      <X className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                  <div className="flex flex-1 flex-col justify-center text-center sm:text-left">
                    <p className="text-sm font-medium text-[#0d9488]">Foto cargada correctamente</p>
                    {analizando && (
                      <div className="mt-5 flex items-center justify-center gap-3 text-[#0b1f3a] sm:justify-start">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#99d5db] border-t-[#0d9488]" />
                        <span className="text-sm">
                          {soloArmario
                            ? 'Buscando combinaciones en tu armario…'
                            : 'Gemini está analizando tu prenda…'}
                        </span>
                      </div>
                    )}
                    {error && (
                      <p className="mt-4 flex items-center justify-center gap-2 text-sm text-red-700 sm:justify-start">
                        <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} /> {error}
                      </p>
                    )}
                    {aviso && !error && <p className="mt-4 text-sm text-[#0b1f3a]">{aviso}</p>}
                    {!analizando && (analisis || error) && (
                      <button
                        onClick={limpiar}
                        className="mt-5 self-center rounded-full border border-[#0b1f3a] px-5 py-2.5 text-sm font-medium text-[#0b1f3a] transition hover:bg-[#0b1f3a] hover:text-white sm:self-start"
                      >
                        Probar con otra prenda
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>

            {analisis && (
              <section className="mt-12">
                <BloqueAnalisis analisis={analisis} desdeArmario={ultimoAnalisisFueArmario} />
              </section>
            )}

            {!analisis && !imagen && (
              <section className="mt-12 flex items-start gap-4 rounded-2xl border border-[#cde3e6] bg-white/80 p-6">
                <ImageIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#0d9488]" strokeWidth={1.75} />
                <p className="text-sm leading-relaxed text-[#3b556e]">
                  Consejo: si activas «Combinar solo con ropa de Mi Armario», Gemini elegirá prendas exclusivamente de tu colección guardada para proponerte un conjunto real con tu propia ropa.
                </p>
              </section>
            )}
          </>
        ) : (
          <section className="pt-10">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#0d9488]">
                  Colección
                </p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#0b1f3a] sm:text-4xl">
                  Mi Armario
                </h1>
                <p className="mt-2 text-sm text-[#3b556e]">
                  {usuario
                    ? `${prendas.length} ${prendas.length === 1 ? 'prenda guardada' : 'prendas guardadas'} de ${usuario.nombre}`
                    : 'Entra con tu nombre para ver tus prendas.'}
                </p>
              </div>
            </div>

            {!usuario ? (
              <div className="rounded-2xl border border-[#cde3e6] bg-white px-6 py-16 text-center">
                <p className="text-sm text-[#3b556e]">Tu armario aparece cuando inicias sesión.</p>
                <button
                  type="button"
                  onClick={abrirPerfil}
                  className="mt-5 rounded-full bg-[#0b1f3a] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#0d9488]"
                >
                  Iniciar sesión
                </button>
              </div>
            ) : prendas.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#99d5db] bg-white/80 px-6 py-16 text-center">
                <p className="text-sm text-[#3b556e]">
                  Todavía no hay prendas. Analiza una foto y se guardará aquí.
                </p>
                <button
                  type="button"
                  onClick={() => setPestana('analizar')}
                  className="mt-5 rounded-full bg-[#0b1f3a] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#0d9488]"
                >
                  Analizar prenda
                </button>
              </div>
            ) : (
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {prendas.map((prenda) => (
                  <li key={prenda.id} className="relative">
                    <button
                      type="button"
                      onClick={() => setSeleccion(prenda)}
                      className="w-full overflow-hidden rounded-2xl border border-[#cde3e6] bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#0d9488] hover:shadow-md"
                    >
                      <img
                        src={prenda.miniatura}
                        alt={prenda.analisis.prenda_detectada}
                        className="aspect-[4/5] w-full object-cover"
                      />
                      <div className="p-4 pr-12">
                        <h2 className="text-sm font-medium leading-snug tracking-tight text-[#0b1f3a]">
                          {prenda.analisis.prenda_detectada}
                        </h2>
                        <p className="mt-1 text-xs text-[#3b556e]">{formatearFecha(prenda.fecha)}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => quitarPrenda(prenda)}
                      aria-label={`Eliminar ${prenda.analisis.prenda_detectada} del armario`}
                      className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border border-[#cde3e6] bg-white text-[#0b1f3a] shadow-sm transition hover:border-red-200 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>

      {seleccion && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-[#0b1f3a]/50 p-4 backdrop-blur-xs sm:items-center"
          onClick={() => setSeleccion(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-prenda"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#cde3e6] bg-[#f2f8fa] p-5 shadow-xl sm:p-8"
            onClick={(evento) => evento.stopPropagation()}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#0d9488]">
                  Guardada el {formatearFecha(seleccion.fecha)}
                </p>
                <h2 id="titulo-prenda" className="mt-1 text-2xl font-semibold tracking-tight text-[#0b1f3a]">
                  {seleccion.analisis.prenda_detectada}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSeleccion(null)}
                aria-label="Cerrar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#99d5db] bg-white text-[#0b1f3a] hover:border-[#0d9488]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={seleccion.miniatura}
              alt=""
              className="mb-8 max-h-72 w-full rounded-xl border border-[#cde3e6] object-cover sm:max-w-xs"
            />
            <BloqueAnalisis analisis={seleccion.analisis} />
            <button
              type="button"
              onClick={() => quitarPrenda(seleccion)}
              className="mt-8 inline-flex items-center gap-2 rounded-full border border-red-200 bg-white px-5 py-2.5 text-sm text-red-700 transition hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              Eliminar del armario
            </button>
          </div>
        </div>
      )}

      <footer className="border-t border-[#cde3e6] bg-[#0b1f3a] py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-6 text-xs text-[#cbd5e1] sm:flex-row">
          <p>Style up — Moda con inteligencia artificial</p>
          <p>
            Soporte técnico y atención al usuario:{' '}
            <a
              href="mailto:soporte@styleup.es"
              className="font-medium text-[#2dd4bf] underline decoration-[#2dd4bf]/50 underline-offset-4 transition hover:text-white"
            >
              soporte@styleup.es
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}