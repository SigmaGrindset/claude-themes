import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['.output', '.wxt', 'node_modules', 'test-results', 'playwright-report'] },
  ...ts.configs.recommended,
);
