"use client";

import { useState, type ComponentType } from "react";
import {
  Award,
  Briefcase,
  Check,
  ChevronDown,
  Clapperboard,
  Compass,
  Folder,
  Globe,
  Heart,
  Image,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogIn,
  Palette,
  PanelTop,
  PenTool,
  Smartphone,
  Sparkles,
  Star,
  Target,
  Upload,
  type LucideProps,
} from "lucide-react";
import {
  CANONICAL_NAV_COLLECTIONS,
  SOURCE_TYPES,
  type NavView,
  type SourceType,
} from "@/lib/storage/types";
import { cn } from "@/lib/utils";
import { useBreakpoint } from "./hooks";
import { useLibrary } from "./library-provider";
import { useClickOutside } from "./ui";

export interface NavCounts {
  collections: Record<string, number>;
  favorites?: number;
  all?: number;
}

type Icon = ComponentType<LucideProps>;

const CATEGORY_ICONS: Record<string, Icon> = {
  "Mobile Apps": Smartphone,
  "Web & Landing Pages": PanelTop,
  Dashboards: LayoutDashboard,
  "Mobile Onboarding": Sparkles,
  "Web Sign-Up": LogIn,
  "Mobile Navigation": Compass,
  Portfolios: Briefcase,
  "Cool stuff": Star,
  Motion: Clapperboard,
};

const SOURCE_ICONS: Record<string, Icon> = {
  "": Layers,
  Dribbble: Target,
  Behance: Palette,
  Figma: PenTool,
  Mobbin: Smartphone,
  Refero: Smartphone,
  "Page Flows": Smartphone,
  Screenlane: Smartphone,
  "UI Sources": Smartphone,
  Nicelydone: LayoutDashboard,
  "Land-book": PanelTop,
  "Lapa Ninja": PanelTop,
  "One Page Love": PanelTop,
  "SaaS Landing Page": PanelTop,
  Siteinspire: PanelTop,
  "Minimal Gallery": PanelTop,
  Httpster: PanelTop,
  "Collect UI": Target,
  Cosmos: Image,
  Savee: Image,
  Awwwards: Award,
  Pinterest: Image,
  Website: Globe,
  Upload: Upload,
};

function SourceGlyph({
  type,
  className,
}: {
  type: string;
  className?: string;
}) {
  if (type === "X") {
    return (
      <span
        aria-hidden
        className={cn(
          "grid h-3.5 w-3.5 place-items-center text-[11px] font-semibold",
          className,
        )}
      >
        𝕏
      </span>
    );
  }
  const Glyph = SOURCE_ICONS[type] ?? Layers;
  return <Glyph size={14} strokeWidth={1.75} className={className} />;
}

interface LibraryNavProps {
  view: NavView;
  onViewChange: (view: NavView) => void;
  counts?: NavCounts;
  source?: SourceType | "";
  onSourceChange?: (source: SourceType | "") => void;
}

