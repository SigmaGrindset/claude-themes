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
