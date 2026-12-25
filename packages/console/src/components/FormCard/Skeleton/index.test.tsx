import { render, screen } from '@testing-library/react';

import { FormCardsSkeleton } from '.';

it('preserves the field count of each card in a single loading region', () => {
  render(<FormCardsSkeleton fieldCounts={[1, 2, 1, 1]} />);

  const group = screen.getByRole('status', { name: 'admin_console.general.loading' });
  expect(Array.from(group.children, (card) => card.querySelectorAll('.field').length)).toEqual([
    1, 2, 1, 1,
  ]);
});
