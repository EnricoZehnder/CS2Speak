import { build, context } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'dist');
const watch = process.argv.includes('--watch');
const production = process.argv.includes('--production');
const pages = ['overlay', 'bubble', 'settings'];

const common = {
  bundle: true,
  sourcemap: production ? false : 'inline',
  minify: production,
  logLevel: 'info',
  legalComments: 'none',
};

const configs = [
  {
    ...common,
    entryPoints: [path.join(root, 'src/main/main.ts')],
    outfile: path.join(out, 'main.js'),
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['electron', 'koffi'],
  },
  {
    ...common,
    entryPoints: [path.join(root, 'src/preload/preload.ts')],
    outfile: path.join(out, 'preload.js'),
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['electron'],
  },
  {
    ...common,
    entryPoints: Object.fromEntries(
      pages.map((p) => [`${p}/index`, path.join(root, 'src/renderer', p, 'index.ts')]),
    ),
    outdir: path.join(out, 'renderer'),
    platform: 'browser',
    format: 'iife',
    target: 'chrome130',
  },
];

async function copyStatic() {
  for (const p of pages) {
    await cp(path.join(root, 'src/renderer', p), path.join(out, 'renderer', p), {
      recursive: true,
      filter: (src) => !src.endsWith('.ts'),
    });
  }
  await cp(path.join(root, 'src/renderer/fonts'), path.join(out, 'renderer/fonts'), {
    recursive: true,
  });
  await mkdir(path.join(out, 'assets'), { recursive: true });
  for (const file of ['logo.svg', 'tray.png', 'tray@2x.png']) {
    await cp(path.join(root, 'assets', file), path.join(out, 'assets', file));
  }
}

await rm(out, { recursive: true, force: true });
await copyStatic();

if (watch) {
  for (const c of configs) await (await context(c)).watch();
  console.log('watching for changes (html/css changes need a restart)');
} else {
  await Promise.all(configs.map((c) => build(c)));
}
