import { ArrowRight, Banknote, FileText, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/store/category-icon";
import { ProductCard, ProductGrid } from "@/components/store/product-card";
import { featuredProducts, latestProducts, listCategories } from "@/lib/catalog";
import { fill, getDictionary, type Locale } from "@/lib/i18n";
import { formatDZD } from "@/lib/money";
import { categoryName, imageUrl } from "@/lib/product";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const lang = (await params).lang as Locale;
  const t = getDictionary(lang);
  const [categories, featured, latest] = await Promise.all([listCategories(), featuredProducts(8), latestProducts(8)]);
  const spotlight = (featured.length ? featured : latest).filter((p) => p.images.length).slice(0, 2);
  const iconFor = (categoryId: string | null) => categories.find((c) => c.id === categoryId)?.icon;
  const whyIcons = [Truck, Banknote, ShieldCheck, FileText];
  const arrow = <ArrowRight className="size-4 rtl:-scale-x-100" />;

  return (
    <>
      <section className="relative isolate overflow-hidden">
        <div className="grid-bg" />
        <div className="glow-bg" />
        <div className="wrap grid items-center gap-10 py-14 sm:py-20 lg:min-h-[calc(100svh-4.25rem)] lg:grid-cols-[1.25fr_1fr] lg:py-10">
          <div>
            <p className="label flex items-center gap-2.5 text-white/55">
              <span className="size-2 rounded-full bg-accent" />
              {t.home.kicker}
            </p>
            <h1 className="display d-hero mt-6">
              <span className="block">{t.home.title1}</span>
              <span className="block">{t.home.title2}</span>
              <span className="block text-accent">{t.home.title3}</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-white/70">{t.home.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`/${lang}/boutique`} className="btn btn-accent">
                {t.home.shop}
                {arrow}
              </Link>
              <Link href={`/${lang}/devis`} className="btn btn-line">
                {t.home.quote}
              </Link>
            </div>
          </div>
          <div className="relative mx-auto hidden aspect-square w-full max-w-md lg:block" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/osafcom-mark.png" alt="" className="absolute inset-[12%] size-[76%] object-contain drop-shadow-[0_40px_80px_rgb(107_70_184/0.55)]" />
            {spotlight.map((p, i) => (
              <Link
                key={p.id}
                href={`/${lang}/produit/${p.slug}`}
                tabIndex={-1}
                className={`absolute flex w-60 items-center gap-3 rounded-2xl border border-white/10 bg-night/70 p-3 shadow-2xl backdrop-blur-xl transition-transform hover:-translate-y-1 ${i === 0 ? "start-0 top-[10%]" : "bottom-[8%] end-0"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl(p.images[0])} alt="" className="size-14 rounded-xl object-cover" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="text-sm text-accent">{formatDZD(p.priceCents, lang)}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="wrap py-10">
          <h2 className="display d-section">{t.home.categories}</h2>
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => (
              <Link key={c.id} href={`/${lang}/boutique?categorie=${c.slug}`} className="product-card !justify-between gap-6 p-4">
                <CategoryIcon name={c.icon} className="size-8 text-accent" />
                <span>
                  <span className="block font-semibold">{categoryName(c, lang)}</span>
                  <span className="text-xs text-white/40">{c.count === 1 ? t.shop.oneResult : fill(t.shop.results, { n: c.count })}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {latest.length === 0 ? (
        <section className="wrap py-10">
          <div className="panel flex flex-col items-start gap-4 p-8 sm:p-12">
            <p className="max-w-xl text-xl text-white/75">{t.home.empty}</p>
            <Link href={`/${lang}/devis`} className="btn btn-accent">
              {t.home.quote}
              {arrow}
            </Link>
          </div>
        </section>
      ) : (
        [
          { title: t.home.featured, items: featured },
          { title: t.home.latest, items: latest.filter((p) => !p.featured || !featured.length) },
        ]
          .filter((s) => s.items.length)
          .map((section) => (
            <section key={section.title} className="wrap py-10">
              <div className="flex items-end justify-between gap-4">
                <h2 className="display d-section">{section.title}</h2>
                <Link href={`/${lang}/boutique`} className="inline-flex shrink-0 items-center gap-1.5 text-sm text-white/60 hover:text-accent">
                  {t.home.seeAll}
                  {arrow}
                </Link>
              </div>
              <div className="mt-7">
                <ProductGrid>
                  {section.items.map((p) => (
                    <ProductCard key={p.id} product={p} lang={lang} t={t.product} icon={iconFor(p.categoryId)} />
                  ))}
                </ProductGrid>
              </div>
            </section>
          ))
      )}

      <section className="mt-12 bg-paper text-night">
        <div className="wrap grid gap-px py-14 sm:grid-cols-2 lg:grid-cols-4">
          {t.home.why.map((item, i) => {
            const Icon = whyIcons[i];
            return (
              <div key={item.title} className="p-4">
                <Icon className="size-8 text-accent" />
                <h3 className="mt-4 text-lg font-bold">{item.title}</h3>
                <p className="mt-1.5 text-sm text-night/65">{item.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="wrap grid gap-5 py-14 lg:grid-cols-2">
        <div className="flex flex-col items-start gap-5 rounded-[1.6rem] bg-accent p-8 text-night sm:p-11">
          <h2 className="display d-section">{t.home.businessTitle}</h2>
          <p className="max-w-md">{t.home.businessText}</p>
          <Link href={`/${lang}/devis`} className="btn btn-night mt-auto">
            {t.home.quote}
            {arrow}
          </Link>
        </div>
        <div className="panel relative isolate flex flex-col items-start gap-5 overflow-hidden p-8 sm:p-11">
          <div className="glow-bg" />
          <h2 className="display d-section">{t.home.softwareTitle}</h2>
          <p className="max-w-md text-white/70">{t.home.softwareText}</p>
          <a href="https://sys.capital" className="btn btn-line mt-auto">
            {t.home.softwareCta}
            {arrow}
          </a>
        </div>
      </section>
    </>
  );
}
