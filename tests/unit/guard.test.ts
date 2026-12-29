import { expect, it, vi } from 'vitest';
import { createGuard } from '../../src/guard';

it('reports the first error once and turns later calls into no-ops', () => {
  const onError = vi.fn();
  const after = vi.fn();
  const guard = createGuard(onError);
  guard(() => {
    throw new Error('x');
  })();
  guard(after)();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(after).not.toHaveBeenCalled();
});

it('reports a rejected promise', async () => {
  const onError = vi.fn();
  const guard = createGuard(onError);
  guard(async () => {
    throw new Error('y');
  })();
  await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
});
