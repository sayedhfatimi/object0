import { act, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  ContextMenuOverlay,
  Dropdown,
  useContextMenu,
} from "@/components/base/dropdown/context-menu";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { key, mouseClick, press, render } from "@/test/render";
import { Button } from "./Button";
import { Checkbox, Input, Select, Switch } from "./Controls";
import { ModalDialog } from "./Overlay";
import { Popover } from "./Popover";
import { SidebarProvider, SidebarTrigger } from "./Sidebar";

const q = (sel: string) => document.body.querySelector(sel) as HTMLElement;

describe("Button", () => {
  for (const [name, click] of [
    ["a virtual click", press],
    ["a mouse click", mouseClick],
  ] as const) {
    it(`lets ${name} bubble to the row, as a native button did`, async () => {
      const onClick = vi.fn();
      const row = vi.fn();
      const { container } = await render(
        // biome-ignore lint/a11y/noStaticElementInteractions: test row
        // biome-ignore lint/a11y/useKeyWithClickEvents: test row
        <div onClick={row}>
          <Button onClick={onClick}>Go</Button>
        </div>,
      );
      await click(container.querySelector("button") as Element);
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(row).toHaveBeenCalledTimes(1);
    });

    it(`stops ${name} at the button when onClick says so`, async () => {
      const row = vi.fn();
      const { container } = await render(
        // biome-ignore lint/a11y/noStaticElementInteractions: test row
        // biome-ignore lint/a11y/useKeyWithClickEvents: test row
        <div onClick={row}>
          <Button onClick={(e) => e.stopPropagation()}>Go</Button>
        </div>,
      );
      await click(container.querySelector("button") as Element);
      expect(row).not.toHaveBeenCalled();
    });
  }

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

  it("keeps its title as the native attribute, even when disabled", async () => {
    const { container } = await render(
      <>
        <Button size="icon-sm" title="Refresh Buckets">
          R
        </Button>
        <Button size="sm" disabled title="Select object(s) to delete">
          Delete
        </Button>
      </>,
    );
    const [icon, disabled] = container.querySelectorAll("button");
    expect(icon.getAttribute("title")).toBe("Refresh Buckets");
    expect(disabled.getAttribute("title")).toBe("Select object(s) to delete");
  });

  it("follows a changing title", async () => {
    const { container, rerender } = await render(
      <Button size="icon-sm" title="Pin">
        P
      </Button>,
    );
    const button = container.querySelector("button") as HTMLButtonElement;
    await rerender(
      <Button size="icon-sm" title="Unpin">
        P
      </Button>,
    );
    expect(button.getAttribute("title")).toBe("Unpin");
    await rerender(<Button size="icon-sm">P</Button>);
    expect(button.hasAttribute("title")).toBe(false);
  });

  it("leaves Escape to the dialog while a titled button is hovered", async () => {
    const onClose = vi.fn();
    await render(
      <ModalDialog open onClose={onClose} title="Panel">
        <Button size="icon-sm" title="Close panel">
          X
        </Button>
      </ModalDialog>,
    );
    const button = q('button[title="Close panel"]');
    await act(async () => {
      button.dispatchEvent(
        new PointerEvent("pointerover", {
          bubbles: true,
          pointerType: "mouse",
          relatedTarget: document.body,
        }),
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 700));
    });
    await key({ key: "Escape" }, document.activeElement as Element);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("ModalDialog", () => {
  function Harness({
    onClose,
    isDismissable,
  }: {
    onClose: () => void;
    isDismissable?: boolean;
  }) {
    const [open, setOpen] = useState(true);
    return (
      <ModalDialog
        open={open}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        title="Edit"
        description="Change the name"
        isDismissable={isDismissable}
      >
        <Input aria-label="Name" />
      </ModalDialog>
    );
  }

  const settle = () =>
    act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });

  it("focuses its first field on open, not the close button", async () => {
    await render(<Harness onClose={() => {}} />);
    await settle();
    expect(document.activeElement).toBe(q('input[aria-label="Name"]'));
  });

  it("focuses its first field when opened later, too", async () => {
    let show: (open: boolean) => void = () => {};
    function Later() {
      const [open, setOpen] = useState(false);
      show = setOpen;
      return (
        <ModalDialog open={open} onClose={() => setOpen(false)} title="Edit">
          <Input aria-label="Later" />
        </ModalDialog>
      );
    }
    await render(<Later />);
    await act(async () => show(true));
    await settle();
    expect(document.activeElement).toBe(q('input[aria-label="Later"]'));
  });

  it("lets an autoFocus field win", async () => {
    await render(
      <ModalDialog open onClose={() => {}} title="Edit">
        <Input aria-label="First" />
        <Input aria-label="Second" autoFocus />
      </ModalDialog>,
    );
    await settle();
    expect(document.activeElement).toBe(q('input[aria-label="Second"]'));
  });

  it("links its description", async () => {
    await render(<Harness onClose={() => {}} />);
    const dialog = q("[role=dialog]");
    const id = dialog.getAttribute("aria-describedby");
    expect(id && document.getElementById(id)?.textContent).toBe(
      "Change the name",
    );
  });

  it("closes once on Escape", async () => {
    const onClose = vi.fn();
    await render(<Harness onClose={onClose} />);
    await key({ key: "Escape" }, document.activeElement as Element);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on the close button", async () => {
    const onClose = vi.fn();
    await render(<Harness onClose={onClose} />);
    await press(q('[aria-label="Close"]'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("ConfirmDialog", () => {
  it("is an alert dialog that focuses Cancel and confirms once", async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    await render(
      <ConfirmDialog
        open
        title="Delete Profile"
        message="Sure?"
        confirmLabel="Delete"
        destructive
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );
    const alert = q("[role=alertdialog]");
    const describedBy = alert.getAttribute("aria-describedby");
    expect(
      describedBy && document.getElementById(describedBy)?.textContent,
    ).toBe("Sure?");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(document.activeElement?.textContent).toBe("Cancel");
    const confirm = [...document.body.querySelectorAll("button")].find(
      (b) => b.textContent === "Delete",
    ) as HTMLButtonElement;
    await press(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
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
  const options = [
    { value: "", label: "Any" },
    { value: "table", label: "Table" },
    { value: "grid", label: "Grid" },
  ];

  it("shows the chosen option's label", async () => {
    const { container } = await render(
      <Select value="grid" aria-label="View" options={options} />,
    );
    const trigger = container.querySelector("button") as HTMLButtonElement;
    expect(trigger.textContent).toContain("Grid");
    expect(trigger.textContent).not.toContain("Table");
  });

  it("shows a value missing from the options as itself", async () => {
    const { container } = await render(
      <Select value="old-bucket" aria-label="Bucket" options={options} />,
    );
    expect(container.querySelector("button")?.textContent).toContain(
      "old-bucket",
    );
  });

  it("reports the chosen value, including the empty one", async () => {
    const onValueChange = vi.fn();
    const { container } = await render(
      <Select
        value="grid"
        aria-label="View"
        options={options}
        onValueChange={onValueChange}
      />,
    );
    await press(container.querySelector("button") as Element);
    const item = (text: string) =>
      [...document.body.querySelectorAll("[role=option]")].find(
        (o) => o.textContent === text,
      ) as HTMLElement;
    await press(item("Table"));
    expect(onValueChange).toHaveBeenLastCalledWith("table");
    await press(container.querySelector("button") as Element);
    await press(item("Any"));
    expect(onValueChange).toHaveBeenLastCalledWith("");
  });

  it("takes its name from a visible label", async () => {
    const { container } = await render(
      <>
        <span id="lbl">Provider</span>
        <Select value="grid" aria-labelledby="lbl" options={options} />
      </>,
    );
    const trigger = container.querySelector("button") as HTMLButtonElement;
    expect(trigger.getAttribute("aria-labelledby")).toContain("lbl");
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

  it("let a click on a row's checkbox reach the row", async () => {
    const row = vi.fn();
    const onChange = vi.fn();
    const { container } = await render(
      // biome-ignore lint/a11y/noStaticElementInteractions: test row
      // biome-ignore lint/a11y/useKeyWithClickEvents: test row
      <div onClick={row}>
        <Checkbox checked={false} onCheckedChange={onChange} aria-label="a" />
      </div>,
    );
    await mouseClick(container.querySelector("label") as Element);
    expect(row).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("Popover", () => {
  function Harness({ onOutside }: { onOutside: () => void }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Popover
          open={open}
          onOpenChange={setOpen}
          aria-label="Jobs"
          trigger={
            <Button size="icon-sm" title="Toggle Jobs Panel">
              J
            </Button>
          }
        >
          <p>Panel body</p>
        </Popover>
        <Button onClick={onOutside}>Elsewhere</Button>
      </>
    );
  }

  it("opens from its trigger and closes on Escape", async () => {
    await render(<Harness onOutside={() => {}} />);
    await press(q('button[title="Toggle Jobs Panel"]'));
    expect(document.body.textContent).toContain("Panel body");
    await key({ key: "Escape" }, q("[role=dialog]"));
    expect(document.body.textContent).not.toContain("Panel body");
  });

  it("closes on an outside click that still reaches its target", async () => {
    const onOutside = vi.fn();
    await render(<Harness onOutside={onOutside} />);
    await press(q('button[title="Toggle Jobs Panel"]'));
    const elsewhere = [...document.body.querySelectorAll("button")].find(
      (b) => b.textContent === "Elsewhere",
    ) as HTMLButtonElement;
    await mouseClick(elsewhere);
    expect(document.body.textContent).not.toContain("Panel body");
    expect(onOutside).toHaveBeenCalledTimes(1);
  });
});

describe("ContextMenuOverlay", () => {
  function Harness() {
    const menu = useContextMenu<string>();
    return (
      <>
        <div {...menu.getTriggerProps("row")}>Row</div>
        <ContextMenuOverlay
          isOpen={menu.isOpen}
          onOpenChange={menu.setOpen}
          point={menu.point}
          anchorRef={menu.anchorRef}
        >
          <Dropdown.Item id="edit" label="Edit" />
          <Dropdown.Item id="delete" label="Delete" />
        </ContextMenuOverlay>
      </>
    );
  }

  // That it focuses the first item is checked in Chromium (happy-dom leaves
  // focus on the popover); here, that right-click opens it with its items.
  it("opens on right-click with its items", async () => {
    const { container } = await render(<Harness />);
    const row = container.querySelector("div") as HTMLElement;
    await act(async () => {
      row.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          clientX: 10,
          clientY: 10,
        }),
      );
    });
    const items = [...document.body.querySelectorAll("[role=menuitem]")].map(
      (el) => el.textContent,
    );
    expect(items).toEqual(["Edit", "Delete"]);
  });
});
