# Relatório: avaliação dos modelos da análise linguística

Rodada de 2026-09-26, feita para o portão da seção 2 do
[plano](../2026-09-analise-linguistica-flashcards.md).

**Decisão:** manter o `deepseek/deepseek-v4-flash` em produção. A latência
fica registrada para análise futura e não é o foco agora.

## Método

- **Conjunto:** os 60 itens estão em [`items.ts`](items.ts): 40 palavras e 20
  frases, uma para cada tempo ou estrutura.
  - **Palavras:** verbos irregulares, letras mudas, os pares de vogal /æ/–/ʌ/
    e /ɪ/–/i/, palavras de pronúncia dupla e sílabas reduzidas.
  - **Frases:** a última tem o português na frente, para testar a detecção do
    lado em inglês.
- **Execução:** [`run.ts`](run.ts) passa cada item pelo mesmo
  `processAnalysisJob` e pelo mesmo `createOpenRouterAnalyzer` do worker, com
  o mesmo prompt e schema e o léxico vazio. Cada modelo gera um
  `results/<modelo>.json`.
  - O retry só acontece em falha de transporte (408, 429, 5xx, timeout).
  - Resposta malformada não tem retry: é justamente o que se mede.
- **Pontuação:** [`score.ts`](score.ts) compara cada resposta com a
  referência.
  - O IPA passa por uma normalização que ignora acento tônico, duração e
    variantes de notação (ɹ/r, ɚ/ər, eɪ/e). Homógrafos aceitam as duas
    leituras.
  - Para o tempo verbal, o nome dado à palavra-alvo da frase precisa bater
    com o esperado.
  - "JSON válido" exige três coisas: a resposta passa no Zod, o lado em inglês
    está certo e todas as formas pedidas vieram.

Para refazer:

```bash
bun --env-file .env docs/plans/2026-09-analise-linguistica-eval/run.ts [modelo...]
```

```bash
bun docs/plans/2026-09-analise-linguistica-eval/score.ts
```

## Resultado

Portão da seção 2: JSON válido ≥ 99%, IPA ≥ 90% e tempo verbal ≥ 95%. A nota
humana ≥ 4 ainda não foi dada.

| Modelo | JSON válido | IPA | Classe | Flexão | Tempo verbal | Latência (mediana) | Custo (60 itens) | Portão automático |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `deepseek/deepseek-v4-flash` | 100% | 100% | 100% | 100% | 100% | 7,4 s | US$ 0,0076 | passa |
| `google/gemini-3.8-flash` ¹ | 100% | 100% | 100% | 100% | 100% | 1,9 s | US$ 0,1198 | passa |
| `anthropic/claude-haiku-4.5` | 100% | 100% | 100% | 100% | 100% | 3,3 s | US$ 0,2329 | passa |
| `google/gemini-3.1-flash-lite` | 96,7% | 100% | 100% | 100% | 100% | 2,6 s | US$ 0,0589 | não passa |
| `google/gemini-2.5-flash-lite` | 98,3% | 100% | 100% | 100% | 50% | 2,4 s | US$ 0,0143 | não passa |
| `openai/gpt-5-nano` ¹ | 73,3% | 92,6% | 96,3% | 90% | 5% | 2,1 s | US$ 0,0097 | não passa |
| `mistralai/mistral-small-2603` | — | — | — | — | — | — | — | não avaliado ² |

¹ Não aceitam o pedido de produção. O Gemini 3.8 não deixa desligar o
raciocínio e o GPT-5 não aceita `temperature`; rodaram com
`reasoning.effort: minimal` (`requestOverrides` em `run.ts`).
² 429 do provedor em 49 de 60 chamadas; rodada cancelada.

A latência é a do último pedido de cada item, com quatro chamadas em paralelo
numa rede doméstica. Ela serve para comparar os modelos entre si, não como
medida de produção.

## O prompt mudou durante a avaliação

A primeira rodada do DeepSeek, em [`results/prompt-v1/`](results/prompt-v1/),
teve estes números:

| JSON válido | IPA | Classe | Flexão | Tempo verbal |
| ---: | ---: | ---: | ---: | ---: |
| 98,3% | 100% | 100% | 96,9% | 31,6% |

- **Causa:** o prompt pedia "the tense in this sentence" para cada palavra, e
  o modelo respondia com o nome da forma. Em "are watching", "watching" saía
  como "Present Participle".
- **Correção:** o `tense` do contexto passou a ser o da locução verbal
  inteira, repetido em cada palavra dela. Nomes de forma ficam só no
  `inflection` do léxico.
- **Sem vazamento do conjunto:** os exemplos do prompt usam outros verbos,
  não os do conjunto.
- **Mesmo prompt para todos:** todos os modelos da tabela acima rodaram com o
  prompt corrigido.

## Erros por modelo

- **deepseek-v4-flash:** nenhum pela métrica.
  - Fora da métrica: em "should drink", o "drink" saiu como "Base Form". A
    métrica confere só o "should", que saiu certo como "Modal (should)".
- **gemini-3.8-flash** e **claude-haiku-4.5:** nenhum.
- **gemini-3.1-flash-lite:**
  - em "vegetable", não identificou o lado em inglês;
  - em "present-perfect-continuous", o JSON veio cortado.
- **gemini-2.5-flash-lite:**
  - em "vegetable", não identificou o lado em inglês;
  - deixou o tempo vazio em 9 das 20 frases;
  - em "is going to rain", respondeu "Present Continuous".
- **gpt-5-nano:**
  - não identificou o lado em inglês em 11 palavras de uma só palavra, das
    quais 2 foram para o lado errado;
  - veio com IPA e "soa como" vazios em "leave" e "bud";
  - IPA errado em "ran" (/ræŋ/) e "rhythm" (/ˈrɪðθəm/);
  - nomeou o tempo pela forma da palavra ou o deixou vazio em 19 das 20 frases.

## Achados para acompanhar

- **Latência (futuro):** o DeepSeek é o mais lento dos aprovados, com 7,4 s
  de mediana contra 1,9 s do Gemini 3.8. Hoje isso não afeta o estudo, porque
  a análise é gerada em segundo plano e o cartão mostra "gerando" enquanto
  isso. Revisitar se o cartão pendente virar reclamação, ou quando a área
  administrativa (seção 6 do plano) medir a latência real.
- **Schema estrito nem sempre é aplicado:** na rodada `prompt-v1`, o DeepSeek
  devolveu a chave `infriction` mesmo com schema estrito e
  `require_parameters`. O Zod barra a resposta e o worker tenta de novo.
  Acompanhar a taxa de JSON inválido em produção.
- **Reserva:** o `gemini-3.8-flash` passa no portão e é o mais rápido. Adotá-lo
  exige que o adapter aceite `reasoning.effort` por modelo.
- **Nota humana pendente:** faltam as notas de "soa como" e "som da vogal".
