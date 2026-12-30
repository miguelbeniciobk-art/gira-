// Compila o APK com o wrapper do Gradle e copia HTML e APK para blockforge/release/.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, '../../release'), win = process.platform === 'win32';
const r = spawnSync(win ? 'gradlew.bat' : './gradlew', ['assembleRelease', '--console=plain'], { cwd: here, stdio: 'inherit', shell: win });
if (r.status !== 0) process.exit(r.status ?? 1);
mkdirSync(out, { recursive: true });
copyFileSync(join(here, 'app/build/outputs/apk/release/app-release.apk'), join(out, 'blockforge-studio.apk'));
copyFileSync(join(here, '../web/dist-standalone/blockforge-studio.html'), join(out, 'blockforge-studio.html'));
console.log('Prontos em blockforge/release/');
