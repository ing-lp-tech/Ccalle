// =====================================================================
// Ccalle Fábrica · Edge Function "empleados"
// Crea empleados, cambia contraseñas y elimina usuarios.
//
// Hace falta porque crear usuarios necesita la clave secreta (service_role),
// que NUNCA puede estar en la app. Acá corre dentro de Supabase y la toma sola.
// Solo la pueden usar los dueños.
//
// Cómo publicarla: Supabase → Edge Functions → Deploy a new function →
// Via Editor → nombre: empleados → pegar este archivo → Deploy function.
// Después, en la función → Details → desactivar "Verify JWT" y guardar
// (esta función ya comprueba sola que quien la usa sea un dueño activo).
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-region, x-supabase-api-version',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

/**
 * Clave secreta del proyecto. Supabase la pone sola en la función:
 * SUPABASE_SERVICE_ROLE_KEY (claves clásicas) o SUPABASE_SECRET_KEYS (claves nuevas sb_secret_…).
 */
function claveSecreta(): string {
  const clasica = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (clasica) return clasica;
  const nuevas = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (nuevas) {
    try {
      const valores = Object.values(JSON.parse(nuevas) as Record<string, string>);
      if (valores[0]) return valores[0];
    } catch {
      if (nuevas.startsWith('sb_secret_')) return nuevas;
    }
  }
  throw new Error('La función no encuentra la clave secreta del proyecto.');
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // La app hace un GET para saber si la función está publicada.
  if (req.method === 'GET') return json({ ok: true, funcion: 'empleados' });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, claveSecreta(), { auth: { persistSession: false, autoRefreshToken: false } });

    // 1) Quién llama: tiene que ser un dueño activo.
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    if (userError || !userData.user) return json({ error: 'Tu sesión venció. Volvé a iniciar sesión.' }, 401);
    const yo = userData.user.id;

    const { data: miPerfil, error: perfilLecturaError } = await admin
      .from('perfiles')
      .select('activo, rol:roles(es_dueno)')
      .eq('id', yo)
      .maybeSingle();
    if (perfilLecturaError) return json({ error: 'Falta ejecutar supabase/04_equipo.sql.' }, 500);
    const rol = miPerfil?.rol as { es_dueno?: boolean } | { es_dueno?: boolean }[] | null | undefined;
    const esDueno = Boolean(miPerfil?.activo && (Array.isArray(rol) ? rol[0]?.es_dueno : rol?.es_dueno));
    if (!esDueno) return json({ error: 'Solo los dueños pueden administrar empleados.' }, 403);

    const body = await req.json().catch(() => ({}));

    switch (body.accion) {
      // ---------- Crear empleado ----------
      case 'crear': {
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');
        const nombre = String(body.nombre ?? '').trim();
        const rolId = Number(body.rol_id);
        if (!nombre) return json({ error: 'Escribí el nombre.' }, 400);
        if (!EMAIL_RE.test(email)) return json({ error: 'El email no es válido.' }, 400);
        if (password.length < 8) return json({ error: 'La contraseña tiene que tener al menos 8 caracteres.' }, 400);
        if (!Number.isInteger(rolId) || rolId <= 0) return json({ error: 'Elegí un rol.' }, 400);

        const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { nombre } });
        if (error) {
          const msg = /already|registered|exists/i.test(error.message) ? 'Ya hay un usuario con ese email.' : error.message;
          return json({ error: msg }, 400);
        }
        // El perfil lo crea la base al crear el usuario; acá se completa con el rol elegido.
        const { error: perfilError } = await admin
          .from('perfiles')
          .upsert({ id: data.user.id, nombre, email, rol_id: rolId, activo: true }, { onConflict: 'id' });
        if (perfilError) {
          await admin.auth.admin.deleteUser(data.user.id); // no dejar un usuario a medias
          return json({ error: perfilError.message }, 400);
        }
        return json({ id: data.user.id });
      }

      // ---------- Cambiar contraseña ----------
      case 'cambiar_password': {
        const id = String(body.id ?? '');
        const password = String(body.password ?? '');
        if (!id) return json({ error: 'Falta el empleado.' }, 400);
        if (password.length < 8) return json({ error: 'La contraseña tiene que tener al menos 8 caracteres.' }, 400);
        const { error } = await admin.auth.admin.updateUserById(id, { password });
        if (error) return json({ error: error.message }, 400);
        return json({ ok: true });
      }

      // ---------- Eliminar empleado ----------
      case 'eliminar': {
        const id = String(body.id ?? '');
        if (!id) return json({ error: 'Falta el empleado.' }, 400);
        if (id === yo) return json({ error: 'No podés eliminar tu propio usuario.' }, 400);
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) {
          const msg = /dueño activo/i.test(error.message) ? 'Tiene que quedar al menos un dueño activo.' : error.message;
          return json({ error: msg }, 400);
        }
        return json({ ok: true });
      }

      default:
        return json({ error: 'Acción desconocida.' }, 400);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Error inesperado.' }, 500);
  }
});
