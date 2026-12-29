/** Ponte com o Android. No navegador, cai para os recursos da web. */
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { lerLoja, navegar, salvar } from './loja';

export const noApp = Capacitor.isNativePlatform();
export function iniciarPonte(): void {
  const guardar = (): void => { if (lerLoja().estado) void salvar('auto', true); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardar(); });
  if (!noApp) return;
  void App.addListener('pause', guardar);
  void App.addListener('backButton', () => {
    const abertos = document.querySelectorAll('dialog[open]'), d = abertos[abertos.length - 1];
    if (d) { d.dispatchEvent(new Event('cancel', { cancelable: true })); return; }
    if (lerLoja().estado && lerLoja().tela !== 'painel') { navegar('painel'); return; }
    void App.minimizeApp();
  });
}
/** Entrega o arquivo: folha de compartilhamento no Android, download no navegador. */
export async function entregarArquivo(nome: string, texto: string): Promise<void> {
  if (noApp) {
    const r = await Filesystem.writeFile({ path: nome, data: texto, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: nome, files: [r.uri] });
    return;
  }
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
