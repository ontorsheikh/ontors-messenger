const API_WORKER_ORIGIN = "https://ontors-messenger-api.skontorsheikh1613.workers.dev";

export async function onRequest({ request, env }) {
  // Prefer the internal Cloudflare Service Binding when it is configured.
  if (env.MESSENGER_API) {
    return env.MESSENGER_API.fetch(request);
  }

  // Keep the API available on Preview deployments where the binding may
  // not be configured. The fixed origin prevents user-controlled proxying.
  const target = new URL(request.url);
  const apiOrigin = new URL(API_WORKER_ORIGIN);
  target.protocol = apiOrigin.protocol;
  target.hostname = apiOrigin.hostname;
  target.port = apiOrigin.port;

  return fetch(new Request(target, request));
}
