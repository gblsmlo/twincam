# Plano E2E — primeira versão do Twinflash

Estado: em execução; fases 0, 2 e 3 implementadas. A fatia de persistência de coleções e cartões já começou
em `2026-09-persistencia-flashcards.md`; este documento amplia o alvo para a
primeira versão demonstrável de ponta a ponta. As alterações locais existentes
continuam sendo trabalho em andamento, não evidência de que os critérios abaixo
já estejam satisfeitos.

## Objetivo de produto

Uma pessoa consegue entrar, encontrar ou criar um deck, adicionar cartões,
estudá-los com resposta, áudio e avaliação, terminar uma sessão e ver progresso
e recompensas coerentes depois de atualizar ou voltar ao app.

## O que o mock já comunica

- A navegação tem painel, coleções/decks, cartões, notificações e área de conta.
- O deck tem nome, descrição, cor e escolha público/privado; a criação segue
  para inclusão de frases em português e inglês.
- O estudo mostra a frente, revela a tradução, reproduz pronúncia e permite
  marcar “acertei” ou “preciso revisar”.
- O painel apresenta XP, nível, sequência, precisão, dias estudados e conquistas.
- O visual já sugere catálogo de decks, mas a lista atual é de dados da
  organização autenticada; não há descoberta pública implementada.

Esses elementos são referências de experiência, não regras de domínio. Valores
fixos do mock — por exemplo XP, percentuais, dias e conquistas — não devem ser
tratados como regra até serem substituídos por eventos e cálculos definidos.

## Estado observado na aplicação

- A autenticação e o contexto de organização já existem. O isolamento por
  organização é obrigatório para os recursos privados.
- Há trabalho local de contratos, tabelas, migration, API, Web, síntese de fala
  e uma jornada Playwright para criar coleção/cartão e estudar.
- O modelo persistido atual chama o contêiner de **coleção**. O mock chama-o de
  **deck** e inclui cor e visibilidade; ainda não há persistência dessas
  propriedades nem catálogo público.
- A criação visual do deck e das frases ainda não grava os dados nesse fluxo.
- A revisão reinicia cartões em ciclo, marca XP na memória e não registra
  resposta, sessão, progresso ou pontuação no servidor.
- Dashboard e notificações exibem métricas e eventos fixos. Áudio depende de
  um serviço configurado e tem fallback do navegador.

## Decisões de produto adotadas

1. **Deck e coleção:** são o mesmo agregado: um deck contém cartões. A API e o
   banco continuam usando `collection` nesta etapa; a interface usa “deck”.
2. **Dono dos dados:** decks e cartões são compartilhados pelos membros da
   organização ativa. A organização é o limite de isolamento; o criador fica
   registrado para atribuição, sem exclusividade. Ver [Decision 022](../decisions/README.md).
3. **Catálogo:** esta entrega lista somente decks da organização ativa. Não há
   publicação ou descoberta entre organizações, então a escolha público/privado
   saiu do formulário.
4. **Avaliação e score:** “acertei” e “preciso revisar” são autoavaliações; uma
   resposta aceita por cartão encerra a etapa, e a mesma resposta repetida é
   idempotente. A sessão tem limite de 20 cartões, selecionados em ordem de
   criação. XP e score continuam para a fase 4; não são concedidos nesta fase.
5. **Aprendizagem:** “preciso revisar” fica registrado como resposta e não
   repete o cartão nesta sessão. Repetição espaçada formal fica fora desta
   fase.
6. **Áudio:** confirmar idiomas/voz, fallback permitido e política de custo,
   cache e limite de texto. O cliente não escolhe livremente `voiceId` e não
   recebe chaves do fornecedor.
7. **Gamer / gamificação:** este plano interpreta “Gamer” como perfil/progresso
   gamificado. Confirmar se inclui ranking entre pessoas. Recomendação v1:
   XP, nível, sequência e conquistas pessoais; sem leaderboard ou competição
   pública até regras de privacidade e antifraude estarem definidas.

As regras de estudo, score, áudio e gamificação seguem abertas para suas
respectivas fases. As decisões desta biblioteca estão registradas em Decision
022 e não justificam novos contratos de visibilidade.

