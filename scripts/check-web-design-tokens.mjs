import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");
const webSrcRoot = path.join(repoRoot, "apps", "web", "src");
const excludedFiles = new Set([
  path.join(webSrcRoot, "theme", "tokens.css"),
]);
const trackedExtensions = new Set([".ts", ".tsx", ".css"]);
const bannedPatterns = [
  {
    label: "hex color literal",
    regex: /#[0-9a-fA-F]{3,8}\b/,
  },
  {
    label: "arbitrary visual utility",
    regex: /\b(?:bg|text|border|from|via|to|rounded|shadow)-\[/,
  },
  {
    label: "raw palette utility",
    regex: /\b(?:iron|kiln|sand|slateblue)-/,
  },
  {
    label: "raw neutral opacity utility",
    regex: /\b(?:bg|text|border)-(?:white|black)\//,
  },
];

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const resolvedPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        return collectFiles(resolvedPath);
      }

      if (trackedExtensions.has(path.extname(entry.name))) {
        return [resolvedPath];
      }

      return [];
    }),
  );

  return files.flat();
}

const files = await collectFiles(webSrcRoot);
const violations = [];

for (const file of files) {
  if (excludedFiles.has(file)) {
    continue;
  }

  const contents = await readFile(file, "utf8");
  const lines = contents.split("\n");

  lines.forEach((line, index) => {
    for (const pattern of bannedPatterns) {
      if (pattern.regex.test(line)) {
        violations.push({
          file: path.relative(repoRoot, file),
          line: index + 1,
          label: pattern.label,
          source: line.trim(),
        });
      }
    }
  });
}

if (violations.length > 0) {
  console.error("Design token check failed. Replace raw visual styles with semantic tokens or shared primitives.\n");
  for (const violation of violations) {
    console.error(`${violation.file}:${violation.line} ${violation.label}`);
    console.error(`  ${violation.source}`);
  }
  process.exit(1);
}

console.log("Design token check passed.");
