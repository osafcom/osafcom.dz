/** Public address of the store, used in links, sitemaps and WhatsApp messages. */
export const storeUrl = () => (process.env.STORE_URL || "http://localhost:3000").replace(/\/$/, "");
