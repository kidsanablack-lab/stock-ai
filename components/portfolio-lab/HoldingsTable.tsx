"use client";

import { CATEGORY_BY_ID } from "@/lib/portfolio-lab/categories";
import { formatMoney, formatPercent } from "@/lib/portfolio-lab/currency";
import type { CurrencyCode, PortfolioSummary } from "@/lib/portfolio-lab/types";

type HoldingsTableProps = {
  summary: PortfolioSummary;
  currency: CurrencyCode;
  onEdit: (id: string) => void;
  onRemove: (id: string, name: string) => void;
};

/** The full table of holdings (the second layer of the Allocation tab). */
export default function HoldingsTable({
  summary,
  currency,
  onEdit,
  onRemove,
}: HoldingsTableProps) {
  if (summary.rows.length === 0) return null;

  return (
    <div className="pl-ov2">
      <div className="pl-ov2-panel">
        <h3 className="pl-ov2-h3">Holdings</h3>

        <table className="pl-ov2-table">
          <caption className="pl-sr-only">
            Holdings in the hypothetical portfolio, with category, allocation,
            and amount
          </caption>
          <thead>
            <tr>
              <th scope="col">Holding</th>
              <th scope="col">Category</th>
              <th scope="col" className="pl-ov2-num">
                Allocation
              </th>
              <th scope="col" className="pl-ov2-num">
                Amount
              </th>
              <th scope="col">
                <span className="pl-sr-only">Actions</span>
              </th>
            </tr>
          </thead>

          <tbody>
            {summary.rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" data-label="Holding">
                  {row.displayName}
                </th>
                <td data-label="Category">
                  <span className="pl-ov2-cat">
                    <span
                      className="pl-ov2-swatch"
                      style={{ background: CATEGORY_BY_ID[row.category].color }}
                      aria-hidden="true"
                    />
                    {CATEGORY_BY_ID[row.category].label}
                  </span>
                </td>
                <td data-label="Allocation" className="pl-ov2-num">
                  {formatPercent(row.percent)}
                </td>
                <td data-label="Amount" className="pl-ov2-num">
                  {formatMoney(row.amount, currency)}
                </td>
                <td data-label="Actions" className="pl-ov2-row-actions">
                  <button
                    type="button"
                    className="pl-ov2-btn"
                    onClick={() => onEdit(row.id)}
                    aria-label={`Edit ${row.displayName}`}
                  >
                    <i className="ti ti-pencil" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    className="pl-ov2-btn"
                    onClick={() => onRemove(row.id, row.displayName)}
                    aria-label={`Remove ${row.displayName}`}
                  >
                    <i className="ti ti-trash" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>

          <tfoot>
            <tr>
              <th scope="row" data-label="Total">
                Total
              </th>
              <td data-label="Category" />
              <td data-label="Allocation" className="pl-ov2-num">
                {formatPercent(summary.totalPercent)}
              </td>
              <td data-label="Amount" className="pl-ov2-num">
                {formatMoney(summary.allocatedAmount, currency)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>

        <p className="pl-ov2-footnote">
          Amounts are rounded for display, so rounded rows can differ slightly
          from the rounded total.
        </p>
      </div>
    </div>
  );
}