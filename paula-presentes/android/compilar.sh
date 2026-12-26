#!/usr/bin/env bash
# Uso: SDK=<pasta com build-tools/ e platform/> CHAVE=<keystore> SENHA=<senha> ./compilar.sh saida.apk
set -euo pipefail
cd "$(dirname "$0")"; BT=$SDK/build-tools; J=$SDK/platform/android.jar; O=$(mktemp -d); trap 'rm -rf "$O"' EXIT
"$BT/aapt2" compile --dir res -o "$O/res.zip"
"$BT/aapt2" link -o "$O/a.apk" -I "$J" --manifest AndroidManifest.xml -A ../web "$O/res.zip"
javac -source 11 -target 11 -Xlint:-options -encoding UTF-8 -cp "$J" -d "$O/c" $(find src -name '*.java')
"$BT/d8" --min-api 26 --lib "$J" --output "$O" $(find "$O/c" -name '*.class')
(cd "$O" && zip -q a.apk classes.dex)
"$BT/zipalign" -f 4 "$O/a.apk" "$O/b.apk"
"$BT/apksigner" sign --ks "$CHAVE" --ks-pass "pass:$SENHA" --out "$1" "$O/b.apk"
"$BT/apksigner" verify --print-certs "$1"
