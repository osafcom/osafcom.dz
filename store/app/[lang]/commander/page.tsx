import type { Metadata } from "next";
import { CheckoutForm } from "@/components/store/checkout-form";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";
import { displayPhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";

export async function generateMetadata({ params }: PageProps<"/[lang]/commander">): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  return { title: getDictionary(lang).checkout.title, robots: { index: false } };
}

export default async function CheckoutPage({ params }: PageProps<"/[lang]/commander">) {
  const lang = (await params).lang as Locale;
  const t = getDictionary(lang);
  const store = await getSettings();
  return (
    <div className="wrap py-8 sm:py-12">
      <h1 className="display d-page">{t.checkout.title}</h1>
      <CheckoutForm
        lang={lang}
        t={t.checkout}
        emptyCart={t.cart}
        wilayas={wilayas.map((w) => ({ code: w.code, name: lang === "ar" ? w.ar : w.fr }))}
        defaultFee={store.defaultFee}
        wilayaFees={store.wilayaFees}
        pickupEnabled={store.pickupEnabled}
        phone={displayPhone(store.phone)}
      />
    </div>
  );
}