## Pilares e critérios da primeira versão

### 1. Persistência e integridade

- Persistir decks, cartões, sessões, respostas e progresso com IDs estáveis,
  autor, timestamps e relações válidas.
- Guardar visibilidade e cor apenas se a experiência as mantiver no escopo.
- Definir edição, arquivamento/exclusão e o que acontece aos cartões e ao
  histórico quando um deck muda ou é removido.
- Separar dados de conteúdo (deck/cartão) de eventos de estudo e projeções de
  score. O score deve poder ser reconstruído dos eventos aceitos.
- Garantir que requisições repetidas não dupliquem a mesma resposta/recompensa.
- Isolar dados privados por organização e usuário conforme decisão de domínio;
  cobrir negação de acesso inclusive na FK e em escrita direta ao banco.

### 2. Fluxo da experiência do usuário

Fluxo feliz da sessão autenticada:

`login → painel → catálogo/biblioteca → detalhe do deck → criar/importar ou
estudar → avaliar cartões → resumo da sessão → painel atualizado`

- Cada etapa tem carregamento, vazio, erro recuperável e confirmação de sucesso.
- URLs preservam seleção de deck e filtros necessários para voltar/atualizar.
- A pessoa pode sair de uma sessão sem perder as respostas já confirmadas;
  uma sessão incompleta não vira conclusão nem concede recompensa final.
- No primeiro acesso, explicar como criar o primeiro deck e cartão; não
  depender de seed de demonstração para a aplicação parecer utilizável.
- Mobile, teclado, leitores de tela e foco visível fazem parte do fluxo de
  estudo, não são acabamento posterior.

### 3. Catálogo e biblioteca de decks

- Distinguir **catálogo** (o que pode descobrir) de **biblioteca** (o que pode
  estudar). Definir se são uma tela com filtros ou superfícies distintas.
- V1 mínimo: listar decks acessíveis, buscar por nome/descrição, abrir detalhe,
  ver contagem de cartões e iniciar estudo.
- Se publicação pública entrar na v1: incluir publicar/retirar publicação,
  validar que deck privado não aparece anonimamente nem a outra organização,
  e definir cópia/adição à biblioteca sem expor progresso do autor.
- Ordenação, paginação, vazio e resultados sem permissão devem ter contrato
  explícito. Não construir curtidas, comentários ou ranking como pré-requisito.

### 4. Decks e cartões

- Criar deck e cartões numa jornada contínua, gravando o deck antes de aceitar
  cartões e preservando o rascunho/retorno se a segunda etapa falhar.
- Campos v1 sugeridos: deck (nome, descrição, cor opcional, visibilidade),
  cartão (frente, verso, exemplo opcional, posição no deck).
- Criar vários cartões, validar campos no cliente e no servidor, editar cartão,
  remover cartão com confirmação e abrir deck vazio sem erro.
- Definir limite inicial de tamanho da sessão para não buscar todo o deck sem
  controle; a seleção pode ser sequencial simples na primeira entrega.
- Importação em lote pode ficar fora da v1, mas a interface não deve insinuar
  que existe se o fluxo não persistir os dados.

### 5. Sessão de estudo: resposta, áudio e interações

- Estado da sessão controlado: iniciada, em andamento, concluída ou abandonada;
  progresso e respostas aceitas persistem por cartão.
- Exibir frente → revelar verso/exemplo → ouvir áudio → autoavaliar → próximo.
- “Acertei” e “preciso revisar” são decisões distintas e têm efeito definido
  na sessão e no score. Uma resposta por cartão/etapa é aceita; duplo clique,
  retry de rede e refresh não geram XP duplicado.
- Sessão finita e resumo ao final: cartões vistos, acertos, precisão e XP ganho.
  Ao concluir, não voltar ao primeiro cartão indefinidamente.
- Áudio tem estados de carregamento, erro e repetição; sintetização remota é
  chamada pelo servidor, com fallback testável e sem segredos no browser.
