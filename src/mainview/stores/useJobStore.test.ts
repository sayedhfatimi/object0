import type { JobInfo, ProgressEvent } from "@shared/job.types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpcCall = vi.fn();
vi.mock("@/lib/rpc-client", () => ({
  rpcCall: (...args: unknown[]) => rpcCall(...args),
}));

const { useJobStore } = await import("./useJobStore");

const job = (over: Partial<JobInfo>): JobInfo => ({
  id: "j1",
  type: "upload",
  status: "running",
  fileName: "a.txt",
  description: "",
  bytesTransferred: 0,
  bytesTotal: 100,
  percentage: 0,
  speed: 0,
  eta: 0,
  createdAt: "2026-03-10T10:00:00.000Z",
  ...over,
});

const progress = (over: Partial<ProgressEvent>): ProgressEvent => ({
  jobId: "j1",
  type: "upload",
  status: "running",
  fileName: "a.txt",
  bytesTransferred: 50,
  bytesTotal: 100,
  percentage: 50,
  speed: 10,
  eta: 5,
  ...over,
});

describe("useJobStore", () => {
  beforeEach(() => {
    rpcCall.mockReset();
    useJobStore.setState({ jobs: [], loading: false });
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-10T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("refreshJobs loads jobs:list", async () => {
    const jobs = [job({})];
    rpcCall.mockResolvedValueOnce(jobs);
    await useJobStore.getState().refreshJobs();
    expect(rpcCall).toHaveBeenCalledWith("jobs:list", undefined);
    expect(useJobStore.getState()).toMatchObject({ jobs, loading: false });
  });

  it("refreshJobs clears loading on failure and keeps the jobs", async () => {
    useJobStore.setState({ jobs: [job({})] });
    rpcCall.mockRejectedValueOnce(new Error("x"));
    await useJobStore.getState().refreshJobs();
    expect(useJobStore.getState().loading).toBe(false);
    expect(useJobStore.getState().jobs).toHaveLength(1);
  });

  it("cancelJob calls jobs:cancel then refreshes", async () => {
    rpcCall.mockResolvedValueOnce(undefined).mockResolvedValueOnce([]);
    await useJobStore.getState().cancelJob("j1");
    expect(rpcCall).toHaveBeenNthCalledWith(1, "jobs:cancel", { jobId: "j1" });
    expect(rpcCall).toHaveBeenNthCalledWith(2, "jobs:list", undefined);
  });

  it("clearCompleted drops finished jobs even if the RPC fails", async () => {
    useJobStore.setState({
      jobs: [
        job({ id: "a", status: "completed" }),
        job({ id: "b", status: "failed" }),
        job({ id: "c", status: "cancelled" }),
        job({ id: "d", status: "running" }),
        job({ id: "e", status: "queued" }),
      ],
    });
    rpcCall.mockRejectedValueOnce(new Error("x"));
    await useJobStore.getState().clearCompleted();
    expect(rpcCall).toHaveBeenCalledWith("jobs:clear", undefined);
    expect(useJobStore.getState().jobs.map((j) => j.id)).toEqual(["d", "e"]);
  });

  it("updateFromProgress adds an unknown job at the top", () => {
    useJobStore.setState({ jobs: [job({ id: "old" })] });
    useJobStore.getState().updateFromProgress(progress({ jobId: "new" }));
    const [first] = useJobStore.getState().jobs;
    expect(useJobStore.getState().jobs).toHaveLength(2);
    expect(first).toMatchObject({
      id: "new",
      status: "running",
      percentage: 50,
      description: "",
      createdAt: "2026-03-10T12:00:00.000Z",
    });
  });

  it("updateFromProgress updates a known job and stamps startedAt once", () => {
    useJobStore.setState({ jobs: [job({ status: "queued" })] });
    useJobStore.getState().updateFromProgress(progress({ status: "running" }));
    const [first] = useJobStore.getState().jobs;
    expect(first).toMatchObject({
      status: "running",
      percentage: 50,
      speed: 10,
      eta: 5,
      startedAt: "2026-03-10T12:00:00.000Z",
    });

    vi.setSystemTime(new Date("2026-03-10T12:05:00.000Z"));
    useJobStore.getState().updateFromProgress(progress({ percentage: 80 }));
    expect(useJobStore.getState().jobs[0].startedAt).toBe(
      "2026-03-10T12:00:00.000Z",
    );
  });

  it("updateFromProgress leaves startedAt unset while queued", () => {
    useJobStore.setState({ jobs: [job({ status: "queued" })] });
    useJobStore.getState().updateFromProgress(progress({ status: "queued" }));
    expect(useJobStore.getState().jobs[0].startedAt).toBeUndefined();
  });

  it("updateFromComplete marks success and failure", () => {
    useJobStore.setState({
      jobs: [
        job({ id: "ok", percentage: 40 }),
        job({ id: "bad", percentage: 40 }),
      ],
    });
    useJobStore.getState().updateFromComplete({ jobId: "ok", success: true });
    useJobStore
      .getState()
      .updateFromComplete({ jobId: "bad", success: false, error: "boom" });
    const [ok, bad] = useJobStore.getState().jobs;
    expect(ok).toMatchObject({
      status: "completed",
      percentage: 100,
      completedAt: "2026-03-10T12:00:00.000Z",
    });
    expect(bad).toMatchObject({
      status: "failed",
      percentage: 40,
      error: "boom",
    });
  });
});
