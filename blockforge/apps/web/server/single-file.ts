import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Embute JS, CSS e ícone em um único HTML que abre por file:// e dentro do APK. */
export function singleFile(name: string): Plugin {
  return {
    name: 'blockforge-single-file',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset') throw new Error('index.html não foi gerado.');
      const icon = `data:image/svg+xml;base64,${readFileSync(new URL('../public/icon.svg', import.meta.url)).toString('base64')}`;
      // Funções como substituto: o código minificado contém sequências "$&".
      let html = String(page.source).replace(/(["'])[^"']*\/icon\.svg\1/g, () => `"${icon}"`), script = '';
      for (const [key, file] of Object.entries(bundle)) {
        if (file.type === 'chunk') {
          if (!file.isEntry) throw new Error(`Bloco de código não embutido: ${key}`);
          script = file.code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
          html = html.replace(/<script type="module"[^>]*><\/script>/, '');
        } else if (key.endsWith('.css')) html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${file.source}</style>`);
        else if (key !== 'index.html') continue;
        delete bundle[key];
      }
      html = html.replace('</body>', () => `<script type="module">${script}</script>\n</body>`);
      if (/(src|href)="(?!data:)[^"#]/.test(html.slice(0, html.indexOf('<script type="module">')))) throw new Error('Restou uma referência externa no HTML.');
      this.emitFile({ type: 'asset', fileName: name, source: html });
    },
  };
}
