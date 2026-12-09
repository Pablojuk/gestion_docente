import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "https://pablojuk.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
};

function response(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function makeTemporaryPassword() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*-";
  const raw = Array.from(bytes, byte => alphabet[byte % alphabet.length]).join("");
  return `T9!${raw}a`;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (origin && origin !== corsHeaders["Access-Control-Allow-Origin"]) {
    return response(403, { error: "Origen no autorizado." });
  }
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return response(405, { error: "Método no permitido." });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return response(401, { error: "Sesión no válida." });

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !serviceKey || !anonKey) return response(500, { error: "La función no está configurada." });

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const callerClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: callerData, error: callerError } = await callerClient.auth.getUser(token);
    if (callerError || !callerData.user) return response(401, { error: "La sesión no es válida o expiró." });
    const callerId = callerData.user.id;
    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return response(400, { error: "Solicitud no válida." });
    }
    const action = String(payload.action ?? "");

    if (action === "complete_password_change") {
      const password = String(payload.password ?? "");
      const callerEmail = callerData.user.email;
      if (!callerEmail || password.length < 10) return response(400, { error: "La nueva contraseña no es válida." });
      const verifier = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
      const { data: verified, error: verifyError } = await verifier.auth.signInWithPassword({ email: callerEmail, password });
      if (verifyError || verified.user?.id !== callerId) return response(401, { error: "La nueva contraseña aún no se ha verificado. Inténtalo nuevamente." });
      const { data: state, error: stateReadError } = await admin.from("account_security_state")
        .select("is_suspended,must_change_password").eq("user_id", callerId).maybeSingle();
      if (stateReadError) throw stateReadError;
      if (!state || state.is_suspended || !state.must_change_password) return response(409, { error: "La cuenta no tiene un cambio obligatorio pendiente." });
      const { data: changed, error: stateError } = await admin.from("account_security_state")
        .update({ must_change_password: false, updated_by: callerId, updated_at: new Date().toISOString() })
        .eq("user_id", callerId).eq("is_suspended", false).eq("must_change_password", true)
        .select("user_id").maybeSingle();
      if (stateError) throw stateError;
      if (!changed) return response(409, { error: "El estado de la cuenta cambió. Vuelve a iniciar sesión." });
      const { error: auditError } = await admin.from("account_security_audit").insert({
        actor_user_id: callerId, target_user_id: callerId,
        action: "password_changed_by_user",
        reason: "El docente verificó su nueva contraseña y completó el cambio obligatorio.",
        details: { source: "required_first_login" },
      });
      if (auditError) throw auditError;
      return response(200, { message: "Contraseña actualizada y verificada correctamente." });
    }

    const { data: isAdmin, error: adminCheckError } = await admin.rpc("account_management_is_admin", { _user_id: callerId });
    if (adminCheckError || isAdmin !== true) return response(403, { error: "Solo un administrador institucional puede gestionar cuentas." });

    const reason = String(payload.reason ?? "").trim();
    if (reason.length < 8 || reason.length > 500) return response(400, { error: "Indica un motivo de al menos 8 caracteres." });

    if (action === "list") {
      const { data: teachers, error } = await admin
        .from("docentes")
        .select("id_docente,nombres,apellidos,user_id,activo")
        .not("user_id", "is", null)
        .order("apellidos", { ascending: true });
      if (error) throw error;

      const rows = [];
      for (const teacher of teachers ?? []) {
        const userId = teacher.user_id as string;
        const [{ data: authResult }, { data: state }] = await Promise.all([
          admin.auth.admin.getUserById(userId),
          admin.from("account_security_state").select("is_suspended,must_change_password").eq("user_id", userId).maybeSingle(),
        ]);
        rows.push({
          id_docente: teacher.id_docente,
          nombres: teacher.nombres,
          apellidos: teacher.apellidos,
          user_id: userId,
          activo: teacher.activo,
          email: authResult.user?.email ?? "",
          is_suspended: state?.is_suspended ?? false,
          must_change_password: state?.must_change_password ?? false,
          last_sign_in_at: authResult.user?.last_sign_in_at ?? null,
        });
      }
      return response(200, { accounts: rows });
    }

    const targetId = String(payload.user_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(targetId)) return response(400, { error: "Cuenta docente no válida." });
    if (targetId === callerId) return response(400, { error: "No puedes modificar tu propia cuenta administrativa desde este módulo." });

    const { data: isTeacher, error: teacherCheckError } = await admin.rpc("account_management_is_teacher", { _user_id: targetId });
    if (teacherCheckError || isTeacher !== true) return response(404, { error: "La cuenta no corresponde a un docente habilitado para esta gestión." });

    const { data: teacherLink, error: linkError } = await admin.from("docentes").select("id_docente,activo").eq("user_id", targetId).maybeSingle();
    if (linkError || !teacherLink) return response(404, { error: "No se encontró el vínculo con el directorio docente." });

    const { data: targetAuth, error: targetError } = await admin.auth.admin.getUserById(targetId);
    if (targetError || !targetAuth.user) return response(404, { error: "No se encontró la cuenta de autenticación." });

    if (action === "reset_password") {
      const { data: currentState, error: readError } = await admin.from("account_security_state")
        .select("is_suspended").eq("user_id", targetId).maybeSingle();
      if (readError) throw readError;
      if (currentState?.is_suspended) return response(409, { error: "La cuenta está suspendida. Reactívala antes de restablecer su contraseña." });
      // La restricción debe estar activa antes de cambiar Auth. Si falla Auth, el reintento conserva el bloqueo académico.
      const { error: stateError } = await admin.from("account_security_state").upsert({
        user_id: targetId, must_change_password: true, updated_by: callerId, updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (stateError) throw stateError;
      const temporaryPassword = makeTemporaryPassword();
      const { error } = await admin.auth.admin.updateUserById(targetId, { password: temporaryPassword });
      if (error) throw error;
      const { error: auditError } = await admin.from("account_security_audit").insert({
        actor_user_id: callerId, target_user_id: targetId, action: "temporary_password_issued", reason,
        details: { docente_id: teacherLink.id_docente },
      });
      if (auditError) throw auditError;
      return response(200, { message: "Contraseña temporal generada. Entrégala al docente por un canal seguro.", temporary_password: temporaryPassword });
    }

    if (action === "change_email") {
      const email = String(payload.email ?? "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return response(400, { error: "Ingresa un correo válido." });
      const { error } = await admin.auth.admin.updateUserById(targetId, { email, email_confirm: true });
      if (error) throw error;
      const { error: auditError } = await admin.from("account_security_audit").insert({
        actor_user_id: callerId, target_user_id: targetId, action: "email_changed", reason,
        details: { docente_id: teacherLink.id_docente, email_updated: true },
      });
      if (auditError) throw auditError;
      return response(200, { message: "Correo actualizado. La cuenta conserva su identificador y su historial académico." });
    }

    if (action === "suspend" || action === "reactivate") {
      if (action === "suspend" && teacherLink.activo === false) {
        return response(400, { error: "El docente está inactivo en el directorio. Revisa primero su estado institucional." });
      }
      const suspended = action === "suspend";
      // Orden de seguridad: restringir en PostgreSQL antes de suspender en Auth y reabrir PostgreSQL al final.
      const updateDirectoryState = async () => {
        const { error } = await admin.from("account_security_state").upsert({
          user_id: targetId, is_suspended: suspended,
          updated_by: callerId, updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });
        if (error) throw error;
      };
      if (suspended) await updateDirectoryState();
      const { error: authUpdateError } = await admin.auth.admin.updateUserById(targetId, {
        ban_duration: suspended ? "876000h" : "none",
      });
      if (authUpdateError) throw authUpdateError;
      if (!suspended) await updateDirectoryState();
      const { error: auditError } = await admin.from("account_security_audit").insert({
        actor_user_id: callerId, target_user_id: targetId,
        action: suspended ? "account_suspended" : "account_reactivated", reason,
        details: { docente_id: teacherLink.id_docente },
      });
      if (auditError) throw auditError;
      return response(200, { message: suspended ? "Cuenta suspendida. Se conservaron sus datos académicos." : "Cuenta reactivada correctamente." });
    }

    if (action === "history") {
      const { data, error } = await admin.from("account_security_audit")
        .select("id,action,reason,details,created_at,actor_user_id")
        .eq("target_user_id", targetId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return response(200, { history: data ?? [] });
    }

    return response(400, { error: "Operación no reconocida." });
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    console.error("account-management:", typeof code === "string" && /^[A-Za-z0-9_]+$/.test(code) ? code : "operation_failed");
    return response(500, { error: "No se pudo completar la operación. Comprueba el estado de la cuenta antes de reintentar." });
  }
});
