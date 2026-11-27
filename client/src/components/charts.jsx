import { monthLabel } from '../lib/format.js';

/** Month-by-month bar chart from real API aggregation data. */
export function BarChart({ data = [], emptyLabel = 'No activity in this period yet.' }) {
  if (!data.length) {
    return <p className="text-sm text-muted">{emptyLabel}</p>;
  }
  const max = Math.max(...data.map((row) => row.count), 1);

  return (
    <div className="bars" role="img" aria-label={`Monthly activity: ${data.map((row) => `${row.month} ${row.count}`).join(', ')}`}>
      {data.map((row) => {
        const heightPercent = Math.max((row.count / max) * 100, 3);
        return (
          <div className="bar-col" key={row.month} title={`${row.month}: ${row.count}`}>
            <span className="bar-value">{row.count}</span>
            <div className="bar" style={{ height: `${heightPercent}%` }} />
            <span className="bar-label">{monthLabel(row.month)}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Horizontal distribution list — used for status and genre breakdowns. */
export function Distribution({ data = [], total, labelKey = 'label', valueKey = 'count', emptyLabel = 'Nothing to show yet.' }) {
  if (!data.length) return <p className="text-sm text-muted">{emptyLabel}</p>;
  const sum = total || data.reduce((accumulator, row) => accumulator + (row[valueKey] || 0), 0) || 1;

  return (
    <ul className="distribution">
      {data.map((row) => {
        const percent = Math.round(((row[valueKey] || 0) / sum) * 100);
        return (
          <li className="distribution-row" key={row[labelKey]}>
            <span className="truncate">{row[labelKey]}</span>
            <span className="distribution-track">
              <span className="distribution-fill" style={{ width: `${Math.max(percent, 2)}%` }} />
            </span>
            <span className="mono text-muted">
              {row[valueKey]} · {percent}%
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Vertical stat column chart used for status counts. */
export function StatusColumns({ counts = {}, order = [] }) {
  const entries = order.filter((key) => counts[key] !== undefined);
  if (!entries.length) return <p className="text-sm text-muted">No submissions yet.</p>;
  const max = Math.max(...entries.map((key) => counts[key] || 0), 1);

  return (
    <div className="bars">
      {entries.map((key) => (
        <div className="bar-col" key={key} title={`${key}: ${counts[key]}`}>
          <span className="bar-value">{counts[key]}</span>
          <div className="bar" style={{ height: `${Math.max(((counts[key] || 0) / max) * 100, 3)}%` }} />
          <span className="bar-label">{key.replaceAll('_', ' ').toLowerCase()}</span>
        </div>
      ))}
    </div>
  );
}

export default { BarChart, Distribution, StatusColumns };
