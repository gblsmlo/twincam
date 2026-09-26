# Plano: análise linguística dos flashcards (inglês ↔ português)

Estado: ordem de entrega implementada. A avaliação da seção 2 confirmou o
`deepseek/deepseek-v4-flash`, único modelo do beta. A nota humana foi
substituída por um critério contra o CMUdict, e o ajuste que ele guiou (prompt
v5, temperatura 0) está em produção; ver o
[relatório](2026-09-analise-linguistica-eval/README.md). A seção 6 está no
backlog, sem data. As decisões da seção 4 viraram as Decisões 027 e 028 do
[índice](../decisions/README.md).

**Problema:** o verso do cartão não ensina a pronunciar nem a classificar a
palavra. **Resolvido quando:** cada cartão exibe a análise salva no banco. A
análise é gerada uma única vez em segundo plano e o LLM só é chamado para o
que ainda não existe no banco.

## Decisões de produto já tomadas

| Tema | Decisão |
| --- | --- |
| Cartão | Mantém a estrutura e o shell do `FlashcardItem`. A coleção fica em destaque no topo, sem o sentido PT/EN. A análise entra no verso. O "Voltar à pergunta" sai, porque a sessão de estudo já controla a revelação. |
| Público | Brasileiro aprendendo inglês. A análise é sempre do lado em inglês, seja ele a frente ou o verso. |
| Palavras | As palavras que o usuário cadastrou no cartão. A IA não escolhe quais. |
| Geração | Automática ao cadastrar, por um worker em segundo plano, e salva no banco. Nunca é gerada na hora do estudo. |
| Modelo | Via OpenRouter, no lugar do Claude. A escolha está na seção 2. |

Protótipo: `Features › Flashcards › Protótipo — Análise de idioma` no Storybook
(`apps/storybook/src/stories/features/flashcards/prototypes/`). As stories
mostram pergunta, frase, palavra, português → inglês, gerando (`pending`), falha
e mobile.

## 1. Fluxo: o LLM só é chamado quando falta no banco

A resposta à pergunta "o LLM só é chamado se não existir no banco?" é **sim**,
em dois níveis de cache:

1. **Léxico global, por palavra** (`lexicon_entries`, chave `(language, form)`):
   IPA, "soa como", som da vogal, classe, formas e lema. Esses dados dependem
   só da palavra, não do usuário. Se `running` já foi gerada para qualquer
   organização, nenhuma chamada nova é feita.
2. **Contexto por cartão** (`flashcard_contexts`, chave `flashcard_id` +
   `content_hash`): tempo verbal dentro da frase e dica de gramática. Só existe
   para cartões com frase. Só é regerado quando a frente ou o verso mudam.

```
POST cartão (transação de workspace)
  ├─ insert flashcards
  ├─ upsert flashcard_contexts (status = pending, content_hash)
  └─ insert analysis_jobs                  ← outbox: o job nasce com o cartão, ou nenhum dos dois

worker (loop, FOR UPDATE SKIP LOCKED)
  ├─ tokeniza o lado em inglês → formas normalizadas
  ├─ select lexicon_entries where form = any(...)       ← 0,13 ms (Q3)
  ├─ formas ausentes → 1 chamada LLM em lote → insert … on conflict do nothing
  ├─ cartão com frase e sem contexto para o hash atual → 1 chamada LLM de contexto
  └─ flashcard_contexts.status = ready (confere o hash antes de gravar)
```

- **Edição do cartão:** o hash muda, o status volta a `pending` e entra um
  novo job. Se o conteúdo mudar durante a geração, o worker descarta o
  resultado antigo, porque confere o hash antes de gravar.
- **Falha:** `attempts` e `run_after` com backoff. Depois de N tentativas o
  status vira `failed`, e o cartão mostra "Tentar de novo" (story `Failed`).
- **Dois cartões com a mesma palavra nova ao mesmo tempo:** o índice único
  somado ao `on conflict do nothing` garante uma linha só. No pior caso sai uma
  chamada LLM duplicada, custo que não justifica lock.
- **Leitura:** a sessão de estudo busca os cartões com o contexto e as
  palavras numa query só (Q2-D3). O Web consulta de novo, com
  `refetchInterval`, enquanto houver cartão em `pending`.

