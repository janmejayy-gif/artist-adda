import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Pagination, StatusBadge } from '../components/ui.jsx';
import { dashboardPath, statusMeta, timeAgo } from '../lib/format.js';

describe('pagination', () => {
  it('stays out of the way when there is only one page', () => {
    const { container } = render(
      <Pagination pagination={{ page: 1, pages: 1, hasMore: false }} onPage={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing without pagination data', () => {
    const { container } = render(<Pagination pagination={null} onPage={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('disables Previous on the first page and Next on the last', () => {
    const onPage = vi.fn();
    render(<Pagination pagination={{ page: 1, pages: 3, hasMore: true }} onPage={onPage} />);

    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /next/i })).not.toBeDisabled();
    expect(screen.getByText(/page 1 of 3/i)).toBeInTheDocument();
  });

  it('disables Next once the last page is reached', () => {
    render(<Pagination pagination={{ page: 3, pages: 3, hasMore: false }} onPage={() => {}} />);

    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /previous/i })).not.toBeDisabled();
  });

  it('asks for the neighbouring page when clicked', () => {
    const onPage = vi.fn();
    render(<Pagination pagination={{ page: 2, pages: 4, hasMore: true }} onPage={onPage} />);

    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /previous/i }));

    expect(onPage.mock.calls).toEqual([[3], [1]]);
  });
});

describe('status vocabulary', () => {
  it('maps every platform status to a human label', () => {
    expect(statusMeta('UNDER_REVIEW').label).toBe('Under review');
    expect(statusMeta('NEGOTIATION').label).toBe('In negotiation');
    expect(statusMeta('CLOSED').label).toBe('Closed');
  });

  it('degrades gracefully for a status the UI has never seen', () => {
    // A newer server status must not crash an older bundle.
    expect(statusMeta('SOMETHING_NEW').label).toBe('SOMETHING_NEW');
    expect(statusMeta('SOMETHING_NEW').tone).toBe('neutral');
    expect(statusMeta(null).label).toBe('Unknown');
  });

  it('renders a badge for an unknown status without throwing', () => {
    render(<StatusBadge status="MYSTERY" />);
    expect(screen.getByText('MYSTERY')).toBeInTheDocument();
  });
});

describe('role landing paths', () => {
  it('sends each role to its own workspace and defaults to the artist desk', () => {
    expect(dashboardPath('admin')).toBe('/admin');
    expect(dashboardPath('label')).toBe('/label');
    expect(dashboardPath('artist')).toBe('/artist');
    expect(dashboardPath(undefined)).toBe('/artist');
  });
});

describe('relative timestamps', () => {
  it('describes recent activity in human terms', () => {
    expect(timeAgo(new Date().toISOString())).toBe('just now');
    expect(timeAgo(new Date(Date.now() - 5 * 60 * 1000).toISOString())).toBe('5m ago');
    expect(timeAgo(new Date(Date.now() - 3 * 3600 * 1000).toISOString())).toBe('3h ago');
  });

  it('returns an empty string for missing or unparseable input', () => {
    expect(timeAgo(null)).toBe('');
    expect(timeAgo('not-a-date')).toBe('');
  });
});
