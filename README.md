# HKU-GenAI-student-genai-services-API-Config-Files

Ready-to-use configuration files and integration snippets for connecting **HKU GenAI Student API Services** (`api.hku.hk`) to agentic coding IDEs, CLI tools, and direct API clients.

[Open web the API Explorer](https://as-096.github.io/HKU-GenAI-student-genai-services-API-Config-Files/)

> **No guarantee:** This repository and its explorer, examples, snippets, and generated files are provided as-is. They may be incomplete, outdated, or not work with the current API. Models, endpoints, limits, and access can change; check the [HKU developer portal](https://developer.hku.hk) for current information and requirements.

> **Security Notice:** No personal API keys or credentials are intentionally stored in this repository. The VS Code configuration uses the `${apiKey}` placeholder, and API-key values must be entered only in the local VS Code secret prompt or through your client/process environment. Never commit your raw HKU API key.

Before publishing changes, do not add `.env` files, local VS Code configuration, shell history, exported credentials, private deployment identifiers, or screenshots containing secrets.

---

## Repository Structure

```text
HKU-GenAI-student-genai-services-API-Config-Files/
├── vscode-copilot/
│   └── chatLanguageModels.json     # VS Code GitHub Copilot (BYOK / Custom Endpoint)
├── OpenAPI3-reference/             # OpenAPI 3 reference documents for direct API calls
├── direct-clients/                 # Generated OpenAPI, Postman, Bruno, and REST Client files
├── web/                            # React + Vite API Explorer (GitHub Pages ready)
├── tools/
│   └── build_direct_clients.py     # Regenerates direct-use client formats
├── .github/workflows/
│   └── deploy-pages.yml            # Builds and deploys web/ to GitHub Pages
├── .gitignore                      # Excludes local secret environment files and build artifacts
└── README.md
```

## OpenAPI Reference Notice

The documents in `OpenAPI3-reference/` were downloaded from HKU's official developer portal at [`developer.hku.hk`](https://developer.hku.hk). They are provided here only as reference material for this repository.

---

## Prerequisites

* Access to HKU GenAI Student API Services.
* A valid HKU API key issued through the official HKU developer portal.
* The matching VS Code, CLI, or API client.

The public endpoint values in this repository are service configuration, not credentials. A missing or invalid API key should remain outside the repository and be supplied by the local secret store or environment.

---

## Web UI (GitHub Pages)

The `web/` directory contains a static React + TypeScript API Explorer built with Vite:

1. **API Spec Preview:** Browse request specs by provider or see the listed endpoints and examples for a model. The model catalog shows configured capabilities and limits.
2. **Live Playground:** Choose a provider, model, and endpoint, then enter parameters or custom JSON. Your API key is stored in session storage by default; **Remember key** stores it unencrypted in local storage.
3. **Code Snippets:** Copy ready-to-run **cURL (Bash)**, **PowerShell**, **JavaScript (`fetch`)**, **Python (`requests`)**, and **VS Code Copilot** snippets using environment placeholders.

Request examples, the raw JSON editor, and code snippets include syntax highlighting.

Use the header to switch between dark and light mode or return to the GitHub repository. The theme preference is saved in local storage.

### Run Locally
```bash
cd web
npm install
npm run dev
```

### Deploy on GitHub Pages
1. Push the repository to GitHub with `main` as the default branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. [deploy-pages.yml](.github/workflows/deploy-pages.yml) automatically builds `web/` and publishes `web/dist/`.

---

## Direct-Use Formats

The `tools/build_direct_clients.py` script derives ready-to-use client formats from the HKU OpenAPI reference documents:

* `direct-clients/openapi3/` - modified OpenAPI 3 bundles with header-based API-key authentication.
* `direct-clients/postman/` - importable Postman collections. Set `baseUrl`, `apiKey`, and the model/deployment variables.
* `direct-clients/bruno/` - Bruno request folders with local secret environments and model/deployment variables.
* `direct-clients/vscode-rest-client/` - VS Code REST Client `.http` files using local `.env` variables.

Each endpoint has one request. To switch models, edit its model/deployment variable instead of choosing between duplicate requests. The generated `direct-clients/.env.example` lists each variable's documented options.

* **Postman:** Import the collection and edit the relevant variable in its **Variables** tab; the description lists the options.
* **Bruno:** Edit the endpoint's variable in the collection's `environments/local.bru`.
* **VS Code REST Client:** Copy `.env.example` to `.env` and edit the corresponding `HKU_*` variable.

Regenerate all formats after updating a source OpenAPI document:

```bash
python tools/build_direct_clients.py
```

For VS Code REST Client, copy `direct-clients/.env.example` to `direct-clients/.env`, set `HKU_API_KEY`, and choose model values there. Keep `.env` out of source control. For Postman and Bruno, set the API key only in the local client secret/environment feature and select models using the generated variables.

The generated bundles retain HKU endpoint paths and request models derived from the source references. They are not a new HKU API specification and do not grant redistribution rights to the original documents.

## Quick Start: VS Code GitHub Copilot (`chatLanguageModels.json`)

VS Code natively supports Bring Your Own Key (BYOK) via the `customendpoint` provider without requiring third-party extensions.

### 1. Locate or Create `chatLanguageModels.json`
Open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and run:
```text
Chat: Manage Language Models
```
Click **Add Models → Custom Endpoint**, or place the file directly in your VS Code user profile directory:
* **Windows:** `%APPDATA%\Code\User\chatLanguageModels.json`
* **macOS:** `~/Library/Application Support/Code/User/chatLanguageModels.json`
* **Linux:** `~/.config/Code/User/chatLanguageModels.json`

### 2. Copy & Bind Your API Key
1. Copy the contents of `vscode-copilot/chatLanguageModels.json` into your local `chatLanguageModels.json`.
2. Open **Chat: Manage Language Models** in VS Code, click the gear icon (`⚙`) next to each HKU provider group, and enter your HKU GenAI API key into the secure prompt.
3. The repository entry remains unchanged with `"api-key": "${apiKey}"`; VS Code supplies the locally stored secret value at runtime.
4. Run `Developer: Reload Window` if the models do not immediately appear in the Copilot Chat model picker.

Do not paste a real key into `chatLanguageModels.json`, add it to source control, or share an exported copy of that file.

---

## API & Model Specification

All endpoints are served through `https://api.hku.hk` and authenticate via the `api-key` HTTP header (`api-key: <YOUR_HKU_API_KEY>`). Availability, rate limits, and upstream capabilities are governed by HKU and may change; verify current details on [`developer.hku.hk`](https://developer.hku.hk).

### 1. Endpoint & Protocol Matrix

| Service | Base URL | Endpoint Path(s) | Model Placement |
| :--- | :--- | :--- | :--- |
| **Azure OpenAI** | `https://api.hku.hk/openai/student` | `POST /v1/responses`<br>`POST /deployments/{deployment-id}/chat/completions?api-version=2025-04-01-preview`<br>`POST /deployments/{deployment-id}/embeddings`<br>`POST /{deployment-id}/images/generations`<br>`POST /{deployment-id}/images/edits` | Body `model` (`/v1/responses`) or URL path `{deployment-id}` |
| **Microsoft Foundry (DeepSeek & Kimi)** | `https://api.hku.hk/foundry/student` | `POST /models/chat/completions`<br>`POST /openai/v1/responses` | Body `model` |
| **Gemini** | `https://api.hku.hk/gemini/student` | `POST /chat/completions`<br>`POST /{deployment-id}:generateContent`<br>`POST /{deployment-id}:streamGenerateContent` | Body `model` (`/chat/completions`) or URL path `{deployment-id}` |
| **Vertex AI (GLM)** | `https://api.hku.hk/vertexai/student` | `POST /chat/completions` | Body `model` |
| **AWS Bedrock (Qwen)** | `https://api.hku.hk/bedrock/student` | `POST /model/{deployment-id}/chat/completions`<br>`POST /model/{deployment-id}/converse`<br>`POST /model/{deployment-id}/converse-stream` | URL path `{deployment-id}` |

---

### 2. Chat, Coding & Agent Models

Token limits (`Max Input` / `Max Output`), `Vision`, `Tool Calling`, and `Reasoning Effort` reflect the values configured in [chatLanguageModels.json](vscode-copilot/chatLanguageModels.json). Rate limits reflect the HKU OpenAPI reference tables.

#### Azure OpenAI (`https://api.hku.hk/openai/student/v1/responses`)

| Model ID | Max Input | Max Output | Vision | Tools | Reasoning Effort | Rate Limit |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `gpt-6.3-astra` | 922,000 | 128,000 | Yes | Yes | `low`, `medium`, `high`, `xhigh`, `max` (default: `high`) | 60 / min |
| `gpt-6.2-astra` | 920,000 | 128,000 | Yes | Yes | `low`, `medium`, `high`, `xhigh`, `max` | 60 / min |
| `gpt-6.2-sol` | 920,000 | 128,000 | Yes | Yes | `low`, `medium`, `high`, `xhigh`, `max` | 60 / min |
| `gpt-6.1-terra` | 920,000 | 128,000 | Yes | Yes | `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max` | 60 / min |
| `gpt-6-luna` | 920,000 | 128,000 | Yes | Yes | `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max` | 60 / min |
| `gpt-5.5` | 920,000 | 128,000 | Yes | Yes | `none`, `minimal`, `low`, `medium`, `high`, `xhigh` | 60 / min |
| `gpt-5.4` | 920,000 | 128,000 | Yes | Yes | `none`, `minimal`, `low`, `medium`, `high` | 60 / min |
| `gpt-5.3-codex` | 272,000 | 128,000 | Yes | Yes | `none`, `minimal`, `low`, `medium`, `high` | 60 / min |
| `gpt-5.1` | 920,000 | 128,000 | Yes | Yes | `none`, `minimal`, `low`, `medium`, `high` | 60 / min |
| `gpt-5-mini` | 272,000 | 128,000 | Yes | Yes | `minimal`, `low`, `medium`, `high` | 60 / min |
| `gpt-5-nano` | 272,000 | 128,000 | Yes | Yes | `minimal`, `low`, `medium`, `high` | 60 / min |
| `o4-mini` | 100,000 | 100,000 | Yes | Yes | `low`, `medium`, `high` | 60 / min |
| `gpt-4.1` | 1,000,000 | 32,768 | Yes | Yes | — | 60 / min |
| `gpt-4.1-mini` | 1,000,000 | 32,768 | Yes | Yes | — | 60 / min |
| `gpt-4.1-nano` | 1,000,000 | 32,768 | Yes | Yes | — | 60 / min |

#### Microsoft Foundry (`https://api.hku.hk/foundry/student/models/chat/completions`)

| Model ID | Max Input | Max Output | Vision | Tools | Reasoning Effort | Rate Limit |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `DeepSeek-V4-Pro` | 920,000 | 128,000 | No | Yes | `none`, `low`, `high`, `max` | 60 / min |
| `DeepSeek-V4-Flash` | 920,000 | 128,000 | No | Yes | `none`, `low`, `high`, `max` | 60 / min |
| `DeepSeek-V4.1-Flash-1017` | 920,000 | 128,000 | No | Yes | `none`, `low`, `high`, `max` | 60 / min |
| `DeepSeek-V3.2` | 128,000 | 65,536 | No | Yes | — | 60 / min |
| `Kimi-K3.1-Pro` | 920,000 | 128,000 | Yes | Yes | `low`, `high`, `max` | 60 / min |

#### Gemini (`https://api.hku.hk/gemini/student/chat/completions`)

| Model ID | Max Input | Max Output | Vision | Tools | Reasoning Effort | Rate Limit |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `gemini-helium` | 983,040 | 65,536 | Yes | Yes | `minimal`, `low`, `medium`, `high`, `xhigh` | 60 / min |
| `gemini-4-hydrogen` | 1,000,000 | 65,536 | Yes | Yes | `minimal`, `low`, `medium`, `high`, `xhigh` | 60 / min |
| `gemini-4-carbon` | 1,000,000 | 65,536 | Yes | Yes | `minimal`, `low`, `medium`, `high` | 60 / min |
| `gemini-3.5-flash` | 1,000,000 | 65,536 | Yes | Yes | `minimal`, `low`, `medium`, `high` | 60 / min |
| `gemini-3.1-pro-preview` | 1,000,000 | 65,536 | Yes | Yes | `low`, `high` | 60 / min |
| `gemini-3-flash-preview` | 1,000,000 | 65,536 | Yes | Yes | `minimal`, `low`, `medium`, `high` | 60 / min |
| `gemini-2.5-flash` | 1,000,000 | 65,536 | Yes | Yes | `none`, `minimal`, `low`, `medium`, `high` | 60 / min |

#### Vertex AI (`https://api.hku.hk/vertexai/student/chat/completions`)

| Model ID | Max Input | Max Output | Vision | Tools | Reasoning Effort | Rate Limit |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `zai-org/glm-5.2-maas` | 920,000 | 128,000 | No | Yes | `none`, `low`, `medium`, `high` | 60 / min |

#### AWS Bedrock (`https://api.hku.hk/bedrock/student/model/{deployment-id}/chat/completions`)

| Model ID (`{deployment-id}`) | Max Input | Max Output | Vision | Tools | Reasoning Effort | Rate Limit |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `qwen3-coder-next` | 200,000 | 62,000 | No | Yes | — | 60 / min |
| `qwen3-coder-480b-a35b` | 200,000 | 62,000 | No | Yes | — | 60 / min |
| `qwen3-coder-30b-a3b` | 200,000 | 62,000 | No | Yes | — | 60 / min |
| `qwen3-next-80b-a3b` | 200,000 | 62,000 | No | Yes | — | 60 / min |
| `qwen3-235b-a22b-2507` | 128,000 | 32,768 | No | Yes | — | 60 / min |
| `qwen3-32b` | 128,000 | 32,768 | No | Yes | — | 60 / min |
| `qwen3-vl-235b-a22b` | 128,000 | 32,768 | Yes | Yes | — | 60 / min |

---

### 3. Non-Chat & Specialized Models

These models are documented in the OpenAPI references for direct API calls and are excluded from [chatLanguageModels.json](vscode-copilot/chatLanguageModels.json).

| Capability | Model IDs | Endpoint | Rate Limit | Quota |
| :--- | :--- | :--- | :--- | :--- |
| **Text Embeddings** | `text-embedding-ada-002`, `text-embedding-3-small`, `text-embedding-3-large` | `POST https://api.hku.hk/openai/student/deployments/{deployment-id}/embeddings` | 20 / 5 min | — |
| **Image Generation & Editing (OpenAI)** | `gpt-image-1.5`, `gpt-image-2`, `gpt-image-2.5-flare`, `gpt-image-2.5-sunburst`, `gpt-image-2.6-flare`, `gpt-image-2.6-sunburst` | `POST https://api.hku.hk/openai/student/{deployment-id}/images/generations`<br>`POST https://api.hku.hk/openai/student/{deployment-id}/images/edits` | 2 / min | 70 / week |
| **Image Generation (Gemini)** | `gemini-2.5-flash-image` | `POST https://api.hku.hk/gemini/student/{deployment-id}:generateContent` | 1 / min | 70 / week |
| **Image Generation (Gemini)** | `gemini-3.1-flash-image`, `gemini-nano-banana-2.1`, `gemini-nano-banana-3` | `POST https://api.hku.hk/gemini/student/{deployment-id}:generateContent` | 1 / min | 35 / week |
| **Image Generation (Gemini)** | `gemini-3-pro-image` | `POST https://api.hku.hk/gemini/student/{deployment-id}:generateContent` | 1 / min | 15 / week |

*(Note: Official HKU agentic coding documentation is also available at `https://genai.hku.hk/agentic-ai`.)*

---

## Design Assumptions & Methodology

Because HKU's developer portal documents deployment IDs, endpoint URLs, and rate limits without listing granular token ceilings or reasoning parameter schemas for every model, the configuration values were derived using the following assumptions:

1. **Transparent Proxy Behavior (`api.hku.hk`):**
   * `api.hku.hk` is treated as a routing and authentication gateway sitting in front of upstream providers (OpenAI / Azure OpenAI, Microsoft Foundry, Google Gemini / Vertex AI, and AWS Bedrock).
   * `maxInputTokens`, `maxOutputTokens`, `vision`, and `supportsReasoningEffort` are mapped to each model's **native upstream specifications**.
   * *Caveat:* If HKU's gateway or regional cloud deployment enforces a stricter payload ceiling (e.g., returning `413 Payload Too Large` or context-length errors above 128K/200K tokens), lower `maxInputTokens` for that specific model.

2. **Filtering for Copilot & Chat Compatibility:**
   * Non-chat models listed in the HKU portal—such as embedding models (`text-embedding-*`) and image-generation models (`gpt-image-*`, `gemini-*-image`, `gemini-nano-banana-2.1`)—are excluded because VS Code Copilot Chat/Agent workflows cannot route code completions or chat turns to them.
   * `toolCalling: true` is set across included chat and coding models so they remain usable in agentic and tool-assisted workflows.

3. **Context Window & Token Allocation (`maxInputTokens` + `maxOutputTokens`):**
   * VS Code calculates total context capacity as `maxInputTokens + maxOutputTokens`.
   * For ~1M-context models (such as GPT-5/6, DeepSeek-V4, Kimi-K3.1, and GLM-5.2), `maxInputTokens` is set to `920000` with `128000` reserved for `maxOutputTokens` (total ~1.05M) to leave room for long completions.
   * For Gemini models, `maxInputTokens` is generally set to `1000000` and `maxOutputTokens` to `65536`. Gemini Helium has a unified 1,048,576-token context shared across input, thinking, and output, so its VS Code config reserves 65,536 output tokens and sets input to 983,040.
   * *Credit Note:* Large `maxInputTokens` limits allow IDEs to attach larger workspace contexts, which can consume HKU AI Credits faster during multi-turn sessions.

4. **Reasoning Effort Mapping (`supportsReasoningEffort`):**
   * **OpenAI Responses API:** Configured per model tier (e.g., `gpt-6.2-astra` and `gpt-6.2-sol` start at `"low"`; `gpt-6.1-terra` and `gpt-6-luna` support `"none"` through `"max"`; `gpt-4.1*` models omit `supportsReasoningEffort` as non-reasoning models).
   * **Non-OpenAI OpenAI-Compatible Endpoints:** Mapped according to upstream compatibility behavior (e.g., `gemini-3.1-pro-preview` restricted to `["low", "high"]`; `DeepSeek-V3.2` and AWS Bedrock `Qwen3` models omit `supportsReasoningEffort` because their wrappers use separate `thinking` / `reasoning_config` structures and may reject `reasoning_effort` with a `400 Bad Request`).

5. **AWS Bedrock Path-Based Deployment IDs:**
   * Unlike endpoints that read the model ID from the request body, the HKU Bedrock endpoint embeds `{deployment-id}` directly in the URL path (`/bedrock/student/model/{deployment-id}/chat/completions`). Each Qwen model entry includes its full deployment URL.

---

## Other Clients & Direct API Usage

### Cursor, Antigravity (`agy`), & OpenAI-Compatible Clients
* **Standard Endpoints (OpenAI, Foundry, Gemini, VertexAI):** Configure the client's Base URL for the target service and pass `api-key: <YOUR_HKU_API_KEY>` in the request headers.
* **Bedrock (Qwen):** Because `{deployment-id}` is part of the URL path, clients that append `/chat/completions` directly to a base URL will require per-model URLs (`https://api.hku.hk/bedrock/student/model/<model-id>`).

### OpenAI Codex CLI (`codex`)
Configure a custom provider in `~/.codex/config.toml` pointing to `https://api.hku.hk/openai/student/v1` using the `responses` wire API and `api-key` authentication.

### Direct API Calling (`cURL` Example)
```bash
curl -X POST "https://api.hku.hk/foundry/student/models/chat/completions" \
  -H "Content-Type: application/json" \
  -H "api-key: $HKU_API_KEY" \
  -d '{
    "model": "DeepSeek-V4-Flash",
    "messages": [
      {"role": "user", "content": "Hello from HKU GenAI API!"}
    ]
  }'
```

---

## Troubleshooting

* **`401 Unauthorized` / Missing Key:** Verify that you are sending `api-key` rather than `Authorization: Bearer`. In VS Code, bind your secret via **Chat: Manage Language Models → `⚙`** rather than hardcoding a key into `chatLanguageModels.json`.
* **`400 Bad Request` on Reasoning Models:** If a proxy rejects `reasoning_effort` for a specific model, remove `"supportsReasoningEffort"` from that model's entry.
* **Persisting Reasoning Effort in VS Code:** If reasoning effort selections reset when switching models, add a provider-level `"settings"` block in `chatLanguageModels.json`:
  ```json
  "settings": {
    "gpt-6-luna": {
      "reasoningEffort": "high"
    }
  }
  ```

---
