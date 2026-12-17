export type Screen = { name: string; url: string; from?: string; via?: string; h?: number; under?: number; over?: number; alone?: boolean };
export type Branch = { at: string; from?: string; urls: string[]; to?: string; toVia?: string; vias?: Record<string, string> };
export type Tab = { name: string; main: string[]; branches: Branch[]; vias?: Record<string, string> };
export type Lane = { brand: string; tab: string; title: string; host: string; steps: Screen[][]; tabs: Tab[] };
