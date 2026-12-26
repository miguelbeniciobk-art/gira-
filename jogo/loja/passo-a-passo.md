# Publicar O Reino da Conquista na Google Play

Regras conferidas em 23 de dezembro de 2026. Se a tela do Google mostrar algo diferente, vale o que está lá.

## Antes de começar
- **Conta:** é preciso ter 18 anos ou mais, pagar US$ 25 uma única vez (cartão de crédito ou débito, não pré-pago) e confirmar a identidade com documento. O nome precisa ser o do documento. [Ajuda do Google](https://support.google.com/googleplay/android-developer/answer/6112435?hl=pt-BR)
- **Testadores:** conta pessoal criada depois de 13 de novembro de 2023 precisa de 12 pessoas no teste fechado por 14 dias seguidos antes de publicar para todos. [Ajuda do Google](https://support.google.com/googleplay/android-developer/answer/14151465?hl=pt-BR)
- **Guarde os dois arquivos da chave** (`chave.jks` e `senha.txt`) em lugar seguro e não mostre a ninguém. Toda atualização precisa ser assinada com eles.

## Passo a passo
1. Crie a conta em https://play.google.com/console e confirme a identidade. O Google também pede para confirmar um celular Android pelo aplicativo Play Console.
2. Toque em **Criar app**. Nome: O Reino da Conquista. Idioma: português (Brasil). Tipo: **Jogo**. Preço: **Gratuito** (depois não dá para mudar para pago).
3. Em **Conteúdo do app**, responda como na tabela abaixo.
4. Em **Página "Detalhes do app"**, copie os textos de `ficha.md` e envie as imagens desta pasta.
5. Em **Teste fechado**, crie uma versão, aceite a **assinatura de apps do Google Play** e envie `reino-da-conquista.aab`.
6. Coloque os e-mails de pelo menos 12 pessoas e mande o link do teste. Elas precisam aceitar, instalar e ficar no teste por 14 dias seguidos. Peça que joguem de verdade: o Google olha se houve uso.
7. Depois dos 14 dias, toque em **Solicitar acesso à produção** e conte o que os testadores acharam e o que mudou.
8. Aprovado, crie a versão em **Produção** e envie para análise.

## Respostas de "Conteúdo do app"
| Pergunta | Resposta |
|---|---|
| Política de privacidade | O endereço está em `ficha.md` |
| Acesso ao app | Todas as funções estão disponíveis sem login |
| Anúncios | Não contém anúncios |
| Público-alvo | 13 a 15, 16 a 17 e 18 ou mais. Não marque idades menores: isso leva às regras para crianças |
| Segurança dos dados: coleta ou compartilha dados? | Não. O jogo não envia nada ao desenvolvedor; no modo de dois jogadores, só as jogadas vão direto ao outro aparelho, a pedido do jogador |
| App de notícias, saúde, governo ou finanças | Não |
| ID de publicidade | Não usa |

## Classificação indicativa
| Pergunta | Resposta |
|---|---|
| Categoria | Jogo |
| Violência | Sim: luta de fantasia entre personagens, sem sangue realista |
| Medo ou terror | Sim, leve: demônios, mortos-vivos e monstros |
| Sexo, nudez, palavrões, drogas | Não |
| Apostas ou jogo de azar, com ou sem dinheiro | Não. Os "fragmentos" são pontos do jogo: não são comprados nem trocados por nada |
| Compras digitais | Não |
| Os usuários conversam ou trocam conteúdo | Não. Há partidas para dois, sem conversa por texto ou voz |
| Compartilha a localização | Não |

## Se o Google perguntar
- **Localização:** só é pedida no Android 11 ou anterior, porque o sistema exige para achar aparelhos Bluetooth. A posição não é lida.
- **Inteligência artificial:** as pinturas foram feitas com ajuda de IA antes da publicação. O app não gera conteúdo com IA.
- **Direitos:** nomes, regras, histórias, sons e músicas são próprios. As licenças do que é de terceiros estão no jogo, em **Sobre o jogo**.

## Nome do desenvolvedor
- **"Corel BK":** Corel é marca de uma empresa de programas. O Google pode entender como imitação e recusar. Um nome sem marca de outra empresa é mais seguro.
- **Parceria:** o Google proíbe sugerir ligação com uma empresa quando ela não existe. Por isso o jogo diz "feito com ajuda do Claude", e não "em parceria". [Regra do Google](https://support.google.com/googleplay/android-developer/answer/9888374?hl=pt-BR)

## Próximas versões
Aumente `versionCode` em `jogo/android/AndroidManifest.xml` e rode `jogo/android/monta.sh --loja`. O identificador `br.com.oreinodaconquista` não pode mais mudar depois da primeira publicação.
