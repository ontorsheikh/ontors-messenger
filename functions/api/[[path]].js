const API_ORIGIN = "https://ontors-messenger-api.skontorsheikh1613.workers.dev";

export async function onRequest({ request }) {
  const incomingUrl = new URL(request.url);
  if (!incomingUrl.pathname.startsWith("/api/")) {
    return new Response("Not found", { status: 404 });
  }

  const upstreamUrl = new URL(incomingUrl.pathname + incomingUrl.search, API_ORIGIN);

  // Preserve cookies, authorization, request body, origin and WebSocket upgrade.
  // The browser now talks only to the Pages origin, making auth cookies first-party.
  const upstreamRequest = new Request(upstreamUrl.toString(), request);
  return fetch(upstreamRequest);
}
