export const environment = {
  production: false,
  // Same-origin: the dev server proxies /api to the API on localhost:5027 (proxy.conf.json), so the refresh
  // cookie is first-party and no CORS is involved. See docs/auth.md.
  apiUrl: '/api',
};