## 2. Modelo no OpenRouter

Critérios: suporte a `structured_outputs` (JSON Schema estrito), vários
provedores (disponibilidade) e preço. Os dados vêm de
`https://openrouter.ai/api/v1/models` e `/models/{id}/endpoints`, consultados
em 2026-09-25.

Custo estimado considerando lotes de 10 palavras por chamada: cerca de 90
tokens de entrada e 220 de saída por palavra, e cerca de 800 de entrada e 350
de saída por contexto de frase, sem tokens de raciocínio. A última coluna
aplica o cenário do benchmark: 20 000 palavras distintas mais 60 000 cartões
com frase.

| Modelo | US$/M entrada | US$/M saída | Provedores (c/ structured outputs) | US$ / 1 000 palavras | US$ / 1 000 contextos | Cenário do bench |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
| `deepseek/deepseek-v4-flash` | 0,047 | 0,094 | 16 (11) | 0,025 | 0,071 | 4,73 |
| `openai/gpt-5-nano` | 0,05 | 0,40 | 4 (4) | 0,092 | 0,18 | 12,65 |
| `google/gemini-2.5-flash-lite` | 0,10 | 0,40 | 5 (5) | 0,097 | 0,22 | 15,14 |
| `mistralai/mistral-small-2603` | 0,15 | 0,60 | 4 (4) | 0,146 | 0,33 | 22,71 |
| `google/gemini-3.1-flash-lite` | 0,25 | 1,50 | 8 (8) | 0,353 | 0,725 | 50,55 |
| `google/gemini-3.8-flash` (teto de qualidade) | 0,75 | 3,75 | 6 (6) | 0,893 | 1,91 | 132,60 |
| `anthropic/claude-haiku-4.5` (referência atual) | 1,00 | 5,00 | 8 (8) | 1,19 | 2,55 | 176,80 |

`qwen/qwen3.5-flash` custaria US$ 9,84 no cenário, mas ficou de fora: tem um
provedor só, então não há fallback.

**Leitura:** com o cache de léxico, até o modelo mais caro da lista gasta
menos de US$ 200 para cobrir 20 mil palavras e 60 mil frases. Nessa escala,
**o critério de escolha é qualidade, não preço**. O custo só pesa sem o cache:
o mesmo cenário, gerado por cartão, faria 440 mil gerações de palavra em vez
de 20 mil.

**Recomendação:** nenhum modelo está escolhido ainda. A escolha sai de uma
avaliação própria, porque não há benchmark público que meça IPA e "soa como"
para brasileiros:

- **Conjunto de referência:** 60 itens. São 40 palavras (verbos irregulares,
  letras mudas, pares de vogais /æ/–/ʌ/, /ɪ/–/iː/, homógrafos como *read* e
  *live*) e 20 frases, uma para cada tempo verbal.
- **Métricas automáticas:** taxa de JSON válido; IPA comparado com o CMUdict
  convertido para IPA; classe e tempo verbal comparados com a referência.
- **Métrica humana:** nota de 1 a 5 para "soa como" e "som da vogal".
- **Portão de aprovação:** JSON válido ≥ 99%, IPA ≥ 90%, tempo verbal ≥ 95%,
  nota humana ≥ 4. Vence **o mais barato que passar**, com `claude-haiku-4.5`
  como linha de base.
- **Candidatos:** deepseek-v4-flash, gpt-5-nano, gemini-2.5-flash-lite,
  mistral-small-2603, gemini-3.1-flash-lite e, como teto, gemini-3.8-flash.
- **Hipótese:** deepseek-v4-flash ou gemini-2.5-flash-lite passam no portão.
  Confirmada só para o DeepSeek; ver o resultado abaixo.

### Resultado da avaliação (2026-09-26)

O relatório completo, com método, erros por modelo e achados, está em
[`2026-09-analise-linguistica-eval/README.md`](2026-09-analise-linguistica-eval/README.md). O
runner passa cada item pelo mesmo caso de uso e analisador do worker, com o
léxico vazio. As respostas brutas ficam em `results/`.

