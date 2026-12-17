import { beforeEach, describe, expect, it, vi } from "vitest";

const rpcCall = vi.fn();
vi.mock("@/lib/rpc-client", () => ({
  rpcCall: (...args: unknown[]) => rpcCall(...args),
}));

const { useFavoritesStore } = await import("./useFavoritesStore");

describe("useFavoritesStore", () => {
  beforeEach(() => {
    rpcCall.mockReset();
    rpcCall.mockResolvedValue(undefined);
    useFavoritesStore.setState({ favorites: new Set(), loaded: false });
  });

  it("init loads favorites once", async () => {
    rpcCall.mockResolvedValueOnce(["p1:a", "p2:b"]);
    await useFavoritesStore.getState().init();
    await useFavoritesStore.getState().init();
    expect(rpcCall).toHaveBeenCalledTimes(1);
    expect(rpcCall).toHaveBeenCalledWith("favorites:load", undefined);
    expect(useFavoritesStore.getState().loaded).toBe(true);
    expect(useFavoritesStore.getState().isFavorite("p1", "a")).toBe(true);
  });

  it("init marks loaded even when loading fails", async () => {
    rpcCall.mockRejectedValueOnce(new Error("x"));
    await useFavoritesStore.getState().init();
    expect(useFavoritesStore.getState().loaded).toBe(true);
    expect(useFavoritesStore.getState().favorites.size).toBe(0);
  });

  it("toggleFavorite adds and removes, saving each time", () => {
    const s = useFavoritesStore.getState();
    s.toggleFavorite("p1", "a");
    expect(useFavoritesStore.getState().isFavorite("p1", "a")).toBe(true);
    expect(rpcCall).toHaveBeenLastCalledWith("favorites:save", {
      favorites: ["p1:a"],
    });

    useFavoritesStore.getState().toggleFavorite("p1", "a");
    expect(useFavoritesStore.getState().isFavorite("p1", "a")).toBe(false);
    expect(rpcCall).toHaveBeenLastCalledWith("favorites:save", {
      favorites: [],
    });
  });

  it("a failed save doesn't throw", () => {
    rpcCall.mockRejectedValueOnce(new Error("disk"));
    expect(() =>
      useFavoritesStore.getState().toggleFavorite("p1", "a"),
    ).not.toThrow();
  });

  it("removeByProfile drops only that profile's favorites", () => {
    useFavoritesStore.setState({
      favorites: new Set(["p1:a", "p1:b", "p10:c", "p2:d"]),
    });
    useFavoritesStore.getState().removeByProfile("p1");
    expect([...useFavoritesStore.getState().favorites].sort()).toEqual([
      "p10:c",
      "p2:d",
    ]);
    expect(rpcCall).toHaveBeenLastCalledWith("favorites:save", {
      favorites: ["p10:c", "p2:d"],
    });
  });

  it("getFavoriteEntries splits at the first colon", () => {
    useFavoritesStore.setState({ favorites: new Set(["p1:a", "p2:b:c"]) });
    expect(useFavoritesStore.getState().getFavoriteEntries()).toEqual([
      { profileId: "p1", bucket: "a" },
      { profileId: "p2", bucket: "b:c" },
    ]);
  });
});
