/** Verdadeiro no HTML único e no APK: não há servidor local. */
export const OFFLINE = import.meta.env.MODE === 'standalone';

/** Ponte exposta por apps/android (MainActivity). */
interface AndroidBridge {
  copy(text: string): void;
  save(name: string, base64: string): void;
}
declare global {
  interface Window { BlockForgeAndroid?: AndroidBridge; blockforgeSaved?: (ok: boolean) => void }
}
export const android = window.BlockForgeAndroid;

/** Salva um arquivo; devolve `false` se a pessoa cancelar (o navegador não informa isso). */
export async function saveFile(data: BlobPart, name: string): Promise<boolean> {
  const blob = new Blob([data]);
  if (android) {
    const base64 = await new Promise<string>((ok, fail) => {
      const r = new FileReader();
      r.onload = () => ok((r.result as string).split(',')[1] ?? '');
      r.onerror = () => fail(new Error('Não foi possível preparar o arquivo.'));
      r.readAsDataURL(blob);
    });
    return new Promise((done) => { window.blockforgeSaved = done; android.save(name, base64); });
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
