import { isNative, MesaWifi } from '../net/lan';

const isLandscape = () => matchMedia('(orientation: landscape)').matches;

/** Vira a tela entre em pé e deitada. Devolve false onde só a pessoa pode virar o aparelho. */
export async function rotateScreen(): Promise<boolean> {
  const landscape = !isLandscape();
  try {
    if (isNative()) {
      await MesaWifi.rotate({ landscape });
      return true;
    }
    // No navegador, travar a orientação só vale em tela cheia (e não existe no iPhone).
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    await (screen.orientation as ScreenOrientation & { lock(o: string): Promise<void> }).lock(landscape ? 'landscape' : 'portrait');
    return true;
  } catch {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    return false;
  }
}
