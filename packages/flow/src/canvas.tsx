"use client";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Download, Loader2, Maximize2, Monitor, Smartphone, Tablet, ZoomIn, ZoomOut } from "lucide-react";
import { useContext } from "react";
import { Settings } from "./settings";
import { makeZip } from "./zip";

import { Stopped, captureOnly, fileName, openTab, save, shootCard, wait } from "./flow-capture";
import { Shot } from "./shot";
import type { Lane, Screen, Tab } from "./types";

const devices = [
  [1280, "pc", Monitor],
  [768, "tablet", Tablet],
  [390, "phone", Smartphone],
] as const;
const small = "disabled:pointer-events-none disabled:opacity-40 grid h-9 min-w-9 place-items-center rounded-full px-1.5 text-content-muted hover:bg-muted hover:text-content-strong aria-pressed:bg-muted aria-pressed:text-content-strong focus-visible:outline-2 focus-visible:outline-line-focus";

const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75];
const MIN = STEPS[0];
const MAX = STEPS[STEPS.length - 1];

function Address({ url }: { url: string }) {
  const { labels } = useContext(Settings);
  const [open, setOpen] = useState(false);
  return (
    <div className="group relative flex items-center gap-2 px-1 text-xs text-muted-foreground">
      <a
        className="min-w-0 flex-1 truncate hover:underline focus-visible:underline"
        href={url}
        target="_blank"
        rel="noreferrer"
        title={url}
      >
        {url}
      </a>
      <button
        type="button"
        className="shrink-0 hover:underline sm:hidden"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {labels.address}
      </button>
      <span
        className={`absolute inset-x-0 top-full z-10 break-all rounded-md border bg-card p-2 text-foreground ${
          open ? "" : "hidden group-hover:block group-focus-within:sm:block"
        }`}
      >
        {url}
      </span>
    </div>
  );
}

