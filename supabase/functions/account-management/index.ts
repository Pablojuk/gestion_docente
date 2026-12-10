import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const validUuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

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
    const [{ data: callerData, error: callerError }, { data: claims, error: claimsError }] = await Promise.all([
      callerClient.auth.getUser(token), callerClient.auth.getClaims(token),
    ]);
    const sessionId = claims?.claims.session_id;
    if (callerError || claimsError || !callerData.user || typeof sessionId !== "string" || !validUuid.test(sessionId)) {
      return response(401, { error: "La sesión no es válida o expiró." });
    }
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
      await verifier.auth.signOut({ scope: "local" });
      const { data: changed, error: stateError } = await admin.rpc("completar_renovacion_cuenta", {
        p_usuario: callerId, p_sesion: sessionId,
      });
      if (stateError) throw stateError;
      if (!changed) return response(409, { error: "La cuenta no tiene un cambio válido para completar." });
      return response(200, { message: "Contraseña actualizada y verificada correctamente." });
    }

    const { data: isAdmin, error: adminCheckError } = await admin.rpc("verificar_sesion_cuenta", {
      p_usuario: callerId, p_sesion: sessionId, p_admin: true,
    });
    if (adminCheckError || isAdmin !== true) return response(403, { error: "Solo un administrador institucional puede gestionar cuentas." });

    // El motivo de auditoría es una etiqueta del servidor y no texto libre.
    const reason = "Operación autorizada desde el directorio docente.";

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
    if (!validUuid.test(targetId)) return response(400, { error: "Cuenta docente no válida." });
    if (targetId === callerId) return response(400, { error: "No puedes modificar tu propia cuenta administrativa desde este módulo." });

    const { data: isTeacher, error: teacherCheckError } = await admin.rpc("account_management_is_teacher", { _user_id: targetId });
    if (teacherCheckError || isTeacher !== true) return response(404, { error: "La cuenta no corresponde a un docente habilitado para esta gestión." });

    const { data: teacherLink, error: linkError } = await admin.from("docentes").select("id_docente,activo").eq("user_id", targetId).maybeSingle();
    if (linkError || !teacherLink) return response(404, { error: "No se encontró el vínculo con el directorio docente." });

    const { data: targetAuth, error: targetError } = await admin.auth.admin.getUserById(targetId);
    if (targetError || !targetAuth.user) return response(404, { error: "No se encontró la cuenta de autenticación." });

    if (action === "history") {
      const { data, error } = await admin.from("account_security_audit")
        .select("id,action,created_at,actor_user_id")
        .eq("target_user_id", targetId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return response(200, { history: data ?? [] });
    }

    const directoryAction: Record<string, string> = {
      inspect: "consultar", revoke_sessions: "revocar", request_email_change: "solicitar_correo", reconcile_email: "reconciliar",
    };
    if (Object.hasOwn(directoryAction, action)) {
      const { data, error } = await admin.rpc("gestionar_cuenta_docente", {
        p_actor: callerId, p_sesion: sessionId, p_target: targetId, p_accion: directoryAction[action],
        p_email: action === "request_email_change" ? String(payload.email ?? "").trim().toLowerCase() : null,
      });
      if (error) return response(error.code === "42501" ? 403 : 409, {
        error: "La acción no es compatible con el estado de la cuenta. Comprueba su autorización y confirmación.",
      });
      return response(200, data);
    }

    if (!["reset_password", "suspend", "reactivate"].includes(action)) {
      return response(400, { error: "Operación no reconocida." });
    }
    const id = String(payload.operation_id ?? "");
    if (!validUuid.test(id)) return response(400, { error: "La solicitud requiere un identificador de operación válido." });
    const recovery = action === "reset_password";
    const email = targetAuth.user.email;
    const { data: state, error: securityError } = await admin.from("account_security_state")
      .select("is_suspended").eq("user_id", targetId).maybeSingle();
    if (securityError) throw securityError;
    if (recovery && (!teacherLink.activo || !email || !targetAuth.user.email_confirmed_at ||
        (targetAuth.user.banned_until && Date.parse(targetAuth.user.banned_until) > Date.now()) || state?.is_suspended)) {
      return response(409, { error: "La recuperación requiere una ficha activa y un correo confirmado en Auth." });
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([String(payload.reason ?? "").slice(0, 500), recovery ? email : null])));
    const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const worker = crypto.randomUUID();
    const { data: status, error: claimError } = await admin.rpc("iniciar_operacion_cuenta", {
      p_id: id, p_actor: callerId, p_sesion: sessionId, p_target: targetId,
      p_action: recovery ? "recovery_email" : action, p_fingerprint: fingerprint, p_worker: worker,
    });
    if (claimError?.code === "42501") return response(403, { error: "Cuenta u operación no autorizada." });
    if (claimError?.code === "23505") return response(409, { error: "El identificador ya se encuentra en uso." });
    if (claimError) throw claimError;
    if (status === "completed") return response(200, { status, message: "La operación ya fue registrada." });
    if (status !== "acquired") {
      const error = status === "suspended" ? "Reactiva la cuenta antes de restablecer su contraseña."
        : status === "conflict" ? "El identificador pertenece a otra solicitud."
        : "Hay una operación pendiente en esta cuenta. Reintenta con el identificador original.";
      return response(409, { status, error });
    }

    const recoveryClient = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error: authError } = recovery && email
      ? await recoveryClient.auth.resetPasswordForEmail(email, {
        redirectTo: Deno.env.get("APP_RECOVERY_URL") ?? "https://pablojuk.github.io/gestion_docente/?auth=reset-password",
      })
      : await admin.auth.admin.updateUserById(targetId, { ban_duration: action === "suspend" ? "876000h" : "none" });
    const finish = { p_id: id, p_worker: worker, p_reason: reason };
    if (authError) {
      // Una respuesta explícita de Auth permite volver a ejecutar la misma intención.
      // Una interrupción de transporte conserva el plazo del trabajador anterior.
      if (authError.name === "AuthApiError") await admin.rpc("finalizar_operacion_cuenta", { ...finish, p_success: false });
      throw authError;
    }
    const { data: finalized, error: finishError } = await admin.rpc("finalizar_operacion_cuenta", {
      ...finish, p_success: true,
    });
    if (finishError && /^[A-Z0-9]{5}$/.test(finishError.code ?? "")) {
      await admin.rpc("finalizar_operacion_cuenta", { ...finish, p_success: false });
    }
    if (finishError || !finalized) throw finishError ?? new Error("operation_not_finalized");

    return response(200, {
      status: "completed",
      message: recovery ? "Supabase aceptó el envío al correo confirmado del titular." : "Operación registrada.",
    });

  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    console.error("account-management:", typeof code === "string" && /^[A-Za-z0-9_]+$/.test(code) ? code : "operation_failed");
    return response(500, { error: "No se pudo completar la operación. Comprueba el estado de la cuenta antes de reintentar." });
  }
});
