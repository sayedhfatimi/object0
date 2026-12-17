import { Check, ChevronDown } from "@untitledui/icons";
import type {
  InputHTMLAttributes,
  LabelHTMLAttributes,
  ReactNode,
  Ref,
  TextareaHTMLAttributes,
} from "react";
import {
  Button as AriaButton,
  Checkbox as AriaCheckbox,
  Select as AriaSelect,
  Switch as AriaSwitch,
  ListBox,
  ListBoxItem,
  Popover,
} from "react-aria-components";
import { CheckboxBase } from "@/components/base/checkbox/checkbox";
import { ToggleBase } from "@/components/base/toggle/toggle";
import { cn } from "@/lib/utils";

/*
 * Form controls. Select, Textarea and the labelled Toggle are relicensed MIT
 * from FleetDeck by its author (its components/ui/Controls.tsx); Input,
 * Label, Switch and Checkbox are object0's, on the same tokens.
 */

function continuePropagation(e: { continuePropagation(): void }) {
  e.continuePropagation();
}

/** The text-field surface Untitled UI's InputBase draws, on bridge tokens. */
const FIELD =
  "w-full min-w-0 rounded-lg bg-primary text-sm text-primary shadow-xs ring-1 ring-primary ring-inset outline-none transition-shadow duration-100 ease-linear placeholder:text-placeholder focus:ring-2 focus:ring-brand disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-error_subtle aria-invalid:focus:ring-error";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  ref?: Ref<HTMLInputElement>;
};

/**
 * A text box styled as Untitled UI's input. A native `<input>` rather than
 * `InputBase`, so every native prop (refs, key handlers, autoFocus, form
 * submission) behaves as before and password fields gain no reveal button.
 */
