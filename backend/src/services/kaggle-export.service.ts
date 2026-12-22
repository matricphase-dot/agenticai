
export interface KaggleExportAgent {
  name: string;
  description: string | null;
  modelProvider: string;
  modelName: string;
  systemPrompt: string;
  currentVersion: string;
  ragEnabled: boolean;
}

type NotebookCell = {
  cell_type: "markdown" | "code";
  metadata: Record<string, never>;
  source: string[];
  execution_count?: null;
  outputs?: [];
};

const SUPPORTED_PROVIDERS = [
  "groq",
  "huggingface",
  "google",
  "openai",
  "anthropic",
] as const;

type SupportedProvider = (typeof SUPPORTED_PROVIDERS)[number];

function markdownCell(content: string): NotebookCell {
  return {
    cell_type: "markdown",
    metadata: {},
    source: content.split("\n").map((line, index, lines) =>
      index < lines.length - 1 ? `${line}\n` : line
    ),
  };
}

function codeCell(content: string): NotebookCell {
  return {
    cell_type: "code",
    metadata: {},
    source: content.split("\n").map((line, index, lines) =>
      index < lines.length - 1 ? `${line}\n` : line
    ),
    execution_count: null,
    outputs: [],
  };
}

function getSupportedProvider(provider: string): SupportedProvider {
  const normalized = provider.toLowerCase();

  if (
    !SUPPORTED_PROVIDERS.includes(
      normalized as SupportedProvider
    )
  ) {
    throw new Error(
      `Kaggle export does not currently support provider: ${provider}`
    );
  }

  return normalized as SupportedProvider;
}

export function createKaggleNotebook(agent: KaggleExportAgent) {
  const provider = getSupportedProvider(agent.modelProvider);

  const safeConfig = {
    name: agent.name,
    description: agent.description ?? "",
    modelProvider: provider,
    modelName: agent.modelName,
    systemPrompt: agent.systemPrompt,
    version: agent.currentVersion,
  };

  const configJson = JSON.stringify(JSON.stringify(safeConfig));

  const cells: NotebookCell[] = [
    markdownCell(`# ${agent.name}

${agent.description ?? "Exported AgenticAI agent."}

**Model:** ${agent.modelName}  
**Provider:** ${provider}  
**Version:** ${agent.currentVersion}

This notebook runs independently of AgenticAI using your own provider API key.

## Setup

1. Open this notebook in Kaggle.
2. Open **Add-ons → Secrets**.
3. Add the provider secret listed in the next section.
4. Enable internet access in notebook settings if required.
5. Run the notebook cells.

Your AgenticAI platform credentials are not included.`),

    markdownCell(`## API key setup

Add this secret in Kaggle's Secrets panel:

| Provider | Secret label |
|---|---|
| Groq | \`GROQ_API_KEY\` |
| Hugging Face | \`HF_TOKEN\` |
| Google Gemini | \`GOOGLE_API_KEY\` |
| OpenAI | \`OPENAI_API_KEY\` |
| Anthropic | \`ANTHROPIC_API_KEY\` |

The secret value must be your own provider API key.`),

    codeCell(`import json
import requests
from kaggle_secrets import UserSecretsClient

AGENT_CONFIG = json.loads(${configJson})

SECRET_LABELS = {
    "groq": "GROQ_API_KEY",
    "huggingface": "HF_TOKEN",
    "google": "GOOGLE_API_KEY",
    "openai": "OPENAI_API_KEY",
    "anthropic": "ANTHROPIC_API_KEY",
}

def get_api_key():
    provider = AGENT_CONFIG["modelProvider"]
    label = SECRET_LABELS[provider]

    try:
        return UserSecretsClient().get_secret(label)
    except Exception as exc:
        raise RuntimeError(
            f"Could not read Kaggle Secret '{label}'. "
            "Add it through Add-ons → Secrets and enable notebook access."
        ) from exc

print("Agent configuration loaded.")
print("Provider:", AGENT_CONFIG["modelProvider"])
print("Model:", AGENT_CONFIG["modelName"])
print("API key is stored in Kaggle Secrets, not in this notebook.")`),

    markdownCell(`## Run your agent

Call \`run_agent("your question")\` to send an input to your configured model.

Note: This standalone export does not transfer the AgenticAI knowledge base or implement schema validation. If RAG is enabled on the original agent, its retrieval functionality is not included.`),

 
codeCell(`def run_agent(user_input: str) -> str:
    """
    Run the exported agent using its configured provider and model.
    Uses the user's API key from Kaggle Secrets.
    """
    provider = AGENT_CONFIG["modelProvider"]
    model = AGENT_CONFIG["modelName"]
    system_prompt = AGENT_CONFIG["systemPrompt"]
    api_key = get_api_key()

    if provider in ("groq", "openai", "huggingface"):
        endpoints = {
            "groq": "https://api.groq.com/openai/v1/chat/completions",
            "openai": "https://api.openai.com/v1/chat/completions",
            "huggingface": "https://router.huggingface.co/v1/chat/completions",
        }

        response = requests.post(
            endpoints[provider],
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_input},
                ],
                "temperature": 0.7,
                "max_tokens": 2048,
            },
            timeout=120,
        )

        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"]

    elif provider == "google":
        from urllib.parse import quote

        endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            + quote(model, safe="")
            + ":generateContent"
        )

        response = requests.post(
            endpoint,
            params={"key": api_key},
            json={
                "systemInstruction": {
                    "parts": [{"text": system_prompt}]
                },
                "contents": [
                    {
                        "role": "user",
                        "parts": [{"text": user_input}],
                    }
                ],
                "generationConfig": {
                    "temperature": 0.7,
                    "maxOutputTokens": 2048,
                },
            },
            timeout=120,
        )

        response.raise_for_status()
        data = response.json()
        return data["candidates"][0]["content"]["parts"][0]["text"]

    elif provider == "anthropic":
        response = requests.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "system": system_prompt,
                "messages": [
                    {"role": "user", "content": user_input}
                ],
                "temperature": 0.7,
                "max_tokens": 2048,
            },
            timeout=120,
        )

        response.raise_for_status()
        data = response.json()
        return "".join(
            block["text"]
            for block in data["content"]
            if block["type"] == "text"
        )

    else:
        raise ValueError(f"Unsupported provider: {provider}")


print("Agent is ready. Try: run_agent('Hello!')")`),
  ];

  if (agent.ragEnabled) {
    cells.splice(
      2,
      0,
      markdownCell(
        "**RAG notice:** This agent has RAG enabled on AgenticAI, but its knowledge base and retrieval pipeline are not included in this notebook export."
      )
    );
  }

  return {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {
        display_name: "Python 3",
        language: "python",
        name: "python3",
      },
      language_info: {
        name: "python",
      },
    },
    cells,
  };
}
