# Estádio & Prancheta

Simulador de gestão de futebol para Android, com 36 países, 108 ligas e 2.160 clubes fictícios. Funciona sem internet.

```bash
npm install
npm run dev        # navegador
npm run verificar  # TypeScript, testes e build
```

## Gerar o APK

Precisa de Java 21 e do Android SDK 36.

```bash
npm run build && npx cap sync android
cd android
CHAVE_ARQUIVO=/caminho/estadio.jks CHAVE_SENHA=... ./gradlew assembleRelease
```

O arquivo sai em `android/app/build/outputs/apk/release/`. Sem as variáveis da chave, o APK sai sem assinatura e não instala.

## Documentos

- [DECISOES.md](DECISOES.md): ambiguidades e escolhas.
- [CHANGELOG.md](CHANGELOG.md): o que foi feito em cada fase.
- [docs/VERIFICACAO.md](docs/VERIFICACAO.md): como cada critério de aceitação foi conferido.
