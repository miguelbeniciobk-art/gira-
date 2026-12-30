# Estádio & Prancheta

Simulador de gestão de futebol: 36 países, 108 ligas (D1 a D3) e 2.160 clubes fictícios. Roda no navegador e no Android, sem internet.

```bash
npm install
npm run dev        # jogo em modo de desenvolvimento
npm test           # testes do motor
npm run build      # versão web em dist/
```

## APK de teste

Requer Java 21 e o Android SDK 36 (`ANDROID_HOME`).

```bash
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
# android/app/build/outputs/apk/debug/app-debug.apk
```

O APK de teste é assinado com a chave local de quem compila. O Android só atualiza por cima se a chave for a mesma; caso contrário, exporte o save em **Mais > Saves** antes de desinstalar.

## Organização

- `src/engine/`: toda a simulação, em TypeScript puro e determinístico. A entrada é `aplicar(estado, comando)`, em `comandos.ts`.
- `src/persistencia/`: saves em IndexedDB e exportação em JSON.
- `src/ui/`: telas em React.
- `testes/`: critérios de aceitação automatizados.

Ao mudar o formato do estado, suba `VERSAO_SCHEMA` (`tipos.ts`) e acrescente o passo em `MIGRACOES` (`save.ts`).

## Simplificações

- Só os elencos do país do usuário ficam no save. Os outros são gerados pela seed quando consultados e passam a ser salvos ao serem negociados.
- Multa e embargo do Fair Play valem apenas para o clube do usuário.
- Clubes da IA não fazem obras nem trocam a comissão técnica.
- Não há copas nem competições continentais.
