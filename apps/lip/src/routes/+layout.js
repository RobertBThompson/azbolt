// Every view is prerendered: the seed data is static until Phase 3, and
// prerendered pages are what the service worker precaches, so the whole
// app shell (every route) opens offline. adapter-node stays: Phase 3's
// scoring and service-role Supabase calls are server-side, and any page
// that needs live data can turn prerender off for itself then.
export const ssr = true;
export const prerender = true;
