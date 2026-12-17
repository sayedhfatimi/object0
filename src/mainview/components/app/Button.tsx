import {
  type MouseEventHandler,
  type ReactNode,
  useEffect,
  useState,
} from "react";
import {
  Button as UuiButton,
  type ButtonProps as UuiButtonProps,
} from "@/components/base/buttons/button";
import { Tooltip } from "@/components/base/tooltip/tooltip";
import { cn } from "@/lib/utils";

/**
 * object0's button, drawn by the vendored Untitled UI `Button`
 * (react-aria-components). Keeps object0's compact variant and size names so
 * call sites read as before; each maps onto an Untitled colour plus the
 * height object0's dense layout uses.
 */
export type ButtonVariant =
  | "default"
  | "outline"
  | "secondary"
  | "ghost"
  | "destructive"
  | "link";

export type ButtonSize =
  | "default"
  | "xs"
  | "sm"
  | "lg"
  | "icon"
  | "icon-xs"
  | "icon-sm"
  | "icon-lg";

const VARIANT_TO_COLOR: Record<
  ButtonVariant,
  NonNullable<UuiButtonProps["color"]>
> = {
  default: "primary",
  outline: "secondary",
  secondary: "secondary",
  ghost: "tertiary",
  destructive: "secondary-destructive",
  link: "link-color",
};

/** Heights and padding as object0's layout had them (h-6 … h-9). */
const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: "h-8 gap-1.5 px-2.5 py-0 text-sm",
  xs: "h-6 gap-1 rounded-md px-2 py-0 text-xs before:rounded-[5px] *:data-text:px-0",
  sm: "h-7 gap-1 rounded-md px-2.5 py-0 text-[0.8rem] before:rounded-[5px] *:data-text:px-0",
  lg: "h-9 gap-1.5 px-2.5 py-0 text-sm",
  icon: "size-8 p-0",
  "icon-xs": "size-6 rounded-md p-0 before:rounded-[5px]",
  "icon-sm": "size-7 rounded-md p-0 before:rounded-[5px]",
  "icon-lg": "size-9 p-0",
};

export interface ButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children?: ReactNode;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  /**
   * Hover hint. react-aria's Button drops the native `title` attribute, so
   * the hint is drawn as an Untitled UI tooltip instead, on hover only as a
   * native title was (a focus-opened tooltip would take the next Escape).
   */
  title?: string;
  id?: string;
  form?: string;
  autoFocus?: boolean;
  isLoading?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  onDoubleClick?: MouseEventHandler<HTMLButtonElement>;
  "aria-label"?: string;
  "aria-expanded"?: boolean;
  "aria-haspopup"?: UuiButtonProps["aria-haspopup"];
}

function continuePropagation(e: { continuePropagation(): void }) {
  e.continuePropagation();
}

export function Button({
  variant = "default",
  size = "default",
  className,
  children,
  disabled,
  type = "button",
  isLoading,
  onClick,
  onDoubleClick,
  title,
  ...rest
}: ButtonProps) {
  const isIcon = size.startsWith("icon");
  const [hovered, setHovered] = useState(false);
  const [showHint, setShowHint] = useState(false);
  useEffect(() => {
    if (!hovered) {
      setShowHint(false);
      return;
    }
    const timer = setTimeout(() => setShowHint(true), 500);
    return () => clearTimeout(timer);
  }, [hovered]);
  const button = (
    <UuiButton
      {...rest}
      aria-label={rest["aria-label"] ?? (isIcon ? title : undefined)}
      // react-aria stops press events bubbling; a native button let them
      // reach parent handlers (rows, cards), so keep that. onClick can still
      // call stopPropagation.
      onPressStart={continuePropagation}
      onPressEnd={continuePropagation}
      onPressUp={continuePropagation}
      onPress={continuePropagation}
      onHoverChange={title ? setHovered : undefined}
      type={type}
      color={VARIANT_TO_COLOR[variant]}
      size="sm"
      isDisabled={disabled}
      isLoading={isLoading}
      showTextWhileLoading
      noTextPadding={isIcon}
      onClick={onClick as UuiButtonProps["onClick"]}
      {...(onDoubleClick ? { onDoubleClick } : {})}
      className={cn(
        SIZE_CLASSES[size],
        "font-medium [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        isIcon && "*:data-text:flex *:data-text:items-center",
        "*:data-text:inline-flex *:data-text:items-center *:data-text:gap-[inherit]",
        className,
      )}
    >
      {children}
    </UuiButton>
  );
  if (!title) return button;
  return (
    <Tooltip title={title} isOpen={showHint} onOpenChange={() => {}}>
      {button}
    </Tooltip>
  );
}