function Chip({
  active,
  icon: Icon,
  count,
  children,
  onClick,
}: {
  active: boolean;
  icon: Icon;
  count?: number;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      data-nav-label={typeof children === "string" ? children : undefined}
      onClick={onClick}
      className={cn(
        "relative z-10 inline-flex h-10 shrink-0 items-center gap-1.5 border-b px-2.5 text-[13px] whitespace-nowrap transition-colors",
        active
          ? "border-[var(--text)] font-medium !text-[var(--text)]"
          : "border-transparent !text-[var(--muted)] hover:!text-[var(--text)]",
      )}
    >
      <Icon
        size={14}
        strokeWidth={1.75}
        className={active ? "!text-[var(--text)]" : "!text-[var(--muted)]"}
      />
      <span>{children}</span>
      {count !== undefined && (
        <span
          className={cn(
            "ml-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--preview)] px-1.5 text-[10px] font-medium tabular-nums",
            active ? "!text-[var(--text)]" : "!text-[var(--muted)]",
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}

export function SourceMenu({
  source,
  onChange,
  chip = false,
  iconOnly = false,
}: {
  source: SourceType | "";
  onChange: (source: SourceType | "") => void;
  /** Rounded dropdown chip for the floating bar. */
  chip?: boolean;
  /** Chip shows just the glyph (phones). */
  iconOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  const label = source || "All sources";

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        aria-label="Source"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          chip
            ? "inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--hover)] px-3 text-[13px] font-medium whitespace-nowrap !text-[var(--text)] transition-colors hover:bg-[var(--chip-track)]"
            : "inline-flex h-10 items-center gap-1.5 px-2.5 text-[13px] whitespace-nowrap transition-colors",
          !chip &&
            (source
              ? "font-medium !text-[var(--text)]"
              : "!text-[var(--muted)] hover:!text-[var(--text)]"),
          chip && iconOnly && "px-2.5",
        )}
      >
        <SourceGlyph type={source} />
        {!iconOnly && label}
        <ChevronDown size={12} strokeWidth={1.75} className="opacity-70" />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Source"
          className={
            chip
              ? cn("absolute top-full left-0 z-40 mt-2 max-h-[min(70dvh,28rem)] min-w-[13rem] overflow-y-auto overscroll-contain rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5 shadow-lg", iconOnly && "right-0 left-auto")
              : "absolute top-full left-0 z-30 mt-1 max-h-[min(70vh,28rem)] min-w-[11rem] overflow-y-auto overscroll-contain rounded-md border border-[var(--border)] bg-[var(--surface)] py-1 shadow-sm"
          }
        >
          {["", ...SOURCE_TYPES].map((type) => {
            const value = type as SourceType | "";
            const selected = source === value;
            return (
              <button
                key={value || "all"}
                type="button"
                role="option"
                aria-selected={selected}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px]",
                  selected
                    ? "bg-[var(--hover)] text-[var(--text)]"
                    : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]",
                )}
                onClick={() => {
                  onChange(value);
                  setOpen(false);
                }}
              >
                <SourceGlyph type={value} />
                <span className="flex-1">{value || "All sources"}</span>
                {selected && <Check size={12} strokeWidth={2} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CategoryMenu({
  view,
  onViewChange,
  counts,
  chip = false,
}: {
  view: NavView;
  onViewChange: (view: NavView) => void;
  counts?: NavCounts;
  /** Rounded dropdown chip for the floating bar. */
  chip?: boolean;
}) {
  const { collections } = useLibrary();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  const items = CANONICAL_NAV_COLLECTIONS.flatMap((name) => {
    const collection = collections.find((row) => row.name === name);
    return collection ? [collection] : [];
  });
  const active =
    view.type === "all"
      ? { name: "All references", count: counts?.all ?? 0, icon: LayoutGrid }
      : view.type === "favorites"
      ? { name: "Favorites", count: counts?.favorites ?? 0, icon: Heart }
      : view.type === "collection"
        ? (() => {
            const collection = items.find((row) => row.id === view.id);
            return collection
              ? {
                  name: collection.name,
                  count: counts?.collections[collection.id] ?? 0,
                  icon: CATEGORY_ICONS[collection.name] ?? Folder,
                }
              : undefined;
          })()
        : undefined;
  const ActiveIcon = active?.icon ?? Folder;
  const label = active?.name ?? "Category";

  return (
    <div className={cn("relative min-w-0", chip ? "shrink" : "flex-1")} ref={ref}>
      <button
        type="button"
        aria-label="Category"
        aria-haspopup="listbox"
        aria-expanded={open}
        data-nav-label={active?.name}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          chip
            ? cn("inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--hover)] px-3 text-[13px] font-medium whitespace-nowrap !text-[var(--text)] transition-colors hover:bg-[var(--chip-track)]", "max-w-full min-w-0")
            : "inline-flex h-10 w-full min-w-0 items-center gap-1.5 px-2.5 text-[13px] font-medium !text-[var(--text)]",
        )}
      >
        <ActiveIcon size={14} strokeWidth={1.75} className="shrink-0" />
        <span className="min-w-0 truncate">{label}</span>
        {active && (
          <span className="ml-0.5 inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--surface)] px-1.5 text-[10px] font-medium tabular-nums !text-[var(--text)]">
            {active.count}
          </span>
        )}
        <ChevronDown
          size={12}
          strokeWidth={1.75}
          className={cn("shrink-0 opacity-70", !chip && "ml-auto")}
        />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Category"
          className={
            chip
              ? "absolute top-full left-0 z-40 mt-2 max-h-[min(70dvh,28rem)] min-w-[13rem] overflow-y-auto overscroll-contain rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5 shadow-lg"
              : "absolute top-full left-0 z-30 mt-1 max-h-[70dvh] min-w-[12rem] w-full overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--surface)] py-1 shadow-sm"
          }
        >
          <button
            type="button"
            role="option"
            aria-selected={view.type === "all"}
            data-nav-label="All references"
            className={cn(
              "flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px]",
              view.type === "all"
                ? "bg-[var(--hover)] text-[var(--text)]"
                : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]",
            )}
            onClick={() => {
              onViewChange({ type: "all" });
              setOpen(false);
            }}
          >
            <LayoutGrid size={14} strokeWidth={1.75} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate">All references</span>
            <span className="tabular-nums text-[11px] opacity-70">{counts?.all ?? 0}</span>
            {view.type === "all" && <Check size={12} strokeWidth={2} />}
          </button>
          <div className="my-1 h-px bg-[var(--border)]" />
          {items.map((collection) => {
            const selected = view.type === "collection" && view.id === collection.id;
            const Icon = CATEGORY_ICONS[collection.name] ?? Folder;
            return (
              <button
                key={collection.id}
                type="button"
                role="option"
                aria-selected={selected}
                data-nav-label={collection.name}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px]",
                  selected
                    ? "bg-[var(--hover)] text-[var(--text)]"
                    : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]",
                )}
                onClick={() => {
                  onViewChange({ type: "collection", id: collection.id });
                  setOpen(false);
                }}
              >
                <Icon size={14} strokeWidth={1.75} className="shrink-0" />
                <span className="min-w-0 flex-1 truncate">{collection.name}</span>
                <span className="tabular-nums text-[11px] opacity-70">
                  {counts?.collections[collection.id] ?? 0}
                </span>
                {selected && <Check size={12} strokeWidth={2} />}
              </button>
            );
          })}
          <button
            type="button"
            role="option"
            aria-selected={view.type === "favorites"}
            data-nav-label="Favorites"
            className={cn(
              "flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px]",
              view.type === "favorites"
                ? "bg-[var(--hover)] text-[var(--text)]"
                : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]",
            )}
            onClick={() => {
              onViewChange({ type: "favorites" });
              setOpen(false);
            }}
          >
            <Heart size={14} strokeWidth={1.75} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate">Favorites</span>
            <span className="tabular-nums text-[11px] opacity-70">
              {counts?.favorites ?? 0}
            </span>
            {view.type === "favorites" && <Check size={12} strokeWidth={2} />}
          </button>
        </div>
      )}
    </div>
  );
}

