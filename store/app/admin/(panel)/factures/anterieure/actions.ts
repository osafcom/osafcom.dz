"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { recordPastInvoice } from "@/lib/documents/past";
import { str } from "@/lib/forms";
import { parseDZD } from "@/lib/money";

export async function recordPast(form: FormData) {
  const user = await requireUser();
  const lines = str(form, "lines", 20_000)
    .split("\n")
    .map((row) => row.split(";").map((cell) => cell.trim()))
    .filter((cells) => cells[0])
    .map(([name, quantity, unit, price, rate]) => ({
      name,
      quantity: Number(quantity) || 1,
      unit: unit || "forfait",
      unitHtCents: parseDZD(price ?? "") ?? 0,
      taxRate: rate === "9" ? 0.09 : rate === "0" ? 0 : 0.19,
    }));
  const result = await recordPastInvoice(user.id, {
    paperNumber: str(form, "paperNumber", 40), date: str(form, "date", 10), clientName: str(form, "clientName", 160), clientType: str(form, "clientType"),
    address: str(form, "address", 300), nif: str(form, "nif", 60), nature: str(form, "nature"), subject: str(form, "subject", 600), lines,
    paidOn: str(form, "paidOn", 10), method: str(form, "method"), marketId: str(form, "marketId") || null,
  });
  if ("error" in result) redirect(`/admin/factures/anterieure?flash=${result.error === "duplicate" ? "duplicate" : "invalid"}`);
  revalidatePath("/admin", "layout");
  redirect("/admin/factures?flash=recorded");
}
