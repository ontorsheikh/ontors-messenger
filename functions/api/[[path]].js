export async function onRequest(context) {
  const { request, env } = context;

  if (!env.MESSENGER_API) {
    return new Response("Messenger API service binding is not configured.", { status: 503 });
  }

  // This keeps browser API and WebSocket traffic on the Pages origin.
  // The Worker still validates the exact browser Origin using FRONTEND_ORIGIN.
  return env.MESSENGER_API.fetch(request);
}
