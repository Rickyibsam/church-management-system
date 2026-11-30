const allowedOrigin = Deno.env.get("APP_ALLOWED_ORIGIN") ?? "";
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  const corsHeaders = {
    "Access-Control-Allow-Origin": allowedOrigin || origin || "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (allowedOrigin && origin && origin !== allowedOrigin) {
    return new Response(JSON.stringify({ error: "Origin not allowed." }), {
      status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
  return new Response(JSON.stringify({ error: "Email invitations are disabled. Create staff accounts in Team Management using Church ID, username and password." }), {
    status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
});
