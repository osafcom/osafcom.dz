import { sum, type Slice } from "@/lib/stats/compute";
import { Insights } from "./insights";
import { Stat } from "./ui";

// Checked for colour-blind separation and contrast on white: one hue for a single measure, blue
// against orange when two are compared.
export const BLUE = "#135ac1";
export const ORANGE = "#f55e11";

export type Tile = { label: string; value: React.ReactNode; hint?: string; href?: string };
export type Figure = { title: string; wide?: boolean; chart: React.ReactNode };

/** A set of figures: its tiles, then its charts (folded away on a phone unless `full`). */
export function StatBlock({ tiles, figures = [], full = false }: { tiles: Tile[]; figures?: Figure[]; full?: boolean }) {
  const charts = figures.length > 0 && (
    <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
      {figures.map((f) => (
        <figure key={f.title} className={`adm-card min-w-0 p-4 ${f.wide ? "lg:col-span-2" : ""}`}>
          <figcaption className="mb-3 text-sm font-bold">{f.title}</figcaption>
          {f.chart}
        </figure>
      ))}
    </div>
  );
  return (
    <div className="mb-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <Stat key={tile.label} {...tile} />
        ))}
      </div>
      {full ? charts : charts && <Insights>{charts}</Insights>}
    </div>
  );
}

const Nothing = () => <p className="adm-muted py-4 text-sm">Pas encore de données.</p>;

/** Vertical columns over months, one or two series on one scale, with each value on hover. */
export function Columns({
  labels,
  titles,
  series,
  format = String,
}: {
  labels: string[];
  titles: string[];
  series: { name: string; color?: string; values: number[] }[];
  format?: (value: number) => string;
}) {
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  if (!max) return <Nothing />;
  return (
    <>
      <p className="adm-muted mb-1 text-[0.7rem]">max. {format(max)}</p>
      <div className="viz-cols">
        {titles.map((title, i) => (
          <div key={title} className="viz-col" tabIndex={0} aria-label={`${title} : ${series.map((s) => `${s.name} ${format(s.values[i])}`).join(", ")}`}>
            <div className="viz-bars">
              {series.map((s) => (
                <span key={s.name} style={{ height: s.values[i] ? `max(2px, ${(s.values[i] / max) * 100}%)` : 0, background: s.color ?? BLUE }} />
              ))}
            </div>
            <span className="viz-tip" aria-hidden>
              <strong>{title}</strong>
              {series.map((s) => (
                <span key={s.name}>
                  <i style={{ background: s.color ?? BLUE }} />
                  {series.length > 1 && `${s.name} : `}
                  {format(s.values[i])}
                </span>
              ))}
            </span>
            <span className="viz-x">{labels[i]}</span>
          </div>
        ))}
      </div>
      {series.length > 1 && (
        <ul className="viz-legend">
          {series.map((s) => (
            <li key={s.name}>
              <i style={{ background: s.color ?? BLUE }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <details className="mt-2 text-xs">
        <summary className="adm-muted cursor-pointer">Voir les chiffres</summary>
        <div className="overflow-x-auto">
          <table className="adm-table mt-1">
            <thead>
              <tr>
                <th>Mois</th>
                {series.map((s) => (
                  <th key={s.name} className="!text-end">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {titles.map((title, i) => (
                <tr key={title}>
                  <td>{title}</td>
                  {series.map((s) => (
                    <td key={s.name} className="text-end tabular-nums">
                      {format(s.values[i])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

/** Ranked horizontal bars, each with its value written beside it. */
export function Bars({ items, format = String, name = (label) => label, color = BLUE }: { items: Slice[]; format?: (value: number) => string; name?: (label: string) => string; color?: string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (!max) return <Nothing />;
  const total = sum(items, (i) => i.value);
  return (
    <ul className="grid gap-2.5">
      {items.map((item) => (
        <li key={item.label} title={`${name(item.label)} : ${format(item.value)} (${Math.round((item.value * 100) / total)} % du total)`}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{name(item.label)}</span>
            <span className="shrink-0 font-semibold tabular-nums">{format(item.value)}</span>
          </div>
          <div className="viz-track">
            <div style={{ width: `${Math.max(1, (item.value / max) * 100)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
