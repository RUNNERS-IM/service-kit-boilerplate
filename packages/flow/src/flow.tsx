"use client";
import { useEffect, useRef, useState } from "react";
import { Canvas } from "./canvas";
import { Settings, defaultLabels, type BranchLayout, type PreviewOptions } from "./settings";
import type { Lane } from "./types";

export function FlowCanvas({ lane, labels, mode, preview, branchLayout }: {
  lane: Lane;
  branchLayout?: BranchLayout;
  preview?: PreviewOptions;
  labels?: Partial<typeof defaultLabels>;
  mode?: "light" | "dark";
}) {
  const root = useRef<HTMLDivElement>(null);
  const [inherited, setInherited] = useState<"light" | "dark" | null>(null);
  useEffect(() => {
    if (mode) return;
    const read = () => setInherited(root.current?.closest(".dark") ? "dark" : "light");
    read();
    const observer = new MutationObserver(read);
    for (let el: HTMLElement | null = root.current; el; el = el.parentElement)
      observer.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [mode]);
  return <div className="flow-board" ref={root} data-mode={mode ?? inherited}>
    <Settings.Provider value={{ labels: { ...defaultLabels, ...labels }, preview, mode: mode ?? inherited, branchLayout }}>
      <Canvas key={lane.brand + ":" + lane.tab} lane={lane} />
    </Settings.Provider>
  </div>;
}
