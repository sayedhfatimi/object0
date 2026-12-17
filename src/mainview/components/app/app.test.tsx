import { act, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { key, press, render } from "@/test/render";
import { Button } from "./Button";
import { Checkbox, Select, Switch } from "./Controls";
import { SidebarProvider, SidebarTrigger } from "./Sidebar";

describe("Button", () => {
  it("calls onClick and lets it stop the event reaching the row", async () => {
    const onClick = vi.fn((e: { stopPropagation(): void }) =>
      e.stopPropagation(),
    );
    const row = vi.fn();
    const { container } = await render(
      // biome-ignore lint/a11y/noStaticElementInteractions: test row
      // biome-ignore lint/a11y/useKeyWithClickEvents: test row
      <div onClick={row}>
        <Button onClick={onClick}>Go</Button>
      </div>,
    );
    await press(container.querySelector("button") as Element);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(row).not.toHaveBeenCalled();
  });

  it("submits its form", async () => {
    const onSubmit = vi.fn((e: { preventDefault(): void }) =>
      e.preventDefault(),
    );
    const { container } = await render(
      <form onSubmit={onSubmit}>
        <Button type="submit">Save</Button>
      </form>,
    );
    await press(container.querySelector("button") as Element);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("doesn't fire when disabled", async () => {
    const onClick = vi.fn();
    const { container } = await render(
      <Button disabled onClick={onClick}>
        Go
      </Button>,
    );
    await press(container.querySelector("button") as Element);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("shows its title as a tooltip on focus", async () => {
    vi.useFakeTimers();
    const { container } = await render(
      <Button title="Refresh Buckets" aria-label="Refresh">
        R
      </Button>,
    );
    const button = container.querySelector("button") as HTMLButtonElement;
    await act(async () => {
      button.focus();
      vi.advanceTimersByTime(1000);
    });
    expect(document.body.textContent).toContain("Refresh Buckets");
    vi.useRealTimers();
  });
});

describe("SidebarProvider", () => {
  function Harness({ onChange }: { onChange: (open: boolean) => void }) {
    const [open, setOpen] = useState(true);
    return (
      <SidebarProvider
        open={open}
        onOpenChange={(next) => {
          onChange(next);
          setOpen(next);
        }}
      >
        <SidebarTrigger />
      </SidebarProvider>
    );
  }

  it("toggles on Ctrl+B and Cmd+B, once per press", async () => {
    const onChange = vi.fn();
    await render(<Harness onChange={onChange} />);
    await key({ key: "b", ctrlKey: true });
    expect(onChange).toHaveBeenLastCalledWith(false);
    await key({ key: "b", metaKey: true });
    expect(onChange).toHaveBeenLastCalledWith(true);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("ignores B without a modifier", async () => {
    const onChange = vi.fn();
    await render(<Harness onChange={onChange} />);
    await key({ key: "b" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("toggles from the trigger button", async () => {
    const onChange = vi.fn();
    const { container } = await render(<Harness onChange={onChange} />);
    await press(
      container.querySelector('[aria-label="Toggle Sidebar"]') as Element,
    );
    expect(onChange).toHaveBeenCalledWith(false);
  });
});

describe("Select", () => {
  it("shows the chosen option's label", async () => {
    const { container } = await render(
      <Select
        value="grid"
        aria-label="View"
        options={[
          { value: "table", label: "Table" },
          { value: "grid", label: "Grid" },
        ]}
      />,
    );
    const trigger = container.querySelector("button") as HTMLButtonElement;
    expect(trigger.textContent).toContain("Grid");
    expect(trigger.textContent).not.toContain("Table");
  });
});

describe("Checkbox and Switch", () => {
  it("report the new checked state", async () => {
    const onCheckbox = vi.fn();
    const onSwitch = vi.fn();
    const { container } = await render(
      <>
        <Checkbox
          checked={false}
          onCheckedChange={onCheckbox}
          aria-label="Select a"
        />
        <Switch checked onCheckedChange={onSwitch} aria-label="Notify" />
      </>,
    );
    const [checkbox, toggle] = container.querySelectorAll("input");
    await press(checkbox as Element);
    await press(toggle as Element);
    expect(onCheckbox).toHaveBeenCalledWith(true);
    expect(onSwitch).toHaveBeenCalledWith(false);
  });
});
