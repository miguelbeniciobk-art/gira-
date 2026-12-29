// Aplica as personalizações no projeto gerado por "npx cap add android".
// Pode rodar mais de uma vez sem duplicar nada.
const fs = require('fs');
const path = require('path');

const main = path.join(__dirname, '..', 'android', 'app', 'src', 'main');
const res = path.join(main, 'res');
if (!fs.existsSync(main)) {
  console.error('Pasta android/ não encontrada. Rode antes: npx cap add android');
  process.exit(1);
}

// Rede local sem TLS
fs.mkdirSync(path.join(res, 'xml'), { recursive: true });
fs.copyFileSync(path.join(__dirname, 'network_security_config.xml'), path.join(res, 'xml', 'network_security_config.xml'));

// Manifesto
const manifestPath = path.join(main, 'AndroidManifest.xml');
let xml = fs.readFileSync(manifestPath, 'utf8');
if (!xml.includes('networkSecurityConfig')) {
  xml = xml.replace('<application', '<application\n        android:usesCleartextTraffic="true"\n        android:networkSecurityConfig="@xml/network_security_config"');
}
if (!xml.includes('android.permission.VIBRATE')) {
  xml = xml.replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>');
}
fs.writeFileSync(manifestPath, xml);
if (!xml.includes('networkSecurityConfig') || !xml.includes('VIBRATE')) throw new Error('Não consegui ajustar o AndroidManifest.xml');

// Ícone e tela de abertura
fs.cpSync(path.join(__dirname, 'res'), res, { recursive: true });
for (const dir of fs.readdirSync(res)) {
  if (/^drawable-(land|port)-/.test(dir)) fs.rmSync(path.join(res, dir, 'splash.png'), { force: true });
}
console.log('Projeto Android configurado.');
