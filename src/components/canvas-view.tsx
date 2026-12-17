"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Reference } from "@/lib/storage/types";
import IMAGE_RATIOS from "@/lib/storage/image-ratios.json";
import { canvasSrc, cn, isMotionSrc, productName } from "@/lib/utils";

/**
 * Infinite canvas: every reference is laid out once on an unbounded, pannable
 * and zoomable board. Multi-screen references render as a card stack that can
 * be swiped (or clicked through with arrows) to shuffle frames to the back;
 * a tap opens the same detail modal the grid uses.
 */

interface CanvasViewProps {
  references: Reference[];
  emptyTitle: string;
  emptyHint: string;
  /** Changes whenever the filtered set changes, to re-centre the camera. */
  layoutKey: string;
  onOpen: (id: string) => void;
  /** Zoom controls live in the app's top bar and drive the camera through this. */
  ref?: Ref<CanvasApi>;
  onZoomChange?: (zoom: number) => void;
}

export interface CanvasApi {
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  fit: () => void;
}

interface Camera {
  x: number;
  y: number;
  z: number;
}

interface Placed {
  reference: Reference;
  x: number;
  y: number;
  w: number;
  h: number;
}

const COL_W = 300;
const GAP = 44;
const TITLE_H = 0;
const PORTRAIT_W = 220;
const MIN_Z = 0.15;
const MAX_Z = 2.5;
const DOT = 24;
const SWIPE_PX = 56;
const TAP_PX = 6;
const STACK_DEPTH = 3;
/** Full-size screenshots above this zoom at the latest (sooner on retina). */
const FULL_RES_Z = 2;
/** Below this zoom the cards behind the top one are too small to see. */
const LAYERS_Z = 0.3;
/** Below this zoom a 240px copy is plenty. */
const SMALL_Z = 0.45;

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const KNOWN_RATIOS = IMAGE_RATIOS as Record<string, number>;

/** Width / height of a screenshot, from the build-time list when we have it. */
function knownRatio(src: string | undefined, measured: Record<string, number>) {
  if (!src) return undefined;
  const key = BASE_PATH && src.startsWith(BASE_PATH + "/") ? src.slice(BASE_PATH.length) : src;
  return KNOWN_RATIOS[key] ?? measured[src];
}

/** Each card takes its top screenshot's real shape, so nothing is cropped. */
function cardSize(reference: Reference, measured: Record<string, number>) {
  const src = reference.screens[0]?.src ?? reference.thumbnailUrl ?? undefined;
  const fallback = reference.aspect === "portrait" ? 9 / 19.5 : 4 / 3;
  const ratio = Math.min(2.4, Math.max(0.42, knownRatio(src, measured) ?? fallback));
  const w = ratio < 1 ? PORTRAIT_W : COL_W;
  return { w, h: Math.round(w / ratio) };
}

/** Masonry into roughly square-ish columns, centred on the world origin. */
function layout(references: Reference[], measured: Record<string, number>) {
  const n = references.length;
  const cols = Math.max(2, Math.min(n, Math.round(Math.sqrt(n * 1.8))));
  const heights = new Array<number>(cols).fill(0);
  const placed: Placed[] = [];
  for (const reference of references) {
    const { w, h } = cardSize(reference, measured);
    let col = 0;
    for (let i = 1; i < cols; i += 1) if (heights[i] < heights[col]) col = i;
    const x = col * (COL_W + GAP) + (COL_W - w) / 2;
    const y = heights[col];
    placed.push({ reference, x, y, w, h: h + TITLE_H });
    heights[col] += h + TITLE_H + GAP;
  }
  const width = cols * (COL_W + GAP) - GAP;
  const height = Math.max(0, ...heights) - GAP;
  for (const item of placed) {
    item.x -= width / 2;
    item.y -= height / 2;
  }
  return { placed, width, height };
}

function clampZ(z: number) {
  return Math.min(MAX_Z, Math.max(MIN_Z, z));
}

type Gesture =
  | { kind: "idle" }
  | {
      kind: "pending" | "pan" | "swipe";
      pointerId: number;
      startX: number;
      startY: number;
      lastX: number;
      lastY: number;
      stackId: string | null;
      swipeable: boolean;
    }
  | { kind: "pinch"; distance: number; z: number; cx: number; cy: number };

