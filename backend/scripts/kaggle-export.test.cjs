const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createKaggleNotebook,
} = require("../dist/services/kaggle-export.service");

const providers = [
  "groq",
  "huggingface",
  "google",
  "openai",
  "anthropic",
];

function makeAgent(overrides = {}) {
  return {
    name: "Test Agent",
    description: "Agent export test",
    modelProvider: "groq",
    modelName: "test-model",
    systemPrompt: "You are a test assistant.",
    currentVersion: "1.0.0",
    ragEnabled: false,
    ...overrides,
  };
}

test("generates valid notebook structure for all supported providers", () => {
  for (const provider of providers) {
    const notebook = createKaggleNotebook(
      makeAgent({ modelProvider: provider })
    );

    assert.equal(notebook.nbformat, 4);
    assert.equal(notebook.nbformat_minor, 5);
    assert.ok(Array.isArray(notebook.cells));
    assert.ok(notebook.cells.length >= 4);

    for (const cell of notebook.cells) {
      assert.ok(["markdown", "code"].includes(cell.cell_type));
      assert.ok(Array.isArray(cell.source));
      assert.deepEqual(cell.metadata, {});
    }

    console.log(`PASS: ${provider}`);
  }
});

test("preserves agent configuration", () => {
  const agent = makeAgent();
  const notebook = createKaggleNotebook(agent);
  const content = JSON.stringify(notebook);

  assert.ok(content.includes(agent.name));
  assert.ok(content.includes(agent.modelName));
  assert.ok(content.includes(agent.systemPrompt));
  assert.ok(content.includes(agent.currentVersion));
});

test("includes provider-specific Kaggle secret labels", () => {
  const labels = {
    groq: "GROQ_API_KEY",
    huggingface: "HF_TOKEN",
    google: "GOOGLE_API_KEY",
    openai: "OPENAI_API_KEY",
    anthropic: "ANTHROPIC_API_KEY",
  };

  for (const [provider, label] of Object.entries(labels)) {
    const notebook = createKaggleNotebook(
      makeAgent({ modelProvider: provider })
    );

    assert.ok(JSON.stringify(notebook).includes(label));
  }
});

test("does not export API key values", () => {
  const secretCanary = "THIS_IS_A_PRIVATE_SECRET_CANARY_93821";

  const agent = {
    ...makeAgent(),
    apiKey: secretCanary,
    providerApiKey: secretCanary,
    secrets: { GROQ_API_KEY: secretCanary },
  };

  const notebook = JSON.stringify(createKaggleNotebook(agent));

  assert.ok(!notebook.includes(secretCanary));
});

test("includes RAG warning when RAG is enabled", () => {
  const notebook = createKaggleNotebook(
    makeAgent({ ragEnabled: true })
  );

  const markdown = notebook.cells
    .filter(cell => cell.cell_type === "markdown")
    .map(cell => cell.source.join(""))
    .join("\n");

  assert.match(markdown, /RAG notice/i);
  assert.match(markdown, /knowledge base/i);
});

test("does not include RAG warning when RAG is disabled", () => {
  const notebook = createKaggleNotebook(
    makeAgent({ ragEnabled: false })
  );

  const markdown = notebook.cells
    .filter(cell => cell.cell_type === "markdown")
    .map(cell => cell.source.join(""))
    .join("\n");

  assert.doesNotMatch(markdown, /RAG notice/i);
});

test("rejects unsupported providers", () => {
  assert.throws(
    () => createKaggleNotebook(
      makeAgent({ modelProvider: "unsupported-provider" })
    ),
    /does not currently support provider/
  );
});

test("rejects empty or unknown provider names", () => {
  for (const provider of ["", "ollama", "custom"]) {
    assert.throws(
      () => createKaggleNotebook(
        makeAgent({ modelProvider: provider })
      ),
      /does not currently support provider/
    );
  }
});

console.log("\nKaggle export test suite loaded.");