A primeira rodada do DeepSeek teve só 31,6% no tempo verbal. O defeito estava
no prompt, não no modelo: o prompt pedia o tempo de cada palavra, e o modelo
respondia com o nome da forma, como "Present Participle" para "watching" em
"are watching". O prompt passou a pedir o tempo da locução verbal inteira,
repetido em cada palavra dela. Essa rodada está em `results/prompt-v1/`. Todos
os modelos abaixo rodaram com o prompt corrigido.

| Modelo | JSON válido | IPA | Classe | Flexão | Tempo verbal | Latência (mediana) | Custo (60 itens) | Portão automático |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `deepseek/deepseek-v4-flash` | 100% | 100% | 100% | 100% | 100% | 7,4 s | US$ 0,0076 | passa |
| `google/gemini-3.8-flash` ¹ | 100% | 100% | 100% | 100% | 100% | 1,9 s | US$ 0,1198 | passa |
| `anthropic/claude-haiku-4.5` | 100% | 100% | 100% | 100% | 100% | 3,3 s | US$ 0,2329 | passa |
| `google/gemini-3.1-flash-lite` | 96,7% | 100% | 100% | 100% | 100% | 2,6 s | US$ 0,0589 | não passa |
| `google/gemini-2.5-flash-lite` | 98,3% | 100% | 100% | 100% | 50% | 2,4 s | US$ 0,0143 | não passa |
| `openai/gpt-5-nano` ¹ | 73,3% | 92,6% | 96,3% | 90% | 5% | 2,1 s | US$ 0,0097 | não passa |
| `mistralai/mistral-small-2603` | — | — | — | — | — | — | — | não avaliado ² |

¹ Esses modelos não aceitam o pedido de produção. O Gemini 3.8 não deixa
desligar o raciocínio e o GPT-5 não aceita `temperature`, então rodaram com
`reasoning.effort: minimal`. Adotar um deles exige esse ajuste no adapter.
² O provedor devolveu 429 (limite de taxa) em 49 de 60 chamadas e a rodada foi
cancelada.

**Leitura:**

- **Escolha:** o `deepseek/deepseek-v4-flash` passa no portão automático e é
  o mais barato: 16 vezes menos que o Gemini 3.8 e 30 vezes menos que o Haiku.
  Fica como modelo de produção. A latência de 7,4 s é o preço; está anotada
  para análise futura e não é o foco agora, porque a geração é em segundo
  plano.
- **Reserva:** o `gemini-3.8-flash` fica como reserva, se o DeepSeek piorar ou
  ficar indisponível.
- **Falha que a métrica não pega:** o DeepSeek deu "Base Form" ao "drink" de
  "should drink". A métrica confere só o "should"; o nome do modal saiu certo.
- **JSON quebrado mesmo com schema estrito:** na rodada anterior ao ajuste, o
  DeepSeek devolveu uma chave com erro de digitação (`infriction`), mesmo com
  schema estrito e `require_parameters`. Nem todo provedor aplica o schema de
  fato. O Zod barra a resposta e o worker tenta de novo, então nada errado é
  gravado.
- **Falta a métrica humana:** a nota ≥ 4 para "soa como" e "som da vogal"
  ainda não foi dada. A aprovação acima é só do portão automático.

Detalhes da integração:

- `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` em `packages/infra/env`. O modelo
  vai por variável de ambiente para trocar sem deploy de código.
- Usar `response_format` com `json_schema` estrito, gerado do schema Zod do
  contrato. A resposta é validada de novo com o Zod antes de gravar.
- Usar `provider.require_parameters: true`: no DeepSeek, só 11 dos 16
  provedores suportam structured outputs, e sem essa flag o roteador pode cair
  num provedor que ignora o schema.
- Todos os candidatos são modelos de raciocínio. Desligar ou minimizar o
  raciocínio, porque esses tokens são cobrados como saída.

## 3. Banco: relatório de benchmark

Scripts em [`2026-09-analise-linguistica-bench/`](2026-09-analise-linguistica-bench/)
(`setup.sql`, `q*.sql`, `run.sh`), executados num banco `flashcard_bench`
separado do da aplicação.

**Ambiente:** PostgreSQL 17.10 em Docker, 4 vCPU, 13 GB de RAM,
`shared_buffers` 128 MB, `pgbench` com 4 clientes por 20 s depois de 3 s de
aquecimento. O conjunto de dados cabe no cache do sistema operacional, então os
números são de leitura **quente**.

