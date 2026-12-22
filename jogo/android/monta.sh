#!/bin/bash
# Monta o APK sem Gradle. Uso: monta.sh [--privado]
# --privado usa a página com arte pessoal de jogo/privado/. O APK sai em jogo/android/build/, que o git ignora.
set -euo pipefail
cd "$(dirname "$0")"; AQUI=$PWD; JOGO=$(dirname "$AQUI"); SDK=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
S=$AQUI/build; T=$S/tmp; P=$JOGO/privado; rm -rf "$T"; mkdir -p "$T"/{cls,assets,gen} "$P"; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS || true
if [ "${1:-}" = --privado ]; then node "$JOGO/ferramentas/gerar.js" --privado; PAG=$P/as-21-linhagens.html; SAI=$S/as-21-linhagens-privado.apk; else node "$JOGO/ferramentas/gerar.js"; PAG=$JOGO/as-21-linhagens.html; SAI=$S/as-21-linhagens.apk; fi
cp "$PAG" "$T/assets/jogo.html"
mkdir -p "$T/so"; javac -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$SDK" -d "$T/so" $(find so-compila -name '*.java')
javac -Xlint:all,-options,-deprecation -Werror -source 8 -target 8 -encoding UTF-8 -bootclasspath "$SDK" -classpath "$T/so" -d "$T/cls" $(find java -name '*.java')
# O dx só aceita classes até a versão 51. O código não usa nada do Java 8, então basta trocar o número no cabeçalho.
find "$T/cls" -name '*.class' -exec sh -c 'for f; do printf "\000\063" | dd of="$f" bs=1 seek=6 conv=notrunc status=none; done' _ {} +
dalvik-exchange --dex --output="$T/classes.dex" "$T/cls"
aapt2 compile --dir res -o "$T/res.zip"
aapt2 link -I "$SDK" --manifest AndroidManifest.xml -A "$T/assets" -o "$T/base.apk" "$T/res.zip"
# numColumns (0x01010118) vira usesPermissionFlags: a plataforma 23 não conhece o atributo, o Android 12 lê pelo número.
python3 - "$T/base.apk" "$T/classes.dex" "$T/junto.apk" <<'PY'
import sys, zipfile, struct
NOVO = 0x01010644
ent, dex, sai = sys.argv[1:]
with zipfile.ZipFile(ent) as e, zipfile.ZipFile(sai, 'w') as s:
    for i in e.infolist():
        d = e.read(i)
        if i.filename == 'AndroidManifest.xml':
            v = struct.pack('<I', 0x01010118); assert d.count(v) == 1; d = d.replace(v, struct.pack('<I', NOVO))
            c = struct.pack('<I', 0x40002ff4); assert d.count(c) == 1; d = d.replace(c, struct.pack('<I', 0x40003ff4)) # configChanges + density
        s.writestr(zipfile.ZipInfo(i.filename), d, zipfile.ZIP_STORED if i.filename.endswith(('.arsc', '.png')) else zipfile.ZIP_DEFLATED)
    s.writestr(zipfile.ZipInfo('classes.dex'), open(dex, 'rb').read(), zipfile.ZIP_DEFLATED)
PY
zipalign -f -p 4 "$T/junto.apk" "$T/alinhado.apk"
# Chave própria, criada uma vez. Perder jogo/privado/ impede atualizar o app já instalado (seria preciso desinstalar).
if [ ! -f "$P/chave.jks" ]; then
  ( umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$P/senha.txt" )
  keytool -genkeypair -keystore "$P/chave.jks" -storetype PKCS12 -storepass:file "$P/senha.txt" -alias linhagens -keyalg RSA -keysize 3072 -validity 10950 -dname "CN=As 21 Linhagens" 2>/dev/null; chmod 600 "$P/chave.jks"
fi
apksigner sign --ks "$P/chave.jks" --ks-key-alias linhagens --ks-pass "file:$P/senha.txt" --min-sdk-version 23 --v1-signing-enabled true --v2-signing-enabled true --out "$SAI" "$T/alinhado.apk"
rm -rf "$T" "$SAI.idsig"; zipalign -c -p 4 "$SAI"; apksigner verify --min-sdk-version 23 "$SAI"
echo "pronto: ${SAI#$JOGO/} ($(du -h "$SAI" | cut -f1))"
