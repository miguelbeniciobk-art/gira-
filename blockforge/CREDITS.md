# Créditos e licenças

O BlockForge Studio inclui material de projetos abertos. Por causa das plantas GPL, o aplicativo com elas embutidas (HTML e APK incluídos) é distribuído sob a **GPL-3.0** (veja `LICENSE`). A arte continua sob CC BY-SA 4.0.

| Material | Origem | Licença | Onde está |
|---|---|---|---|
| Construções | [MineColonies](https://github.com/ldtteam/minecolonies), ldtteam e autores dos estilos | GPL-3.0 | `apps/web/src/assets/library.zip` |
| Texturas de blocos | [Pixel Perfection CE](https://github.com/Athemis/PixelPerfectionCE), de XSSheep e colaboradores | CC BY-SA 4.0 | `apps/web/src/assets/textures.png` |
| Texturas da 1.17 em diante | [Mineclonia](https://codeberg.org/mineclonia/mineclonia) | CC BY-SA 4.0 | mesmo arquivo |
| Skins dos mobs | Pixel Perfection CE e Mineclonia (com adições de MysticTempest) | CC BY-SA 4.0 | `packages/voxel-core/src/skins.data.ts` |

**Mudanças feitas**

- Construções: blocos dos mods MineColonies, Structurize e Domum Ornamentum foram trocados por equivalentes do jogo original, o terreno enterrado foi removido e a frente foi girada para o sul. Script: `tools/import-minecolonies.py`.
- Texturas: reduzidas a 16×16, reunidas em um atlas e com a cor média aproximada da cor do bloco no jogo. Script: `tools/import-textures.py`.
- Skins: recortadas, reunidas e clareadas em alguns casos. Script: `tools/import-skins.py`.

Os autores de cada estilo de construção aparecem no aplicativo, em **Créditos e licenças**. Texto da CC BY-SA 4.0: <https://creativecommons.org/licenses/by-sa/4.0/legalcode.pt>.

SchemForge, Build It, craftmatic, schematic-renderer e Blockbench serviram só de inspiração.

Projeto sem vínculo com Mojang ou Microsoft.
