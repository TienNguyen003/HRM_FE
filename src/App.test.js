import { render, screen } from '@testing-library/react';

import { PageHeader, StatusBadge } from './component/hrm/common/ui';

test('renders the shared HRM page header', () => {
  render(<PageHeader eyebrow="People operations" title="Employee directory" description="A clear workforce view." />);

  expect(screen.getByRole('heading', { name: 'Employee directory' })).toBeInTheDocument();
  expect(screen.getByText('People operations')).toBeInTheDocument();
});

test('renders a semantic status badge', () => {
  render(<StatusBadge status="Active" />);

  expect(screen.getByText('Active')).toBeInTheDocument();
});
