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

## Fase 2 — Competições
- **Calendário calculado, não salvo.** Tabela de Berger sobre uma ordem sorteada por (seed, temporada, liga); não depende da ordem interna da liga.
- **LOD 3 não materializa atletas.** Lesões viram um número de "desfalques em aberto" que reduz levemente a força; cartões entram na campanha.
- **Simulação simultânea.** Todos os jogos nacionais são calculados com o estado anterior à rodada; só depois os efeitos são aplicados. A ordem das ligas não altera resultados.

## Fase 3 — Partida
- **Passo de 0,5 s, física simplificada** (posições, velocidade, energia, linhas de passe), com fluxo aleatório próprio por passo. Salvar no meio e retomar dá a mesma continuação.
- **Os times não trocam de lado** no segundo tempo, para facilitar a leitura no celular.
- **Trocas feitas no mesmo instante contam como uma parada**; no intervalo não contam.
- **"Simular até o fim"** resolve lesões e trocas do usuário automaticamente.
- **Calibração** (médias somadas dos dois times): ~2,6 gols, 20–34 finalizações, 16–32 faltas, 2–6 amarelos. São faixas de teste, não dados de uma liga específica.

## Fase 4 — Administração
- **`lancar(e, valor, categoria, origem)`** é o único ponto que altera saldo; `origem` leva o clube e a descrição.
- **Estrangeiros têm finanças abstratas**: compram e vendem, mas seus lançamentos não são contabilizados.
- **Teto da folha: 70% da receita estrutural.** Infrações: folha acima do teto, saldo abaixo de −5% da receita ou dívida acima de 60%.
- **Insolvência**: na virada, os proprietários cobrem 85% de um rombo grave e a confiança cai 15 pontos. Sem isso, clubes ficavam presos em crise por décadas.
- **Salário é mensal**, pago como 12/38 por rodada. Obras são pagas à vista.

## Fase 5 — Gestão
- **Atletas livres** podem assinar fora das janelas; compras, vendas e empréstimos não.
- **Contraproposta não conta como recusa**; só recusas somam para o limite de três.
- **Cláusula de revenda** é percentual do valor total, repassado no mesmo parcelamento, e se encerra na venda seguinte.
- **Promessas** vencem dentro da temporada em que foram feitas.
- **Parcelas** vencem a cada 19 rodadas e atravessam temporadas.
- **Mínimo de aptos.** Se lesões, suspensões e vetos deixarem menos de 13 aptos, a base sobe automaticamente.
- **Âncora de nível.** A safra anual compensa desvios do nível histórico do país; sem ela o overall médio subia sem parar.
- **Demissão não encerra o jogo**: o treinador recebe ofertas de outros clubes do mesmo país.

## Fase 6 — Saves
- Schema 2. A versão 1 foi o formato interno das fases 4–5; a migração 1→2 cria noticiário e artilharia histórica.
- Cada gravação mantém a anterior como cópia; se o save principal falhar na verificação, a cópia é usada.
- O autosave é um aviso do motor à interface, pois o motor não acessa armazenamento.
- **Determinismo entre aparelhos:** `Math.exp/log/cos` podem variar no último dígito entre navegadores diferentes. A garantia vale para o mesmo motor JavaScript.

## Fase 7 — Interface e Android
- **Pasta própria.** O repositório já tinha um aplicativo Next.js. O jogo vive em `estadio-prancheta/`; na raiz, só o `exclude` do `tsconfig.json` mudou, para que um projeto não compile o outro.
- **Barra inferior com cinco itens** (as demais telas ficam em "Mais") no celular; menu lateral a partir de 1024 px.
- **1× = 20 passos do motor por segundo**, cerca de 9 minutos por partida; 4× leva pouco mais de 2. O Canvas interpola entre dois estados reais do motor e não inventa movimento.
- **A partida pausa** com folhas abertas, ao trocar de tela e quando o app vai para segundo plano.
- **Instruções coletivas mudadas durante o jogo valem só para aquela partida.** Instruções individuais e funções são definidas antes do jogo.
- **Potencial aparece como faixa**, que estreita com o olheiro-chefe e a análise de dados. O relatório do adversário também depende disso.
- **Placares jogo a jogo** são guardados só para o país do usuário; os demais países guardam a classificação.
- **Novo jogo usa o save automático**, com aviso quando já existe um.
- **WebView 111 ou mais novo.** Versões antigas veem um pedido de atualização.
- **Assinatura.** A chave do APK fica fora do repositório. Sem a mesma chave, uma nova versão não instala por cima da anterior.
