import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const inlineHtmlAssets = (html, assets) => {
  return html
    .replace(
      /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
      (_tag, href) => `<style>${assets[href] ?? assets[normalizeAssetPath(href)] ?? ''}</style>`,
    )
    .replace(
      /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,
      (_tag, src) => `<script type="module">${assets[src] ?? assets[normalizeAssetPath(src)] ?? ''}</script>`,
    );
};

const normalizeAssetPath = (assetPath) => {
  return assetPath.startsWith('./') ? assetPath : `./${assetPath.replace(/^\//, '')}`;
};

export const buildSingleHtml = async ({
  distDir,
  outputFile = 'AgileFlow-interactive.html',
} = {}) => {
  const root = distDir ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  const htmlPath = path.join(root, 'index.html');
  const html = await readFile(htmlPath, 'utf8');

  const assetRefs = [...html.matchAll(/(?:href|src)="([^"]*assets\/[^"]+)"/g)]
    .map((match) => normalizeAssetPath(match[1]));

  const assets = {};
  await Promise.all(
    assetRefs.map(async (ref) => {
      assets[ref] = await readFile(path.join(root, ref.replace(/^\.\//, '')), 'utf8');
    }),
  );

  const singleHtml = inlineHtmlAssets(html, assets);
  const outputPath = path.join(root, outputFile);
  await writeFile(outputPath, singleHtml, 'utf8');
  return outputPath;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outputPath = await buildSingleHtml();
  console.log(`Single-file HTML written to ${outputPath}`);
}
