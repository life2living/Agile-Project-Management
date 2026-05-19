import { describe, expect, it } from 'vitest';
import { inlineHtmlAssets } from './singleFileHtml.mjs';

describe('inlineHtmlAssets', () => {
  it('inlines built CSS and module scripts into one portable HTML document', () => {
    const html = [
      '<html>',
      '<head><link rel="stylesheet" crossorigin href="./assets/app.css"></head>',
      '<body><script type="module" crossorigin src="./assets/app.js"></script></body>',
      '</html>',
    ].join('');

    const result = inlineHtmlAssets(html, {
      './assets/app.css': 'body{color:#111}',
      './assets/app.js': 'console.log("ready")',
    });

    expect(result).toContain('<style>body{color:#111}</style>');
    expect(result).toContain('<script type="module">console.log("ready")</script>');
    expect(result).not.toContain('href="./assets/app.css"');
    expect(result).not.toContain('src="./assets/app.js"');
  });
});
