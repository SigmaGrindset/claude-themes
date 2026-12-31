import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'wxt';
import { PICTURE_IDS, type PictureId } from './src/pictures';

/** The pictures this build gets, and where they are. A test build has the same one for all, so it needs none of the real ones. */
function findPictures(mode: string): [PictureId, string][] {
  const files = PICTURE_IDS.map((id): [PictureId, string] => [id, path.resolve(mode === 'test' ? 'tests/browser/picture.webp' : `pictures/${id}.webp`)]);
  return files.filter(([, file]) => existsSync(file));
}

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
    web_accessible_resources: [{ resources: ['fonts/*', 'textures/*', 'pictures/*'], matches: ['https://claude.ai/*'] }],
  },
  vite: ({ mode }) => ({ define: { CT_PICTURES: JSON.stringify(findPictures(mode).map(([id]) => id)) } }),
  hooks: {
    'build:publicAssets'({ config }, files) {
      for (const [id, absoluteSrc] of findPictures(config.mode)) files.push({ absoluteSrc, relativeDest: `pictures/${id}.webp` });
    },
  },
});
