# Relatório: avaliação dos modelos da análise linguística

Rodada de 2026-09-26, feita para o portão da seção 2 do
[plano](../2026-09-analise-linguistica-flashcards.md).

**Decisão:** manter o `deepseek/deepseek-v4-flash` em produção. É o único
modelo do beta. A latência fica registrada para análise futura e não é o
foco agora. O modelo de fallback será escolhido no futuro. Depois da
comparação, o prompt e a temperatura foram ajustados, só com o DeepSeek
(ver "Ajuste de temperatura e prompt").

## Método

- **Conjunto:** os 60 itens estão em [`items.ts`](items.ts): 40 palavras e 20
  frases, uma para cada tempo ou estrutura.
  - **Palavras:** verbos irregulares, letras mudas, os pares de vogal /æ/–/ʌ/
    e /ɪ/–/i/, palavras de pronúncia dupla e sílabas reduzidas.
  - **Frases:** a última tem o português na frente, para testar a detecção do
    lado em inglês.
- **Execução:** [`run.ts`](run.ts) passa cada item pelo mesmo
  `processAnalysisJob` e pelo mesmo `createOpenRouterAnalyzer` do worker, com
  o mesmo prompt e schema e o léxico vazio. Cada rodada gera um
  `results/<rótulo>.json`. As respostas da comparação de modelos estão em
  `results/model-comparison/`.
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
bun --env-file .env docs/plans/2026-09-analise-linguistica-eval/run.ts --temperature=0 --prompt=prompts/v5.txt --label=deepseek-t0-v5
```

```bash
bun --env-file .env docs/plans/2026-09-analise-linguistica-eval/judge.ts deepseek-t0-v5
```

O runner só chama o `deepseek/deepseek-v4-flash`.

```bash
bun docs/plans/2026-09-analise-linguistica-eval/score.ts
```

## Resultado

Portão da seção 2: JSON válido ≥ 99%, IPA ≥ 90% e tempo verbal ≥ 95%. A nota
humana foi substituída pelo critério da seção "Ajuste de temperatura e
prompt".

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
`reasoning.effort: minimal`. Esse ajuste existiu só nessa rodada e saiu do
runner.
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
- **Fallback:** ainda não há modelo reserva; a escolha fica para o futuro. O
  `gemini-3.8-flash` passou no portão, mas custa 16 vezes mais.

## Ajuste de temperatura e prompt (2026-09-26)

Só DeepSeek, por custo: nenhum outro modelo gera nem julga.

### Critério para "soa como" e "som da vogal"

O critério substitui a nota humana da seção 2 do plano e está em
[`judge.ts`](judge.ts).

**Critério A:** gratuito e determinístico. A fonte é o
[CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict)
(Carnegie Mellon, licença BSD). O recorte usado está em
[`sources/cmudict-subset.dict`](sources/cmudict-subset.dict). Para cada "soa
como", ele confere:

- **Sílabas:** o número bate com o de vogais do dicionário. Palavras de 3 ou
  mais sílabas podem perder uma.
- **Tônica:** só a sílaba tônica do dicionário está em maiúsculas.
- **Vogal tônica:** está grafada pela chave do prompt, que mantém separados
  /æ/ "é" e /ʌ/ "â".
- **Sem vogal extra:** não há vogal depois de consoante final. O /l/ final
  pode ser escrito "u".
- **Sem "tch"/"dj" falso:** esses dígrafos só aparecem onde o inglês tem
  /tʃ/ ou /dʒ/.
- **Pares mínimos:** ship/sheep, bit/beat, fill/feel, cat/cut, bad/bud e
  hat/hut saem com grafias diferentes, ignorando acentos.

**Critério B:** o próprio DeepSeek dá nota de 1 a 5 ao "som da vogal", com
uma rubrica fixa e a pronúncia do dicionário na mão. Seis controles com nota
conhecida calibram o juiz. **O critério B não é confiável:** a média ficou
entre 4,5 e 4,7 em todas as variantes, e o controle com vogal errada recebeu
de 2 a 4 conforme a rodada. Não serve para decidir e não compensa o custo.

### Resultado

Uma ou duas rodadas por combinação:

| Prompt | Temperatura | Vogal tônica | Pares mínimos | Demais do critério A | Tempo verbal | Flexão |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| v2 (anterior) | 0 / 0,2 / 0,5 | 85–90% | 33–50% | 97,5–100% | 100% | 97–100% |
| v3: chave de vogais | 0 / 0,2 / 0,5 | 95–100% | 100% | 97,5–100% | 90–95% | 97–100% |
| v4: v3 + tempo obrigatório | 0 / 0,2 / 0,5 | 95–100% | 100% | 97,5–100% | 90–95% | 93,8% |
| **v5: v4 + "used to", modal e plural irregular** | **0** | **97,5–100%** | **100%** | **97,5–100%** | **95–100%** | **96,9%** |
| v5 | 0,2 | 97,5% | 83,3% | 97,5–100% | 90% | 96,9% |

JSON válido, IPA e classe ficaram em 100% em todas as variantes. Cada rodada
de 60 itens custou cerca de US$ 0,006 de geração.

**Aplicado em produção:** prompt v5
([`prompts/v5.txt`](prompts/v5.txt)) com temperatura 0.

- **Temperatura:** em 0, duas rodadas deram números quase idênticos e o tempo
  verbal teve o melhor resultado. Em 0,2 e 0,5, o modelo deixou mais vezes o
  tempo de uma frase inteira vazio.
- **Exemplos do prompt:** nenhum exemplo usa palavra do conjunto de
  avaliação.

### Ainda em aberto

- **"children":** às vezes ainda sai sem a flexão "Plural".
- **Léxico antigo:** as palavras que já estão no léxico foram geradas com o
  prompt anterior. A coluna `model` não distingue a versão do prompt; ver o
  próximo passo no plano.
- **Custo por provedor:** a OpenRouter serve o DeepSeek por provedores de
  US$ 0,094 a US$ 0,56 por milhão de tokens de saída. Fixar a ordenação por
  preço (`provider.sort: "price"`) está anotado para a área de métricas.
