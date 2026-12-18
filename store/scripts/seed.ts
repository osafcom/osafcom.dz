// Demo data for development only: invented products, clearly labelled "démo".
import { drizzle } from "drizzle-orm/postgres-js";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import sharp from "sharp";
import { categories, products, settings, users } from "../lib/db/schema.ts";
import { hashPassword } from "../lib/password.ts";

const url = process.env.DATABASE_URL ?? "";
if (process.env.NODE_ENV === "production" || !/@(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  throw new Error("The demo data is only for a local database.");
}
const client = postgres(url, { max: 1, onnotice: () => {} });
const db = drizzle(client);

const media = path.join(process.env.DATA_DIR || path.join(process.cwd(), "data"), "media");
await mkdir(media, { recursive: true });

const art: Record<string, string> = {
  laptop: '<rect x="190" y="170" width="420" height="260" rx="18" fill="#1c1c22" stroke="#f55e11" stroke-width="6"/><rect x="214" y="194" width="372" height="212" rx="6" fill="url(#g)"/><path d="M120 440h560l-34 38H154z" fill="#e4e4df"/>',
  desktop: '<rect x="150" y="150" width="400" height="260" rx="14" fill="#1c1c22" stroke="#6b46b8" stroke-width="6"/><rect x="170" y="170" width="360" height="220" rx="6" fill="url(#g)"/><path d="M310 410h80l14 66h-108z" fill="#e4e4df"/><rect x="600" y="190" width="90" height="290" rx="12" fill="#1c1c22" stroke="#e4e4df" stroke-width="5"/><circle cx="645" cy="225" r="9" fill="#f55e11"/>',
  pos: '<path d="M210 150h330l30 220H180z" fill="#1c1c22" stroke="#135ac1" stroke-width="6"/><path d="M232 172h286l22 176H210z" fill="url(#g)"/><rect x="330" y="370" width="100" height="60" fill="#e4e4df"/><rect x="220" y="430" width="340" height="56" rx="14" fill="#e4e4df"/><rect x="590" y="330" width="120" height="156" rx="16" fill="#1c1c22" stroke="#f55e11" stroke-width="5"/><rect x="610" y="270" width="80" height="80" fill="#f1f1ee"/>',
  printer: '<rect x="250" y="130" width="300" height="130" fill="#f1f1ee"/><rect x="180" y="240" width="440" height="180" rx="26" fill="#1c1c22" stroke="#e4e4df" stroke-width="6"/><rect x="250" y="360" width="300" height="130" rx="8" fill="#f1f1ee"/><circle cx="570" cy="285" r="12" fill="#f55e11"/><path d="M280 400h240M280 430h190M280 460h220" stroke="#6b46b8" stroke-width="9"/>',
  router: '<path d="M270 320V140M530 320V140" stroke="#e4e4df" stroke-width="16" stroke-linecap="round"/><rect x="180" y="310" width="440" height="130" rx="28" fill="#1c1c22" stroke="#135ac1" stroke-width="6"/><g fill="#f55e11"><circle cx="260" cy="375" r="11"/><circle cx="310" cy="375" r="11"/><circle cx="360" cy="375" r="11"/></g>',
  scanner: '<path d="M250 190h270a44 44 0 0 1 44 44v66H430l-40 190h-96l34-190h-78z" fill="#1c1c22" stroke="#f55e11" stroke-width="6"/><rect x="538" y="214" width="30" height="66" rx="8" fill="url(#g)"/><path d="M590 180v140" stroke="#e72544" stroke-width="10"/>',
};

async function picture(name: keyof typeof art) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#135ac1"/><stop offset=".55" stop-color="#6b46b8"/><stop offset="1" stop-color="#f55e11"/></linearGradient><radialGradient id="b" cx=".72" cy=".2" r=".9"><stop offset="0" stop-color="#2b2140"/><stop offset="1" stop-color="#15151a"/></radialGradient></defs><rect width="800" height="600" fill="url(#b)"/>${art[name]}</svg>`;
  const file = `demo-${name}.webp`;
  await writeFile(path.join(media, file), await sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer());
  return file;
}

