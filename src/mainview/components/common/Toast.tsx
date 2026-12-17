import { toast as sonnerToast, Toaster } from "sonner";
import { useResolvedTheme } from "@/stores";

export { sonnerToast as toast };

/**
 * Sonner-powered Toast root component.
 * Mount once at the app root (e.g. in App.tsx).
 */
export function Toast() {
  const sonnerTheme = useResolvedTheme();

  return (
    // A react-aria modal makes the rest of the app inert; toasts raised from
    // inside one must stay closable and hover-pausable, as before.
    <div data-react-aria-top-layer>
      <Toaster
        theme={sonnerTheme}
        position="bottom-right"
        richColors
        closeButton
        toastOptions={{
          duration: 4000,
        }}
      />
    </div>
  );
}