export function Canvas({ lane }: { lane: Lane }) {
  const { labels, mode, branchLayout } = useContext(Settings);
  const below = branchLayout === "below";
  const OVERVIEW = labels.overview;

  const [picked, pick] = useState(OVERVIEW);
  const tab = lane.tabs.find((t) => t.name === picked);
  const screens = lane.steps.flat();

  const visible = (u: string, w: number) => {
    const x = screens.find((y) => y.url === u)!;
    return (!x.under || w < x.under) && (!x.over || w >= x.over);
  };
  const screenOf = (u: string, vias?: Record<string, string>): Screen => {
    const x = screens.find((y) => y.url === u)!;
    return vias?.[u] ? { ...x, via: vias[u] } : x;
  };
  const layoutOf = (t: Tab, w: number) =>
    t.main.filter((u) => visible(u, w)).map((u) => ({
      card: screenOf(u, t.vias),
      rows: t.branches
        .filter((b) => b.at === u)
        .map((b) => ({ key: b.urls.join(" "), from: screenOf(b.from ?? b.at), cards: b.urls.filter((x) => visible(x, w)).map((x) => screenOf(x, b.vias)), to: b.to ? screenOf(b.to) : undefined, toVia: b.toVia }))
        .filter((r) => r.cards.length),
    }));
  const countOf = (t: Tab, w: number) => layoutOf(t, w).reduce((n, c) => n + 1 + c.rows.reduce((m, r) => m + r.cards.length, 0), 0);

  const [active, setActive] = useState("");

  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = tabs.current;
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!row || !tab) return;
    const left = tab.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft) row.scrollTo({ left: Math.max(0, left - 16) });
    else if (left + tab.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollTo({ left: left + tab.offsetWidth - row.clientWidth + 16 });
  }, [picked]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive("");
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const board = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  /* branchLayout="below": 갈래 묶음은 큰 길 칸의 폭을 넓히지 않게 판 안에 따로 놓는다.
     갈래 줄은 위아래로 쌓아 묶음 폭을 카드 한 줄로 줄이고, 자기 카드 아래와 바로 오른쪽 칸 아래 중 더 위에 놓는다.
     자기 카드가 쪽 전체 높이라 아주 길면 옆 칸 아래로 가서, 자기 카드 오른쪽 옆에서 꺾인 선으로 잇는다(키 큰 카드 끝까지 내려가 생기던 빈 자리를 없앰).
     카드 키가 바뀌면(미리보기가 늦게 뜸) 다시 잰다 */
  const [spots, setSpots] = useState<Record<string, { left: number; top: number; from: number; side: number; trunk: number; stack: boolean }>>({});
  const [extent, setExtent] = useState({ w: 0, h: 0 });
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [width, setWidth] = useState(1280);
  const [zoom, setZoom] = useState(MIN);
  const preciseZoom = useRef(MIN);
  const pinch = useRef({ distance: 0, zoom: MIN });
  const [fitting, setFitting] = useState(false);
  const [fitScale, setFitScale] = useState(1);

  useLayoutEffect(() => {
    const row = strip.current;
    if (!below || !row) return;
    const GAP = 40;
    const box = (e: HTMLElement) => ({ l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight });
    function place() {
      if (!row) return;
      const list = [...row.querySelectorAll<HTMLElement>(":scope > [data-col]")];
      const cols = new Map(list.map((e) => [e.dataset.col!, e]));
      const taken = list.map(box);
      const next: Record<string, { left: number; top: number; from: number; side: number; trunk: number; stack: boolean }> = {};
      let w = 0;
      let h = 0;
      const clear = (from: number, left: number, right: number, tall: number) => {
        let top = from;
        for (let moved = true; moved; ) {
          moved = false;
          for (const o of taken) {
            if (o.l < right && o.r > left && o.t < top + tall && o.b + GAP > top) {
              top = o.b + GAP;
              moved = true;
            }
          }
        }
        return top;
      };
      for (const g of row.querySelectorAll<HTMLElement>(":scope > [data-grp]")) {
        const c = cols.get(g.dataset.grp!);
        if (!c) continue;
        const own = box(c);
        const rows = [...g.querySelectorAll<HTMLElement>(":scope > [data-row]")].map((e) => ({ w: e.offsetWidth, h: e.offsetHeight }));
        if (!rows.length) continue;
        const after = list[list.indexOf(c) + 1];
        /* 줄을 옆으로 늘어놓기(줄 사이 136 = 큰 길 화살표 폭이라 카드가 큰 길 칸에 맞음) · 위아래로 쌓기 둘 중, 자기 카드 아래 · 바로 오른쪽 칸 아래 중에서 묶음 끝이 가장 위에 오는 자리를 고른다 */
        let best: { left: number; top: number; side: number; stack: boolean; width: number; tall: number; end: number } | null = null;
        for (const stack of rows.length > 1 ? [false, true] : [false]) {
          const width = stack ? Math.max(...rows.map((r) => r.w)) : rows.reduce((n, r) => n + r.w, 0) + 136 * (rows.length - 1);
          const tall = stack ? rows.reduce((n, r) => n + r.h, 0) + GAP * (rows.length - 1) : Math.max(...rows.map((r) => r.h));
          const top = clear(own.b + GAP, own.l, own.l + width, tall);
          const options = [{ left: own.l, top, side: 0 }];
          if (after) {
            const t2 = clear(GAP, own.r, after.offsetLeft + width, tall);
            /* 옆 칸 아래로는 자기 카드가 그보다 길고, 400 넘게 위로 올라갈 때만 간다(조금 올리자고 옆 칸 갈래 자리를 뺏지 않게) */
            if (t2 < own.b && t2 + 400 < top) options.push({ left: after.offsetLeft, top: t2, side: own.r });
          }
          for (const o of options) {
            const end = o.top + tall;
            if (!best || end < best.end - 1) best = { ...o, stack, width, tall, end };
          }
        }
        const b = best!;
        const trunk = b.stack ? b.tall - rows[rows.length - 1].h : 0;
        next[g.dataset.grp!] = { left: b.left, top: b.top, from: own.b, side: b.side, trunk, stack: b.stack };
        taken.push({ l: b.side || b.left, t: b.top, r: b.left + b.width, b: b.end });
        w = Math.max(w, b.left + b.width);
        h = Math.max(h, b.end);
      }
      setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
      setExtent((old) => (old.w === w && old.h === h ? old : { w, h }));
    }
    place();
    const observer = new ResizeObserver(place);
    row.querySelectorAll<HTMLElement>(":scope > [data-col], :scope > [data-grp]").forEach((e) => observer.observe(e));
    return () => observer.disconnect();
  }, [below, picked, width]);

  useLayoutEffect(() => {
    const el = board.current;
    const row = strip.current;
    if (!el || !row) return;
    function measure() {
      if (!el || !row) return;
      if (fitting) setFitScale(Math.min(1, (el.clientWidth - 2) / row.scrollWidth));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitting, picked, width, zoom]);
  useEffect(() => {
    const saved = Number(localStorage.getItem("flow-device"));
    setWidth(
      devices.some(([w]) => w === saved)
        ? saved
        : innerWidth < 768
        ? 390
        : innerWidth < 1024
        ? 768
        : 1280
    );

    resize(MIN);
  }, []);
  function resize(value: number) {
    setFitting(false);
    preciseZoom.current = Math.max(MIN, Math.min(MAX, value));
    setZoom(Math.round(preciseZoom.current * 100) / 100);
  }
  useEffect(() => {
    const el = board.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      if (e.metaKey || e.ctrlKey) {
        e.preventDefault();
        const change = Math.max(-0.1, Math.min(0.1, -e.deltaY * unit / 1000));
        resize(preciseZoom.current + change);
      } else if (e.shiftKey) {
        e.preventDefault();
        el.scrollLeft += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit;
      }
    };
    const distance = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const start = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        pinch.current = { distance: distance(e.touches), zoom };
      }
    };
    const move = (e: TouchEvent) => {
      if (pinch.current.distance && e.touches.length === 2) {
        e.preventDefault();
        resize((pinch.current.zoom * distance(e.touches)) / pinch.current.distance);
      }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", start, { passive: false });
    el.addEventListener("touchmove", move, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
    };
  }, [zoom]);
  const scale = fitting ? fitScale : 1;

  const shown = Math.round(zoom * scale * 100);
  const smaller = STEPS.findLast((z) => z * 100 < shown);
  const larger = STEPS.find((z) => z * 100 > shown);

  const bar = useRef<HTMLDivElement>(null);
  const [shooting, setShooting] = useState("");
  const [notice, setNotice] = useState("");
  const halt = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(t);
  }, [notice]);
  async function download() {
    if (halt.current) return halt.current();
    const el = board.current;
    if (!el) return;
    setNotice("");
    let tab: Awaited<ReturnType<typeof openTab>>;
    try {
      tab = await openTab();
    } catch {
      setNotice(labels.denied);
      return;
    }
    if (!tab) {
      setNotice(labels.unsupported);
      return;
    }
    const { stream, video } = tab;
    const track = stream.getVideoTracks()[0];
    let stopped = false;
    const stop = () => { stopped = true; };
    track.addEventListener("ended", stop);
    halt.current = stop;
    const before = { picked, zoom: preciseZoom.current, fitting, left: el.scrollLeft, top: el.scrollTop };
    const files: { name: string; data: Uint8Array }[] = [];
    try {
      if (track.getSettings().displaySurface !== "browser") throw new Error(labels.wrongTab);
      setActive("");
      const z = Math.min(1, (el.clientWidth - 40) / (width + 18));
      setFitting(false);
      preciseZoom.current = z;
      setZoom(z);
      // ?capture-only=3-5 이면 그 번호 탭 폴더만 찍는다. 폴더 번호는 전부 찍을 때와 같게 둔다
      const only = captureOnly(new URLSearchParams(location.search).get("capture-only"));
      const picks = (fi: number) => !only || only.has(fi + 1);
      const total = lane.tabs.reduce((n, t, fi) => n + (picks(fi) ? countOf(t, width) : 0), 0);
      let done = 0;
      const shot = new Set<string>();

      for (const [fi, t] of lane.tabs.entries()) {
        if (!picks(fi)) continue;
        pick(t.name);
        const want = countOf(t, width);
        const from = Date.now();
        while ((strip.current?.dataset.flow !== t.name || strip.current.querySelectorAll("article[data-page]").length !== want) && Date.now() - from < 5000) await wait(100);
        await wait(300);
        const cards = [...strip.current!.querySelectorAll<HTMLElement>("article[data-page]")];
        for (const [ci, c] of cards.entries()) {
          setShooting(`${++done}/${total}`);
          const page = c.dataset.page ?? "";

          const png = await shootCard(c, el, video, () => (bar.current?.getBoundingClientRect().top ?? innerHeight) - 28, () => stopped, !shot.has(page));
          shot.add(page);
          const no = (n: number) => String(n + 1).padStart(2, "0");
          files.push({ name: `${no(fi)} ${fileName(t.name)}/${no(ci)} ${fileName(c.dataset.title ?? "")}.png`, data: new Uint8Array(await png.arrayBuffer()) });
        }
      }
      const now = new Date();
      const day = String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
      const device = devices.find(([w]) => w === width)?.[1] ?? "pc";
      const parts = { title: lane.title, device: labels[device], mode: mode === "dark" ? labels.dark : labels.light, day };
      const name = labels.archiveName.replace(/\{(title|device|mode|day)\}/g, (_, key: keyof typeof parts) => parts[key]);
      save(makeZip(files), fileName(name));
    } catch (e) {
      if (!(e instanceof Stopped)) setNotice(e instanceof Error && e.message === labels.wrongTab ? e.message : labels.retry);
    } finally {
      track.removeEventListener("ended", stop);
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      halt.current = null;
      setShooting("");
      pick(before.picked);
      preciseZoom.current = before.zoom;
      setZoom(before.zoom);
      setFitting(before.fitting);
      await wait(150);
      el.scrollTo(before.left, before.top);
    }
  }
  const card = (p: Screen) => {
    const on = active === p.url;
    return (
      <article
        key={p.url}
        data-page={p.url}
        data-title={p.name}
        className={`relative shrink-0 rounded-xl border bg-card p-2 ${on ? "border-action-primary ring-2 ring-action-primary" : "border-border"}`}
        style={{ width: width * zoom + 18 }}
      >
        <h2 className="flex items-center gap-2 px-1 pt-1 font-bold">
          {p.name}
          {on && <span className="rounded-full bg-action-primary px-2 py-0.5 text-xs font-semibold text-action-primary-content">{labels.interacting}</span>}
        </h2>
        <Address url={p.url} />
        <div className="mt-2" style={{ width, zoom }}>
          <Shot s={p} width={width} scale={zoom * scale} live={on} />
        </div>
      </article>
    );
  };

  /* 아래로 내려오는 화살표: 갈래 카드를 원래 카드 아래에 가로로 놓을 때, 갈래마다 첫 카드 위에 둔다 */
  const down = (via?: string, from?: string) => (
    <div className="flex max-w-[360px] items-stretch gap-2 pb-2 pl-6 text-left" aria-hidden={!via && !from}>
      <span className="flex shrink-0 flex-col items-center text-muted-foreground" aria-hidden>
        <span className="min-h-6 w-px flex-1 bg-current" />
        <span className="size-0 border-x-[5px] border-t-[7px] border-x-transparent border-t-current" />
      </span>
      <span className="flex flex-col justify-center gap-1 py-1">
        {from && <span className="text-xs leading-4 font-semibold text-balance break-keep text-foreground">「{from}」{labels.from}</span>}
        {via && <span className="text-xs leading-4 text-balance break-keep text-muted-foreground">{via}</span>}
      </span>
    </div>
  );

  const arrow = (via?: string, from?: string) => (
    <div className="flex w-[136px] shrink-0 flex-col items-center gap-1 self-start px-1 pt-24 text-center" aria-hidden={!via && !from}>
      {from && <span className="text-xs leading-4 font-semibold text-balance break-keep text-foreground">「{from}」{labels.from}</span>}
      {via && <span className="text-xs leading-4 text-balance break-keep text-muted-foreground">{via}</span>}
      <span className="flex w-full items-center text-muted-foreground" aria-hidden>
        <span className="h-px flex-1 bg-current" />
        <span className="size-0 border-y-[5px] border-l-[7px] border-y-transparent border-l-current" />
      </span>
    </div>
  );

  const [goal, setGoal] = useState("");
  useEffect(() => {
    if (!goal) return;
    const el = board.current;
    const c = strip.current?.querySelector<HTMLElement>(`article[data-page="${CSS.escape(goal)}"]`);
    if (el && c) {
      const b = el.getBoundingClientRect();
      const r = c.getBoundingClientRect();
      el.scrollBy({ left: r.left - b.left - 24, top: r.top - b.top - 24, behavior: "smooth" });
    }
    setGoal("");
  }, [goal, picked]);
  const open = (name: string, url?: string) => {
    if (name !== picked) {
      pick(name);
      setActive("");
      board.current?.scrollTo(0, 0);
      resize(MIN);
    }
    if (url) setGoal(url);
  };

  const first = width === 390 ? 844 : width === 768 ? 1024 : 800;
  const thumbW = width === 390 ? 132 : 220;
  const thumb = (p: Screen, t: string) => (
    <button key={t + p.url} type="button" className="group w-max text-left focus-visible:outline-2 focus-visible:outline-line-focus" title={`${t} ${labels.inTab}`} onClick={() => open(t, p.url)}>
      <div className="overflow-hidden rounded-lg border border-border bg-card group-hover:border-action-primary" style={{ width: thumbW, height: (first * thumbW) / width }}>
        <div style={{ width, zoom: thumbW / width }}>
          <Shot s={p} width={width} scale={thumbW / width} minHeight={first} />
        </div>
      </div>
      <span className="mt-1.5 block text-xs leading-4 font-semibold text-foreground group-hover:underline" style={{ width: thumbW }}>{p.name}</span>
    </button>
  );
  const overview = (
    <div className="flex flex-col gap-8 p-6 pb-0">
      {lane.tabs.map((t) => {
        const l = layoutOf(t, width);
        const rows = l.flatMap((c) => c.rows.flatMap((r) => r.cards));
        return (
          <section key={t.name}>
            <h2 className="text-sm font-bold">{t.name} <span className="font-normal text-muted-foreground">· {labels.pages} {l.length}{rows.length ? ` · ${labels.branches} ${rows.length}` : ""}</span></h2>
            <div className="mt-3 flex flex-wrap gap-4">{l.map((c) => thumb(c.card, t.name))}</div>
            {rows.length > 0 && <div className="mt-4 flex flex-wrap gap-4">{rows.map((p) => thumb(p, t.name))}</div>}
          </section>
        );
      })}
    </div>
  );

  const controls = (
    <div ref={bar} role="toolbar" aria-label={labels.toolbar} className="absolute bottom-[calc(16px+env(safe-area-inset-bottom,0px))] left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-card p-1 text-xs shadow-[0_8px_24px_rgb(16_24_40/0.16)]">
      <button type="button" className={small} aria-label={labels.out} title={labels.out} disabled={!smaller} onClick={() => smaller && resize(smaller)}><ZoomOut className="size-4" aria-hidden /></button>
      <button type="button" className={small + " min-w-11 tabular-nums"} title={labels.reset} onClick={() => resize(1)}>{shown}%</button>
      <button type="button" className={small} aria-label={labels.zoom} title={labels.zoom} disabled={!larger} onClick={() => larger && resize(larger)}><ZoomIn className="size-4" aria-hidden /></button>
      <button type="button" className={small} aria-label={labels.fit} title={labels.fit} aria-pressed={fitting} onClick={() => {
        board.current?.scrollTo(0, 0);
        setFitting(true);
      }}><Maximize2 className="size-4" aria-hidden /></button>
      <span className="w-2" aria-hidden />
      <div role="group" aria-label={labels.devices} className="flex items-center gap-0.5">
        {devices.map(([w, label, Icon]) => (
          <button type="button" key={w} className={small} aria-label={labels[label]} title={`${labels[label]} ${w}`} aria-pressed={width === w} onClick={() => {
            setWidth(w);
            localStorage.setItem("flow-device", String(w));
          }}><Icon className="size-4" aria-hidden /></button>
        ))}
      </div>
      <span className="w-2" aria-hidden />

      <button type="button" className="flex h-9 items-center gap-1 rounded-full px-2.5 whitespace-nowrap text-content-muted tabular-nums hover:bg-muted hover:text-content-strong focus-visible:outline-2 focus-visible:outline-line-focus" title={shooting ? labels.stop : labels.downloadTitle} onClick={download}>
        {shooting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
        {shooting ? `${labels.progress} ${shooting}` : <span className="max-sm:sr-only">{labels.download}</span>}
      </button>
      {notice && <span role="status" className="absolute bottom-full left-1/2 mb-2 w-max max-w-[80vw] -translate-x-1/2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground shadow">{notice}</span>}
    </div>
  );
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {controls}

      <div className="flex shrink-0 items-center pl-2 sm:pl-8">
        <div ref={tabs} role="tablist" className="flex min-w-0 flex-1 gap-1 overflow-x-auto pr-4 [scrollbar-width:none]" aria-label={labels.tabs}
          onKeyDown={event => {
            const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
            if (!keys.includes(event.key)) return;
            event.preventDefault();
            const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
            const now = tabs.findIndex((t) => t.ariaSelected === "true");
            const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
              (now + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
            tabs[next].click();
            tabs[next].focus();
          }}>
          {[OVERVIEW, ...lane.tabs.map((t) => t.name)].map((name) => {
            const on = picked === name;
            return (
              <button
                key={name}
                type="button"
                role="tab" aria-selected={on} tabIndex={on ? 0 : -1}
                className="shrink-0 border-b-2 border-transparent px-2 py-3 text-sm whitespace-nowrap text-muted-foreground not-focus-visible:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-line-focus aria-selected:border-current aria-selected:font-bold aria-selected:text-foreground"
                onClick={() => open(name)}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>

      <div
        ref={board}
        onPointerDown={event => {
          if (event.button !== 0 || (event.target as Element).closest("a,button,input,select")) return;
          const el = event.currentTarget;
          drag.current = { x: event.clientX, y: event.clientY, left: el.scrollLeft, top: el.scrollTop };
          if (event.pointerType === "mouse") el.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const start = drag.current;
          if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          event.currentTarget.scrollTo(start.left + start.x - event.clientX, start.top + start.y - event.clientY);
        }}
        onPointerUp={event => {
          const start = drag.current;
          drag.current = null;
          if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return;
          const card = (document.elementFromPoint(event.clientX, event.clientY) as Element | null)?.closest<HTMLElement>("[data-page]");
          setActive(card?.dataset.page ?? "");
        }}
        onLostPointerCapture={() => { drag.current = null; }}
        tabIndex={0}
        aria-label={labels.cards}
        className="relative min-h-0 flex-1 cursor-grab select-none not-focus-visible:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-line-focus active:cursor-grabbing touch-pan-x touch-pan-y overflow-auto bg-muted/40"
      >
        {tab ? (

          <div ref={strip} data-flow={tab.name} style={{ zoom: scale, ...(below ? { minWidth: extent.w + 12, minHeight: extent.h + 12 } : {}) }} className="relative flex w-max items-start p-3">
            {layoutOf(tab, width).map((c, i) => (
              <Fragment key={tab.name + c.card.url}>
                {i > 0 && (c.card.alone ? <div className="w-6 shrink-0" aria-hidden /> : arrow(c.card.via))}
                {below && <div data-col={c.card.url} className="flex shrink-0 flex-col items-start">{card(c.card)}</div>}
                {below && c.rows.length > 0 && (
                  <>
                    {/* 자식 카드로 내려가는 선은 카드 위에 겹칠 수 있어 촬영하는 동안만 뺀다. */}
                    {!shooting && spots[c.card.url] && (() => {
                      const s = spots[c.card.url];
                      const x = s.left + 28.5;
                      const y = s.side ? s.top : s.from;
                      return (
                        <>
                          {s.side > 0 && <span className="absolute h-px bg-current text-muted-foreground" aria-hidden style={{ left: s.side, top: s.top, width: x - s.side + 0.5 }} />}
                          <span className="absolute w-px bg-current text-muted-foreground" aria-hidden style={{ left: x, top: y, height: s.top + s.trunk - y }} />
                        </>
                      );
                    })()}
                    <div data-grp={c.card.url} className={spots[c.card.url]?.stack ? "absolute flex flex-col items-start gap-10" : "absolute flex items-start"}
                      style={{ ...(spots[c.card.url] ? { left: spots[c.card.url].left, top: spots[c.card.url].top } : { left: 0, top: 0, visibility: "hidden" as const }), ...(spots[c.card.url]?.stack ? {} : { columnGap: 136 }) }}>
                      {c.rows.map((r) => (
                        <div key={r.key} data-row className="flex shrink-0 flex-col items-start">
                          {down(r.cards[0].via, r.from.name)}
                          <div className="flex items-start">
                            {r.cards.map((p, j) => (
                              <Fragment key={p.url}>
                                {j > 0 && (p.alone ? <div className="w-6 shrink-0" aria-hidden /> : arrow(p.via))}
                                {card(p)}
                              </Fragment>
                            ))}
                          </div>
                          {/* 「다음 쪽으로」 단추는 카드 오른쪽이 아니라 아래에 둔다: 오른쪽에 두면 줄 폭이 카드보다 넓어져 옆 큰 길 칸을 가로막고 칸에도 안 맞았다 */}
                          {r.to && (
                            <>
                              {down(r.toVia)}
                              <button type="button" className="shrink-0 rounded-full border border-border bg-card px-3 py-2 text-sm font-semibold hover:border-action-primary focus-visible:outline-2 focus-visible:outline-line-focus" onClick={() => setGoal(r.to!.url)}>
                                「{r.to.name}」 {labels.to}
                              </button>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {!below && <div className="flex shrink-0 flex-col items-start gap-10">
                  {card(c.card)}
                  {c.rows.map((r) => (
                    <div key={r.key} className="flex items-start">
                      {r.cards.map((p, j) => (
                        <Fragment key={p.url}>
                          {j === 0 ? arrow(p.via, r.from.name) : p.alone ? <div className="w-6 shrink-0" aria-hidden /> : arrow(p.via)}
                          {card(p)}
                        </Fragment>
                      ))}
                      {r.to && (
                        <>
                          {arrow(r.toVia)}
                          <button type="button" className="mt-[88px] shrink-0 rounded-full border border-border bg-card px-3 py-2 text-sm font-semibold hover:border-action-primary focus-visible:outline-2 focus-visible:outline-line-focus" onClick={() => setGoal(r.to!.url)}>
                            「{r.to.name}」 {labels.to}
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>}
              </Fragment>
            ))}
          </div>
        ) : (
          <div ref={strip} data-flow={OVERVIEW}>{overview}</div>
        )}

        <div className="h-20" aria-hidden />
      </div>
    </div>
  );
}