- Respostas via teclado, alvos de toque, foco e anúncio de conteúdo revelado
  precisam ser verificáveis. Testes não dependem do fornecedor real de áudio.

### 6. Score e progresso

- O servidor calcula e persiste score a partir de respostas válidas, com
  fórmula versionada/conhecida pelo produto. Definir política de arredondamento
  e limites antes de mostrar um número como definitivo.
- Precisão = acertos / respostas avaliáveis, com caso de zero respostas
  definido. Cartões pulados/abandonados não entram como acerto.
- Painel deriva total de cartões, precisão, sessões e dias ativos de fonte
  persistida; período e fuso horário têm regra explícita.
- Garantir coerência entre resumo da sessão, painel e reload, incluindo sessão
  concluída na borda da virada do dia.
- Erros de analytics/projeção não podem fazer a gravação de resposta parecer
  falha se a resposta já foi aceita.

### 7. “Gamer” / gamificação

- V1 pessoal: XP, nível, sequência diária e conjunto pequeno de conquistas com
  critérios concretos e reprodutíveis.
- Conceder conquistas uma única vez; sequência usa fuso horário acordado e não
  aumenta mais de uma vez por dia.
- Apresentar feedback no fim da sessão e progresso atual no painel. Estados
  iniciais sem atividade e sem conquistas são conteúdo válido, não números zero
  falsamente apresentados como atividade.
- Ranking, desafios entre usuários e recompensas trocáveis ficam fora da v1
  salvo decisão explícita de produto e desenho antifraude/privacidade.

## Pilares adicionais que faltavam na lista

1. **Identidade, ownership e privacidade:** ator, organização, biblioteca
   pessoal, visibilidade e autorização de leitura/escrita.
2. **Gestão do conteúdo:** edição, exclusão/arquivamento, ordem, estado vazio e
   preservação do histórico ligado aos cartões removidos.
3. **Ciclo da sessão:** iniciar, abandonar, retomar/reiniciar, finalizar e
   deduplicar respostas; hoje o mock só ilustra a tela de revisão.
4. **Definição de aprendizagem:** significado de acerto/erro, repetição e
   eventual agendamento de revisões.
5. **Busca e aquisição no catálogo:** descoberta, filtros, paginação e entrada
   do deck na biblioteca.
6. **Qualidade de uso:** acessibilidade, responsividade, falhas de rede, estados
   de carregamento e recuperação de sessão.
7. **Operação:** configuração/indisponibilidade do provedor de voz, limites de
   custo, logs sem conteúdo sensível, migração, seed de desenvolvimento e
   observabilidade de erros.
8. **Notificações:** decidir se entram mesmo na v1. O mock tem tela, mas hoje
   contém mensagens fixas; não mostrar avisos sobre marcos que o sistema não
   calcula. Lembretes push/e-mail podem ficar fora da v1.

## Ordem E2E de entrega

Cada fatia termina com a validação indicada antes de começar a seguinte. Os
nomes das skills do repositório descrevem as fronteiras para implementação.

### Fase 0 — fechar produto e reconciliar o mock

- Resolver deck/coleção, ownership, catálogo público, resposta/score e escopo
  de gamificação.
- Inventariar rotas/controles do mock e mapear cada um para comportamento v1,
  visual apenas ou fora de escopo.
- Fixar contratos, limites de campo, estados de sessão e uma tabela de XP/
  conquistas aprovada pelo produto.

**Saída:** decisões e mapa de fluxo revisados; nenhuma migration nova baseada
em hipótese conflitante com o agregado final.

### Fase 1 — domínio, persistência e autorização

- Core: contratos públicos, invariantes, casos de uso e resultados esperados.
- Database/API: schema e migration, adaptadores, endpoints, paginação e
  autorização coerentes com catálogo e biblioteca.
- Incluir sessões/respostas idempotentes e ownership antes de depender deles no
  Web. Não guardar score autoritativo no estado do cliente.

**Aceite:** migração funciona em banco limpo; escrita/leitura de usuário
autorizado funciona; usuário/organização sem acesso não lê nem altera dado;
relacionamentos cruzados falham; falha transacional reverte tudo.