export function LibraryNav({
  view,
  onViewChange,
  counts,
  source = "",
  onSourceChange,
}: LibraryNavProps) {
  const { collections } = useLibrary();
  const mobile = useBreakpoint() === "mobile";

  return (
    <nav
      aria-label="Library categories"
      className="relative px-2 md:px-4"
    >
      <div className="flex min-w-0 max-w-full items-center gap-1">
        {mobile ? (
          <CategoryMenu
            view={view}
            onViewChange={onViewChange}
            counts={counts}
          />
        ) : (
          <div className="no-scrollbar min-w-0 flex-1 overflow-x-auto">
            <div className="flex w-max items-center gap-0.5">
              {CANONICAL_NAV_COLLECTIONS.map((name) => {
                const collection = collections.find((row) => row.name === name);
                if (!collection) return null;
                return (
                  <Chip
                    key={collection.id}
                    active={view.type === "collection" && view.id === collection.id}
                    icon={CATEGORY_ICONS[collection.name] ?? Folder}
                    count={counts?.collections[collection.id] ?? 0}
                    onClick={() =>
                      onViewChange({ type: "collection", id: collection.id })
                    }
                  >
                    {collection.name}
                  </Chip>
                );
              })}
              <Chip
                active={view.type === "favorites"}
                icon={Heart}
                count={counts?.favorites ?? 0}
                onClick={() => onViewChange({ type: "favorites" })}
              >
                Favorites
              </Chip>
            </div>
          </div>
        )}
        {onSourceChange && (
          <>
            <div className="mx-1 h-4 w-px shrink-0 bg-[var(--border)]" />
            <SourceMenu source={source} onChange={onSourceChange} />
          </>
        )}
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[var(--border)]"
      />
    </nav>
  );
}

export function viewLabel(
  view: NavView,
  collections: { id: string; name: string }[],
) {
  if (view.type === "all") return "All references";
  if (view.type === "favorites") return "Favorites";
  if (view.type === "source") return view.source;
  return collections.find((collection) => collection.id === view.id)?.name ?? "Collection";
}