**Dados:** 100 organizações, 8 000 coleções, 200 000 cartões (70% com uma
palavra, 30% com frase de 4 a 6 palavras), 440 396 ocorrências de palavras
tiradas de um vocabulário de 20 000 com distribuição enviesada, e payloads
com o texto do protótipo.

**Desenhos comparados:**

- **D1 (inline):** coluna `analysis jsonb` na própria `flashcards`.
- **D2 (tabela 1:1):** `flashcard_analyses` com o payload completo de cada
  cartão.
- **D3 (léxico):** `flashcard_contexts`, só com o contexto e `lexicon_ids`,
  mais `lexicon_entries` global.

### Resultados

| Medida | D1 inline | D2 1:1 | D3 léxico |
| --- | ---: | ---: | ---: |
| Tamanho da tabela de cartões (total / heap) | 153 MB / 136 MB | 38 MB / 21 MB | 38 MB / 21 MB |
| Tamanho da análise | (dentro dos cartões) | 135 MB | 57 MB + 8,5 MB de léxico |
| Páginas lidas num seq scan dos cartões | 17 444 | 3 657 | 3 657 |
| Q1: listar 50 cartões de uma coleção (tps / latência) | 14 711 / 0,272 ms | 16 570 / 0,241 ms | 16 570 / 0,241 ms |
| Q1: varrer os cartões de uma organização | 7 302 / 0,548 ms | 8 479 / 0,472 ms | 8 479 / 0,472 ms |
| Q2: 20 cartões com análise (sessão de estudo) | 10 852 / 0,369 ms | 6 075 / 0,658 ms | 3 809 / 1,050 ms |
| Q2: páginas tocadas | 23 | 103 | 245 |
| Gerações LLM de palavra no cenário | 440 396 | 440 396 | **19 998 (−95,5%)** |

| Medida da escrita e da fila | Resultado |
| --- | --- |
| Q3: busca no léxico por forma | 31 306 tps / 0,128 ms |
| Q4: criar cartão sem job | 1 780 tps / 2,248 ms |
| Q4: criar cartão com contexto e job na mesma transação | 1 645 tps / 2,432 ms (−7,6%, +0,18 ms) |
| Q5: worker reivindica 10 jobs por transação (`SKIP LOCKED`) | 1 cliente: 587 tx/s (~5,9 mil jobs/s); 4: 1 064 tx/s (~10,6 mil jobs/s); 8: 886 tx/s |
| Q5: jobs processados em dobro | 0 de 380 730 |

### O que os números decidem

- **A análise não vai na tabela `flashcards` (D1 descartado).** O payload
  médio tem 573 bytes comprimido (824 bytes sem compressão), abaixo do limite
  do TOAST (~2 KB), então fica no heap. O resultado é a tabela de cartões 4×
  maior, com 4,8× mais páginas por varredura e 12–16% menos throughput nas
  listagens, que são o caminho quente de toda página. O D1 só ganha no Q2,
  que roda uma vez por sessão. Além disso, cada gravação do worker reescreveria
  a linha do cartão.
- **D3 em vez de D2.** O D3 custa +0,4 ms por sessão de estudo em relação ao
  D2 (1,05 ms contra 0,66 ms). Em troca, ocupa metade do espaço e reduz 95,5%
  das chamadas ao LLM. O Q3 mostra que a pergunta "já existe no banco?" é
  praticamente gratuita.
- **Outbox na mesma transação.** Custa +0,18 ms na criação e garante que
  nenhum cartão fica sem job.
- **A fila em PostgreSQL basta; não precisa de Redis nem de broker.** A fila
  reivindica na casa de 10 mil jobs/s com zero duplicidade. O gargalo real é o
  LLM, na ordem de segundos por chamada: três ordens de grandeza acima do banco.
  Com 8 clientes o throughput cai, então o número de workers começa em 1–2.

### Limites do benchmark (o que ele não prova)

- **Sem RLS nem role restrita:** as queries levam o predicado de organização,
  mas não passam pela policy. A suíte de isolamento (Decisão 017) mede isso na
  implementação.
- **Só leitura quente:** com dados maiores que a RAM, a diferença de páginas
  entre D1 e D2/D3 pesaria mais do que as tps mostram.
