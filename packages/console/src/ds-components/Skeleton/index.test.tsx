import { render, screen } from '@testing-library/react';

import Skeleton, { SkeletonGroup } from '.';

it('announces a localized loading status once and hides the individual blocks', () => {
  render(
    <SkeletonGroup>
      <Skeleton width="50%" height={16} />
      <Skeleton className="preview" width={40} height={40} />
    </SkeletonGroup>
  );

  const group = screen.getByRole('status', { name: 'admin_console.general.loading' });
  const blocks = group.querySelectorAll<HTMLElement>('[aria-hidden="true"]');
  expect(blocks).toHaveLength(2);
  expect(blocks.item(0).style.width).toBe('50%');
  expect(blocks.item(0).style.height).toBe('16px');
  expect(blocks.item(1).classList.contains('preview')).toBe(true);
});
