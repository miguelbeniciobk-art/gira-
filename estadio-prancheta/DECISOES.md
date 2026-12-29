# Decisões técnicas

Registro de ambiguidades do Prompt Mestre V4 e das escolhas feitas.

## Gerais
- **Pasta própria.** O repositório já continha outro aplicativo (Next.js). O jogo vive em `estadio-prancheta/` e não altera o app existente.
- **Alvo: celular (APK).** Pedido do usuário durante o desenvolvimento. A interface React é pensada para celular e empacotada com Capacitor.
- **Imutabilidade.** `aplicar` copia o estado, aplica as regras na cópia e a devolve. Funções internas do motor recebem essa cópia (`e`) e podem alterá-la; o estado de entrada nunca muda (testado com `Object.freeze` profundo). `identidades` e outros blocos que nunca mudam são compartilhados por referência.
- **Moeda.** Valores em R$ fictícios; cada país multiplica receitas e salários por `multFinanceiro`.

## Fase 1 — Fundação
- **Países reais, clubes e pessoas fictícios.** Cidades são montadas por sílabas de cada cultura. A lista de bloqueio cobre clubes e cidades-clube conhecidos e atletas famosos; ela não pode ser exaustiva, pois sobrenomes comuns combinados podem coincidir com alguém real.
- **Atributo extra `goleiro`.** A lista pedida não tinha atributo próprio de goleiro; sem ele, zagueiros ágeis seriam bons goleiros.
- **Estrangeiros sob demanda.** Id `e{clube}-{vaga}-{n}`: o atleta é função pura de (seed, clube, vaga, temporada). Entre temporadas só idade e curva de rendimento mudam. A força usada é a da criação do mundo (`forcaBase`), pois usar a força atual recriaria atletas com outros atributos.
- **Nomes de atletas** são únicos entre os persistentes criados no mundo; estrangeiros não materializados podem ter homônimos (o id é a identidade).