- **Vocabulário sintético:** os −95,5% dependem da distribuição real das
  palavras cadastradas. É uma hipótese a medir em produção pela razão entre
  `lexicon_entries` e ocorrências.
- **Uma rodada por cenário,** numa máquina de desenvolvimento. Os números
  servem para comparar os desenhos entre si, não como capacidade absoluta.

## 4. Decisões a registrar antes da implementação

1. **Arquitetura: tabela global fora da isolação por organização.**
   `lexicon_entries` não pertence a nenhum workspace e seria a primeira tabela
   desse tipo. O role da aplicação só lê; só o worker grava. A tabela só guarda
   a forma da palavra e dados de dicionário, nunca texto do usuário. O
   contexto da frase continua por organização, com RLS e a suíte de isolamento
   da Decisão 017. Dono: `software-architect`.
2. **Arquitetura: processo worker.** Recomendação: um segundo entrypoint da
   `apps/api`, mesma imagem com comando `worker`, e um serviço próprio no
   Compose. Começa com polling de 1 s; `LISTEN/NOTIFY` só se a latência
   incomodar. Dono: `software-architect`.
3. **Produto: quais cartões recebem análise.** Hoje o cartão é neutro
   (Decisão 026) e existe a coleção Harry Potter. Recomendação: a coleção
   ganha um idioma (`en` ou nenhum), e só coleções de idioma disparam jobs.
   Isso refina a Decisão 026. Dono: você / `product-manager`.
4. **Produto: palavras funcionais nas frases.** A análise de "a" e "the"
   entra ou fica de fora? O protótipo mostra só palavras de conteúdo.

## 5. Ordem de entrega

1. **`engineering-contract`:** schema Zod `cardAnalysisSchema` (a união
   `pending | failed | ready` do protótipo), `wordAnalysisSchema`, port de
   geração (`LanguageAnalyzer`) e casos de uso "enfileirar" e "processar job".
2. **`engineering-persistence`:** migrations de `lexicon_entries`,
   `flashcard_contexts` e `analysis_jobs`, com índices como no bench (índice
   parcial `where status = 'pending'`). Outbox na transação de criação e
   edição do cartão. Suíte de isolamento com duas organizações para
   `flashcard_contexts`.
3. **Avaliação de modelos:** script com o conjunto de referência da seção 2 e
   relatório por modelo. Precisa de `OPENROUTER_API_KEY`.
4. **`engineering-api`:** adapter OpenRouter, worker e retry. A leitura da
   sessão de estudo passa a devolver a análise.
5. **`engineering-web`:** o bloco do protótipo vira componente da feature
   `flashcards` e entra no slot do `FlashcardItem`. `refetchInterval`
   enquanto houver `pending`. Story com `play` para os estados; E2E da jornada
   "criar cartão → análise aparece".

**Fora deste plano:** cache do áudio do ElevenLabs por forma do léxico (hoje
cada clique em ouvir gera uma síntese) e edição manual da análise pelo usuário.

## 6. Backlog: área administrativa de métricas da análise

**Problema:** depois do deploy, ninguém vê se a análise continua certa, quanto
custa e quem a consome. Uma troca de modelo ou de prompt pode piorar o IPA ou o
tempo verbal sem que ninguém perceba. **Resolvido quando:** um operador da
plataforma acompanha e audita, por período, modelo, versão do prompt,
organização e usuário, estas métricas: JSON válido, IPA, classe, flexão, tempo
verbal, latência mediana e custo.

### O que dá para medir em cada chamada e o que precisa de referência

Nem toda métrica sai sozinha do tráfego real. Em produção não existe resposta
certa para comparar, então a área separa dois tipos de métrica:

| Métrica | Fonte | Cobertura |
| --- | --- | --- |
| JSON válido | o parse do Zod e a cobertura das formas pedidas, gravados em cada chamada | 100% das chamadas |
| Latência (mediana e p95) | o tempo de cada chamada ao analisador | 100% |
| Custo | `usage.cost` da resposta da OpenRouter, mais os tokens | 100% |
| Chamadas evitadas pelo léxico | formas pedidas contra formas já no léxico | 100% |
| IPA | automático contra o CMUdict convertido para IPA, quando a palavra está no dicionário; senão, auditoria | parcial automática |
| Classe, flexão, tempo verbal | (a) rodada do conjunto de referência (seção 2); (b) auditoria humana por amostragem | amostra |

