"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Grid2x2,
  Heart,
  Maximize,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { exclusiveCollectionNames } from "@/lib/classify/category";
import {
  EMPTY_FILTERS,
  type ActiveFilters,
  type NavView,
  type Reference,
  type SourceType,
} from "@/lib/storage/types";
import { cn, isCanonicalNavCollection, titleDetail } from "@/lib/utils";
import { EditorDialog, type EditorState } from "./editor-dialog";
import { DetailView, collectionNamesOf } from "./detail-view";
import { CanvasView, ToolButton, type CanvasApi } from "./canvas-view";
import { useBreakpoint } from "./hooks";
import { CategoryMenu, SourceMenu } from "./library-nav";
import { useLibrary } from "./library-provider";
import { Modal, Sheet } from "./sheet";
import { IconButton, inputClass } from "./ui";

function matches(
  reference: Reference,
  view: NavView,
  search: string,
  filters: ActiveFilters,
  collectionNames: string[],
  viewCollectionName?: string,
) {
  if (view.type === "favorites") {
    if (!reference.favorite) return false;
  } else if (view.type === "collection") {
    const visibleNames = exclusiveCollectionNames(collectionNames);
    if (viewCollectionName) {
      if (!visibleNames.includes(viewCollectionName)) return false;
    } else if (!reference.collectionIds.includes(view.id)) {
      return false;
    }
  }
  if (view.type === "source" && reference.source !== view.source) return false;
  if (filters.sources.length && !filters.sources.includes(reference.source)) {
    return false;
  }
  if (
    filters.collectionIds.length &&
    !filters.collectionIds.some((id) => reference.collectionIds.includes(id))
  ) {
    return false;
  }
  if (
    filters.tags.length &&
    !filters.tags.some((tag) => reference.tags.includes(tag))
  ) {
    return false;
  }
  const q = search.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    reference.title,
    reference.notes,
    reference.tags.join(" "),
    collectionNames.join(" "),
    reference.source,
    reference.url,
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

export function AppShell() {
  const { references, collections, updateReference, deleteReference } =
    useLibrary();
  const breakpoint = useBreakpoint();
  const mobile = breakpoint === "mobile";
  const compact = breakpoint !== "desktop";

  const [view, setView] = useState<NavView | null>(null);
  const activeView = useMemo<NavView>(() => view ?? { type: "all" }, [view]);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [filters, setFilters] = useState<ActiveFilters>(EMPTY_FILTERS);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const canvas = useRef<CanvasApi>(null);
  const [zoom, setZoom] = useState(0.75);
  const [dots, setDots] = useState(true);

  const visible = useMemo(() => {
    const viewCollectionName =
      activeView.type === "collection"
        ? collections.find((collection) => collection.id === activeView.id)?.name
        : undefined;
    return references.filter((reference) =>
      matches(
        reference,
        activeView,
        search,
        filters,
        collectionNamesOf(collections, reference.collectionIds),
        viewCollectionName,
      ),
    );
  }, [references, activeView, search, filters, collections]);

  // Counts ignore the active view but respect search and filters, so each
  // navigation chip agrees with the references it will render.
  const counts = useMemo(() => {
    const collectionCounts: Record<string, number> = {};
    let favorites = 0;
    let all = 0;
    for (const reference of references) {
      const names = exclusiveCollectionNames(
        collectionNamesOf(collections, reference.collectionIds),
      );
      if (!matches(reference, { type: "all" }, search, filters, names)) continue;
      all += 1;
      if (reference.favorite) favorites += 1;
      for (const name of names) {
        if (!isCanonicalNavCollection(name)) continue;
        const id = collections.find((collection) => collection.name === name)?.id;
        if (!id) continue;
        collectionCounts[id] = (collectionCounts[id] ?? 0) + 1;
      }
    }
    return { collections: collectionCounts, favorites, all };
  }, [references, collections, search, filters]);

  const selected = references.find((r) => r.id === selectedId) ?? null;

  const openDetail = useCallback(
    (id: string) => {
      setSelectedId(id);
      if (mobile) {
        window.history.pushState({ detail: id }, "");
      }
    },
    [mobile],
  );

  const closeDetail = useCallback(() => {
    setSelectedId(null);
    if (mobile && window.history.state?.detail) {
      window.history.back();
    }
  }, [mobile]);

  const toggleFavorite = useCallback(
    (id: string) => {
      const reference = references.find((item) => item.id === id);
      if (!reference) return;
      void updateReference(id, { favorite: !reference.favorite });
    },
    [references, updateReference],
  );

  useEffect(() => {
    const onPop = () => setSelectedId(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const filterActive =
    filters.sources.length + filters.collectionIds.length + filters.tags.length > 0;

  // The empty state has to say which of search, filters or an empty tab is
  // responsible, otherwise a correctly empty collection looks like a bug.
  const empty = useMemo(() => {
    const trimmed = search.trim();
    if (trimmed) {
      return {
        title: `No matches for “${trimmed}”`,
        hint: filterActive
          ? "Try different words, or clear the active filters."
          : "Try a different app name, collection or tag.",
      };
    }
    if (filterActive) {
      return {
        title: "No references match these filters",
        hint: "Clear a filter to widen the results.",
      };
    }
    if (activeView.type === "favorites") {
      return {
        title: "No favorites yet",
        hint: "Tap the heart on a reference to keep it here.",
      };
    }
    if (activeView.type === "collection") {
      const name =
        collections.find((collection) => collection.id === activeView.id)?.name ??
        "this collection";
      return {
        title: `Nothing in ${name} yet`,
        hint: "Add a reference to this collection, or move an existing one into it.",
      };
    }
    return {
      title: "Your library is empty",
      hint: "Paste a link or upload a screenshot to start collecting references.",
    };
  }, [search, filterActive, activeView, collections]);

  const zoomControls = (
    <div className="flex shrink-0 items-center gap-0.5" aria-label="Canvas zoom">
      {!compact && (
        <>
          <ToolButton
            label={dots ? "Hide grid" : "Show grid"}
            pressed={dots}
            onClick={() => canvas.current?.toggleDots()}
          >
            <Grid2x2 size={15} strokeWidth={1.75} />
          </ToolButton>
          <span className="mx-0.5 h-5 w-px bg-[var(--border)]" />
        </>
      )}
      <ToolButton label="Zoom out" onClick={() => canvas.current?.zoomOut()}>
        <Minus size={15} strokeWidth={1.75} />
      </ToolButton>
      <button
        type="button"
        aria-label="Reset zoom to 100%"
        title="Reset zoom to 100%"
        data-testid="zoom-level"
        onClick={() => canvas.current?.resetZoom()}
        className="h-8 min-w-11 rounded-md px-1 text-[12px] tabular-nums text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]"
      >
        {Math.round(zoom * 100)}%
      </button>
      <ToolButton label="Zoom in" onClick={() => canvas.current?.zoomIn()}>
        <Plus size={15} strokeWidth={1.75} />
      </ToolButton>
      {!compact && (
        <ToolButton label="Fit all" onClick={() => canvas.current?.fit()}>
          <Maximize size={15} strokeWidth={1.75} />
        </ToolButton>
      )}
    </div>
  );

  return (
    <div className="relative flex h-dvh min-h-0 min-w-0 flex-col overflow-hidden bg-[var(--bg)]">
        <div
          data-testid="floating-bar"
          className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center px-3 pt-[max(12px,env(safe-area-inset-top))]"
        >
          <div className="pointer-events-auto flex h-12 w-full max-w-[min(100%,58rem)] min-w-0 items-center gap-1 rounded-2xl bg-[var(--surface)]/92 p-1.5 shadow-[0_8px_30px_-10px_rgb(0_0_0/0.25)] ring-1 ring-black/6 backdrop-blur-md md:w-auto">
            {mobile && searchOpen ? (
              <>
                <IconButton label="Close search" onClick={() => setSearchOpen(false)}>
                  <ArrowLeft size={16} strokeWidth={1.75} />
                </IconButton>
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search references…"
                  className={cn(inputClass, "h-9 min-w-0 flex-1 border-transparent bg-transparent")}
                />
                {search && (
                  <IconButton label="Clear" onClick={() => setSearch("")}>
                    <X size={16} />
                  </IconButton>
                )}
              </>
            ) : (
              <>
                <CategoryMenu
                  chip
                  view={activeView}
                  onViewChange={setView}
                  counts={counts}
                />
                <SourceMenu
                  chip
                  iconOnly={mobile}
                  source={filters.sources[0] ?? ""}
                  onChange={(source: SourceType | "") =>
                    setFilters({
                      sources: source ? [source] : [],
                      collectionIds: [],
                      tags: [],
                    })
                  }
                />
                {mobile ? (
                  <>
                    <span className="min-w-0 flex-1" />
                    <IconButton label="Search" onClick={() => setSearchOpen(true)}>
                      <Search size={16} strokeWidth={1.75} />
                    </IconButton>
                  </>
                ) : (
                  <>
                    <span className="mx-1 h-5 w-px shrink-0 bg-[var(--border)]" />
                    <div className="relative w-40 min-w-0 shrink lg:w-64">
                      <Search
                        size={14}
                        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--muted-2)]"
                      />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search references…"
                        className={cn(
                          inputClass,
                          "h-9 rounded-full border-transparent bg-[var(--hover)] pl-8 focus:bg-[var(--surface)]",
                        )}
                      />
                    </div>
                    <span className="mx-1 h-5 w-px shrink-0 bg-[var(--border)]" />
                    {zoomControls}
                    <span className="mx-1 h-5 w-px shrink-0 bg-[var(--border)]" />
                  </>
                )}
                <button
                  type="button"
                  aria-label="Add reference"
                  onClick={() => setEditor({ mode: "link" })}
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[var(--text)] px-3 text-[13px] font-medium !text-white hover:opacity-90"
                >
                  <Plus size={15} strokeWidth={2} />
                  {!mobile && "Add"}
                </button>
              </>
            )}
          </div>
        </div>

        {mobile && (
          <div className="absolute right-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 rounded-2xl bg-[var(--surface)]/92 p-1 shadow-[0_8px_30px_-10px_rgb(0_0_0/0.25)] ring-1 ring-black/6 backdrop-blur-md">
            {zoomControls}
          </div>
        )}

        <div className="flex min-h-0 flex-1">
          <div
            className="min-w-0 flex-1"
            onDragOver={(e) => {
              if ([...e.dataTransfer.types].includes("Files")) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const file = [...e.dataTransfer.files].find((f) =>
                f.type.startsWith("image/"),
              );
              if (file) setEditor({ mode: "upload", file });
            }}
          >
            <CanvasView
              ref={canvas}
              references={visible}
              layoutKey={`${JSON.stringify(activeView)}|${search.trim()}|${JSON.stringify(filters)}`}
              emptyTitle={empty.title}
              emptyHint={empty.hint}
              onOpen={openDetail}
              subtitleOf={(reference) =>
                [
                  titleDetail(reference.title),
                  exclusiveCollectionNames(
                    collectionNamesOf(collections, reference.collectionIds),
                  )[0],
                  reference.source,
                ]
                  .filter(Boolean)
                  .join(" · ")
              }
              onZoomChange={setZoom}
              onDotsChange={setDots}
            />
          </div>

        </div>

      {!mobile && selected && (
        <Modal
          open
          onClose={closeDetail}
          title={selected.title || "Reference"}
          size="large"
          actions={
            <>
              <IconButton
                label={selected.favorite ? "Unfavorite" : "Favorite"}
                onClick={() => toggleFavorite(selected.id)}
              >
                <Heart
                  size={16}
                  strokeWidth={1.75}
                  fill={selected.favorite ? "currentColor" : "none"}
                />
              </IconButton>
              <IconButton
                label="Edit"
                onClick={() => setEditor({ mode: "edit", id: selected.id })}
              >
                <Pencil size={16} strokeWidth={1.75} />
              </IconButton>
              <IconButton
                label="Delete"
                onClick={() => {
                  void deleteReference(selected.id);
                  setSelectedId(null);
                }}
              >
                <Trash2 size={16} strokeWidth={1.75} />
              </IconButton>
            </>
          }
        >
          <DetailView
            reference={selected}
            collectionNames={collectionNamesOf(collections, selected.collectionIds)}
            variant="modal"
            onClose={closeDetail}
            onFavorite={() => toggleFavorite(selected.id)}
            onEdit={() => setEditor({ mode: "edit", id: selected.id })}
            onDelete={() => {
              void deleteReference(selected.id);
              setSelectedId(null);
            }}
            onNotes={(notes) => void updateReference(selected.id, { notes })}
          />
        </Modal>
      )}

      {mobile && selected && (
        <Sheet
          open
          onClose={closeDetail}
          side="bottom"
          swipeToDismiss
          className="h-[94dvh]"
        >
          <DetailView
            reference={selected}
            collectionNames={collectionNamesOf(collections, selected.collectionIds)}
            variant="sheet"
            onClose={closeDetail}
            onFavorite={() => toggleFavorite(selected.id)}
            onEdit={() => setEditor({ mode: "edit", id: selected.id })}
            onDelete={() => {
              void deleteReference(selected.id);
              closeDetail();
            }}
            onNotes={(notes) => void updateReference(selected.id, { notes })}
          />
        </Sheet>
      )}

      <EditorDialog
        state={editor}
        defaultCollectionIds={
          activeView.type === "collection" ? [activeView.id] : []
        }
        onClose={() => setEditor(null)}
        onSaved={() => undefined}
        onOpenExisting={openDetail}
      />
    </div>
  );
}
