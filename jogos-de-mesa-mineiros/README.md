# Jogos de Mesa Mineiros

Pife Mineiro, Truco Mineiro, Escopa, Burro e 21 para 2 a 4 jogadores: contra o próprio jogo (sem internet, nos níveis fácil, médio e difícil), passando o celular, ou cada um no seu pelo Wi-Fi. Joga em pé ou deitado.

Cada pessoa entra com o seu nome, sem senha. O histórico e a classificação ficam guardados em cada aparelho.

## Rodar no celular

**Aplicativo Android:** instale o APK. Quem abre a mesa vira o servidor; os outros entram pelo número da mesa ou pelo QR code, inclusive sem o aplicativo, pelo navegador (iPhone também). Não precisa de internet, só da mesma rede Wi-Fi ou do roteador de um dos celulares. O celular do dono precisa ficar com o jogo aberto na tela.

**Pelo computador**, sem APK (Node 20 ou mais novo):

```sh
cd jogos-de-mesa-mineiros && npm install && npm run celular
```

Abra no celular o endereço que aparecer, no mesmo Wi-Fi.

## Desenvolvimento

```sh
npm run dev         # recarrega ao salvar (sem mesa Wi-Fi)
npm test            # regras, embaralhamento e simulações com bots
npm run build && node server/relay.mjs                 # num terminal
node tests/e2e/wifi.cjs http://localhost:8765          # noutro: 4 celulares na mesma mesa (requer Playwright)
```

APK assinado (requer JDK 21 e Android SDK 35):

```sh
npm run build && npx cap sync android
cd android && MESA_KEYSTORE=/caminho/chave.jks MESA_KEYSTORE_PASS=... ./gradlew assembleRelease
```

A chave usa o apelido `mesa`. Um APK assinado com outra chave não atualiza o instalado: é preciso desinstalar antes.

## Arquivos

| Caminho | Papel |
| --- | --- |
| `src/data/copagPresets.ts` | Estilos de baralho: verso, tipografia e a medida única da carta |
| `src/engine/rng.ts`, `deck.ts` | Sorteio criptográfico, multi-baralho, embaralhamento |
| `src/engine/melds.ts` | Trincas, sequências, curinga, divisão da mão |
| `src/engine/pifeEngine.ts`, `burroEngine.ts`, `vinteEngine.ts`, `escopaEngine.ts`, `trucoEngine.ts` | Regras de cada jogo e a visão de cada jogador |
| `src/engine/ai.ts`, `aiEscopa.ts`, `aiTruco.ts` | Decisões e tempos dos bots, só com o que eles podem ver |
| `src/engine/actions.ts` | Entrada única das jogadas, local ou da rede |
| `src/store/gameStore.ts`, `setup.ts`, `runner.ts` | Partida, configuração, agenda dos bots e da vitória automática |
| `src/store/history.ts` | Histórico de partidas e classificação |
| `src/net/` | Protocolo e conexão da mesa Wi-Fi |
| `src/screens/`, `src/components/` | Telas e peças (`Round.tsx` é a mesa com lugares): `Login`, `Hub`, `Setup`, `Lobby`, `Join`, `PifeTable`, `BurroTable`, `VinteTable`, `EscopaTable`, `TrucoTable`, `History` |
| `src/components/PlayingCard.tsx`, `CourtFigure.tsx` | A carta e as figuras de valete, dama e rei |
| `src/assets/` | Texturas próprias de feltro, madeira e papel |
| `src/lib/` | Som, vibração, giro da tela e recorte da câmera |
| `tests/` | Regras, equilíbrio, níveis dos bots, histórico; `e2e/wifi.cjs` e `e2e/wifi-duplas.cjs` jogam com 4 celulares |
| `server/relay.mjs` | Servidor da mesa no computador |
| `android/` | Aplicativo; `MesaServer.java` é o servidor da mesa no celular |

A partida mora no aparelho do dono. Cada convidado recebe só a própria visão: as cartas dos outros e o monte nunca saem do aparelho do dono.

Os baralhos são desenhos próprios, inspirados nos baralhos brasileiros. Este projeto não tem vínculo com a Copag.
