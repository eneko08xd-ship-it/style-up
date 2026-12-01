import type { AnalisisPrenda } from '@/gemini';

const CLAVE_USUARIOS = 'styleai.usuarios';
const CLAVE_SESION = 'styleai.sesion';
const CLAVE_ARMARIOS = 'styleai.armarios';

export type Usuario = {
  id: string;
  nombre: string;
};

export type PrendaGuardada = {
  id: string;
  fecha: string;
  miniatura: string;
  analisis: AnalisisPrenda;
};

function leerJson<T>(clave: string, respaldo: T): T {
  try {
    const bruto = localStorage.getItem(clave);
    if (!bruto) return respaldo;
    return JSON.parse(bruto) as T;
  } catch {
    return respaldo;
  }
}

function normalizar(nombre: string) {
  return nombre.trim().toLocaleLowerCase('es');
}

function leerUsuarios(): Usuario[] {
  const lista = leerJson<Usuario[]>(CLAVE_USUARIOS, []);
  return Array.isArray(lista) ? lista : [];
}

export function leerSesion(): Usuario | null {
  const id = localStorage.getItem(CLAVE_SESION);
  if (!id) return null;
  return leerUsuarios().find((usuario) => usuario.id === id) ?? null;
}

export function cerrarSesion() {
  localStorage.removeItem(CLAVE_SESION);
}

export function entrar(nombre: string): Usuario {
  const limpio = nombre.trim();
  if (!limpio) throw new Error('Escribe tu nombre para entrar.');
  const usuarios = leerUsuarios();
  let usuario = usuarios.find((item) => normalizar(item.nombre) === normalizar(limpio));
  if (!usuario) {
    usuario = { id: crypto.randomUUID(), nombre: limpio };
    usuarios.push(usuario);
    localStorage.setItem(CLAVE_USUARIOS, JSON.stringify(usuarios));
  }
  localStorage.setItem(CLAVE_SESION, usuario.id);
  return usuario;
}

export function renombrar(id: string, nombre: string): Usuario {
  const limpio = nombre.trim();
  if (!limpio) throw new Error('Escribe un nombre.');
  const usuarios = leerUsuarios();
  const ocupado = usuarios.some(
    (usuario) => usuario.id !== id && normalizar(usuario.nombre) === normalizar(limpio),
  );
  if (ocupado) throw new Error('Ese nombre ya tiene un armario. Entra con él para verlo.');
  const actual = usuarios.find((usuario) => usuario.id === id);
  if (!actual) throw new Error('No hay una sesión activa.');
  actual.nombre = limpio;
  localStorage.setItem(CLAVE_USUARIOS, JSON.stringify(usuarios));
  return actual;
}

export function leerArmario(usuarioId: string): PrendaGuardada[] {
  const todos = leerJson<Record<string, PrendaGuardada[]>>(CLAVE_ARMARIOS, {});
  const lista = todos[usuarioId];
  return Array.isArray(lista) ? lista : [];
}

export function obtenerResumenArmario(usuarioId: string): string {
  const prendas = leerArmario(usuarioId);
  if (prendas.length === 0) return '';

  return prendas
    .map(
      (p, indice) =>
        `${indice + 1}. ${p.analisis.prenda_detectada} (Color: ${p.analisis.color}, Estilo: ${p.analisis.estilo}, Ocasión: ${p.analisis.ocasion})`,
    )
    .join('\n');
}

function cargarImagen(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const imagen = new Image();
    imagen.onload = () => resolve(imagen);
    imagen.onerror = () => reject(new Error('No se pudo leer la foto.'));
    imagen.src = url;
  });
}

export async function comprimirMiniatura(archivo: File): Promise<string> {
  const url = URL.createObjectURL(archivo);
  try {
    const imagen = await cargarImagen(url);
    const maximo = 650;
    const escala = Math.min(1, maximo / Math.max(imagen.width, imagen.height));
    const ancho = Math.max(1, Math.round(imagen.width * escala));
    const alto = Math.max(1, Math.round(imagen.height * escala));
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const contexto = lienzo.getContext('2d');
    if (!contexto) throw new Error('No se pudo preparar la miniatura.');
    contexto.drawImage(imagen, 0, 0, ancho, alto);
    return lienzo.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepararImagenParaGemini(
  archivo: File,
): Promise<{ base64: string; mimeType: string }> {
  const url = URL.createObjectURL(archivo);
  try {
    const imagen = await cargarImagen(url);
    const maximo = 1024;
    const escala = Math.min(1, maximo / Math.max(imagen.width, imagen.height));
    const ancho = Math.max(1, Math.round(imagen.width * escala));
    const alto = Math.max(1, Math.round(imagen.height * escala));
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const contexto = lienzo.getContext('2d');
    if (!contexto) throw new Error('No se pudo procesar la imagen.');
    contexto.drawImage(imagen, 0, 0, ancho, alto);
    const dataUrl = lienzo.toDataURL('image/jpeg', 0.85);
    const base64 = dataUrl.split(',')[1] ?? '';
    return { base64, mimeType: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function guardarPrenda(
  usuarioId: string,
  datos: { miniatura: string; analisis: AnalisisPrenda },
): PrendaGuardada[] {
  const prenda: PrendaGuardada = {
    id: crypto.randomUUID(),
    fecha: new Date().toISOString(),
    miniatura: datos.miniatura,
    analisis: datos.analisis,
  };
  const todos = leerJson<Record<string, PrendaGuardada[]>>(CLAVE_ARMARIOS, {});
  let siguientes = [prenda, ...(Array.isArray(todos[usuarioId]) ? todos[usuarioId] : [])];
  todos[usuarioId] = siguientes;

  const escribir = () => localStorage.setItem(CLAVE_ARMARIOS, JSON.stringify(todos));
  try {
    escribir();
  } catch {
    while (siguientes.length > 1) {
      siguientes = siguientes.slice(0, -1);
      todos[usuarioId] = siguientes;
      try {
        escribir();
        return siguientes;
      } catch {
        // La miniatura nueva no cabe: se descartan las prendas más antiguas.
      }
    }
    throw new Error('El armario local está lleno. Elimina alguna prenda para guardar esta.');
  }
  return siguientes;
}

export function eliminarPrenda(usuarioId: string, prendaId: string): PrendaGuardada[] {
  const todos = leerJson<Record<string, PrendaGuardada[]>>(CLAVE_ARMARIOS, {});
  const siguientes = (todos[usuarioId] ?? []).filter((prenda) => prenda.id !== prendaId);
  todos[usuarioId] = siguientes;
  localStorage.setItem(CLAVE_ARMARIOS, JSON.stringify(todos));
  return siguientes;
}