import { getDictionary, getValidLocale } from "@/lib/dictionary";
import { Hero } from "@/components/landing/Hero";
import { Problem } from "@/components/landing/Problem";
import { Ventures } from "@/components/landing/Ventures";
import { Audiences } from "@/components/landing/Audiences";
import { Process } from "@/components/landing/Process";
import { WhyUs } from "@/components/landing/WhyUs";
import { Proof } from "@/components/landing/Proof";
import { FAQ } from "@/components/landing/FAQ";
import { CTA } from "@/components/landing/CTA";

export default async function Home({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = getValidLocale(rawLang);
  const dict = await getDictionary(lang);

  return (
    <>
      <Hero dict={dict.hero} />
      <Problem dict={dict.problem} />
      <Ventures dict={dict.ventures} lang={lang} />
      <Audiences dict={dict.audiences} lang={lang} />
      <Process dict={dict.process} />
      <WhyUs dict={dict.whyUs} lang={lang} />
      <Proof dict={dict.proof} />
      <FAQ dict={dict.faq} />
      <CTA dict={dict.cta} />
    </>
  );
}
