# Plano de estudos de IA

> Base: a trilha "Engenharia de IA — da rede neural ao agente em produção".
> Este documento organiza a lista em ordem de estudo, com links, prática e
> checkpoint por módulo.
>
> Hub para se localizar: [roadmap.sh · AI Engineer](https://roadmap.sh/ai-engineer)

Ritmo sugerido: **10 semanas**, 1h a 1h30 por dia. Não é para maratonar vídeo:
cada módulo termina com um artefato seu (código, eval ou texto).

## Como estudar cada item

1. **Consuma** o vídeo/texto uma vez sem pausar.
2. **Explique** em voz alta (ou em 5 bullets) antes de reabrir.
3. **Implemente** algo pequeno com aquilo.
4. **Registre** uma dúvida aberta no diário.

Regra de ouro: se você não consegue explicar sem olhar, ainda não aprendeu. A
técnica está em [fs.blog/feynman-technique](https://fs.blog/feynman-technique/).

---

## 01. Base

**Objetivo:** entender atenção e transformer por dentro.

- [Zero to Hero · Karpathy](https://karpathy.ai/zero-to-hero.html) — vídeos
  ([código no GitHub](https://github.com/karpathy/nn-zero-to-hero))
- [Transformers · 3Blue1Brown](https://www.3blue1brown.com/lessons/attention) — intuição visual
- [The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/) — Jalammar
- [Attention Is All You Need](https://arxiv.org/abs/1706.03762) — o paper original

**Como estudar:** comece pela intuição (3B1B + Jalammar), siga o Karpathy
construindo o código e só então leia o paper. No paper, foque em Q/K/V,
multi-head e positional encoding.

**Prática:** termine o micrograd e o minGPT do Karpathy. Desenhe um transformer
de um bloco no papel.

**Checkpoint:** explicar por que a atenção é O(n²) e o que cada uma das três
projeções (Q, K, V) faz.

---

## 02. Escala

**Objetivo:** entender por que modelos maiores funcionam e como se planeja
compute.

- [The Bitter Lesson](http://www.incompleteideas.net/IncIdeas/BitterLesson.html) — Sutton
- [Scaling Laws for Neural Language Models](https://arxiv.org/abs/2001.08361) — Kaplan et al.
- [Training Compute-Optimal Large Language Models](https://arxiv.org/abs/2203.15556) — Chinchilla
- [GPT-3: Language Models are Few-Shot Learners](https://arxiv.org/abs/2005.14165)

**Como estudar:** leia o Bitter Lesson primeiro (é curto), depois Kaplan e
Chinchilla em sequência. Marque no texto as fórmulas de perda × compute × tokens.

**Prática:** monte uma planilha com params, tokens e compute dos modelos do GPT-3
e do Chinchilla. Compare a alocação que cada paper recomenda.

**Checkpoint:** explicar por que o Chinchilla mudou a prática (menos params, mais
tokens) e o que é "compute-optimal".

---

## 03. Do zero

**Objetivo:** treinar um LLM pequeno de verdade.

- [nanoGPT](https://github.com/karpathy/nanoGPT) — treino do GPT em PyTorch
- [llm.c](https://github.com/karpathy/llm.c) — o mesmo em C/CUDA
- [Stanford CS336](https://stanford-cs336.github.io/) — curso de LLM from scratch

**Como estudar:** nanoGPT primeiro (rode, depois leia `train.py` e `model.py`).
No llm.c, foque em entender o kernel e a alocação de memória. Use o CS336 como
referência quando quiser a versão acadêmica do mesmo assunto.

**Prática:** treine o nanoGPT em um corpus pequeno (poesia, código ou suas notas),
salve checkpoints e gere texto. Meça a loss e tente bater um baseline.

**Checkpoint:** explicar o loop de treino (forward, loss, backward, step) e por que
o tamanho do batch importa.

---

## 04. Eficiência

**Objetivo:** entender por que servir LLM é caro e como se otimiza.

- [FlashAttention](https://arxiv.org/abs/2205.14135) — atenção com IO ciente
- [PagedAttention / vLLM](https://arxiv.org/abs/2309.06180) — KV cache paginado
  ([docs do vLLM](https://docs.vllm.ai/))
- [LoRA](https://arxiv.org/abs/2106.09685) — fine-tuning de baixo rank

**Como estudar:** leia os três resumos antes dos papers completos. Para o vLLM,
suba o servidor e meça throughput antes de ler o paper.

**Prática:** rode vLLM com um modelo pequeno, compare latência com e sem batching.
Faça um fine-tune LoRA com o PEFT/Hugging Face em um dataset pequeno.

**Checkpoint:** explicar por que a atenção exata é limitada por memória (e não por
FLOPs), o que o KV cache guarda e por que LoRA treina menos parâmetros.

---

## 05. Alinhamento

**Objetivo:** entender como um modelo base vira assistente.

- [InstructGPT · RLHF](https://arxiv.org/abs/2203.02155)
- [DPO: Direct Preference Optimization](https://arxiv.org/abs/2305.18290)
- [DeepSeek-R1](https://arxiv.org/abs/2501.12948) — reasoning com RL

**Como estudar:** primeiro SFT (InstructGPT), depois reward model + RLHF, depois
DPO como alternativa mais simples. Deixe DeepSeek-R1 por último: é sobre como
treinar reasoning.

**Prática:** com o TRL (Hugging Face), faça um SFT em um dataset pequeno e um
DPO logo em seguida. Compare as respostas antes/depois.

**Checkpoint:** explicar a diferença entre reward model, PPO e DPO, e por que R1
não precisou de reward model de preferência.

---

## 06. Agentes

**Objetivo:** construir um agente que usa ferramentas e mede o próprio desempenho.

- [LLM Powered Autonomous Agents · Lilian Weng](https://lilianweng.github.io/posts/2023-06-23-agent/)
- [ReAct](https://arxiv.org/abs/2210.03629)
- [Building Effective Agents · Anthropic](https://www.anthropic.com/engineering/building-effective-agents)
- [Context Engineering · Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [Especificação do MCP](https://modelcontextprotocol.io/specification)
- [SWE-bench](https://www.swebench.com/) e [SWE-agent](https://github.com/SWE-agent/SWE-agent)

**Como estudar:** Weng e ReAct dão o modelo mental; os posts da Anthropic dão o
critério de quando **não** usar agente. MCP é o protocolo de ferramentas; leia a
spec depois de ter construído um agente mínimo.

**Prática:** construa um agente ReAct mínimo com tool calling (duas ferramentas
bastam). Depois exponha uma ferramenta via servidor MCP. Por fim, rode o SWE-agent
em um issue pequeno e leia o trace.

**Checkpoint:** explicar quando um workflow fixo é melhor que um agente, e o que
o contexto do agente contém em cada passo.

---

## 07. Produto

**Objetivo:** transformar demo em produto com eval.

- [Your AI Product Needs Evals · Hamel Husain](https://hamel.dev/blog/posts/evals/)
- [Patterns for Building LLM-based Systems · Eugene Yan](https://eugeneyan.com/writing/llm-patterns/)
- [AI Engineering · Chip Huyen](https://huyenchip.com/books/)

**Como estudar:** leia o post do Hamel antes de escrever qualquer eval. Eugene Yan
dá o repertório de padrões; o livro da Huyen amarra produto, dados e avaliação.

**Prática:** escolha uma feature sua (o endpoint de resumo/classificação, por
exemplo), escreva 20 casos de eval com resposta esperada, meça um baseline e
compare duas variantes de prompt.

**Checkpoint:** definir métrica, baseline e erro aceitável antes de dizer "melhorou".

---

## Ordem e pacing (10 semanas)

| Semana | Módulo | Artefato |
|---|---|---|
| 1 | 01 Base | minGPT rodando + explicação de Q/K/V |
| 2 | 02 Escala | planilha Kaplan × Chinchilla |
| 3-4 | 03 Do zero | nanoGPT treinado em corpus próprio |
| 5 | 04 Eficiência | vLLM medido + LoRA fine-tune |
| 6 | 05 Alinhamento | SFT + DPO comparados |
| 7-8 | 06 Agentes | agente ReAct + servidor MCP |
| 9-10 | 07 Produto | eval de 20 casos + relatório |

## Diário de estudo

| Semana | O que li | O que quebrou | O que aprendi | Dúvida aberta |
|---|---|---|---|---|
| | | | | |
