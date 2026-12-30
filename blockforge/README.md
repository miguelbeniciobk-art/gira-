# BlockForge Studio

Estúdio local e gratuito, em português, para gerar, posar, ver em 3D, fatiar por camadas e exportar construções e esculturas de Minecraft (Java e Bedrock).

## Instalar e rodar

Requisitos: **Node.js 22.18+** e, para `.schem`, `.litematic` e `.mcstructure`, **Python 3.11+**.

Estúdio web:

```bash
cd blockforge/apps/web
npm install && npm run dev
```

Abra <http://localhost:5173>.

Exportadores Python (os botões do estúdio usam o `.venv` automaticamente, se existir):

```bash
cd blockforge/services/exporter-py
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Pela linha de comando, a partir do `.json` exportado pelo estúdio:

```bash
python export_schem.py       ../../examples/casa_ravenwick.json -o casa.schem
python export_litematic.py   ../../examples/casa_ravenwick.json -o casa.litematic
python export_mcstructure.py ../../examples/casa_ravenwick.json -o casa.mcstructure
```

## HTML único e APK Android

Duas versões que dispensam servidor, Node e Python para usar. Tudo roda no aparelho, sem internet:

```bash
cd blockforge
npm install
npm run build:html     # apps/web/dist-standalone/blockforge-studio.html
npm run build:apk      # release/blockforge-studio.html e release/blockforge-studio.apk
```

O APK precisa de JDK 17+ e do Android SDK 35 (`ANDROID_HOME` definido) para compilar, e de Android 8.0+ com WebView atualizado para rodar. A pasta `apps/android` também abre no Android Studio. O APK é assinado com a chave de depuração da máquina que compilou: instala direto, mas não serve para a Play Store, e uma versão compilada em outra máquina exige desinstalar a anterior.

Nelas não há Phone Remote nem a pasta `assets/packs/`. Os seis formatos de exportação funcionam.

## O que há no estúdio

| Área | Recursos |
|---|---|
| Tela inicial | 526 modelos com miniatura, busca, categorias e estilos; o botão **Voltar** (ou o voltar do navegador e do Android) retorna para ela |
| Personagens | 43 mobs, cada um com 10 movimentos ou mais (ajoelhado, sentado, andando, correndo, atacando, comemorando, acenando, dançando, pulando), ajuste de cada parte do corpo à mão e altura de 8 a 120 |
| Construções | 477 plantas do MineColonies em 21 estilos (castelos, casas, vilas, torres, templos, navios) e 6 próprias, em escala de 1× a 4× |
| Busca que gera | Frases como “golem comemorando 60 blocos” ou “casa de tijolo 13x17 com 2 andares” viram modelo, sem internet |
| Formas | Esfera, cilindro, cone e outras, até 192 blocos por lado |
| Abrir | BuildDocument `.json`, `.obj` (+ `.mtl`), `.bbmodel`, geometria Bedrock e imagens (viram relevo) |
| Guia | Slider de camada, Auto-Play, fantasma transparente ou wireframe, mapa 2D e controle pelo celular |
| Paleta | 8 estilos além do original; clique em um bloco para trocar só ele ou todos os iguais |
| Exportar | `.json`, `.mcfunction`, `.schem`, `.litematic`, `.mcstructure` e guia de camadas em `.md` |

**Player Mode:** WASD, mouse, Espaço (pular), Shift (correr), Esc (sair). Portas podem ser atravessadas.
**Atalhos:** Page Up / Page Down mudam a camada; Ctrl+Z desfaz a edição.
**Resource pack:** solte um `.zip`, uma pasta ou PNGs na janela, ou use `assets/packs/`.

### `.mcfunction`

Copie para `<mundo>/datapacks/<pack>/data/<namespace>/function/` (`functions/` até a 1.20.6) e rode `/function <namespace>:<nome>`. A construção nasce na posição de quem executa. Funções muito grandes podem exigir `/gamerule maxCommandChainLength` maior.

### Celular

O botão **Celular** abre um servidor na rede local (porta 5199) e mostra QR Code e código de 6 dígitos. O celular só pode mudar de camada. Libere a porta no firewall se ele não conectar. O tráfego é HTTP sem criptografia: use em uma rede confiável.

## Estrutura

```
apps/web/               interface (Vite, TypeScript, Three.js) e servidor local
apps/android/           app Android que embute o HTML único
packages/voxel-core/    BuildDocument, mobs, construções, paletas, importadores, /fill
services/exporter-py/   conversores Python (nbtlib)
assets/packs/           resource packs locais
tools/                  importadores de plantas, texturas, skins e miniaturas
examples/               documentos prontos para testar
```

O `BuildDocument` guarda `meta`, `bounds`, `palette` (0 = ar), `layers` (RLE por Y, percorrendo Z e depois X) e `materialsSummary`. Contagens e limites são validados na leitura, tanto em TypeScript quanto em Python.

## Testes

Na pasta `blockforge/`:

```bash
npm run typecheck
npm test
cd services/exporter-py && pip install pytest && python -m pytest
```

## Limites conhecidos

- Construções vão até 192 blocos por eixo. Mobs compridos altos (dragão, phantom) podem passar disso na largura.
- Mobs com altura baixa perdem detalhes do rosto; a partir de 24 ficam mais fiéis.
- No Bedrock, blocos com nome ou estado diferente do Java são convertidos por tabela; um bloco digitado à mão fora dela segue com o ID original. Camas e estandartes perdem a cor, e vasos perdem a planta.
- O controle pelo celular depende do servidor de `npm run dev`. Sem Python, o estúdio gera `.schem`, `.litematic` e `.mcstructure` no próprio navegador, com o mesmo conteúdo.

## Créditos

Construções do [MineColonies](https://github.com/ldtteam/minecolonies) (GPL-3.0); texturas e skins de [Pixel Perfection CE](https://github.com/Athemis/PixelPerfectionCE) e [Mineclonia](https://codeberg.org/mineclonia/mineclonia) (CC BY-SA 4.0). Detalhes, autores e mudanças em [CREDITS.md](CREDITS.md). Projeto sem vínculo com Mojang ou Microsoft.
