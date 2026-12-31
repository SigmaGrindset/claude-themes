import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  publicDir: 'public',
  imports: false,
  manifest: {
    name: 'Claude themes',
    version: '0.1.0',
    permissions: ['storage'],
    host_permissions: ['https://claude.ai/*'],
    action: { default_title: 'Claude themes' },
    web_accessible_resources: [{ resources: ['fonts/*', 'textures/*'], matches: ['https://claude.ai/*'] }],
  },
});
