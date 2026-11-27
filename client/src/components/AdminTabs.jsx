import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/submissions', label: 'Submissions' },
  { to: '/admin/labels', label: 'Label verification' },
  { to: '/admin/users', label: 'People' },
  { to: '/admin/reports', label: 'Abuse reports' },
  { to: '/admin/settings', label: 'Settings' },
  { to: '/admin/audit', label: 'Audit log' },
];

export function AdminTabs() {
  return (
    <nav className="dash-tabs" aria-label="Admin sections">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) => `dash-tab ${isActive ? 'active' : ''}`}
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default AdminTabs;
