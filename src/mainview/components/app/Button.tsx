import { type MouseEventHandler, type ReactNode, useCallback } from "react";
import {
  Button as UuiButton,
  type ButtonProps as UuiButtonProps,
} from "@/components/base/buttons/button";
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
   * Native hover hint, as before. react-aria's Button filters `title` out of
   * its DOM props, so it is set on the element directly: it keeps naming
   * icon buttons, shows on disabled buttons, and never takes a key press.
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
  const titleRef = useCallback(
    (el: HTMLButtonElement | null) => {
      if (!el) return;
      if (title) el.setAttribute("title", title);
      else el.removeAttribute("title");
    },
    [title],
  );
  const button = (
    <UuiButton
      {...rest}
      // react-aria stops press events bubbling; a native button let them
      // reach parent handlers (rows, cards), so keep that. onClick can still
      // call stopPropagation.
      onPressStart={continuePropagation}
      onPressEnd={continuePropagation}
      onPressUp={continuePropagation}
      onPress={continuePropagation}
      {...({ ref: titleRef } as Record<string, unknown>)}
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
  return button;
}
