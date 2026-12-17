# Model Quality Tiers

This document groups models into quality tiers (`flagship`, `mid`, `small`) per task type and documents the public sources and judgment calls behind each placement.

## Quality Requirement Rules
- **`must_stay_frontier`**: Only `flagship` models are eligible. Routing to smaller models is disabled so quality-critical workloads never silently downgrade.
- **`good_enough`**: `flagship` and `mid` models are eligible for full downgrade; a 70/30 routing split to `small` is also evaluated.
- **`cheapest_that_works`**: `flagship`, `mid`, and `small` models are all eligible.

## Public Sources
- LMSYS Chatbot Arena Leaderboard: https://lmarena.ai/
- Artificial Analysis (quality, price, throughput): https://artificialanalysis.ai/
- SWE-bench (code generation): https://www.swebench.com/
- OpenAI Models & Pricing: https://openai.com/api/pricing/
- Anthropic Claude Models: https://docs.anthropic.com/en/docs/about-claude/models
- Google Gemini Models: https://ai.google.dev/gemini-api/docs/models
- Mistral Models: https://docs.mistral.ai/getting-started/models/models_overview/
- DeepSeek API Docs: https://api-docs.deepseek.com/
- Groq Supported Models: https://groq.com/pricing

## Per-Task Tier Placements & Judgment Notes

### 1. Chat (`chat`)
- **Flagship:** GPT-6.3 Astra, Claude Opus 5.5, Gemini 4 Carbon — Source: provider flagship docs & LMSYS Arena.
- **Mid-tier:** GPT-6.2 Sol, Claude Sonnet 5.5, Gemini 4 Hydrogen, Mistral Large 3, DeepSeek-V4.1-Flash, Llama 4 Maverick 17B.
- **Small:** GPT-6 Luna, Claude Haiku 5.5, Gemini 3.5 Flash-Lite, Ministral 3 (3B), Llama 3.1 8B Instant.
- **Judgment call:** Most customer support and FAQ chat workloads perform well on `mid` or 70/30 routed `small` models because intents are repetitive and grounded in a system prompt.

### 2. Classification / Extraction (`classification_extraction`)
- **Flagship / Mid / Small:** Same tiering; `small` models (GPT-6 Luna, Claude Haiku 5.5, Llama 3.1 8B Instant) are recommended whenever `cheapest_that_works` is selected.
- **Judgment call:** JSON schema extraction and ticket tagging are constrained tasks where `small` models achieve near-frontier accuracy at 10x–80x lower cost.

### 3. Summarisation (`summarisation`)
- **Flagship / Mid / Small:** Mapped per provider tier (Artificial Analysis / long-context provider docs).
- **Judgment call:** Summarisation rarely needs frontier reasoning; `mid` models (e.g., Gemini 4 Hydrogen, Claude Sonnet 5.5, GPT-6.2 Sol) preserve faithfulness at a fraction of flagship cost.

### 4. Code Generation (`code_generation`)
- **Flagship / Mid / Small:** Mapped per provider tier (SWE-bench / LiveCodeBench).
- **Judgment call:** Multi-file refactoring and ambiguous debugging justify `must_stay_frontier`; single-function generation or boilerplate tests work well on `mid` tiers.

### 5. RAG / Q&A (`rag_qa`)
- **Flagship / Mid / Small:** Mapped per provider tier (provider grounding docs).
- **Judgment call:** Because the answer is grounded in retrieved chunks, `mid` and `small` models with prompt caching on the system prompt/shared context deliver the highest ROI.

### 6. Agentic / Multi-step (`agentic_multistep`)
- **Flagship / Mid / Small:** Mapped per provider tier (provider tool-use docs).
- **Judgment call:** Multi-step tool calls compound small error rates across turns, so we recommend `must_stay_frontier` or `mid` rather than aggressive downgrades to `small`.
