// The static company website shares the store's domain (see deploy/Caddyfile.snippet): French at the
// root, then /en and /ar. Its pages are plain links: they are not routes of this app.
const WEBSITE = "https://osafcom.dz";

export const websiteUrl = (lang: string, page = "") => `${WEBSITE}${lang === "fr" ? "" : `/${lang}`}/${page ? `${page}/` : ""}`;
