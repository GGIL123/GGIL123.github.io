# NewYear live presence worker

This Worker provides a live WebSocket connection count for:
https://ggil123.github.io/newyear/

## Deploy once from Cloudflare

1. Sign in to Cloudflare.
2. Open Workers & Pages and choose Create application.
3. Choose the GitHub repository `GGIL123/GGIL123.github.io`.
4. Set the root directory to `newyear-worker`.
5. Use `wrangler.jsonc` as the Wrangler configuration and deploy.
6. Copy the assigned `workers.dev` hostname. The WebSocket endpoint is:
   `wss://YOUR-WORKER-HOSTNAME/ws`

No build command or build output directory is needed. The Durable Object binding and first SQLite migration are declared in wrangler.jsonc.

After deployment, the site frontend must be configured with that WebSocket endpoint.

## Notes

- Only the published GitHub Pages origin is accepted.
- Counts open browser-tab sessions, not distinct human beings.
- The Durable Object broadcasts the count on connect and disconnect.
- The frontend should reconnect after temporary network loss and send a small ping periodically.
