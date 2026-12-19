"use server";

import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { send, supportEmail } from "@/lib/mail";
import { erpConfig, importErpProducts, testErp } from "@/lib/erp";
import { amount, int, str } from "@/lib/forms";
import { saveImage } from "@/lib/media";
import { saveSettings, type Fee, type StoreSettings } from "@/lib/settings";
import { normalizePhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";

const TEXT = ["storeName", "email", "addressFr", "addressAr", "legalName", "fax", "bp", "website", "startupLabel", "rc", "nif", "nis", "ai", "bankName", "ccp", "rib", "accountHolder"] as const;

export async function saveStoreInfo(form: FormData) {
  await requireOwner();
  const phone = normalizePhone(str(form, "phone"));
  const whatsapp = normalizePhone(str(form, "whatsapp"));
  if (!phone || !whatsapp) redirect("/admin/reglages?flash=invalid");
  const patch: Partial<StoreSettings> = { phone: phone!, whatsapp: whatsapp!, pickupEnabled: form.get("pickupEnabled") === "on" };
  for (const key of TEXT) patch[key] = str(form, key, 200);
  await saveSettings(patch);
  redirect("/admin/reglages?flash=saved");
}

export async function saveDocumentSettings(form: FormData) {
  await requireOwner();
  const patch: Partial<StoreSettings> = {
    legalForm: str(form, "legalForm", 60),
    capital: str(form, "capital", 60),
    activity: str(form, "activity", 200),
    paymentTerms: str(form, "paymentTerms", 500),
    deliveryTerms: str(form, "deliveryTerms", 500),
    documentNote: str(form, "documentNote", 500),
    quoteValidityDays: int(form, "quoteValidityDays", 30, 1, 365),
    vatExempt: form.get("vatExempt") === "on",
    stampOnCash: form.get("stampOnCash") === "on",
  };
  const seal = form.get("seal");
  if (seal instanceof File && seal.size) {
    try {
      patch.sealImage = await saveImage(seal, { keepTransparency: true });
    } catch {
      redirect("/admin/reglages?flash=image");
    }
  } else if (form.get("removeSeal") === "on") patch.sealImage = "";
  await saveSettings(patch);
  redirect("/admin/reglages?flash=saved");
}

export async function saveDeliveryFees(form: FormData) {
  await requireOwner();
  const read = (key: string) => (str(form, key) === "" ? null : amount(form, key));
  const defaultFee: Fee = { home: read("default-home"), desk: read("default-desk") };
  const wilayaFees: Record<string, Fee> = {};
  for (const { code } of wilayas) {
    const fee: Fee = { home: read(`home-${code}`), desk: read(`desk-${code}`) };
    if (fee.home !== null || fee.desk !== null) wilayaFees[String(code)] = fee;
  }
  await saveSettings({ defaultFee, wilayaFees });
  redirect("/admin/reglages?flash=saved");
}

export async function testErpConnection() {
  await requireOwner();
  if (!erpConfig()) redirect("/admin/reglages?flash=erpoff");
  let detail = "";
  try {
    await testErp();
  } catch (error) {
    detail = error instanceof Error ? error.message : "Erreur";
  }
  redirect(detail ? `/admin/reglages?flash=erp&detail=${encodeURIComponent(detail.slice(0, 200))}` : "/admin/reglages?flash=erptest");
}

export async function importFromErp() {
  await requireOwner();
  if (!erpConfig()) redirect("/admin/reglages?flash=erpoff");
  let count = 0;
  let detail = "";
  try {
    count = await importErpProducts();
  } catch (error) {
    detail = error instanceof Error ? error.message : "Erreur";
  }
  redirect(detail ? `/admin/reglages?flash=erp&detail=${encodeURIComponent(detail.slice(0, 200))}` : `/admin/produits?flash=imported&n=${count}`);
}

/** Proves the mail settings work, by writing to the support address only. */
export async function testEmail() {
  await requireOwner();
  const problem = await send({ to: supportEmail(), subject: "Test e-mail · OSAFCOM Hub", lines: ["L’envoi d’e-mails fonctionne depuis le Hub."] });
  redirect(`/admin/reglages?${new URLSearchParams(problem ? { flash: "nomail", why: problem.slice(0, 200) } : { flash: "testmail" })}`);
}
