import { FileText, MessageCircle, ShieldCheck, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AddToCart } from "@/components/store/add-to-cart";
import { CategoryIcon } from "@/components/store/category-icon";
import { Gallery } from "@/components/store/gallery";
import { AvailabilityTag, ProductCard, ProductGrid } from "@/components/store/product-card";
import { getProductBySlug, relatedProducts } from "@/lib/catalog";
import { fill, getDictionary, type Locale } from "@/lib/i18n";
import { formatDZD } from "@/lib/money";
import { availability, categoryName, discountPercent, imageUrl, productText, toCartProduct } from "@/lib/product";
import { getSettings } from "@/lib/settings";
import { storeUrl } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/produit/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const found = await getProductBySlug(decodeURIComponent(slug));
  if (!found) return {};
  const { product } = found;
  const description = productText(product, lang as Locale, "summary") || undefined;
  return {
    title: product.name,
    description,
    openGraph: { title: product.name, description, images: product.images[0] ? [imageUrl(product.images[0])] : undefined },
  };
}

export default async function ProductPage({ params }: PageProps<"/[lang]/produit/[slug]">) {
  const { lang: rawLang, slug } = await params;
  const lang = rawLang as Locale;
  const found = await getProductBySlug(decodeURIComponent(slug));
  if (!found) notFound();
  const { product, category } = found;
  // A service has no shop page: it is asked for on the quote page.
  if (product.kind === "service") redirect(`/${lang}/devis?produit=${product.slug}`);
  const t = getDictionary(lang);
  const [related, store] = await Promise.all([relatedProducts(product), getSettings()]);

  const url = `${storeUrl()}/${lang}/produit/${product.slug}`;
  const off = discountPercent(product.priceCents, product.compareAtCents);
  const state = availability(product.stock);
  const description = productText(product, lang, "description") || productText(product, lang, "summary");
  const whatsapp = `https://wa.me/${store.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(fill(t.product.whatsappText, { name: product.name, url }))}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku ?? undefined,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    description: description || undefined,
    image: product.images.map((i) => new URL(imageUrl(i), storeUrl()).href),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "DZD",
      price: product.priceCents / 100,
      availability: `https://schema.org/${state === "out" ? "OutOfStock" : state === "order" ? "PreOrder" : "InStock"}`,
      itemCondition: `https://schema.org/${product.condition === "new" ? "NewCondition" : product.condition === "used" ? "UsedCondition" : "RefurbishedCondition"}`,
    },
  };
  const facts = [
    { icon: ShieldCheck, text: product.warrantyMonths ? fill(t.product.warranty, { n: product.warrantyMonths }) : t.product.noWarranty },
    { icon: Truck, text: t.home.why[0].title },
    { icon: FileText, text: t.home.why[3].title },
  ];

  return (
    <div className="wrap py-6 sm:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav className="mb-5 flex flex-wrap gap-2 text-sm text-white/45">
        <Link href={`/${lang}/boutique`} className="hover:text-white">
          {t.shop.title}
        </Link>
        {category && (
          <>
            <span>/</span>
            <Link href={`/${lang}/boutique?categorie=${category.slug}`} className="hover:text-white">
              {categoryName(category, lang)}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <Gallery
          images={product.images}
          alt={product.name}
          fallback={
            <div className="grid size-full place-items-center">
              <CategoryIcon name={category?.icon ?? "box"} className="size-28 text-white/15" />
            </div>
          }
        />
        <div className="grid content-start gap-5">
          <div>
            {product.brand && <p className="label text-accent">{product.brand}</p>}
            <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{product.name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-white/45">
              {product.sku && (
                <span>
                  {t.product.reference} : <span dir="ltr">{product.sku}</span>
                </span>
              )}
              <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-white/70">{t.product.conditions[product.condition]}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            <p className="text-4xl font-black">{formatDZD(product.priceCents, lang)}</p>
            <span className="text-sm text-white/45">{t.product.taxIncluded}</span>
            {off && (
              <>
                <s className="text-white/40">{formatDZD(product.compareAtCents!, lang)}</s>
                <span dir="ltr" className="label rounded-full bg-accent px-2.5 py-1 text-night">−{off}%</span>
              </>
            )}
          </div>
          <AvailabilityTag stock={product.stock} t={t.product} />
          {productText(product, lang, "summary") && <p className="text-white/70">{productText(product, lang, "summary")}</p>}

          {state !== "out" && <AddToCart product={toCartProduct(product)} labels={{ add: t.product.add, quantity: t.product.quantity }} />}
          <div className="flex flex-wrap gap-3">
            <Link href={`/${lang}/devis?produit=${product.slug}`} className="btn btn-line">
              <FileText className="size-4" />
              {t.product.quote}
            </Link>
            <a href={whatsapp} target="_blank" rel="noopener" className="btn btn-line">
              <MessageCircle className="size-4" />
              {t.product.whatsapp}
            </a>
          </div>
          <ul className="mt-2 grid gap-2.5 border-t border-white/10 pt-5 text-sm text-white/65">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <Icon className="size-4 text-accent" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {(description || product.specs.length > 0) && (
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {product.specs.length > 0 && (
            <section className="panel p-6">
              <h2 className="mb-4 text-xl font-bold">{t.product.specs}</h2>
              <dl className="divide-y divide-white/10 text-sm">
                {product.specs.map((spec) => (
                  <div key={spec.label} className="grid grid-cols-[minmax(8rem,35%)_1fr] gap-4 py-2.5">
                    <dt className="text-white/45">{spec.label}</dt>
                    <dd>{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {description && (
            <section className="panel p-6">
              <h2 className="mb-4 text-xl font-bold">{t.product.description}</h2>
              <p className="whitespace-pre-line text-white/70">{description}</p>
            </section>
          )}
        </div>
      )}

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="display d-section mb-6">{t.product.related}</h2>
          <ProductGrid>
            {related.map((p) => (
              <ProductCard key={p.id} product={p} lang={lang} t={t.product} icon={category?.icon} />
            ))}
          </ProductGrid>
        </section>
      )}
    </div>
  );
}