### Fase 2 — catálogo, criação e biblioteca

Estado: implementada para o catálogo da organização e criação de decks/cartões.

- Substituir mocks por leitura real e conectar criação de deck e cartões à API.
- Completar detalhe via seleção do deck na URL, busca por nome/descrição e
  estados de carregamento/vazio/erro.
- Criar deck antes de aceitar cartões; guardar rascunhos da etapa de cartões na
  sessão do navegador e manter os cartões que falharem para nova tentativa.
- Persistir a cor escolhida no contrato, na coluna e na migration 0007.
- Adiar edição e remoção de decks/cartões para uma entrega com semântica de
  histórico definida. Não há controle de publicação nesta fase.

**Aceite implementado:** decks e cartões são lidos e gravados pela API;
cartões sobrevivem a reload, o detalhe conserva `collectionId` na URL, a busca
inclui nome e descrição, e o isolamento segue workspace UI/API/banco. A seed
Drizzle continua criando os seis decks e cartões de início para a organização
demo. Edição/remoção, provisionamento de starter decks para qualquer nova
organização e jornadas E2E ainda ficam pendentes.

**Validação desta entrega:** migration 0007 aplicada e seed Drizzle reaplicada
na base local. Typecheck e lint passam. Testes automatizados não foram
executados nesta entrega.

### Fase 3 — sessão, áudio e respostas

Estado: implementada. Sessões persistidas são pessoais ao usuário autenticado,
conforme [Decision 023](../decisions/README.md).

- Trocar ciclo infinito em memória por sessão finita e persistida.
- Implementar revelar, ouvir, autoavaliar, avançar, abandonar e resumo.
- Tratar timeout/retry e cliques duplicados mantendo uma única resposta aceita.
- Limitar a sessão a 20 cartões em ordem de criação, começando pelo cartão
  escolhido quando o estudo é iniciado a partir de um cartão específico,
  mesmo que esteja depois dos primeiros 20 cartões do deck.
- Resposta repetida com a mesma avaliação retorna o estado atual; avaliação
  diferente para cartão já respondido retorna conflito. A última resposta
  conclui a sessão; abandonar preserva as respostas aceitas.
- Áudio usa a voz configurada no servidor, timeout remoto de oito segundos e
  síntese do navegador como fallback recuperável.

**Aceite implementado:** respostas sobrevivem a reload, a sessão termina após
uma resposta por cartão, o resumo deriva dos registros persistidos e uma sessão
ativa pode ser abandonada. Áudio tenta o serviço configurado e recorre à voz do
navegador quando o serviço ou a reprodução falha. Migration 0008 aplicada no
PostgreSQL local; lint e typecheck passam. Testes automatizados não foram
executados nesta entrega.

### Fase 4 — score e gamer

- Calcular score no servidor e atualizar dashboard com dados persistidos.
- Incluir XP, nível, sequência e conquistas pessoais conforme regras aprovadas.
- Substituir notificações fixas ou remover/suspender a tela para v1; não
  anunciar marcos sem evento real.

**Aceite:** repetir uma resposta não duplica score; painel/resumo permanecem
coerentes após reload, sessão simultânea e mudança de dia/fuso; conquistas são
concedidas uma vez.

### Fase 5 — endurecimento e entrega

- Rever acessibilidade/teclado e tamanhos mobile em criação, catálogo e estudo.
- Cobrir vazios, dados inválidos, indisponibilidade da API/voz e recuperação.
- Rodar validações proporcionais, revisar diff e atualizar este plano com o
  que foi efetivamente entregue e com gaps assumidos.

## Matriz de validação

### Core e persistência

- `bun test`: regras de campos, transições de sessão, score, XP, precisão,
  virada do dia e deduplicação.
- Testes de integração PostgreSQL com pelo menos duas organizações e dois
  usuários: leitura cruzada negada, escrita cruzada negada por policy `WITH
  CHECK`, sem contexto sem acesso, cartão ligado a deck alheio recusado e
  rollback após falha. Incluir os caminhos públicos explicitamente autorizados
  sem abrir acesso a dados privados.
