#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) {
      fail(`Error: Missing value for --${key}`);
    }
    args[key] = value;
    i += 1;
  }
  return args;
}

/**
 * Returns the body under `## <version> — <date>` up to the next `## `
 * heading, trimmed, or null when no heading names exactly that version or its body is empty.
 */
export function extractSection(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) => {
    const match = /^##\s+(\d\S*)(?:\s+—.*)?$/.exec(line);
    return match !== null && match[1] === version;
  });
  if (start === -1) return null;

  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const body = lines
    .slice(start + 1, end)
    .join("\n")
    .trim();
  return body === "" ? null : body;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.version || !args.output) {
    fail(
      "Usage: changelog-section.mjs --version <X.Y.Z[-pre]> --output <file>",
    );
  }
  const version = args.version.startsWith("v")
    ? args.version.slice(1)
    : args.version;
  const changelogPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "..",
    "CHANGELOG.md",
  );
  const section = extractSection(readFileSync(changelogPath, "utf8"), version);
  if (section === null) {
    fail(`CHANGELOG.md has no section for ${version}; add one before tagging.`);
  }
  writeFileSync(args.output, `${section}\n`, "utf8");
  console.log(`Wrote release notes for ${version} to ${args.output}`);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