export function CanvasView({
  references,
  emptyTitle,
  emptyHint,
  layoutKey,
  onOpen,
  ref,
  onZoomChange,
}: CanvasViewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, z: 0.7 });
  const [indices, setIndices] = useState<Record<string, number>>({});
  const [drag, setDrag] = useState<{ id: string; dx: number } | null>(null);
  const [panning, setPanning] = useState(false);
  const gesture = useRef<Gesture>({ kind: "idle" });
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  // Shapes of images missing from the build-time list (new uploads), learned
  // as they load.
  const [measured, setMeasured] = useState<Record<string, number>>({});
  const world = useMemo(() => layout(references, measured), [references, measured]);
  const onMeasure = useCallback((src: string, ratio: number) => {
    if (knownRatio(src, {}) !== undefined) return;
    setMeasured((current) =>
      current[src] && Math.abs(current[src] - ratio) < 0.01 ? current : { ...current, [src]: ratio },
    );
  }, []);
  const byId = useMemo(
    () => new Map(references.map((reference) => [reference.id, reference])),
    [references],
  );


  useLayoutEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Re-centre whenever the tab, search or filters produce a different set.
  const centred = useRef<string | null>(null);
  useEffect(() => {
    if (!size.w || centred.current === layoutKey) return;
    centred.current = layoutKey;
    const z = size.w < 640 ? 0.5 : 0.75;
     
    setCamera({ x: size.w / 2, y: size.h / 2 + 30, z });
  }, [layoutKey, size]);

  const zoomAt = useCallback((factor: number, sx: number, sy: number) => {
    setCamera((cam) => {
      const z = clampZ(cam.z * factor);
      const k = z / cam.z;
      return { z, x: sx - (sx - cam.x) * k, y: sy - (sy - cam.y) * k };
    });
  }, []);

  const fit = useCallback(() => {
    if (!size.w || !world.width) return;
    const z = clampZ(
      Math.min((size.w - 64) / world.width, (size.h - 64) / world.height),
    );
    setCamera({ x: size.w / 2, y: size.h / 2, z });
  }, [size, world]);

  // Wheel: two-finger scroll pans, pinch (ctrl+wheel) and ⌘/ctrl+scroll zoom.
  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = node.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) {
        zoomAt(Math.exp(-event.deltaY * 0.01), event.clientX - rect.left, event.clientY - rect.top);
      } else {
        const unit = event.deltaMode === 1 ? 16 : 1;
        setCamera((cam) => ({
          ...cam,
          x: cam.x - event.deltaX * unit,
          y: cam.y - event.deltaY * unit,
        }));
      }
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const step = useCallback(
    (id: string, delta: number) => {
      const count = byId.get(id)?.screens.length ?? 0;
      if (count < 2) return;
      setIndices((current) => ({
        ...current,
        [id]: (((current[id] ?? 0) + delta) % count + count) % count,
      }));
    },
    [byId],
  );

  const local = (event: { clientX: number; clientY: number }) => {
    const rect = viewportRef.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    viewportRef.current?.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const mid = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
      gesture.current = {
        kind: "pinch",
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        z: camera.z,
        cx: mid.x,
        cy: mid.y,
      };
      setDrag(null);
      return;
    }

    const stackId =
      target.closest<HTMLElement>("[data-stack]")?.dataset.stack ?? null;
    gesture.current = {
      kind: "pending",
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      stackId,
      swipeable: !!stackId && (byId.get(stackId)?.screens.length ?? 0) > 1,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const g = gesture.current;

    if (g.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const target = clampZ(g.z * (distance / g.distance));
      setCamera((cam) => {
        const k = target / cam.z;
        return { z: target, x: g.cx - (g.cx - cam.x) * k, y: g.cy - (g.cy - cam.y) * k };
      });
      return;
    }
    if (g.kind === "idle" || g.pointerId !== event.pointerId) return;

    const dx = event.clientX - g.startX;
    const dy = event.clientY - g.startY;
    if (g.kind === "pending") {
      if (Math.hypot(dx, dy) < TAP_PX) return;
      const horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
      g.kind = g.swipeable && horizontal ? "swipe" : "pan";
      if (g.kind === "pan") setPanning(true);
    }
    if (g.kind === "swipe" && g.stackId) {
      setDrag({ id: g.stackId, dx: dx / camera.z });
    } else if (g.kind === "pan") {
      const mx = event.clientX - g.lastX;
      const my = event.clientY - g.lastY;
      setCamera((cam) => ({ ...cam, x: cam.x + mx, y: cam.y + my }));
    }
    g.lastX = event.clientX;
    g.lastY = event.clientY;
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    const g = gesture.current;
    if (g.kind === "pinch") {
      if (pointers.current.size === 0) gesture.current = { kind: "idle" };
      return;
    }
    if (g.kind === "idle" || g.pointerId !== event.pointerId) return;
    if (g.kind === "pending" && g.stackId && event.type === "pointerup") {
      onOpen(g.stackId);
    } else if (g.kind === "swipe" && g.stackId) {
      const dx = (event.clientX - g.startX) / camera.z;
      if (Math.abs(dx) > SWIPE_PX) step(g.stackId, dx < 0 ? 1 : -1);
    }
    setDrag(null);
    setPanning(false);
    gesture.current = { kind: "idle" };
  };


  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => zoomAt(1.25, size.w / 2, size.h / 2),
      zoomOut: () => zoomAt(1 / 1.25, size.w / 2, size.h / 2),
      resetZoom: () =>
        setCamera((cam) => {
          const k = 1 / cam.z;
          return {
            z: 1,
            x: size.w / 2 - (size.w / 2 - cam.x) * k,
            y: size.h / 2 - (size.h / 2 - cam.y) * k,
          };
        }),
      fit,
    }),
    [zoomAt, size, fit],
  );

  useEffect(() => {
    onZoomChange?.(camera.z);
  }, [camera.z, onZoomChange]);


  // Only mount cards that intersect the viewport (plus a margin).
  const visible = useMemo(() => {
    if (!size.w) return [];
    const margin = 300 / camera.z;
    const left = -camera.x / camera.z - margin;
    const top = -camera.y / camera.z - margin;
    const right = (size.w - camera.x) / camera.z + margin;
    const bottom = (size.h - camera.y) / camera.z + margin;
    return world.placed.filter(
      (item) =>
        item.x + item.w > left &&
        item.x < right &&
        item.y + item.h > top &&
        item.y < bottom,
    );
  }, [world, camera, size]);

  // Keep dots at least ~18px apart on screen: zooming out doubles the world
  // spacing instead of packing dots into a grey texture, and they fade a bit.
  let dotSize = DOT * camera.z;
  while (dotSize < 18) dotSize *= 2;
  const dotAlpha = Math.round(Math.min(1, Math.max(0.45, camera.z)) * 100);
  const background: CSSProperties = {
    backgroundImage: `radial-gradient(circle, color-mix(in srgb, var(--border-strong) ${dotAlpha}%, transparent) 1px, transparent 1.3px)`,
    backgroundSize: `${dotSize}px ${dotSize}px`,
    backgroundPosition: `${camera.x}px ${camera.y}px`,
  };
  // Full size once a 640px copy would be upscaled on this screen
  // (about 107% zoom on retina, 213% on a 1x display), capped at FULL_RES_Z.
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const fullAt = Math.min(FULL_RES_Z, 640 / (COL_W * dpr));
  const res: Res = camera.z >= fullAt ? "full" : camera.z < SMALL_Z ? "sm" : "md";
  const showLayers = camera.z >= LAYERS_Z;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[var(--canvas)]">
      <div
        ref={viewportRef}
        data-testid="canvas"
        className={cn(
          "absolute inset-0 touch-none select-none",
          panning ? "cursor-grabbing" : "cursor-grab",
        )}
        style={background}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className="absolute top-0 left-0 origin-top-left will-change-transform"
          style={{
            transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.z})`,
          }}
        >
          {visible.map((item) => (
            <CardStack
              key={item.reference.id}
              item={item}
              index={indices[item.reference.id] ?? 0}
              dragDx={drag?.id === item.reference.id ? drag.dx : 0}
              dragging={drag?.id === item.reference.id}
              res={res}
              onMeasure={onMeasure}
              showLayers={showLayers}
              onStep={(delta) => step(item.reference.id, delta)}
            />
          ))}
        </div>
      </div>

      {references.length === 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="max-w-[320px] rounded-lg bg-[var(--surface)]/90 px-6 py-5 text-center shadow-sm ring-1 ring-[var(--border)]">
            <p className="text-[14px] font-medium tracking-tight">{emptyTitle}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--muted)]">
              {emptyHint}
            </p>
          </div>
        </div>
      )}

    </div>
  );
}

export function ToolButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]",
        pressed && "text-[var(--text)]",
      )}
    >
      {children}
    </button>
  );
}

type Res = "full" | "md" | "sm";
const RES_RANK: Record<Res, number> = { sm: 0, md: 1, full: 2 };

const LAYER_OFFSETS = [
  { x: 0, y: 0, r: 0, s: 1 },
  { x: 9, y: 8, r: 2.2, s: 0.975 },
  { x: -8, y: 15, r: -2.6, s: 0.95 },
];

function CardStack({
  item,
  index,
  dragDx,
  dragging,
  res,
  showLayers,
  onMeasure,
  onStep,
}: {
  item: Placed;
  res: Res;
  showLayers: boolean;
  onMeasure: (src: string, ratio: number) => void;
  index: number;
  dragDx: number;
  dragging: boolean;
  onStep: (delta: number) => void;
}) {
  const { reference, x, y, w } = item;
  // Never step down: an image already loaded at a larger size is kept when
  // zooming out instead of fetching a smaller copy again.
  const [best, setBest] = useState<Res>(res);
  if (RES_RANK[res] > RES_RANK[best]) setBest(res);
  const shown = RES_RANK[res] > RES_RANK[best] ? res : best;
  const screens = reference.screens.length
    ? reference.screens
    : reference.thumbnailUrl
      ? [{ src: reference.thumbnailUrl, label: "Reference" }]
      : [];
  const count = screens.length;
  const cardH = item.h - TITLE_H;
  const name = productName(reference.title || "Untitled");
  const current = count ? index % count : 0;

  // Layer 0 is the top card. Render only the few cards that can be seen, keyed
  // by screen so a flip animates the old top card into the back of the pile.
  const layers: { screenIndex: number; layer: number }[] = [];
  const depth = showLayers ? STACK_DEPTH : 1;
  for (let layer = 0; layer < Math.min(count, depth); layer += 1) {
    layers.push({ screenIndex: (current + layer) % count, layer });
  }
  if (showLayers && count > STACK_DEPTH) {
    layers.push({ screenIndex: (current - 1 + count) % count, layer: STACK_DEPTH });
  }

  return (
    <div
      className="group/stack absolute"
      style={{ left: x, top: y, width: w }}
      data-testid="canvas-card"
      data-title={name}
    >
      <div
        data-stack={reference.id}
        role="button"
        tabIndex={0}
        aria-label={`Open ${name}`}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") onStep(1);
          if (event.key === "ArrowLeft") onStep(-1);
        }}
        className="relative cursor-pointer outline-none"
        style={{ height: cardH }}
      >
        {count === 0 && (
          <div className="absolute inset-0 rounded-[10px] bg-[var(--preview)] ring-1 ring-[var(--border)]" />
        )}
        {[...layers].reverse().map(({ screenIndex, layer }) => {
          const offset = LAYER_OFFSETS[Math.min(layer, STACK_DEPTH - 1)];
          const top = layer === 0;
          const hidden = layer >= STACK_DEPTH;
          const tx = top ? dragDx : offset.x;
          const rot = top ? dragDx * 0.04 : offset.r;
          const screen = screens[screenIndex];
          return (
            <div
              key={screenIndex}
              className={cn(
                "absolute inset-0 overflow-hidden rounded-[10px] bg-[var(--surface)] ring-1 ring-black/8",
                top ? "shadow-[0_10px_30px_-12px_rgb(0_0_0/0.35)]" : "shadow-sm",
                !(top && dragging) &&
                  "transition-[transform,opacity] duration-300 ease-[cubic-bezier(.2,.8,.2,1)]",
              )}
              style={{
                zIndex: STACK_DEPTH + 1 - layer,
                opacity: hidden ? 0 : 1,
                transform: `translate(${tx}px, ${top ? 0 : offset.y}px) rotate(${rot}deg) scale(${offset.s})`,
              }}
            >
              {isMotionSrc(screen.src) ? (
                <video
                  src={screen.src}
                  muted
                  loop
                  playsInline
                  autoPlay={top}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={shown === "full" ? screen.src : canvasSrc(screen.src, shown)}
                  onLoad={(event) => {
                    const img = event.currentTarget;
                    if (top && img.naturalHeight) {
                      onMeasure(screen.src, img.naturalWidth / img.naturalHeight);
                    }
                  }}
                  onError={(event) => {
                    // No small copy (e.g. a new local file): use the original.
                    const img = event.currentTarget;
                    if (img.src !== new URL(screen.src, location.href).href) img.src = screen.src;
                  }}
                  alt={top ? `${name} — ${screen.label}` : ""}
                  draggable={false}
                  decoding="async"
                  className="h-full w-full object-cover object-top"
                />
              )}
            </div>
          );
        })}

        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous screen"
              onClick={() => onStep(-1)}
              className="absolute top-1/2 left-2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[var(--text)] shadow-sm ring-1 ring-black/8 hover:bg-[var(--hover)] [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/stack:opacity-100"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Next screen"
              onClick={() => onStep(1)}
              className="absolute top-1/2 right-2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[var(--text)] shadow-sm ring-1 ring-black/8 hover:bg-[var(--hover)] [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/stack:opacity-100"
            >
              <ChevronRight size={16} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
