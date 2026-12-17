"use client";

import { useEffect, useRef, useState } from "react";
import { useContext } from "react";
import { Settings } from "./settings";
import type { Screen } from "./types";
function withMode(url: string, mode: string) {
  const u = new URL(url, document.baseURI);
  u.searchParams.set("mode", mode);
  return u.toString();
}

function ShotSkeleton() {
  const bar = "rounded-md bg-foreground/10";
  return (
    <div aria-hidden data-skeleton className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[800px] max-h-full animate-pulse overflow-hidden bg-muted p-[5%] motion-reduce:animate-none">
      <div className="flex items-center justify-between">
        <div className={`${bar} h-8 w-1/4`} />
        <div className={`${bar} h-8 w-1/6`} />
      </div>
      <div className={`${bar} mt-24 h-12 w-3/5`} />
      <div className={`${bar} mt-4 h-12 w-2/5`} />
      <div className={`${bar} mt-8 h-5 w-1/2`} />
      <div className={`${bar} mt-10 h-12 w-1/4`} />
      <div className="mt-20 grid grid-cols-3 gap-[3%]">
        {[0, 1, 2].map((i) => <div key={i} className={`${bar} h-56`} />)}
      </div>
    </div>
  );
}

const WAIT = 10000;

export function Shot({ s, width, scale, minHeight = 0, live = false }: { s: Screen; width: number; scale: number; minHeight?: number; live?: boolean }) {
  const { mode, labels, preview } = useContext(Settings);
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [near, setNear] = useState(false);
  const [told, setTold] = useState<{ width: number; h: number } | null>(null);
  const [failed, setFailed] = useState("");
  const [loaded, setLoaded] = useState("");

  const [seen, setSeen] = useState("");
  const src = mode && typeof document !== "undefined" ? withMode(s.url, mode) : "";
  const key = s.url.split("#")[0];
  const measured = preview?.measuredHeights?.[key];
  const height = Math.max(minHeight, preview?.windowHeights?.[key]?.[width] ?? s.h
    ?? (told?.width === width ? told.h : undefined) ?? measured?.[width] ?? measured?.[1280] ?? 800);
  const allowed = !src || !preview?.allowedHostSuffix || new URL(src).hostname.endsWith(preview.allowedHostSuffix);
  useEffect(() => {
    if (!host.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px" }
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const d = e.data as { type?: string; h?: number };
      if (d?.type === (preview?.heightMessage ?? "flow-embed-height") && typeof d.h === "number" && d.h > 200) {
        setTold({ width, h: Math.ceil(d.h) });
        setSeen(src);
      }
    };
    addEventListener("message", listen);
    return () => removeEventListener("message", listen);
  }, [width, src, preview?.heightMessage]);
  useEffect(() => {
    if (!near || !src || loaded === src) return;
    const t = setTimeout(() => setFailed(src), WAIT);
    return () => clearTimeout(t);
  }, [near, src, loaded]);
  return (
    <div ref={host} className="relative overflow-clip rounded-md bg-muted" style={{ height }}>
      {failed !== src && loaded !== src && seen !== src || !src ? <ShotSkeleton /> : null}
      {near && src && (failed === src || !allowed ? (
        <p className="p-6 text-base text-content-muted">
          {labels.previewFailed} ·{" "}
          <a className="font-semibold text-brand-deep underline" href={s.url} target="_blank" rel="noreferrer">{labels.openWindow}</a>
        </p>
      ) : (
        <iframe
          ref={frame}
          title={s.name}
          src={src}
          tabIndex={live ? 0 : -1}
          loading="lazy"
          className={`block max-w-none origin-top-left border-0 ${live ? "" : "pointer-events-none"}`}
          width={width}
          height={height}
          style={{ zoom: 1 / scale, transform: `scale(${scale})` }}
          onLoad={() => setLoaded(src)}
          onError={() => setFailed(src)}
        />
      ))}
    </div>
  );
}
