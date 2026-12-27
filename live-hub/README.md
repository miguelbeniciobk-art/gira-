# Live Hub

Painel local de interatividade para lives do TikTok: feed ao vivo, regras (gatilho -> ação), soundboard, leitura em voz alta e overlay para o OBS Studio.

## Rodar

Requer [Node.js](https://nodejs.org) 22.12 ou mais novo, e Chrome ou Edge para o painel.

```bash
cd live-hub
npm install
npm run build
npm start
```

Abra <http://localhost:3030> e clique em qualquer lugar da página para liberar o áudio. Para experimentar sem estar ao vivo, escolha **Simulador** ao lado do `@username`.

Opcional: copie `.env.example` para `.env` para mudar a porta ou informar uma chave da Euler Stream.

## Adicionar ao OBS Studio

1. Em **Fontes**, clique em **+** e escolha **Navegador**.
2. URL: `http://localhost:3030/overlay`. Largura 1920 e altura 1080 (ou 1080 × 1920 na vertical).
3. Em **Testar**, no painel, clique em **Combo 5x**: o alerta deve aparecer no OBS.

Para posicionar cada elemento separadamente, crie uma fonte para cada: `/overlay?show=alerts`, `/overlay?show=goal` e `/overlay?show=top`.

**Áudio.** Por padrão, sons e voz saem pelo painel; a live os recebe pela captura de **Áudio do desktop**. Para ter os sons em um canal próprio do mixer, escolha "Sons saem por: overlay no OBS" e marque **Controlar áudio via OBS** na fonte. A voz sai sempre pelo painel.

No TikTok Live Studio, use a mesma URL em uma fonte do tipo link/navegador.

## Atalhos

`F1`–`F6` tocam o soundboard (editáveis), `F8` pausa a voz e `F9` pula a fala atual. Só funcionam com a janela do painel em foco: atalhos globais exigem empacotar com Electron ou Tauri.

## Estrutura

```
server/
  src/connection/   provider.ts (interface), tiktokConnector.ts, simulator.ts, manager.ts (reconexão)
  src/events/       giftStreaks.ts (combos sem duplicar), queue.ts (picos de eventos)
  src/rules/        engine.ts (gatilho -> ação)
  src/tts/          filter.ts (palavrões e spam)
  src/hub.ts        liga tudo
  src/schema.ts     configurações e valores padrão
  src/types.ts      contrato com o frontend
  sounds/           seus MP3/WAV/OGG (também dá para enviar pelo painel)
  data/db.json      regras e configurações salvas
web/
  src/Panel.tsx     painel; colunas em src/components/
  src/audio/        fila de voz e reprodução de sons
  src/overlay/      página do OBS
```

## Desenvolver

`npm run dev` abre o painel em <http://localhost:5173> com recarga automática. Há também `npm test` e `npm run typecheck`.

Para trocar o conector do TikTok, implemente `LiveProvider` e registre-o em `createProvider` (`server/src/connection/provider.ts`).

## Limitações

- O TikTok não tem API pública para isto. `tiktok-live-connector` é um projeto não oficial e pode parar de funcionar quando o TikTok muda algo.
- A conexão depende da assinatura da Euler Stream, com limite gratuito. O status "Limite atingido" espera pelo menos 5 minutos antes de tentar de novo.
- `tiktok-live-connector` usa a licença AGPL-3.0. Avalie as obrigações dela antes de distribuir ou vender o aplicativo.
