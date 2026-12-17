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

function stepScript(stepName: string, job?: string): string {
  const lines = workflow.split("\n");
  const jobStart = job ? lines.indexOf(`  ${job}:`) : 0;
  if (jobStart === -1) throw new Error(`No job ${job}`);
  // Within this job only: stop at the next two-space job key.
  const nextJob = lines.findIndex(
    (line, i) =>
      job !== undefined && i > jobStart && /^ {2}[\w-]+:\s*$/.test(line),
  );
  const jobEnd = nextJob === -1 ? lines.length : nextJob;
  const step = lines.findIndex(
    (line, i) =>
      i > jobStart && i < jobEnd && line.trim() === `- name: ${stepName}`,
  );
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

// The rebuild workflow must build the tag's own commit, never the branch it
// was started from. check-feed alone keeps the workflow's own checkout, so it
// runs the current feed guard even when rebuilding an old tag.
describe("tauri-publish.yml checkouts", () => {
  const rebuild = readFileSync(
    path.join(import.meta.dirname, "../../.github/workflows/tauri-publish.yml"),
    "utf8",
  );

  function checkoutsByJob(): Array<{ job: string; ref: string | null }> {
    const lines = rebuild.split("\n");
    const found: Array<{ job: string; ref: string | null }> = [];
    let job = "";
    lines.forEach((line, i) => {
      const jobMatch = /^ {2}([\w-]+):\s*$/.exec(line);
      if (jobMatch) job = jobMatch[1];
      if (!/uses:\s*["']?actions\/checkout\b/.test(line)) return;
      const indent = line.search(/\S/);
      let ref: string | null = null;
      for (const next of lines.slice(i + 1)) {
        if (next.trim() !== "" && next.search(/\S/) < indent) break;
        if (/^\s*-\s/.test(next)) break;
        const refMatch = /^\s*ref:\s*(.+?)\s*$/.exec(next);
        if (refMatch) ref = refMatch[1];
      }
      found.push({ job, ref });
    });
    return found;
  }

  it("builds and publishes from the tag's own commit", () => {
    const checkouts = checkoutsByJob();
    const building = checkouts.filter((c) => c.job !== "check-feed");
    expect(building.map((c) => c.job)).toEqual([
      "publish-tauri",
      "publish-standalone-binaries",
    ]);
    for (const checkout of building) {
      // biome-ignore lint/suspicious/noTemplateCurlyInString: a GitHub Actions expression, not a JS placeholder.
      expect(checkout.ref, checkout.job).toBe("refs/tags/${{ inputs.tag }}");
    }
  });

  it("keeps check-feed on the workflow's own guard", () => {
    expect(checkoutsByJob().filter((c) => c.job === "check-feed")).toEqual([
      { job: "check-feed", ref: null },
    ]);
  });

  function jobBlock(job: string): string {
    const start = rebuild.indexOf(`\n  ${job}:\n`);
    if (start === -1) throw new Error(`No job ${job}`);
    const rest = rebuild.slice(start + 1);
    const next = rest.slice(1).search(/\n {2}[\w-]+:\n/);
    return next === -1 ? rest : rest.slice(0, next + 1);
  }

  it("checks the tag exists before anything builds", () => {
    expect(jobBlock("check-tag")).toContain("git/ref/tags/$RELEASE_TAG");
    expect(jobBlock("publish-tauri")).toMatch(/\n {4}needs: check-tag\n/);
    expect(jobBlock("publish-standalone-binaries")).toMatch(
      /\n {4}needs: publish-tauri\n/,
    );
  });

  it("rejects a tag with only a draft once, up front", () => {
    expect(jobBlock("check-tag")).toContain("getReleaseByTag");
    expect(jobBlock("check-tag")).toContain("has no published release");
    for (const job of ["publish-tauri", "publish-standalone-binaries"]) {
      expect(jobBlock(job)).not.toContain("has no published release");
    }
  });

  it("checks the feed even when a later rebuild job fails", () => {
    const block = jobBlock("check-feed");
    expect(block).toMatch(
      /\n {4}needs: \[check-tag, publish-tauri, publish-standalone-binaries\]\n/,
    );
    expect(block).toMatch(
      /\n {4}if: \$\{\{ !cancelled\(\) && needs\.check-tag\.result == 'success' \}\}\n/,
    );
  });

  it("fetches no other code", () => {
    expect(rebuild).not.toMatch(
      /git clone|gh repo clone|git fetch|git checkout/,
    );
  });
});

// "Re-run this job" on one build job reuses the release job's old
// release_id and skips its refusal, so each build job checks for itself.
describe("release.yml build jobs refuse a published release", () => {
  async function runGuard(job: string, draft: boolean) {
    const github = {
      rest: {
        repos: {
          getRelease: vi.fn(async () => ({
            data: { id: 42, tag_name: "v2.0.0", draft },
          })),
        },
      },
    };
    const context = { repo: { owner: "sayedhfatimi", repo: "object0" } };
    const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
    const script = new AsyncFunction(
      "github",
      "context",
      "core",
      "process",
      stepScript("Refuse a published release", job),
    );
    const run = script(
      github,
      context,
      { setFailed: vi.fn() },
      { env: { RELEASE_ID: "42" } },
    );
    return { run, github };
  }

  for (const job of ["publish-tauri", "publish-standalone-binaries"]) {
    it(`${job} checks the release first`, () => {
      const lines = workflow.split("\n");
      const start = lines.indexOf(`  ${job}:`);
      const firstStep = lines
        .slice(start)
        .find((line) => line.trim().startsWith("- name:"));
      expect(firstStep?.trim()).toBe("- name: Refuse a published release");
    });

    it(`${job} builds for a draft`, async () => {
      const { run, github } = await runGuard(job, true);
      await run;
      expect(github.rest.repos.getRelease).toHaveBeenCalledWith(
        expect.objectContaining({ release_id: 42 }),
      );
    });

    it(`${job} refuses a published release`, async () => {
      const { run } = await runGuard(job, false);
      await expect(run).rejects.toThrow(
        /already published.*tauri-publish\.yml/s,
      );
    });
  }
});
