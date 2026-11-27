import { formatDate } from '../lib/format.js';

export function StatusTimeline({ events = [] }) {
  if (!events.length) return null;
  const ordered = [...events].reverse();
  return (
    <ol className="timeline">
      {ordered.map((event, index) => (
        <li className={`timeline-item ${index === 0 ? 'is-current' : ''}`} key={event.id || `${event.status}-${index}`}>
          <p className="timeline-title">
            {event.status.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (char) => char.toUpperCase())}
          </p>
          <p className="timeline-meta">
            {formatDate(event.at, { withTime: true })} · {event.byRole || 'system'}
          </p>
          {event.note ? <p className="timeline-note">{event.note}</p> : null}
        </li>
      ))}
    </ol>
  );
}

export default StatusTimeline;