A rodada do conjunto de referência roda a cada troca de modelo ou de prompt.
O script de avaliação da seção 2 passa a gravar o resultado no banco em vez de
um arquivo, e a área mostra a comparação entre as rodadas.

### Dados

- **`analysis_calls`:** uma linha por chamada ao analisador, com:
  - `organization_id`, `flashcard_id` e `requested_by_user_id`;
  - `model` e `prompt_version` (hash do system prompt);
  - `status` (`ok`, `invalid`, `transport_error`) e o erro;
  - `latency_ms`, os tokens de entrada e saída e `cost_usd`;
  - `forms_requested` e `forms_from_lexicon`;
  - `attempt`.

  O worker grava a linha junto com o resultado, sem guardar o texto do cartão:
  a linha aponta para o cartão.
- **`analysis_jobs.requested_by_user_id`:** quem criou ou editou o cartão que
  gerou o job. Hoje o job só tem a organização. É esse campo que permite
  separar as métricas por usuário.
- **`analysis_reviews`:** o veredito de um revisor sobre uma análise real ou
  uma entrada do léxico. Cada campo (IPA, classe, flexão, tempo verbal, "soa
  como") recebe certo, errado ou não se aplica, com uma nota opcional. A amostra
  diária é sorteada entre as análises prontas.
- **`analysis_eval_runs`:** o resultado de cada rodada do conjunto de
  referência, por modelo e versão do prompt.

### Por usuário

- As métricas se agrupam pelo usuário que disparou a chamada e pela
  organização dele.
- O cache distorce a atribuição: a primeira pessoa a cadastrar uma palavra paga
  a chamada e as seguintes a reutilizam de graça. Por isso a área mostra lado a
  lado as chamadas feitas e os cartões analisados de cada usuário, sem ratear
  o custo.

### Acesso e auditoria

- **Papel de operador da plataforma:** ler métricas de várias organizações
  cruza a isolação por organização (Decisão 017). Isso exige um papel acima dos
  papéis de organização e uma decisão a registrar antes da implementação.
  Dono: `software-architect`.
- **Agregados sem texto:** os números agregados não mostram texto de cartão.
  Abrir um cartão específico na auditoria mostra o texto e grava quem abriu,
  quando e por quê (auditoria da auditoria).
- **Somente leitura:** a área não edita análises. Corrigir uma entrada do
  léxico continua fora do plano; ver "Fora deste plano" na seção 5.

### Telas

1. **Painel:**
   - os indicadores das sete métricas;
   - os filtros de período, modelo, versão do prompt, organização e usuário;
   - a série diária de volume, custo e taxa de JSON válido.
2. **Chamadas:** a lista paginada com filtro por status, para investigar
   falhas e retries.
3. **Auditoria:** a fila da amostra do dia, com o formulário de veredito por
   campo. As taxas de IPA, classe, flexão e tempo verbal do painel saem daqui e
   das rodadas de referência.
4. **Rodadas de avaliação:** a tabela da seção 2 por rodada, para comparar
   modelos e versões do prompt antes de trocar `OPENROUTER_MODEL`.

### Ordem de entrega

1. Decisão do papel de operador e da leitura entre organizações.
2. `engineering-contract`: os schemas das métricas, dos filtros e do veredito.
3. `engineering-persistence`: `analysis_calls`, `requested_by_user_id`,
   `analysis_reviews` e `analysis_eval_runs`, com os índices por período,
   modelo e usuário. O worker grava a chamada.
4. `engineering-api`: as rotas administrativas protegidas pelo papel de
   operador.
5. `engineering-web`: a área administrativa, as stories com `play` para os
   filtros e a auditoria, e um E2E de "operador audita uma análise".

**Em aberto:**
- a latência do DeepSeek, de 7,4 s de mediana na avaliação: medir a real no
  painel e revisitar a escolha se o cartão pendente incomodar;
- por quanto tempo guardar `analysis_calls`;
- se o próprio usuário deve ver o próprio consumo;
- alertas quando a taxa de JSON válido ou de acerto cair abaixo do portão
  da seção 2.
