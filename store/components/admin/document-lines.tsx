import { Table } from "@/components/admin/ui";
import type { DocumentData } from "@/lib/documents/types";
import { formatDZD } from "@/lib/money";

/** A document's lines and totals, as the client sees them. */
export function DocumentLines({ data, priced = true }: { data: DocumentData; priced?: boolean }) {
  const t = data.totals;
  return (
    <Table head={priced ? ["Désignation", "Qté", "PU HT", "TVA", "Total HT"] : ["Désignation", "Qté", "Unité"]}>
      {data.lines.map((line, i) => (
        <tr key={i}>
          <td>
            <div className="font-medium">{line.name}</div>
            {line.description && <div className="adm-muted text-xs">{line.description}</div>}
            {!!line.serials?.length && <div className="adm-muted text-xs">S/N : {line.serials.join(", ")}</div>}
          </td>
          <td>{line.quantity}</td>
          {priced ? (
            <>
              <td className="whitespace-nowrap">{formatDZD(line.unitHtCents)}</td>
              <td>{line.taxRate ? `${Math.round(line.taxRate * 100)} %` : "—"}</td>
              <td className="whitespace-nowrap font-semibold">{formatDZD(line.quantity * line.unitHtCents)}</td>
            </>
          ) : (
            <td>{line.unit}</td>
          )}
        </tr>
      ))}
      {priced && (
        <>
          {[
            ...(t.discountCents ? [[`Remise ${data.discountPercent} %`, -t.discountCents] as const] : []),
            ["Total HT", t.htCents] as const,
            ...t.taxes.map((tax) => [`TVA ${Math.round(tax.rate * 100)} %`, tax.taxCents] as const),
            ...(t.stampCents ? [["Droit de timbre", t.stampCents] as const] : []),
          ].map(([label, value]) => (
            <tr key={label}>
              <td colSpan={4} className="adm-muted">
                {label}
              </td>
              <td className="whitespace-nowrap">{formatDZD(value)}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={4} className="font-bold">
              Net à payer
            </td>
            <td className="whitespace-nowrap text-lg font-extrabold">{formatDZD(t.netCents)}</td>
          </tr>
        </>
      )}
    </Table>
  );
}
