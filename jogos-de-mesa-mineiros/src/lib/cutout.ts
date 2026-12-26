import { isNative, MesaWifi } from '../net/lan';

/** Deitado, a câmera fica num dos lados da tela: as cartas e os botões desviam dela. */
export function followCutout() {
  if (!isNative()) return;
  const measure = async () => {
    const { left, right } = await MesaWifi.cutout().catch(() => ({ left: 0, right: 0 }));
    const root = document.documentElement.style;
    root.setProperty('--cut-l', `${left}px`);
    root.setProperty('--cut-r', `${right}px`);
  };
  void measure();
  // Ao girar meia-volta o tamanho não muda, só o lado da câmera: por isso também ouve a orientação.
  for (const event of ['resize', 'orientationchange']) window.addEventListener(event, () => { void measure(); setTimeout(measure, 400); });
}
