export async function onRequest({ request, env }) {
  // Use the Cloudflare Pages Service Binding so uploads, cookies and
  // WebSocket upgrades are forwarded directly to the API Worker.
  if (!env.MESSENGER_API) {
    return Response.json(
      { error: "API service binding MESSENGER_API is missing in Cloudflare Pages." },
      { status: 503 },
    );
  }
  return env.MESSENGER_API.fetch(request);
}
