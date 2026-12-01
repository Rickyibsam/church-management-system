import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const origin = Deno.env.get("APP_ALLOWED_ORIGIN");
const headers = {
  "Access-Control-Allow-Origin": origin ?? "null",
  "Vary": "Origin",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

function temporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, value => alphabet[value % alphabet.length]).join("");
}

Deno.serve(async (req) => {
  if (!origin || req.headers.get("Origin") !== origin) return reply({ error: "Support portal origin is not configured." }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !secret) return reply({ error: "Server configuration is incomplete." }, 500);
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  let body: {
    action?: string; username?: string; password?: string; setupKey?: string; churchCode?: string;
    churchName?: string; churchEmail?: string; countryCode?: string; timezone?: string;
    churchId?: string; status?: string; targetUserId?: string; newPassword?: string; backupId?: string; planName?: string;
    monthlyFee?: number; currencyCode?: string; billingCycle?: string;
    frequency?: string; runTime?: string; timezone?: string; retentionCount?: number;
    from?: string; to?: string; fileName?: string; mimeType?: string; fileSize?: number; message?: string; messageKind?: string; attachmentPath?: string; attachmentName?: string; attachmentMimeType?: string; attachmentSize?: number;
    moduleCatalog?: Array<{ module_key: string; label: string; group_name?: string; icon_name?: string; sort_order?: number; is_active?: boolean }>;
    churchModules?: Array<{ module_key: string; is_enabled: boolean }>;
    settings?: Record<string, unknown>;
  };
  try { body = await req.json(); } catch { return reply({ error: "Invalid request body." }, 400); }
  const action = body.action;
  if (action === "warmup") return reply({ ready: true });

  // Public, read-only login appearance. Only presentation fields are returned.
  if (action === "public_login_settings") {
    const churchCode = String(body.churchCode ?? "").trim().toUpperCase();
    let churchId: string | null = null;
    if (churchCode) {
      const { data: church, error } = await admin.from("churches").select("id").eq("church_code", churchCode).maybeSingle();
      if (error) return reply({ error: "Unable to load login appearance." }, 500);
      churchId = church?.id ?? null;
    }
    const [globalResult, churchResult] = await Promise.all([
      admin.from("platform_login_screen_settings").select("settings,updated_at").is("church_id", null).maybeSingle(),
      churchId
        ? admin.from("platform_login_screen_settings").select("settings,updated_at").eq("church_id", churchId).maybeSingle()
        : Promise.resolve({ data: null, error: null })
    ]);
    if (globalResult.error || churchResult.error) return reply({ error: "Unable to load login appearance." }, 500);
    const settings = {
      ...((globalResult.data?.settings && typeof globalResult.data.settings === "object") ? globalResult.data.settings : {}),
      ...((churchResult.data?.settings && typeof churchResult.data.settings === "object") ? churchResult.data.settings : {})
    } as Record<string, unknown>;
    const allowed = new Set([
      "brandTitle","subtitle","welcomeText","loginButtonText","churchIdLabel","usernameLabel","passwordLabel",
      "fontFamily","fontSize","headingSize","textColor","accentColor","overlayColor","overlayOpacity",
      "cardPosition","visualPosition","showLogo","showWelcome","showFooter","footerText","backgroundFit",
      "faviconUrl","faviconPath","logoUrl","logoPath","logoPosition","headingAlign","welcomeAlign",
      "labelAlign","footerAlign","backgroundUrl","backgroundPath"
    ]);
    const safeSettings = Object.fromEntries(Object.entries(settings).filter(([key]) => allowed.has(key)));
    const version = Date.parse(churchResult.data?.updated_at ?? globalResult.data?.updated_at ?? new Date().toISOString()) || Date.now();
    for (const [pathKey, urlKey] of [["backgroundPath","backgroundUrl"],["faviconPath","faviconUrl"],["logoPath","logoUrl"]]) {
      const path = safeSettings[pathKey];
      if (typeof path === "string" && path) {
        const { data } = admin.storage.from("platform-branding").getPublicUrl(path);
        safeSettings[urlKey] = data.publicUrl + "?v=" + version;
      }
    }
    return reply({ settings: safeSettings });
  }

  async function requireOwner() {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) return { error: "Authentication required.", user: null };
    const client = createClient(url!, anon!, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error } = await client.auth.getUser(token);
    if (error || !auth.user || auth.user.app_metadata?.platform_role !== "support_owner")
      return { error: "Support Owner access required.", user: null };
    const { data: account } = await admin.from("platform_support_accounts").select("user_id,username")
      .eq("singleton", true).maybeSingle();
    if (!account || account.user_id !== auth.user.id) return { error: "Support Owner access required.", user: null };
    return { error: null, user: auth.user, account };
  }

  if (action === "submit_demo_request") {
    const churchName = String((body as Record<string, unknown>).churchName ?? "").trim().slice(0, 150);
    const address = String((body as Record<string, unknown>).address ?? "").trim().slice(0, 500);
    const contactNumber = String((body as Record<string, unknown>).contactNumber ?? "").trim().slice(0, 30);
    const message = String((body as Record<string, unknown>).message ?? "").trim().slice(0, 2000);
    if (churchName.length < 2 || address.length < 5 || contactNumber.replace(/[^0-9+]/g, "").length < 7 || message.length < 5)
      return reply({ error: "Please provide a valid church name, address, contact number and message." }, 400);
    const bodyText = ["CHURCH360 DEMO REQUEST", "Church name: " + churchName, "Church address: " + address, "Contact number: " + contactNumber, "Message: " + message].join("\\n");
    const { error } = await admin.from("platform_support_messages").insert({
      church_id: null, sender_user_id: null, sender_label: "Demo Request — " + churchName,
      direction: "inbound", message_kind: "demo_request", body: bodyText,
      is_read: false
    });
    if (error) return reply({ error: "Your request could not be saved. Please try again later." }, 500);
    return reply({ message: "Demo request submitted successfully." });
  }

  if (action === "register") {
    const username = body.username?.trim();
    const password = body.password ?? "";
    if (!username || !/^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/.test(username) || password.length < 12 || password.length > 128)
      return reply({ error: "Enter a valid username and a password of at least 12 characters." }, 400);
    const setupKey = Deno.env.get("SUPPORT_BOOTSTRAP_KEY");
    if (!setupKey || !body.setupKey || body.setupKey.length !== setupKey.length ||
      ![...setupKey].every((ch, i) => ch === body.setupKey![i]))
      return reply({ error: "Support owner setup is not authorized. Contact the system owner." }, 403);
    const { data: existing, error: checkError } = await admin.from("platform_support_accounts").select("singleton")
      .eq("singleton", true).maybeSingle();
    if (checkError) return reply({ error: "Unable to verify support owner registration status." }, 500);
    if (existing) return reply({ error: "Support owner registration is permanently locked." }, 409);
    const authEmail = "support-" + crypto.randomUUID() + "@login.church360.invalid";
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: authEmail, password, email_confirm: true, user_metadata: { username },
      app_metadata: { platform_role: "support_owner" }
    });
    if (createError || !created.user) return reply({ error: "Unable to create the Support Owner account." }, 400);
    const { error: insertError } = await admin.from("platform_support_accounts").insert({
      singleton: true, user_id: created.user.id, username, auth_email: authEmail
    });
    if (insertError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return reply({ error: insertError.code === "23505" ? "Support owner registration is permanently locked." : "Unable to complete Support Owner registration." }, 409);
    }
    const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: login, error: loginError } = await client.auth.signInWithPassword({ email: authEmail, password });
    if (loginError || !login.session) return reply({ error: "Support Owner created. Please sign in using the Support Portal." });
    return reply({ session: login.session, username, mode: "support_owner", message: "Support Owner registered successfully. Registration is now locked." });
  }

  if (action === "login") {
    const username = body.username?.trim();
    const password = body.password ?? "";
    if (!username || !password) return reply({ error: "Enter your Support Portal username and password." }, 400);
    const { data: account } = await admin.from("platform_support_accounts")
      .select("auth_email,user_id,username").eq("singleton", true).eq("username", username).maybeSingle();
    if (!account) return reply({ error: "Invalid Support Portal username or password." }, 401);
    const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.signInWithPassword({ email: account.auth_email, password });
    if (error || !data.session || data.user?.id !== account.user_id || data.user?.app_metadata?.platform_role !== "support_owner")
      return reply({ error: "Invalid Support Portal username or password." }, 401);
    return reply({ session: data.session, username: account.username, mode: "support_owner", message: "Signed in successfully." });
  }

  if (action === "create_church_attachment_upload" || action === "send_church_message" || action === "get_church_messages" || action === "mark_church_messages_read") {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) return reply({ error: "Church user authentication is required." }, 401);
    const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await client.auth.getUser(token);
    if (authError || !authData.user) return reply({ error: "Your church session is invalid or expired." }, 401);
    const churchId = body.churchId?.trim();
    if (!churchId) return reply({ error: "Church workspace is required." }, 400);
    const [{ data: membership }, { data: account }, { data: control }] = await Promise.all([
      admin.from("church_members").select("status").eq("church_id", churchId).eq("user_id", authData.user.id).maybeSingle(),
      admin.from("church_login_accounts").select("username,is_active").eq("church_id", churchId).eq("user_id", authData.user.id).maybeSingle(),
      admin.from("platform_church_controls").select("access_status").eq("church_id", churchId).maybeSingle()
    ]);
    if (!membership || membership.status !== "active" || !account?.is_active || control?.access_status === "suspended")
      return reply({ error: "This church account is not active." }, 403);

    if (action === "get_church_messages") {
      const { data, error } = await admin.from("platform_support_messages")
        .select("id,sender_label,direction,message_kind,body,attachment_path,attachment_name,attachment_mime_type,attachment_size_bytes,is_read,created_at")
        .eq("church_id", churchId).order("created_at", { ascending: false }).limit(200);
      if (error) return reply({ error: "Unable to load support conversation history." }, 500);
      await admin.from("platform_support_messages").update({ is_read: true, read_at: new Date().toISOString() })
        .eq("church_id", churchId).eq("direction", "outbound").eq("is_read", false);
      const messages = await Promise.all((data ?? []).map(async item => {
        if (!item.attachment_path) return { ...item, attachment_url: null };
        const { data: signed, error: signedError } = await admin.storage.from("support-attachments").createSignedUrl(item.attachment_path, 3600);
        return { ...item, attachment_url: signedError ? null : signed?.signedUrl ?? null };
      }));
      return reply({ messages: messages.reverse() });
    }
    if (action === "mark_church_messages_read") {
      const { error } = await admin.from("platform_support_messages").update({ is_read: true, read_at: new Date().toISOString() })
        .eq("church_id", churchId).eq("direction", "outbound").eq("is_read", false);
      if (error) return reply({ error: "Unable to update support message read status." }, 500);
      return reply({ message: "Support replies marked as read." });
    }
    if (action === "create_church_attachment_upload") {
      const fileName = String((body as Record<string, unknown>).fileName ?? "attachment").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120);
      const mimeType = String((body as Record<string, unknown>).mimeType ?? "");
      const size = Number((body as Record<string, unknown>).fileSize ?? 0);
      const allowed = ["audio/webm","audio/ogg","audio/mp4","audio/mpeg","audio/wav","audio/aac","image/jpeg","image/png","image/webp","application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","video/mp4","video/webm"];
      if (!allowed.includes(mimeType) || !Number.isFinite(size) || size < 1 || size > 52428800)
        return reply({ error: "This file type is not supported or the file exceeds 50 MB." }, 400);
      const path = churchId + "/" + authData.user.id + "/" + crypto.randomUUID() + "-" + fileName;
      const { data, error } = await admin.storage.from("support-attachments").createSignedUploadUrl(path);
      if (error || !data) return reply({ error: "Unable to prepare a secure attachment upload." }, 500);
      return reply({ path, token: data.token });
    }

    const message = String((body as Record<string, unknown>).message ?? "").trim();
    const kind = String((body as Record<string, unknown>).messageKind ?? "text");
    const path = String((body as Record<string, unknown>).attachmentPath ?? "");
    const fileName = String((body as Record<string, unknown>).attachmentName ?? "");
    const mimeType = String((body as Record<string, unknown>).attachmentMimeType ?? "");
    const size = Number((body as Record<string, unknown>).attachmentSize ?? 0);
    if (!message && !path) return reply({ error: "Write a message or attach a file." }, 400);
    if (!["text","voice"].includes(kind)) return reply({ error: "Unsupported message type." }, 400);
    if (path && !path.startsWith(churchId + "/" + authData.user.id + "/"))
      return reply({ error: "The attachment does not belong to this account." }, 403);
    const { error } = await admin.from("platform_support_messages").insert({
      church_id: churchId, sender_user_id: authData.user.id, sender_label: account.username,
      direction: "inbound", message_kind: kind, body: message || null,
      attachment_path: path || null, attachment_name: fileName || null,
      attachment_mime_type: mimeType || null, attachment_size_bytes: size || null
    });
    if (error) return reply({ error: "Unable to send the support message." }, 500);
    return reply({ message: "Your message was sent to the Support Owner." });
  }

  const auth = await requireOwner();
  if (auth.error || !auth.user) return reply({ error: auth.error }, 403);

  async function writeSupportAudit(input: {
    action: string; churchId?: string | null; targetUserId?: string | null;
    targetLabel?: string | null; outcome?: "success" | "partial" | "failed";
    details?: Record<string, unknown>;
  }) {
    const { error } = await admin.from("platform_support_audit_logs").insert({
      actor_user_id: auth.user!.id,
      actor_username: auth.account?.username ?? "Support Owner",
      action: input.action,
      church_id: input.churchId ?? null,
      target_user_id: input.targetUserId ?? null,
      target_label: input.targetLabel ?? null,
      outcome: input.outcome ?? "success",
      details: input.details ?? {}
    });
    if (error) throw new Error("The operation was completed, but its audit record could not be saved. Contact platform support.");
  }

  if (action === "register_church_from_portal") {
    const churchName = String(body.churchName ?? "").trim();
    const churchEmail = String(body.churchEmail ?? "").trim().toLowerCase();
    const username = String(body.username ?? "").trim();
    const password = typeof body.password === "string" ? body.password : "";
    const countryCode = String(body.countryCode ?? "PK").trim().toUpperCase();
    const currencyCode = String(body.currencyCode ?? "PKR").trim().toUpperCase();
    const timezone = String(body.timezone ?? (countryCode === "PK" ? "Asia/Karachi" : "UTC")).trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(churchEmail);
    let timezoneValid = true;
    try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date()); } catch { timezoneValid = false; }
    if (!churchName || churchName.length > 160 || !emailValid || churchEmail.length > 254 ||
      !/^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/.test(username) ||
      password.length < 12 || password.length > 128 ||
      !/^[A-Z]{2}$/.test(countryCode) || !/^[A-Z]{3}$/.test(currencyCode) ||
      !timezoneValid || timezone.length > 80) {
      return reply({ error: "Enter a valid church name, official email, username, password, country, currency and time zone." }, 400);
    }

    const authEmail = "u-" + crypto.randomUUID() + "@login.church360.invalid";
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: { display_name: churchName, username }
    });
    if (createError || !created.user) return reply({ error: "Unable to create the initial Church Admin account." }, 400);

    const { data: churchId, error: churchError } = await admin.rpc("create_church", {
      p_owner_user_id: created.user.id,
      p_legal_name: churchName,
      p_display_name: churchName,
      p_country_code: countryCode,
      p_currency_code: currencyCode,
      p_timezone: timezone
    });
    if (churchError || !churchId) {
      await admin.auth.admin.deleteUser(created.user.id);
      return reply({ error: "Church registration could not be completed." }, 400);
    }

    const { error: emailError } = await admin.from("churches").update({ email: churchEmail }).eq("id", churchId);
    if (emailError) {
      await admin.from("churches").delete().eq("id", churchId);
      await admin.auth.admin.deleteUser(created.user.id);
      return reply({ error: "Unable to save the official church email. No church account was kept." }, 400);
    }

    const { error: accountError } = await admin.from("church_login_accounts").insert({
      church_id: churchId,
      user_id: created.user.id,
      username,
      auth_email: authEmail,
      created_by: created.user.id
    });
    if (accountError) {
      await admin.from("churches").delete().eq("id", churchId);
      await admin.auth.admin.deleteUser(created.user.id);
      return reply({
        error: accountError.code === "23505"
          ? "This username is already in use for this church. Choose another username."
          : "Unable to finish the initial Church Admin login setup. No church account was kept."
      }, 400);
    }

    const { data: church, error: lookupError } = await admin.from("churches").select("church_code").eq("id", churchId).single();
    if (lookupError || !church?.church_code) {
      await admin.from("churches").delete().eq("id", churchId);
      await admin.auth.admin.deleteUser(created.user.id);
      return reply({ error: "The Church ID could not be confirmed. Registration was rolled back." }, 500);
    }

    let auditWarning = false;
    try {
      await writeSupportAudit({
        action: "church_registered_from_support_portal",
        churchId,
        targetUserId: created.user.id,
        targetLabel: church.church_code,
        details: { churchName, username, initialAdminCreated: true }
      });
    } catch { auditWarning = true; }

    return reply({
      churchId,
      churchCode: church.church_code,
      username,
      message: "Church registered successfully." + (auditWarning ? " Warning: the Support Owner audit record could not be saved." : "")
    });
  }

  if (action === "sync_module_catalog") {
    const incoming = Array.isArray(body.moduleCatalog) ? body.moduleCatalog.slice(0, 100) : [];
    if (!incoming.length) return reply({ error: "The module catalog is empty." }, 400);
    for (const item of incoming) {
      const key = String(item.module_key ?? "");
      const label = String(item.label ?? "").trim();
      if (!/^[a-z][A-Za-z0-9_-]{1,63}$/.test(key) || !label || label.length > 100)
        return reply({ error: "The module catalog contains an invalid entry." }, 400);
    }
    // Update labels and ordering without overwriting the Support Owner's global ON/OFF setting.
    const results = await Promise.all(incoming.map(item => admin.from("platform_module_catalog").upsert({
      module_key: item.module_key,
      label: String(item.label).trim(),
      group_name: String(item.group_name ?? "General").slice(0, 60),
      icon_name: String(item.icon_name ?? "LayoutDashboard").slice(0, 60),
      sort_order: Number.isFinite(Number(item.sort_order)) ? Number(item.sort_order) : 100
    }, { onConflict: "module_key" })));
    const failed = results.find(result => result.error);
    if (failed?.error) return reply({ error: "Unable to synchronize the module catalog." }, 500);
    return reply({ synced: incoming.length });
  }

  if (action === "module_configuration") {
    const churchId = String(body.churchId ?? "").trim();
    if (churchId) {
      const { data: church, error } = await admin.from("churches").select("id").eq("id", churchId).maybeSingle();
      if (error || !church) return reply({ error: "The selected church was not found." }, 404);
    }
    const [catalogResult, assignmentsResult, globalResult, churchResult] = await Promise.all([
      admin.from("platform_module_catalog").select("module_key,label,group_name,icon_name,is_active,sort_order").order("sort_order").order("label"),
      churchId
        ? admin.from("platform_church_modules").select("module_key,is_enabled").eq("church_id", churchId)
        : Promise.resolve({ data: [], error: null }),
      admin.from("platform_login_screen_settings").select("settings").is("church_id", null).maybeSingle(),
      churchId
        ? admin.from("platform_login_screen_settings").select("settings").eq("church_id", churchId).maybeSingle()
        : Promise.resolve({ data: null, error: null })
    ]);
    if (catalogResult.error || assignmentsResult.error || globalResult.error || churchResult.error)
      return reply({ error: "Unable to load platform configuration." }, 500);
    return reply({
      catalog: catalogResult.data ?? [],
      assignments: assignmentsResult.data ?? [],
      loginSettings: globalResult.data?.settings ?? {},
      churchLoginSettings: churchResult.data?.settings ?? {}
    });
  }

  if (action === "save_module_catalog") {
    const incoming = Array.isArray(body.moduleCatalog) ? body.moduleCatalog.slice(0, 100) : [];
    if (!incoming.length) return reply({ error: "The module catalog is empty." }, 400);
    const rows = incoming.map(item => ({
      module_key: String(item.module_key ?? ""),
      label: String(item.label ?? "").trim(),
      group_name: String(item.group_name ?? "General").slice(0, 60),
      icon_name: String(item.icon_name ?? "LayoutDashboard").slice(0, 60),
      sort_order: Number.isFinite(Number(item.sort_order)) ? Number(item.sort_order) : 100,
      is_active: item.is_active !== false,
      updated_at: new Date().toISOString()
    }));
    if (rows.some(row => !/^[a-z][A-Za-z0-9_-]{1,63}$/.test(row.module_key) || !row.label || row.label.length > 100))
      return reply({ error: "The module catalog contains an invalid entry." }, 400);
    const { error } = await admin.from("platform_module_catalog").upsert(rows, { onConflict: "module_key" });
    if (error) return reply({ error: "Unable to save the central module catalog." }, 500);
    await writeSupportAudit({ action: "module_catalog_updated", details: { moduleCount: rows.length, disabledModules: rows.filter(row => !row.is_active).map(row => row.module_key) } });
    return reply({ message: "Central module catalog saved.", catalog: rows });
  }

  if (action === "set_church_modules") {
    const churchId = String(body.churchId ?? "").trim();
    const incoming = Array.isArray(body.churchModules) ? body.churchModules.slice(0, 100) : [];
    if (!churchId || !incoming.length) return reply({ error: "Select a church and at least one module." }, 400);
    const { data: church, error: churchError } = await admin.from("churches").select("id,church_code").eq("id", churchId).maybeSingle();
    if (churchError || !church) return reply({ error: "The selected church was not found." }, 404);
    const rows = incoming.map(item => ({ church_id: churchId, module_key: String(item.module_key ?? ""), is_enabled: item.is_enabled === true, updated_by: auth.user!.id, updated_at: new Date().toISOString() }));
    if (rows.some(row => !/^[a-z][A-Za-z0-9_-]{1,63}$/.test(row.module_key)))
      return reply({ error: "The module selection contains an invalid key." }, 400);
    const { error } = await admin.from("platform_church_modules").upsert(rows, { onConflict: "church_id,module_key" });
    if (error) return reply({ error: "Unable to save module access for this church." }, 500);
    await writeSupportAudit({ action: "church_modules_updated", churchId, targetLabel: church.church_code, details: { enabledModules: rows.filter(row => row.is_enabled).map(row => row.module_key), disabledModules: rows.filter(row => !row.is_enabled).map(row => row.module_key) } });
    return reply({ message: "Module access saved for " + church.church_code + ".", assignments: rows });
  }

  if (action === "save_login_settings") {
    const churchId = String(body.churchId ?? "").trim() || null;
    const settings = body.settings;
    if (!settings || typeof settings !== "object" || Array.isArray(settings) || JSON.stringify(settings).length > 50000)
      return reply({ error: "Login screen settings are invalid or too large." }, 400);
    if (churchId) {
      const { data: church, error } = await admin.from("churches").select("id").eq("id", churchId).maybeSingle();
      if (error || !church) return reply({ error: "The selected church was not found." }, 404);
    }
    const { error } = await admin.from("platform_login_screen_settings").upsert({
      church_id: churchId, settings, updated_by: auth.user!.id, updated_at: new Date().toISOString()
    }, { onConflict: "church_id" });
    if (error) return reply({ error: "Unable to save login screen settings." }, 500);
    await writeSupportAudit({ action: "login_screen_settings_updated", churchId, details: { scope: churchId ? "church" : "global", hasWallpaper: Boolean((settings as Record<string, unknown>).backgroundPath), hasLogo: Boolean((settings as Record<string, unknown>).logoPath), hasFavicon: Boolean((settings as Record<string, unknown>).faviconPath) } });
    return reply({ message: "Login screen settings saved." });
  }

  if (action === "create_login_asset_upload") {
    const fileName = String(body.fileName ?? "login-image").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120);
    const mimeType = String(body.mimeType ?? "");
    const fileSize = Number(body.fileSize ?? 0);
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType) || !Number.isFinite(fileSize) || fileSize < 1 || fileSize > 10485760)
      return reply({ error: "Upload a JPG, PNG or WebP image smaller than 10 MB." }, 400);
    const path = "login-assets/" + crypto.randomUUID() + "-" + fileName;
    const { data: upload, error } = await admin.storage.from("platform-branding").createSignedUploadUrl(path);
    if (error || !upload) return reply({ error: "Unable to prepare a secure login image upload." }, 500);
    const { data: publicData } = admin.storage.from("platform-branding").getPublicUrl(path);
    await writeSupportAudit({ action: "login_asset_upload_prepared", details: { fileName, mimeType, fileSize } });
    return reply({ path, token: upload.token, publicUrl: publicData.publicUrl });
  }

  if (action === "support_audit_history") {
    const churchId = body.churchId?.trim();
    const requestedLimit = Number((body as Record<string, unknown>).limit ?? 100);
    const limit = Number.isFinite(requestedLimit) ? Math.min(200, Math.max(1, Math.floor(requestedLimit))) : 100;
    let query = admin.from("platform_support_audit_logs")
      .select("id,actor_username,action,church_id,target_user_id,target_label,outcome,details,created_at")
      .order("created_at", { ascending: false }).limit(limit);
    if (churchId) query = query.eq("church_id", churchId);
    const { data, error } = await query;
    if (error) return reply({ error: "Unable to load Support Owner audit history." }, 500);
    return reply({ auditLogs: data ?? [] });
  }

  if (action === "demo_requests") {
    const { data, error } = await admin.from("platform_support_messages")
      .select("id,church_id,sender_user_id,sender_label,direction,message_kind,body,attachment_name,attachment_mime_type,attachment_size_bytes,is_read,created_at")
      .eq("message_kind", "demo_request")
      .eq("direction", "inbound")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) return reply({ error: "Unable to load public demo requests." }, 500);
    return reply({ requests: data ?? [] });
  }

  if (action === "create_support_attachment_upload") {
    const churchId = body.churchId?.trim();
    const fileName = String(body.fileName ?? "attachment").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120);
    const mimeType = String(body.mimeType ?? "");
    const size = Number(body.fileSize ?? 0);
    const allowed = ["audio/webm","audio/ogg","audio/mp4","audio/mpeg","image/jpeg","image/png","image/webp","application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","video/mp4","video/webm"];
    if (!churchId || !allowed.includes(mimeType) || !Number.isFinite(size) || size < 1 || size > 52428800)
      return reply({ error: "Select a supported attachment under 50 MB." }, 400);
    const { data: church } = await admin.from("churches").select("id").eq("id", churchId).maybeSingle();
    if (!church) return reply({ error: "Church workspace not found." }, 404);
    const path = churchId + "/support/" + crypto.randomUUID() + "-" + fileName;
    const { data, error } = await admin.storage.from("support-attachments").createSignedUploadUrl(path);
    if (error || !data) return reply({ error: "Unable to prepare a secure attachment upload." }, 500);
    return reply({ path, token: data.token });
  }

  if (action === "send_support_reply") {
    const churchId = body.churchId?.trim();
    const message = String(body.message ?? "").trim();
    const path = String(body.attachmentPath ?? "");
    const fileName = String(body.attachmentName ?? "");
    const mimeType = String(body.attachmentMimeType ?? "");
    const size = Number(body.attachmentSize ?? 0);
    if (!churchId || (!message && !path)) return reply({ error: "Choose a church and write a reply or attach a file." }, 400);
    const { data: church } = await admin.from("churches").select("id").eq("id", churchId).maybeSingle();
    if (!church) return reply({ error: "Church workspace not found." }, 404);
    if (path && !path.startsWith(churchId + "/support/")) return reply({ error: "The attachment path is invalid." }, 403);
    const { error } = await admin.from("platform_support_messages").insert({
      church_id: churchId, sender_user_id: auth.user.id, sender_label: "NOSHAAB TECH Support",
      direction: "outbound", message_kind: body.messageKind === "voice" ? "voice" : "text",
      body: message || null, attachment_path: path || null, attachment_name: fileName || null,
      attachment_mime_type: mimeType || null, attachment_size_bytes: size || null, is_read: false
    });
    if (error) return reply({ error: "Unable to save the support reply." }, 500);
    await writeSupportAudit({ action: "support_reply_sent", churchId, targetLabel: "Church support conversation", details: { messageKind: body.messageKind === "voice" ? "voice" : "text", hasAttachment: Boolean(path) } });
    return reply({ message: "Support reply sent and saved." });
  }

  if (action === "overview") {
    const [churchResult, controlsResult, memberResult, messageCount, backupResult] = await Promise.all([
      admin.from("churches").select("id,display_name,church_code,email,created_at").order("created_at", { ascending: false }).limit(500),
      admin.from("platform_church_controls").select("church_id,access_status,plan_name,monthly_fee,currency_code,billing_cycle,next_billing_date"),
      admin.from("church_members").select("church_id,status,role"),
      admin.from("platform_support_messages").select("id", { count: "exact", head: true }).eq("direction", "inbound").eq("is_read", false),
      admin.from("platform_backup_runs").select("id,status,church_id,created_at,completed_at").order("created_at", { ascending: false }).limit(10)
    ]);
    if (churchResult.error) return reply({ error: "Unable to load church directory." }, 500);
    const controls = new Map((controlsResult.data ?? []).map(row => [row.church_id, row]));
    const memberCounts = new Map<string, number>();
    for (const member of memberResult.data ?? []) memberCounts.set(member.church_id, (memberCounts.get(member.church_id) ?? 0) + (member.status === "active" ? 1 : 0));
    const churches = (churchResult.data ?? []).map(church => ({
      ...church, ...(controls.get(church.id) ?? { access_status: "active", plan_name: "Free", monthly_fee: 0, currency_code: "PKR", billing_cycle: "free", next_billing_date: null }),
      activeUsers: memberCounts.get(church.id) ?? 0
    }));
    return reply({
      mode: "support_owner", username: auth.account?.username, churches, totalChurches: churches.length,
      activeChurches: churches.filter(c => c.access_status === "active").length,
      suspendedChurches: churches.filter(c => c.access_status === "suspended").length,
      unreadMessages: messageCount.count ?? 0, recentBackups: backupResult.data ?? []
    });
  }

  if (action === "church_users") {
    const churchId = body.churchId?.trim();
    if (!churchId) return reply({ error: "Select a church first." }, 400);
    const [accounts, members] = await Promise.all([
      admin.from("church_login_accounts").select("user_id,username,branch_id,is_active,created_at").eq("church_id", churchId).order("created_at"),
      admin.from("church_members").select("user_id,role,status,branch_id").eq("church_id", churchId)
    ]);
    if (accounts.error || members.error) return reply({ error: "Unable to load church users." }, 500);
    const memberMap = new Map((members.data ?? []).map(row => [row.user_id, row]));
    return reply({ users: (accounts.data ?? []).map(row => ({ ...row, ...(memberMap.get(row.user_id) ?? { role: "unknown", status: "unknown" }) })) });
  }

  if (action === "set_church_access") {
    const churchId = body.churchId?.trim();
    const status = body.status;
    if (!churchId || !["active", "suspended"].includes(status ?? "")) return reply({ error: "Select a valid church status." }, 400);
    const { data: church } = await admin.from("churches").select("id").eq("id", churchId).maybeSingle();
    if (!church) return reply({ error: "Church not found." }, 404);
    const { data: existing } = await admin.from("platform_church_controls").select("suspended_user_state,access_status").eq("church_id", churchId).maybeSingle();
    if (status === "suspended") {
      const [accounts, members] = await Promise.all([
        admin.from("church_login_accounts").select("user_id,is_active").eq("church_id", churchId),
        admin.from("church_members").select("user_id,status").eq("church_id", churchId)
      ]);
      if (accounts.error || members.error) return reply({ error: "Unable to read church account state." }, 500);
      const memberMap = new Map((members.data ?? []).map(row => [row.user_id, row.status]));
      const state = (accounts.data ?? []).map(row => ({
        user_id: row.user_id, is_active: row.is_active, membership_status: memberMap.get(row.user_id) ?? "active"
      }));
      const { error: controlError } = await admin.from("platform_church_controls").upsert({
        church_id: churchId, access_status: "suspended", suspended_user_state: state, updated_by: auth.user.id, updated_at: new Date().toISOString()
      }, { onConflict: "church_id" });
      if (controlError) return reply({ error: "Unable to save church suspension state." }, 500);
      const [accountUpdate, memberUpdate] = await Promise.all([
        admin.from("church_login_accounts").update({ is_active: false }).eq("church_id", churchId),
        admin.from("church_members").update({ status: "suspended" }).eq("church_id", churchId).eq("status", "active")
      ]);
      if (accountUpdate.error || memberUpdate.error) {
        await writeSupportAudit({ action: "church_access_suspend", churchId, outcome: "partial", details: { accountUpdateFailed: Boolean(accountUpdate.error), membershipUpdateFailed: Boolean(memberUpdate.error) } });
        return reply({ error: "Church access was recorded, but some user statuses could not be updated. Review Support Owner audit history." }, 500);
      }
    } else {
      const states = Array.isArray(existing?.suspended_user_state) ? existing.suspended_user_state : [];
      const failedUserIds: string[] = [];
      for (const state of states) {
        const accountUpdate = await admin.from("church_login_accounts").update({ is_active: Boolean(state.is_active) }).eq("church_id", churchId).eq("user_id", state.user_id);
        const memberUpdate = await admin.from("church_members").update({ status: state.membership_status }).eq("church_id", churchId).eq("user_id", state.user_id);
        if (accountUpdate.error || memberUpdate.error) failedUserIds.push(String(state.user_id));
      }
      const { error } = await admin.from("platform_church_controls").upsert({
        church_id: churchId, access_status: "active", suspended_user_state: [], updated_by: auth.user.id, updated_at: new Date().toISOString()
      }, { onConflict: "church_id" });
      if (error) return reply({ error: "Unable to reactivate church access." }, 500);
      if (failedUserIds.length) {
        await writeSupportAudit({ action: "church_access_reactivate", churchId, outcome: "partial", details: { restoredUserCount: states.length - failedUserIds.length, failedUserIds } });
        return reply({ error: "Church access is active, but " + failedUserIds.length + " user account(s) could not be fully restored. Review the Support Owner audit history." }, 500);
      }
    }
    await writeSupportAudit({ action: status === "suspended" ? "church_access_suspend" : "church_access_reactivate", churchId, details: { previousStatus: existing?.access_status ?? "active", newStatus: status } });
    return reply({ message: status === "suspended" ? "Church access suspended. Its saved account states can be restored when reactivated." : "Church access reactivated using its saved account states." });
  }

  if (action === "set_user_password") {
    const churchId = body.churchId?.trim();
    const targetUserId = body.targetUserId?.trim();
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (!churchId || !targetUserId) return reply({ error: "Select a church user first." }, 400);
    if (newPassword.length < 12 || newPassword.length > 128) return reply({ error: "Password must be between 12 and 128 characters." }, 400);
    const { data: target, error: targetError } = await admin.from("church_login_accounts")
      .select("user_id,username").eq("church_id", churchId).eq("user_id", targetUserId).maybeSingle();
    if (targetError || !target) return reply({ error: "The selected user does not belong to this church." }, 404);
    const { error: updateError } = await admin.auth.admin.updateUserById(targetUserId, { password: newPassword });
    if (updateError) return reply({ error: "Password update failed. Please try again." }, 400);
    await writeSupportAudit({ action: "user_password_set", churchId, targetUserId, targetLabel: target.username });
    return reply({ message: "New password saved for " + target.username + ". The user can now sign in with this password." });
  }

  if (action === "reset_user_password") {
    const churchId = body.churchId?.trim();
    const targetUserId = body.targetUserId?.trim();
    if (!churchId || !targetUserId) return reply({ error: "Select a church user first." }, 400);
    const { data: target } = await admin.from("church_login_accounts").select("user_id,username").eq("church_id", churchId).eq("user_id", targetUserId).maybeSingle();
    if (!target) return reply({ error: "The selected user does not belong to this church." }, 404);
    const newPassword = temporaryPassword();
    const { error } = await admin.auth.admin.updateUserById(targetUserId, { password: newPassword });
    if (error) return reply({ error: "Password reset failed. Please try again." }, 400);
    await writeSupportAudit({ action: "user_password_reset", churchId, targetUserId, targetLabel: target.username, details: { credentialIssued: true, credentialStored: false } });
    return reply({ message: "Password reset successfully. Copy this temporary password now; it will not be shown again.", username: target.username, temporaryPassword: newPassword });
  }

  if (action === "reset_all_active_passwords") {
    const churchId = String((body as Record<string, unknown>).churchId ?? "").trim();
    if (!churchId) return reply({ error: "Select a church first." }, 400);
    const { data: control } = await admin.from("platform_church_controls").select("access_status").eq("church_id", churchId).maybeSingle();
    if (control?.access_status === "suspended") return reply({ error: "Reactivate this church before resetting its user passwords." }, 403);
    const [accounts, memberships] = await Promise.all([
      admin.from("church_login_accounts").select("user_id,username,is_active").eq("church_id", churchId).eq("is_active", true).limit(500),
      admin.from("church_members").select("user_id,status").eq("church_id", churchId).eq("status", "active").limit(500)
    ]);
    if (accounts.error || memberships.error) return reply({ error: "Unable to load active church accounts." }, 500);
    const activeIds = new Set((memberships.data ?? []).map(row => row.user_id));
    const credentials: Array<{ username: string; temporaryPassword: string }> = [];
    const failedUsers: string[] = [];
    for (const account of accounts.data ?? []) {
      if (!activeIds.has(account.user_id)) continue;
      const password = temporaryPassword();
      const { error } = await admin.auth.admin.updateUserById(account.user_id, { password });
      if (error) { failedUsers.push(account.username); continue; }
      credentials.push({ username: account.username, temporaryPassword: password });
    }
    await writeSupportAudit({ action: "bulk_user_password_reset", churchId, outcome: failedUsers.length ? "partial" : "success", details: { succeededCount: credentials.length, failedCount: failedUsers.length, failedUsernames: failedUsers.slice(0, 100), credentialsStored: false } });
    return reply({
      message: failedUsers.length
        ? "Passwords reset for " + credentials.length + " users. Some accounts failed: " + failedUsers.join(", ") + ". Copy the generated credentials now."
        : "Temporary passwords generated for all active users. Copy this list now; it will not be stored or shown again.",
      credentials, failedUsers
    });
  }

  if (action === "set_plan") {
    const churchId = body.churchId?.trim();
    const planName = body.planName?.trim() || "Free";
    const monthlyFee = Number(body.monthlyFee ?? 0);
    const currencyCode = (body.currencyCode ?? "PKR").toUpperCase();
    const billingCycle = body.billingCycle ?? "monthly";
    if (!churchId || !Number.isFinite(monthlyFee) || monthlyFee < 0 || monthlyFee > 100000000 || !/^[A-Z]{3}$/.test(currencyCode) || !["monthly", "yearly", "free"].includes(billingCycle))
      return reply({ error: "Enter a valid plan and monthly fee." }, 400);
    const { error } = await admin.from("platform_church_controls").upsert({
      church_id: churchId, plan_name: planName.slice(0, 60), monthly_fee: monthlyFee, currency_code: currencyCode,
      billing_cycle: billingCycle, updated_by: auth.user.id, updated_at: new Date().toISOString()
    }, { onConflict: "church_id" });
    if (error) return reply({ error: "Unable to save church plan." }, 500);
    await writeSupportAudit({ action: "church_plan_updated", churchId, details: { planName: planName.slice(0, 60), monthlyFee, currencyCode, billingCycle } });
    return reply({ message: "Church plan and fee saved." });
  }

  if (action === "backup_schedule") {
    const churchId = body.churchId?.trim();
    if (!churchId) return reply({ error: "Select a church first." }, 400);
    const frequency = body.frequency ?? "weekly";
    const runTime = String(body.runTime ?? "02:00");
    const timezone = String(body.timezone ?? "Asia/Karachi");
    const retentionCount = Number(body.retentionCount ?? 7);
    let timezoneValid = true;
    try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date()); } catch { timezoneValid = false; }
    if (!["daily", "weekly", "monthly"].includes(frequency) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(runTime) ||
      !timezoneValid || timezone.length > 80 || !Number.isInteger(retentionCount) || retentionCount < 1 || retentionCount > 90)
      return reply({ error: "Enter a valid frequency, local time, time zone and retention count." }, 400);
    const { error } = await admin.from("platform_backup_schedules").upsert({
      church_id: churchId, is_enabled: true, frequency, run_time: runTime, timezone, retention_count: retentionCount,
      next_run_at: new Date(Date.now() + 60000).toISOString(), updated_by: auth.user.id, updated_at: new Date().toISOString()
    }, { onConflict: "church_id" });
    if (error) return reply({ error: "Unable to save backup schedule." }, 500);
    await writeSupportAudit({ action: "backup_schedule_updated", churchId, details: { frequency, runTime, timezone, retentionCount } });
    return reply({ message: "Backup schedule saved. The deployed worker checks due schedules every five minutes; confirm the first run during acceptance testing." });
  }

  if (action === "restore_backup") {
    const backupId = String((body as Record<string, unknown>).backupId ?? "").trim();
    if (!backupId) return reply({ error: "Select a completed backup to restore." }, 400);
    const { data: backup, error: backupError } = await admin.from("platform_backup_runs")
      .select("id,church_id,status,storage_path").eq("id", backupId).maybeSingle();
    if (backupError || !backup || backup.status !== "completed" || !backup.storage_path)
      return reply({ error: "The selected backup is not available for restore." }, 404);
    const { data: restoreRun, error: restoreCreateError } = await admin.from("platform_backup_restore_runs")
      .insert({ backup_run_id: backup.id, church_id: backup.church_id, restored_by: auth.user.id, status: "running" })
      .select("id").single();
    if (restoreCreateError || !restoreRun) return reply({ error: "Unable to create restore history record." }, 500);
    try {
      const { data: file, error: downloadError } = await admin.storage.from("platform-backups").download(backup.storage_path);
      if (downloadError || !file) throw new Error("The backup file could not be downloaded.");
      const payload = JSON.parse(await file.text());
      const { data: restored, error: restoreError } = await admin.rpc("platform_restore_church_backup", {
        p_church_id: backup.church_id, p_payload: payload
      });
      if (restoreError || !restored) throw new Error(restoreError?.message ?? "Church records could not be restored.");
      let storageCount = 0;
      const storageFiles = Array.isArray(payload.storage_files) ? payload.storage_files : [];
      for (const item of storageFiles) {
        if (!["church-branding", "church-private-documents"].includes(item.bucket) ||
          typeof item.source_path !== "string" || !item.source_path.startsWith(backup.church_id + "/") ||
          typeof item.backup_path !== "string" || !item.backup_path.startsWith(backup.church_id + "/")) continue;
        const { data: attachment, error: attachmentError } = await admin.storage.from("platform-backups").download(item.backup_path);
        if (attachmentError || !attachment) throw new Error("A church attachment could not be restored.");
        const { error: uploadError } = await admin.storage.from(item.bucket).upload(item.source_path, attachment, {
          contentType: item.content_type || "application/octet-stream", upsert: true
        });
        if (uploadError) throw new Error("A church attachment could not be written back to its original storage.");
        storageCount++;
      }
      await admin.from("platform_backup_restore_runs").update({
        status: "completed", tables_restored: restored.tables_restored ?? 0,
        rows_upserted: restored.rows_upserted ?? 0, storage_files_restored: storageCount,
        completed_at: new Date().toISOString()
      }).eq("id", restoreRun.id);
      let auditWarning = false;
      try {
        await writeSupportAudit({ action: "church_backup_restored", churchId: backup.church_id, details: { backupRunId: backup.id, restoreRunId: restoreRun.id, tablesRestored: restored.tables_restored ?? 0, rowsUpserted: restored.rows_upserted ?? 0, storageFilesRestored: storageCount } });
      } catch { auditWarning = true; }
      return reply({
        message: "Merge restore completed. Existing rows were restored and missing rows were re-created; records created after this backup were not deleted. Authentication passwords are not stored in backups and must be reset separately." + (auditWarning ? " Warning: the Support Owner audit entry could not be saved." : ""),
        summary: { ...restored, storage_files_restored: storageCount }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Restore failed.";
      await admin.from("platform_backup_restore_runs").update({ status: "failed", error_message: message, completed_at: new Date().toISOString() }).eq("id", restoreRun.id);
      try { await writeSupportAudit({ action: "church_backup_restore_failed", churchId: backup.church_id, outcome: "failed", details: { backupRunId: backup.id, restoreRunId: restoreRun.id, error: message.slice(0, 500) } }); } catch { /* Preserve the restore failure response if audit storage is unavailable. */ }
      return reply({ error: message }, 400);
    }
  }

  if (action === "backup_history") {
    const churchId = body.churchId?.trim();
    let query = admin.from("platform_backup_runs").select("id,church_id,status,backup_type,storage_path,file_size_bytes,records_included,started_at,completed_at,created_at,error_message").order("created_at", { ascending: false }).limit(100);
    if (churchId) query = query.eq("church_id", churchId);
    const { data, error } = await query;
    if (error) return reply({ error: "Unable to load backup history." }, 500);
    return reply({ backups: data ?? [] });
  }

  if (action === "inbox") {
    const { data, error } = await admin.from("platform_support_messages")
      .select("id,church_id,sender_user_id,sender_label,direction,message_kind,body,attachment_path,attachment_name,attachment_mime_type,attachment_size_bytes,is_read,created_at")
      .order("created_at", { ascending: false }).limit(200);
    if (error) return reply({ error: "Unable to load support inbox." }, 500);
    const messages = await Promise.all((data ?? []).map(async item => {
      if (!item.attachment_path) return { ...item, attachment_url: null };
      const { data: signed, error: signedError } = await admin.storage.from("support-attachments").createSignedUrl(item.attachment_path, 3600);
      return { ...item, attachment_url: signedError ? null : signed?.signedUrl ?? null };
    }));
    return reply({ messages });
  }

  if (action === "mark_message_read") {
    const id = body.targetUserId;
    if (!id) return reply({ error: "Message ID is required." }, 400);
    const { data: message } = await admin.from("platform_support_messages").select("church_id,sender_label,message_kind").eq("id", id).maybeSingle();
    const { error } = await admin.from("platform_support_messages").update({ is_read: true, read_at: new Date().toISOString() }).eq("id", id);
    if (error) return reply({ error: "Unable to update message status." }, 500);
    await writeSupportAudit({ action: "support_message_marked_read", churchId: message?.church_id ?? null, targetLabel: message?.sender_label ?? "Support message", details: { messageId: id, messageKind: message?.message_kind ?? "unknown" } });
    return reply({ message: "Message marked as read." });
  }

  if (action === "query_records") {
    const table = String((body as Record<string, unknown>).table ?? "");
    const churchId = String((body as Record<string, unknown>).churchId ?? "");
    const search = String((body as Record<string, unknown>).search ?? "").trim().slice(0, 100);
    const configs: Record<string, { columns: string; search: string[]; date: string }> = {
      churches: { columns: "id,display_name,church_code,email,phone,created_at", search: ["display_name","church_code","email"], date: "created_at" },
      church_branches: { columns: "id,church_id,name,branch_code,is_head_office,is_active,created_at", search: ["name","branch_code"], date: "created_at" },
      members: { columns: "id,church_id,member_number,first_name,last_name,phone,email,membership_status,joined_on,created_at", search: ["first_name","last_name","member_number","phone"], date: "created_at" },
      families: { columns: "id,church_id,family_number,family_name,phone,address,created_at", search: ["family_name","family_number","phone"], date: "created_at" },
      donations: { columns: "id,church_id,donor_name,donation_type,amount,currency_code,donated_at,receipt_number,payment_method", search: ["donor_name","receipt_number","donation_type"], date: "donated_at" },
      expenses: { columns: "id,church_id,expense_category,description,amount,currency_code,spent_at,status", search: ["description","expense_category"], date: "spent_at" },
      certificates: { columns: "id,church_id,registration_number,certificate_type,status,primary_person_name,secondary_person_name,event_date,created_at", search: ["registration_number","primary_person_name","secondary_person_name"], date: "created_at" },
      church_events: { columns: "id,church_id,title,event_type,starts_at,location,created_at", search: ["title","event_type","location"], date: "starts_at" },
      attendance_records: { columns: "id,church_id,visitor_name,check_in_at,attendance_method,notes", search: ["visitor_name","notes"], date: "check_in_at" }
    };
    const config = configs[table];
    if (!config) return reply({ error: "Choose a supported report dataset." }, 400);
    let query = admin.from(table).select(config.columns).order(config.date, { ascending: false }).limit(100);
    if (churchId && table !== "churches") query = query.eq("church_id", churchId);
    if (search) query = query.or(config.search.map(column => column + ".ilike.%" + search.replace(/[,%()]/g, " ") + "%").join(","));
    const { data, error } = await query;
    if (error) return reply({ error: "Unable to run this query. Check the selected filters." }, 400);
    return reply({ rows: data ?? [], columns: config.columns.split(","), rowCount: data?.length ?? 0, limit: 100 });
  }

  if (action === "report") {
    const from = body.from ? new Date(body.from).toISOString() : new Date(Date.now() - 30 * 86400000).toISOString();
    const to = body.to ? new Date(body.to).toISOString() : new Date().toISOString();
    const [churches, members, donations, expenses, events, certificates] = await Promise.all([
      admin.from("churches").select("id", { count: "exact", head: true }),
      admin.from("members").select("id", { count: "exact", head: true }),
      admin.from("donations").select("id,amount,donated_at").gte("donated_at", from).lte("donated_at", to).limit(5000),
      admin.from("expenses").select("id,amount,spent_at").gte("spent_at", from).lte("spent_at", to).limit(5000),
      admin.from("church_events").select("id", { count: "exact", head: true }),
      admin.from("certificates").select("id", { count: "exact", head: true })
    ]);
    const donationTotal = (donations.data ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
    const expenseTotal = (expenses.data ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
    return reply({ report: {
      churches: churches.count ?? 0, members: members.count ?? 0, events: events.count ?? 0, certificates: certificates.count ?? 0,
      donationCount: donations.data?.length ?? 0, donationTotal, expenseCount: expenses.data?.length ?? 0, expenseTotal,
      periodFrom: from, periodTo: to, currency: "PKR"
    }});
  }

  return reply({ error: "Unsupported Support Portal action." }, 400);
});