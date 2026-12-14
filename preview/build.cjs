const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const ts = require(process.env.RELGRAPH_PREVIEW_TYPESCRIPT || "typescript");

const input = join(__dirname, "src");
const output = join(__dirname, "rendered");
const names = ["garden-map", "garden-model", "garden-scene"];
const files = names.map((name) => {
  const fileName = `${name}.ts`;
  const source = readFileSync(join(input, fileName), "utf8");
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName,
    compilerOptions: {
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2022,
      isolatedModules: true,
    },
    reportDiagnostics: true,
  });

  const errors = diagnostics.filter(({ category }) => category === ts.DiagnosticCategory.Error);
  if (errors.length) {
    const messages = errors.map(({ messageText }) =>
      ts.flattenDiagnosticMessageText(messageText, "\n"),
    );
    throw new Error(`${fileName}\n${messages.join("\n")}`);
  }

  const browserModule = outputText.replace(
    /(from ["']\.\/garden-(?:map|model|scene))(["'])/g,
    "$1.js$2",
  );
  return [`${name}.js`, browserModule];
});

mkdirSync(output, { recursive: true });
for (const [fileName, content] of files) writeFileSync(join(output, fileName), content);
