import { LayoutLeft } from "@untitledui/icons";
import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  createContext,
  type HTMLAttributes,
  type LiHTMLAttributes,
  type MouseEventHandler,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Button as AriaButton,
  Dialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { Tooltip } from "@/components/base/tooltip/tooltip";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

/*
 * Built for object0: free Untitled UI React has no app sidebar. A docked,
 * icon-collapsible sidebar on the bridge's sidebar tokens, with the parts
 * object0's layout uses. Collapse state stays in useUIStore (passed in as
 * `open`); Ctrl/Cmd+B toggles it, as the shadcn sidebar did. Below 768px
 * the sidebar leaves the layout and opens as an off-canvas panel from the
 * left instead (Ctrl/Cmd+B toggles that panel), also as before.
 */

const SIDEBAR_KEYBOARD_SHORTCUT = "b";

interface SidebarContextValue {
  open: boolean;
  state: "expanded" | "collapsed";
  toggleSidebar: () => void;
  isMobile: boolean;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function useSidebar(): SidebarContextValue {
  const context = useContext(SidebarContext);
  if (!context)
    throw new Error("useSidebar must be used inside SidebarProvider");
  return context;
}

export function SidebarProvider({
  open,
  onOpenChange,
  className,
  style,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();
  const [openMobile, setOpenMobile] = useState(false);
  const toggleSidebar = useCallback(
    () => (isMobile ? setOpenMobile((o) => !o) : onOpenChange(!open)),
    [isMobile, open, onOpenChange],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  const value = useMemo<SidebarContextValue>(
    () => ({
      open,
      state: open ? "expanded" : "collapsed",
      toggleSidebar,
      isMobile,
      openMobile,
      setOpenMobile,
    }),
    [open, toggleSidebar, isMobile, openMobile],
  );

  return (
    <SidebarContext.Provider value={value}>
      <div
        style={
          {
            "--sidebar-width": "16rem",
            "--sidebar-width-icon": "3rem",
            ...style,
          } as CSSProperties
        }
        className={cn("group/sidebar-wrapper flex min-h-svh w-full", className)}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

/**
 * The sidebar column. Collapsed, it narrows to an icon rail; children style
 * themselves with `group-data-[collapsible=icon]:` as before.
 */
export function Sidebar({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const { state, isMobile, openMobile, setOpenMobile } = useSidebar();
  if (isMobile) {
    // Off-canvas from the left, always expanded (no icon rail), dismissed
    // by Escape or a click outside.
    return (
      <ModalOverlay
        isOpen={openMobile}
        onOpenChange={setOpenMobile}
        isDismissable
        className={({ isEntering, isExiting }) =>
          cn(
            "fixed inset-0 z-50 flex bg-black/45 backdrop-blur-[2px]",
            isEntering &&
              "animate-[fd-overlay-in_200ms_cubic-bezier(0.16,1,0.3,1)_both]",
            isExiting && "animate-[fd-overlay-out_160ms_ease-in_both]",
          )
        }
      >
        <Modal
          className={({ isEntering, isExiting }) =>
            cn(
              "relative h-full w-[18rem] border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-2xl outline-none",
              isEntering &&
                "animate-[fd-drawer-left-in_240ms_cubic-bezier(0.16,1,0.3,1)_both]",
              isExiting && "animate-[fd-drawer-left-out_180ms_ease-in_both]",
            )
          }
        >
          <Dialog
            aria-describedby={undefined}
            className="flex h-full w-full flex-col outline-none"
            data-mobile="true"
          >
            <Heading slot="title" className="sr-only">
              Sidebar
            </Heading>
            {children}
          </Dialog>
        </Modal>
      </ModalOverlay>
    );
  }
  return (
    <div
      className="group peer relative shrink-0 text-sidebar-foreground"
      data-state={state}
      data-collapsible={state === "collapsed" ? "icon" : ""}
      data-side="left"
    >
      <div
        className={cn(
          "relative flex h-full w-(--sidebar-width) flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-linear group-data-[collapsible=icon]:w-(--sidebar-width-icon)",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function SidebarInset({
  className,
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <main
      className={cn(
        "relative flex w-full min-w-0 flex-1 flex-col bg-background",
        className,
      )}
      {...props}
    />
  );
}

export function SidebarHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex flex-col gap-2 p-2", className)} {...props} />
  );
}

export function SidebarFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex flex-col gap-2 p-2", className)} {...props} />
  );
}

export function SidebarContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-0 overflow-auto group-data-[collapsible=icon]:overflow-hidden",
        className,
      )}
      {...props}
    />
  );
}

export function SidebarGroup({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("relative flex w-full min-w-0 flex-col p-2", className)}
      {...props}
    />
  );
}

export function SidebarGroupLabel({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex h-8 shrink-0 items-center rounded-md px-2 text-xs font-medium text-sidebar-foreground/70 transition-[margin,opacity] duration-200 ease-linear group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0 [&>svg]:size-4 [&>svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export function SidebarGroupAction({
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      data-sidebar="menu-action"
      className={cn(
        "absolute top-3.5 right-3 flex aspect-square w-5 cursor-pointer items-center justify-center rounded-md p-0 text-sidebar-foreground outline-none transition-transform group-data-[collapsible=icon]:hidden hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-4 [&>svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export function SidebarMenu({
  className,
  ...props
}: HTMLAttributes<HTMLUListElement>) {
  return (
    <ul
      className={cn("flex w-full min-w-0 flex-col gap-0", className)}
      {...props}
    />
  );
}

export function SidebarMenuItem({
  className,
  ...props
}: LiHTMLAttributes<HTMLLIElement>) {
  return (
    <li className={cn("group/menu-item relative", className)} {...props} />
  );
}

/**
 * A sidebar row. When the sidebar is collapsed to icons, `tooltip` shows
 * the row's name beside it.
 */
export function SidebarMenuButton({
  isActive = false,
  tooltip,
  className,
  children,
  onClick,
  title,
}: {
  isActive?: boolean;
  tooltip?: string;
  className?: string;
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  title?: string;
}) {
  const { state, isMobile } = useSidebar();
  const button = (
    <AriaButton
      data-active={isActive || undefined}
      onClick={onClick as (e: unknown) => void}
      className={cn(
        "peer/menu-button group/menu-button flex w-full cursor-pointer items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm outline-none group-has-[[data-sidebar=menu-action]]/menu-item:pr-8 transition-[width,height,padding] group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-2! hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring data-[pressed]:bg-sidebar-accent data-[pressed]:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&>span:last-child]:truncate",
        "h-8",
        className,
      )}
    >
      {children}
    </AriaButton>
  );
  const hint = tooltip ?? title;
  if (!hint) return button;
  return (
    <Tooltip
      title={hint}
      placement="right"
      isDisabled={tooltip !== undefined && (state !== "collapsed" || isMobile)}
    >
      {button}
    </Tooltip>
  );
}

export function SidebarTrigger({ className }: { className?: string }) {
  const { toggleSidebar } = useSidebar();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={className}
      onClick={toggleSidebar}
      aria-label="Toggle Sidebar"
    >
      <LayoutLeft />
    </Button>
  );
}

/** The thin edge strip that toggles the sidebar on click. */
export function SidebarRail({ className }: { className?: string }) {
  const { toggleSidebar } = useSidebar();
  return (
    <button
      type="button"
      aria-label="Toggle Sidebar"
      tabIndex={-1}
      onClick={toggleSidebar}
      title="Toggle Sidebar"
      className={cn(
        "absolute inset-y-0 -right-2 z-20 hidden w-4 cursor-w-resize sm:flex transition-all ease-linear after:absolute after:inset-y-0 after:left-1/2 after:w-[2px] hover:after:bg-sidebar-border group-data-[state=collapsed]:cursor-e-resize",
        className,
      )}
    />
  );
}
