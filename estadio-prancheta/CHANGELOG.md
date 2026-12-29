# Changelog

## Fase 1 — Fundação
- RNG mulberry32 com fluxos `hash(seed, temporada, rodada, evento, id)`.
- Tipos completos do estado e dos comandos.
- 36 países, 108 ligas, 2.160 clubes com identidade, cores, escudo, uniforme, estádio e finanças.
- Atletas com 23 atributos; elencos estrangeiros determinísticos sob demanda.
- Verificação automática de nomes proibidos, duplicados e integridade do estado.

## Fase 2 — Competições
- Calendários de 38 rodadas, classificação com desempate, acessos e rebaixamentos, LOD 2 e LOD 3.

## Fase 3 — Futebol
- LOD 1 ação por ação, 8 formações, instruções coletivas e individuais, gritos, trocas, lesões e estatísticas.

## Fase 4 — Administração
- Finanças, fiscalização, parcelas, público, obras, instalações e comissão técnica.

## Fase 5 — Gestão
- Mercado, contrapropostas, empréstimos com veto, revenda, 6 perfis de IA, diretoria, vestiário, promessas, coletivas e virada de temporada.

## Fase 6 — Persistência
- IndexedDB com autosave e 5 slots, cópia de segurança, exportação/importação, migração e validação.
