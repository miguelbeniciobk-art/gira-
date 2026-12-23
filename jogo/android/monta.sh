#!/bin/bash
# Monta o aplicativo sem Gradle. Uso: monta.sh [--privado | --loja]
#   sem opção: APK público, para baixar pelo link.   --privado: APK com a arte pessoal de jogo/privado/.
#   --loja: AAB para a Google Play, com o identificador br.com.oreinodaconquista (o do APK é br.linhagens, para os dois conviverem).
# As ferramentas do Android 16 são baixadas de dl.google.com na primeira vez, em android/sdk/. Tudo sai em android/build/. O git ignora as duas pastas.
set -euo pipefail
cd "$(dirname "$0")"; AQUI=$PWD; JOGO=$(dirname "$AQUI"); FERR=${FERRAMENTAS:-$AQUI/sdk}; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS || true
baixa() { # endereço, sha1, destino
  [ -f "$3" ] || { curl -sfL --retry 6 --retry-all-errors --retry-delay 2 -o "$3.tmp" "$1"; echo "$2  $3.tmp" | sha1sum -c --quiet; mv "$3.tmp" "$3"; }
}
mkdir -p "$FERR"; G=https://dl.google.com/android
[ -f "$FERR/android-36/android.jar" ] || { baixa $G/repository/platform-36_r02.zip 2c1a80dd4d9f7d0e6dd336ec603d9b5c55a6f576 "$FERR/plataforma.zip"; unzip -q "$FERR/plataforma.zip" -d "$FERR"; }
[ -x "$FERR/android-16/aapt2" ] || { baixa $G/repository/build-tools_r36_linux.zip b0b6376977657e8ad9b969bacf4093601da2c6fb "$FERR/montagem.zip"; unzip -q "$FERR/montagem.zip" -d "$FERR"; }
SDK=$FERR/android-36/android.jar; BT=$FERR/android-16; S=$AQUI/build; T=$S/tmp; P=$JOGO/privado; rm -rf "$T"; mkdir -p "$T"/{cls,assets} "$P"; ALVO=${1:-}
if [ "$ALVO" = --privado ]; then node "$JOGO/ferramentas/gerar.js" --privado; PAG=$P/as-21-linhagens.html; SAI=$S/as-21-linhagens-privado.apk; else node "$JOGO/ferramentas/gerar.js"; PAG=$JOGO/as-21-linhagens.html; SAI=$S/as-21-linhagens.apk; fi
cp "$PAG" "$T/assets/jogo.html"; cp AndroidManifest.xml "$T/AndroidManifest.xml"
javac -Xlint:all,-options,-deprecation -Werror -source 8 -target 8 -encoding UTF-8 -bootclasspath "$SDK:$BT/core-lambda-stubs.jar" -d "$T/cls" $(find java -name '*.java')
"$BT/d8" --release --min-api 23 --lib "$SDK" --output "$T" $(find "$T/cls" -name '*.class')
"$BT/aapt2" compile --dir res -o "$T/res.zip"
# Chave própria, criada uma vez. Perder jogo/privado/ impede atualizar o app já instalado (seria preciso desinstalar).
if [ ! -f "$P/chave.jks" ]; then
  ( umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$P/senha.txt" )
  keytool -genkeypair -keystore "$P/chave.jks" -storetype PKCS12 -storepass:file "$P/senha.txt" -alias linhagens -keyalg RSA -keysize 3072 -validity 10950 -dname "CN=As 21 Linhagens" 2>/dev/null; chmod 600 "$P/chave.jks"
fi
if [ "$ALVO" = --loja ]; then
  SAI=$S/reino-da-conquista.aab; sed -i 's/package="br.linhagens"/package="br.com.oreinodaconquista"/' "$T/AndroidManifest.xml"
  LIB=$FERR/bundletool; if [ ! -d "$LIB" ]; then
    mkdir -p "$LIB.tmp"; C=https://repo1.maven.org/maven2; A=$G/maven2/com/android/tools/build
    while read -r h u; do u=${u/#A/$A}; u=${u/#C/$C}; baixa "$u.jar" "$h" "$LIB.tmp/$(basename "$u").jar"; done <<LISTA
8d7bee8e57a4158a872ed99190a60a498c2adc8d A/bundletool/1.18.3/bundletool-1.18.3
0a4570674c55f4373019fb4f02ccc695999acf89 A/aapt2-proto/7.3.0-alpha07-8248216/aapt2-proto-7.3.0-alpha07-8248216
6e5d51a72d142f2d40a57dfb897188b36a95b489 C/com/google/guava/guava/32.0.1-jre/guava-32.0.1-jre
1dcf1de382a0bf95a3d8b0849546c88bac1292c9 C/com/google/guava/failureaccess/1.0.1/failureaccess-1.0.1
fdee98b8f6abab73f146a4edb4c09e56f8278d03 C/com/google/protobuf/protobuf-java/3.22.3/protobuf-java-3.22.3
749cd4fe8ab52f37bc186193802ba19f5b284647 C/com/google/protobuf/protobuf-java-util/3.22.3/protobuf-java-util-3.22.3
8a432c1d6825781e21a02db2e2c33c5fde2833b9 C/com/google/code/gson/gson/2.8.9/gson-2.8.9
10d83810ef9e19714116ed518896c90c6606d633 C/com/google/dagger/dagger/2.28.3/dagger-2.28.3
6975da39a7040257bd51d21a231b76c915872d38 C/javax/inject/javax.inject/1/javax.inject-1
e4ca26802488e6f16e24558d74ac8775a955fdd3 C/org/bitbucket/b_c/jose4j/0.9.5/jose4j-0.9.5
b5a4b6d16ab13e34a88fae84c35cd5d68cac922c C/org/slf4j/slf4j-api/1.7.30/slf4j-api-1.7.30
ed193d86e0af90cc2342aedbe73c5d86b03fa09b C/com/google/auto/value/auto-value-annotations/1.6.2/auto-value-annotations-1.6.2
LISTA
    mv "$LIB.tmp" "$LIB"; fi
  "$BT/aapt2" link --proto-format -I "$SDK" --manifest "$T/AndroidManifest.xml" -A "$T/assets" --auto-add-overlay -o "$T/proto.apk" "$T/res.zip"
  M=$T/base; mkdir -p "$M/manifest" "$M/dex"; unzip -q "$T/proto.apk" -d "$M"; mv "$M/AndroidManifest.xml" "$M/manifest/"; cp "$T/classes.dex" "$M/dex/"; (cd "$M"; zip -qr ../base.zip .)
  B() { java -cp "$LIB/*" com.android.tools.build.bundletool.BundleToolMain "$@"; }; rm -f "$SAI"; B build-bundle --modules="$T/base.zip" --output="$SAI"
  jarsigner -keystore "$P/chave.jks" -storepass:file "$P/senha.txt" -digestalg SHA-256 -sigalg SHA256withRSA "$SAI" linhagens > /dev/null; B validate --bundle="$SAI" > /dev/null; jarsigner -verify "$SAI" > /dev/null
  # Os APKs que a loja geraria, para conferir o conteúdo.
  B build-apks --bundle="$SAI" --output="$S/loja.apks" --mode=universal --overwrite --aapt2="$BT/aapt2" --ks="$P/chave.jks" --ks-key-alias=linhagens --ks-pass="file:$P/senha.txt"
else
  "$BT/aapt2" link -I "$SDK" --manifest "$T/AndroidManifest.xml" -A "$T/assets" -o "$T/base.apk" "$T/res.zip"; (cd "$T"; zip -q base.apk classes.dex); "$BT/zipalign" -f -p 4 "$T/base.apk" "$T/alinhado.apk"
  "$BT/apksigner" sign --ks "$P/chave.jks" --ks-key-alias linhagens --ks-pass "file:$P/senha.txt" --min-sdk-version 23 --v1-signing-enabled true --v2-signing-enabled true --out "$SAI" "$T/alinhado.apk"
  "$BT/zipalign" -c -p 4 "$SAI"; "$BT/apksigner" verify --min-sdk-version 23 "$SAI"; rm -f "$SAI.idsig"
fi
rm -rf "$T"; echo "pronto: ${SAI#$JOGO/} ($(du -h "$SAI" | cut -f1))"
