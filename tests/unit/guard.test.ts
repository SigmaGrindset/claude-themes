import { expect, it, vi } from 'vitest';
import { createGuard, runAll } from '../../src/guard';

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

it('runs every step, and then throws the first error', () => {
  const last = vi.fn();
  const fail = (message: string) => () => {
    throw new Error(message);
  };
  expect(() => runAll(fail('first'), fail('second'), last)).toThrow('first');
  expect(last).toHaveBeenCalledTimes(1);
  expect(() => runAll(last, last)).not.toThrow();
  expect(last).toHaveBeenCalledTimes(3);
});