export function Input({ className, type = "text", ...props }: InputProps) {
  return (
    <input
      type={type}
      className={cn(
        FIELD,
        "h-8 px-2.5 py-1 file:border-0 file:bg-transparent file:text-sm file:font-medium",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-lg border border-input bg-background/70 p-3 text-sm text-foreground shadow-2xs transition-colors placeholder:text-input-placeholder focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/25 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export function Label({
  className,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: callers pass htmlFor or wrap the control
    <label
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium text-secondary select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export type SelectOption = {
  value: string;
  label: ReactNode;
  /** Plain text for type-ahead and the accessible name, when `label` isn't a string. */
  textValue?: string;
  /** A shorter label for the closed trigger. */
  triggerLabel?: ReactNode;
  disabled?: boolean;
  /** Drawn before the label, in the list and the trigger (e.g. a colour swatch or icon). */
  leading?: ReactNode;
};

const EMPTY_SENTINEL = "__OBJECT0_EMPTY__";

type SelectProps = {
  value?: string;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  /** Classes for the outer element (width). */
  className?: string;
  /** Classes for the trigger button. */
  triggerClassName?: string;
  /** `sm` is object0's compact 28px trigger; `default` is 32px. */
  size?: "sm" | "default";
  id?: string;
  "aria-label"?: string;
  /** The id of a visible label, e.g. a `<Label id>` beside the select. */
  "aria-labelledby"?: string;
  onValueChange?: (value: string) => void;
};

/**
 * Untitled UI React Aria select on the bridge tokens, in place of a native
 * `<select>` so every platform draws the same themed list.
 */
export function Select({
  value = "",
  options,
  placeholder = "Select…",
  disabled,
  className,
  triggerClassName,
  size = "default",
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  onValueChange,
}: SelectProps) {
  const encodedKey = value === "" ? EMPTY_SENTINEL : value;
  const selectedOption = options.find((o) => o.value === value);

  return (
    <AriaSelect
      id={id}
      selectedKey={encodedKey}
      onSelectionChange={(key) => {
        if (key === null) return;
        const raw = String(key);
        onValueChange?.(raw === EMPTY_SENTINEL ? "" : raw);
      }}
      isDisabled={disabled}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
      className={cn("group", className)}
    >
      <AriaButton
        className={cn(
          "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg bg-primary px-2.5 text-left text-sm text-primary shadow-xs ring-1 ring-primary ring-inset outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-brand data-[pressed]:ring-2 data-[pressed]:ring-brand disabled:cursor-not-allowed disabled:opacity-50",
          size === "sm" ? "h-7 text-[0.8rem]" : "h-8",
          triggerClassName,
        )}
      >
        <span
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2",
            !selectedOption && !value && "text-placeholder",
          )}
        >
          {selectedOption?.leading}
          <span className="truncate">
            {/* A value not (yet) in the options shows as itself, as before. */}
            {selectedOption?.triggerLabel ??
              selectedOption?.label ??
              (value || placeholder)}
          </span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-fg-quaternary transition-transform group-data-[open]:rotate-180" />
      </AriaButton>

      <Popover
        offset={6}
        className={({ isEntering, isExiting }) =>
          cn(
            "z-[70] min-w-(--trigger-width) max-w-[24rem] origin-(--trigger-anchor-point) overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl outline-none will-change-transform",
            isEntering &&
              "animate-[fd-popover-in_150ms_cubic-bezier(0.16,1,0.3,1)_both]",
            isExiting && "animate-[fd-popover-out_110ms_ease-in_both]",
          )
        }
      >
        <ListBox className="max-h-64 overflow-y-auto outline-none">
          {options.map((opt) => {
            const key = opt.value === "" ? EMPTY_SENTINEL : opt.value;
            return (
              <ListBoxItem
                key={key}
                id={key}
                textValue={
                  opt.textValue ??
                  (typeof opt.label === "string" ? opt.label : opt.value)
                }
                isDisabled={opt.disabled}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm text-popover-foreground outline-none transition-colors data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[focused]:bg-sidebar-accent data-[focused]:text-sidebar-accent-foreground data-[selected]:font-medium"
              >
                {({ isSelected }) => (
                  <>
                    <span className="flex min-w-0 items-center gap-2 leading-snug">
                      {opt.leading}
                      {opt.label}
                    </span>
                    {isSelected && (
                      <Check className="size-4 shrink-0 text-fg-brand-primary" />
                    )}
                  </>
                )}
              </ListBoxItem>
            );
          })}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}

/** A bare on/off switch (Untitled UI toggle), labelled by its caller. */
export function Switch({
  checked,
  onCheckedChange,
  disabled,
  className,
  id,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
}) {
  return (
    <AriaSwitch
      id={id}
      isSelected={checked}
      onChange={onCheckedChange}
      isDisabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        "group inline-flex cursor-pointer outline-none data-[disabled]:cursor-not-allowed",
        className,
      )}
    >
      {({ isSelected, isDisabled, isFocusVisible, isHovered }) => (
        <ToggleBase
          size="sm"
          isSelected={isSelected}
          isDisabled={isDisabled}
          isFocusVisible={isFocusVisible}
          isHovered={isHovered}
        />
      )}
    </AriaSwitch>
  );
}

/** FleetDeck's labelled switch: label and description beside the toggle. */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <AriaSwitch
      isSelected={checked}
      onChange={onChange}
      isDisabled={disabled}
      className="group flex cursor-pointer items-start justify-between gap-3 outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"
    >
      {({ isSelected, isDisabled, isFocusVisible, isHovered }) => (
        <>
          {(label || description) && (
            <div className="min-w-0">
              {label && (
                <div className="text-sm font-medium text-foreground">
                  {label}
                </div>
              )}
              {description && (
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {description}
                </div>
              )}
            </div>
          )}
          <ToggleBase
            size="sm"
            isSelected={isSelected}
            isDisabled={isDisabled}
            isFocusVisible={isFocusVisible}
            isHovered={isHovered}
            className="mt-0.5"
          />
        </>
      )}
    </AriaSwitch>
  );
}

/**
 * Untitled UI checkbox with object0's `checked` / `onCheckedChange` API.
 * Pass `label` to draw the text inside the same clickable label.
 */
export function Checkbox({
  checked,
  indeterminate,
  onCheckedChange,
  disabled,
  id,
  label,
  className,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  label?: ReactNode;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <AriaCheckbox
      id={id}
      // react-aria stops the press from bubbling; the Base UI checkbox let
      // row click and key handlers see it, so keep that.
      onPressStart={continuePropagation}
      onPressEnd={continuePropagation}
      onPressUp={continuePropagation}
      onPress={continuePropagation}
      isSelected={checked}
      isIndeterminate={indeterminate}
      onChange={onCheckedChange}
      isDisabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        "group inline-flex cursor-pointer items-center gap-2 outline-none data-[disabled]:cursor-not-allowed",
        className,
      )}
    >
      {({ isSelected, isIndeterminate, isDisabled, isFocusVisible }) => (
        <>
          <CheckboxBase
            isSelected={isSelected}
            isIndeterminate={isIndeterminate}
            isDisabled={isDisabled}
            isFocusVisible={isFocusVisible}
          />
          {label && <span className="text-sm text-secondary">{label}</span>}
        </>
      )}
    </AriaCheckbox>
  );
}
