export type Guard = <A extends unknown[]>(fn: (...args: A) => void | Promise<void>) => (...args: A) => void;

export function createGuard(onError: (error: unknown) => void): Guard {
  let failed = false;
  const fail = (error: unknown) => {
    if (failed) return;
    failed = true;
    onError(error);
  };
  return (fn) =>
    (...args) => {
      if (failed) return;
      try {
        const result = fn(...args);
        if (result) result.catch(fail);
      } catch (error) {
        fail(error);
      }
    };
}

/** Runs every step, also after one that throws, and then throws the first error. */
export function runAll(...steps: (() => void)[]): void {
  const errors: unknown[] = [];
  for (const step of steps) {
    try {
      step();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length) throw errors[0];
}
