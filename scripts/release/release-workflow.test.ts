// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

// Runs the inline script of release.yml's "Create or update GitHub release"
// step against a fake GitHub API.
const workflow = readFileSync(
  path.join(import.meta.dirname, "../../.github/workflows/release.yml"),
  "utf8",
);

function stepScript(stepName: string): string {
  const lines = workflow.split("\n");
  const step = lines.findIndex((line) => line.trim() === `- name: ${stepName}`);
  if (step === -1) throw new Error(`No step named ${stepName}`);
  const scriptLine = lines.findIndex(
    (line, i) => i > step && line.trim() === "script: |",
  );
  const indent = lines[scriptLine].search(/\S/);
  const body: string[] = [];
  for (const line of lines.slice(scriptLine + 1)) {
    if (line.trim() !== "" && line.search(/\S/) <= indent) break;
    body.push(line);
  }
  const bodyIndent = Math.min(
    ...body.filter((l) => l.trim()).map((l) => l.search(/\S/)),
  );
  return body.map((l) => l.slice(bodyIndent)).join("\n");
}

type Release = { id: number; tag_name: string; draft: boolean };

async function runUpsert(tag: string, releases: Release[]) {
  const github = {
    paginate: vi.fn(async () => releases),
    rest: {
      repos: {
        listReleases: "listReleases",
        getReleaseByTag: vi.fn(async () => {
          throw Object.assign(new Error("Not Found"), { status: 404 });
        }),
        updateRelease: vi.fn(async (args: { release_id: number }) => ({
          data: { id: args.release_id },
        })),
        createRelease: vi.fn(async () => ({ data: { id: 999 } })),
      },
    },
  };
  const outputs: Record<string, string> = {};
  const core = {
    setOutput: (key: string, value: string) => {
      outputs[key] = value;
    },
    setFailed: vi.fn(),
  };
  const context = { repo: { owner: "sayedhfatimi", repo: "object0" } };
  const fakeRequire = (name: string) => {
    if (name !== "fs") throw new Error(`unexpected require ${name}`);
    return { readFileSync: () => "Notes." };
  };
  const fakeProcess = { env: { RELEASE_TAG: tag } };
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  const script = new AsyncFunction(
    "github",
    "context",
    "core",
    "require",
    "process",
    stepScript("Create or update GitHub release"),
  );
  const run = script(github, context, core, fakeRequire, fakeProcess);
  return { run, github, outputs };
}

describe("release.yml: Create or update GitHub release", () => {
  it("creates a new release as a draft", async () => {
    const { run, github, outputs } = await runUpsert("v2.0.0", []);
    await run;
    expect(github.rest.repos.createRelease).toHaveBeenCalledWith(
      expect.objectContaining({ tag_name: "v2.0.0", draft: true }),
    );
    expect(outputs.release_id).toBe("999");
  });

  it("reuses the tag's draft instead of making a second one", async () => {
    const { run, github, outputs } = await runUpsert("v2.0.0", [
      { id: 7, tag_name: "v1.5.0", draft: false },
      { id: 42, tag_name: "v2.0.0", draft: true },
    ]);
    await run;
    expect(github.rest.repos.createRelease).not.toHaveBeenCalled();
    expect(github.rest.repos.updateRelease).toHaveBeenCalledWith(
      expect.objectContaining({ release_id: 42, draft: true }),
    );
    expect(outputs.release_id).toBe("42");
    expect(github.paginate).toHaveBeenCalledWith(
      github.rest.repos.listReleases,
      expect.objectContaining({ owner: "sayedhfatimi", repo: "object0" }),
    );
    expect(github.rest.repos.getReleaseByTag).not.toHaveBeenCalled();
  });

  it("refuses when a published release has the tag, even beside a stale draft", async () => {
    const { run, github } = await runUpsert("v2.0.0", [
      { id: 43, tag_name: "v2.0.0", draft: true },
      { id: 42, tag_name: "v2.0.0", draft: false },
    ]);
    await expect(run).rejects.toThrow(/already published/);
    expect(github.rest.repos.updateRelease).not.toHaveBeenCalled();
  });

  it("refuses a published release and points at the rebuild workflow", async () => {
    const { run, github, outputs } = await runUpsert("v2.0.0", [
      { id: 42, tag_name: "v2.0.0", draft: false },
    ]);
    await expect(run).rejects.toThrow(/already published.*tauri-publish\.yml/s);
    expect(github.rest.repos.createRelease).not.toHaveBeenCalled();
    expect(github.rest.repos.updateRelease).not.toHaveBeenCalled();
    expect(outputs.release_id).toBeUndefined();
  });
});
