import type { ProfileInfo } from "@shared/profile.types";
import { PROVIDER_LABELS } from "@shared/profile.types";
import {
  ContextMenuOverlay,
  useContextMenu,
} from "@/components/base/dropdown/context-menu";
import { Dropdown } from "@/components/base/dropdown/dropdown";
import {
  IconAws,
  IconCloud,
  IconDigitalOcean,
  IconFire,
  IconGear,
  IconGoogle,
  IconPenToSquare,
  IconServer,
  IconTrashCan,
} from "@/lib/icons";

interface ProfileListProps {
  profiles: ProfileInfo[];
  activeId: string | null;
  onSelect: (profile: ProfileInfo) => void;
  onEdit: (profile: ProfileInfo) => void;
  onDelete: (profile: ProfileInfo) => void;
}

export function ProfileList({
  profiles,
  activeId,
  onSelect,
  onEdit,
  onDelete,
}: ProfileListProps) {
  const menu = useContextMenu<ProfileInfo>();

  if (profiles.length === 0) {
    return (
      <div className="px-3 py-4 text-center text-muted-foreground/60 text-xs">
        No profiles yet. Click + to add one.
      </div>
    );
  }

  return (
    <>
      <ul className="w-full px-0">
        {profiles.map((p) => (
          <li
            key={p.id}
            className="select-none w-full"
            {...menu.getTriggerProps(p)}
          >
            <button
              type="button"
              title={p.name}
              className={`group/profile flex w-full items-center gap-2 rounded-none px-3 py-1.5 text-sm transition-colors duration-150 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2 ${
                p.id === activeId
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground"
              }`}
              onClick={() => onSelect(p)}
            >
              <span className="text-base shrink-0">
                <ProviderIcon provider={p.provider} />
              </span>
              <div className="flex min-w-0 flex-col items-start group-data-[collapsible=icon]:hidden">
                <span className="w-full truncate font-medium text-sm">
                  {p.name}
                </span>
                {/* Outlined, no fill: its text sits on the row (or the
                    selected fill) and inherits the row's colour, held to AA
                    in every theme (contrastInventory o0-* rows). */}
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[9px] leading-tight ring-1 ring-current/30 ring-inset ${
                    p.id === activeId
                      ? ""
                      : "opacity-85 group-hover/profile:opacity-100"
                  }`}
                >
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
                  {PROVIDER_LABELS[p.provider]}
                </span>
              </div>
            </button>
          </li>
        ))}
      </ul>
      <ContextMenuOverlay
        isOpen={menu.isOpen}
        onOpenChange={menu.setOpen}
        point={menu.point}
        anchorRef={menu.anchorRef}
        ariaLabel="Profile actions"
        className="w-40"
        onAction={(key) => {
          const profile = menu.data;
          if (!profile) return;
          if (key === "edit") onEdit(profile);
          else if (key === "delete") onDelete(profile);
        }}
      >
        <Dropdown.Item id="edit" icon={IconPenToSquare}>
          Edit
        </Dropdown.Item>
        <Dropdown.Separator />
        <Dropdown.Item id="delete" icon={IconTrashCan} destructive>
          Delete
        </Dropdown.Item>
      </ContextMenuOverlay>
    </>
  );
}

/**
 * The provider's icon, in the row's own colour: the shape tells providers
 * apart, and the colour follows the theme (and the selected fill).
 */
function ProviderIcon({ provider }: { provider: ProfileInfo["provider"] }) {
  switch (provider) {
    case "aws":
      return <IconAws className="size-4" />;
    case "r2":
      return <IconCloud className="size-4" />;
    case "spaces":
      return <IconDigitalOcean className="size-4" />;
    case "minio":
      return <IconServer className="size-4" />;
    case "gcs":
      return <IconGoogle className="size-4" />;
    case "backblaze":
      return <IconFire className="size-4" />;
    case "custom":
      return <IconGear className="size-4" />;
    default:
      return <IconCloud className="size-4" />;
  }
}
