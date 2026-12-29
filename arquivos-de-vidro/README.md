# Arquivos de Vidro

Jogo de cartas noir de detetive e dedução social. Descubra quem, com quê e onde, antes dos outros detetives.

## Jogar

- **Celular Android:** instale o APK. O modo Solo funciona sem internet.
- **Navegador:** abra `www/index.html`.
- **Wi-Fi com amigos (até 4):** em um computador da mesma rede, com Node.js 20 ou mais novo:

  ```bash
  npm install
  npm start
  ```

  O terminal mostra o endereço. No app, toque em "Wi-Fi com amigos" e digite `ws://IP:3000`. Quem não tem o APK pode abrir `http://IP:3000` no navegador. Se não conectar, libere a porta 3000 no firewall do computador.

## Gerar o APK

- **GitHub Actions:** a cada push o workflow "Compilar APK" gera o arquivo `arquivos-de-vidro-apk`, na aba Actions.
- **No computador:** com Java 21 e o Android SDK instalados, `npm install && npm run android:apk`.

O APK é de teste (debug). Cada máquina assina com uma chave própria: se o Android recusar uma atualização, desinstale a versão anterior (isso apaga o progresso).

## Regras

O baralho tem 24 cartas: 6 suspeitos, 5 armas, 4 locais e 9 de ação. Uma de cada tipo de pista vai para o envelope. No turno, compre 1 carta e jogue 1 em um dos três locais. O efeito do local acontece primeiro, depois o da carta.

| Local | Efeito |
| --- | --- |
| Interrogatório | Espia 1 carta aleatória de um adversário |
| Laboratório | Protege contra Confronto e contra a punição de Blefe até o próximo turno |
| Arquivo Morto | Descarta 1 carta extra e compra outra |

| Carta | Efeito |
| --- | --- |
| Lupa (2) | Vê as 2 cartas do topo do baralho |
| Álibi (2) | Ninguém espia nem troca suas cartas até seu próximo turno |
| Confronto (2) | Vê a mão inteira de um adversário |
| Blefe (2) | Finge ser uma pista. Se ninguém contestar, vê o topo do baralho |
| Troca Rápida (1) | Troca de mão com um adversário |

Toda pista, verdadeira ou não, é jogada virada para baixo e abre 8 segundos de contestação. Se só o Blefe abrisse a janela, ele se denunciaria. Quem perde a contestação perde o próximo turno.

Acusação certa vence na hora. Acusação errada elimina. O último detetive de pé também vence.

## Código

- `www/index.html`: jogo completo em um arquivo. O bloco `<script id="motor">` tem as regras e os bots.
- `server/lan-server.js`: sala LAN. Lê o mesmo bloco `motor`, então solo e LAN seguem regras idênticas.
- `npm test`: testes do servidor e 500 partidas simuladas.

As ilustrações foram geradas por IA com ComfyUI e o modelo RealVisXL V5.0 Lightning. As pessoas retratadas não existem.