- Migration aplicada em banco limpo e upgrade desde a versão anterior;
  atualizar/validar seed sem dados pessoais falsos usados como métricas reais.

### API

- Testar schemas e status de corpo/parâmetros inválidos, não autenticado,
  proibido, inexistente, duplicado e conflito de concorrência.
- Garantir que ator/organização vêm da sessão, nunca do payload.
- Testar repetição de comando de resposta e contrato OpenAPI para as rotas
  novas. Áudio testa fornecedor mockado, segredo ausente, timeout e resposta
  malformada.

### Web e Storybook

- `bun run storybook:test` para formulários, estados vazios, componentes com
  interação, teclado/foco, revelar resposta, avaliação e falha de áudio.
- Testes de componente cobrem derivação sem DOM real; interação/layout/portal
  fica no `play` da story conforme a matriz do repositório.
- Conferir reload, back/forward, query params, feedback de erro e cache após
  criar/editar/remover resposta ou deck.

### E2E Playwright

1. **Acesso inicial:** nova conta cria organização e encontra onboarding de
   biblioteca vazia com CTA para criar primeiro deck.
2. **Criação:** criar deck e pelo menos dois cartões, recarregar e conferir
   persistência de campos, ordem e conteúdo.
3. **Catálogo/biblioteca:** buscar deck e abrir detalhe; se publicação entrar,
   publicar e localizar em contexto permitido, retirar publicação e confirmar
   que deixa de ser descoberto; outra conta não vê deck privado.
4. **Estudo:** iniciar sessão, revelar resposta, reproduzir áudio via rota
   interceptada, avaliar cartões, terminar e verificar resumo.
5. **Recuperação:** interromper/recarregar sessão e conferir a regra escolhida;
   simular erro de rede e repetir submissão sem resposta/XP duplicados.
6. **Progresso:** conferir score no resumo, painel após navegação/reload,
   sequência/conquista no limite diário e sessão abandonada sem recompensa de
   conclusão.
7. **Autorização:** tentar abrir deck privado alheio via rota e API; ambas
   devem negar sem revelar conteúdo.
8. **Responsivo/acessível:** viewport mobile, navegação por teclado, labels,
   foco, estado anunciado e controles de áudio/resposta.

Specs Playwright usam dados únicos por execução, usuário de teste conhecido,
PostgreSQL real e sem dependência de ElevenLabs. E2E não substitui os testes de
isolamento SQL nem os testes do cálculo no Core.

### Gates de entrega do repositório

- Sempre: `bun run lint:ci`, `bun run typecheck`, `bun run test`.
- Para sessão/rota/persistência: `bun run test:e2e` com PostgreSQL disponível;
  se não estiver, rodar `bun run test:unit` e declarar integração/E2E como
  bloqueadas, nunca aprovadas.
- Para componentes/stories alterados: `bun run storybook:test`.
- Alteração de Docker ou fronteira de pacote runtime: `bun run build` e
  `docker compose build`.
- `git diff --check`; revisão de arquitetura com `/engineering-review` antes
  de solicitar review. Mudança deve seguir a sequência
  `/engineering-contract` → `/engineering-persistence` → `/engineering-api` →
  `/engineering-web` → `/engineering-validation`.

## Critério de primeira versão pronta

Uma conta nova consegue fazer o fluxo completo sem dados de demonstração; o
conteúdo e as respostas sobrevivem a reload; acesso privado está isolado; a
resposta, o áudio e o fim da sessão funcionam com falhas recuperáveis; resumo,
score e painel concordam; não há XP duplicado por retry; os principais estados
de acessibilidade e mobile foram exercitados; e todos os gates aplicáveis
passam com bloqueios ambientais reportados de forma explícita.

## Referências do repositório

- [Plano inicial de persistência](./2026-09-persistencia-flashcards.md)
- [Mapa de arquitetura](../00-architecture-map.md)
- [Fluxo de entrega de feature](../engineering/feature-delivery-flow.md)
- [Plano de testes](../engineering/test-plan.md)
- [Índice de decisões](../decisions/README.md)
