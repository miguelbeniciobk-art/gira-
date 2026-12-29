# Verificação

Medições feitas em um contêiner Linux com 4 núcleos, Node e Chromium. **O APK não foi executado em um aparelho físico nem em emulador** (o ambiente não tem virtualização).

| Conferência | Como | Resultado |
|---|---|---|
| TypeScript estrito | `npm run typecheck` | sem erros |
| Testes | `npm test` | 76 testes em 10 arquivos, todos aprovados |
| Cinco temporadas seguidas com LOD 1 completo | `testes/carreira1.test.ts` | aprovado |
| Décadas | `RAPIDO=1 npx tsx testes/decadas.ts 20 <seed>`, seeds 11, 22 e 33 | 20 temporadas cada, sem erro; menor elenco com 16 atletas |
| Fechar uma rodada (motor) | mesma simulação | média de 64–75 ms, pior caso 143 ms |
| Fechar uma rodada (toque até a tela) | Chromium, CPU 6× mais lenta | 1,3 s |
| Partida a 4× | Chromium, CPU 6× mais lenta | 58 quadros/s |
| Tamanho do save | após 20 temporadas | 3,8 MB |
| Telas em 360 px | Playwright | sem estouro de largura; botões e campos com pelo menos 44 px |
| Contraste | `testes/fase7.test.tsx` | textos com 4,5:1 ou mais |
| Fluxo completo com os arquivos de dentro do APK | Playwright | importar, arrastar, negociar, trocar, retomar no minuto salvo, exportar, virar temporada, assumir outro clube |
| Assinatura do APK | `apksigner verify` | válida (esquema v2) |