const categoryRows = [
  { slug: "ordinateurs-portables", nameFr: "Portables", nameAr: "حواسيب محمولة", nameEn: "Laptops", icon: "laptop", position: 1 },
  { slug: "bureau-et-ecrans", nameFr: "Bureau & écrans", nameAr: "حواسيب مكتبية وشاشات", nameEn: "Desktops & screens", icon: "monitor", position: 2 },
  { slug: "point-de-vente", nameFr: "Caisse & POS", nameAr: "نقاط البيع", nameEn: "Point of sale", icon: "pos", position: 3 },
  { slug: "codes-barres", nameFr: "Codes-barres", nameAr: "الباركود", nameEn: "Barcode", icon: "scanner", position: 4 },
  { slug: "impression", nameFr: "Impression", nameAr: "الطباعة", nameEn: "Printing", icon: "printer", position: 5 },
  { slug: "reseau", nameFr: "Réseau", nameAr: "الشبكات", nameEn: "Networking", icon: "network", position: 6 },
];
await db.insert(categories).values(categoryRows).onConflictDoNothing();
const saved = await db.select().from(categories);
const cat = (slug: string) => saved.find((c) => c.slug === slug)!.id;

const demo = [
  { slug: "pc-portable-demo-14", sku: "DEMO-LAP14", name: "PC portable démo 14″ i5 16 Go", brand: "Démo", category: "ordinateurs-portables", price: 98_000, compare: 112_000, stock: 6, image: "laptop", featured: true, warranty: 12, condition: "new" as const },
  { slug: "pc-portable-demo-reconditionne", sku: "DEMO-LAP13R", name: "PC portable démo 13″ reconditionné", brand: "Démo", category: "ordinateurs-portables", price: 52_000, compare: null, stock: 2, image: "laptop", featured: false, warranty: 6, condition: "refurbished" as const },
  { slug: "poste-de-travail-demo", sku: "DEMO-DESK", name: "Poste de travail démo + écran 24″", brand: "Démo", category: "bureau-et-ecrans", price: 89_500, compare: null, stock: null, image: "desktop", featured: true, warranty: 12, condition: "new" as const },
  { slug: "caisse-tactile-demo", sku: "DEMO-POS15", name: "Caisse tactile démo 15″ avec tiroir", brand: "Démo", category: "point-de-vente", price: 74_000, compare: 82_000, stock: 4, image: "pos", featured: true, warranty: 12, condition: "new" as const },
  { slug: "lecteur-code-barres-demo", sku: "DEMO-SCAN", name: "Lecteur code-barres démo 2D sans fil", brand: "Démo", category: "codes-barres", price: 8_900, compare: null, stock: 25, image: "scanner", featured: true, warranty: 6, condition: "new" as const },
  { slug: "imprimante-ticket-demo", sku: "DEMO-TICKET", name: "Imprimante ticket démo 80 mm", brand: "Démo", category: "impression", price: 16_500, compare: null, stock: 0, image: "printer", featured: false, warranty: 12, condition: "new" as const },
  { slug: "routeur-wifi-demo", sku: "DEMO-WIFI", name: "Routeur Wi-Fi 6 démo", brand: "Démo", category: "reseau", price: 12_400, compare: null, stock: 11, image: "router", featured: false, warranty: 12, condition: "new" as const },
];

for (const p of demo) {
  await db
    .insert(products)
    .values({
      slug: p.slug,
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      categoryId: cat(p.category),
      summaryFr: "Article de démonstration pour tester la boutique.",
      summaryAr: "منتج تجريبي لاختبار المتجر.",
      summaryEn: "Demo item for testing the store.",
      descriptionFr: "Ce produit est fictif. Il sert à vérifier l’affichage, le panier et la commande avant la mise en ligne du vrai catalogue.",
      specs: [
        { label: "Usage", value: "Démonstration" },
        { label: "Connectique", value: "USB-C, HDMI" },
      ],
      priceCents: p.price * 100,
      compareAtCents: p.compare ? p.compare * 100 : null,
      stock: p.stock,
      warrantyMonths: p.warranty,
      condition: p.condition,
      featured: p.featured,
      images: [await picture(p.image as keyof typeof art)],
    })
    .onConflictDoNothing();
}

await db
  .insert(settings)
  .values({
    key: "store",
    value: {
      defaultFee: { home: 80_000, desk: 50_000 },
      wilayaFees: { "26": { home: 40_000, desk: 30_000 }, "16": { home: 60_000, desk: 45_000 } },
      bankName: "Banque de démonstration",
      ccp: "0000000000 clé 00",
      rib: "000 00000 0000000000 00",
      accountHolder: "Compte de démonstration",
    },
  })
  .onConflictDoNothing();

const { DEV_ADMIN_EMAIL: email, DEV_ADMIN_PASSWORD: password } = process.env;
if (email && password) {
  await db
    .insert(users)
    .values({ email, name: "Admin Démo", role: "owner", passwordHash: await hashPassword(password) })
    .onConflictDoNothing();
}

await client.end();
console.log("Demo data ready.");
