export class Stopped extends Error {}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const fileName = (s: string) => s.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim();

// 흐름판 주소 ?capture-only=3-5,8 → 찍을 탭 폴더 번호(1부터). 없거나 읽을 수 없으면 null(전부 찍음).
// 배포 뒤 바뀐 탭만 다시 찍을 때 쓴다(claude-config flow-zip --tabs). 폴더 번호는 전부 찍을 때와 같다
export function captureOnly(text: string | null | undefined) {
  if (!text) return null;
  const picked = new Set<number>();
  for (const part of String(text).split(",")) {
    const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(part);
    if (!m) continue;
    const from = Number(m[1]);
    const to = Number(m[2] ?? m[1]);
    for (let n = Math.min(from, to); n <= Math.max(from, to) && n <= 999; n += 1) picked.add(n);
  }
  return picked.size ? picked : null;
}

export async function openTab() {
  const media = navigator.mediaDevices;
  if (!media?.getDisplayMedia) return null;
  const dpr = devicePixelRatio || 1;
  const stream = await media.getDisplayMedia({
    video: { displaySurface: "browser", cursor: "never", width: { ideal: innerWidth * dpr }, height: { ideal: innerHeight * dpr }, frameRate: { ideal: 30 } },
    audio: false,
    preferCurrentTab: true,
    selfBrowserSurface: "include",
    surfaceSwitching: "exclude",
  } as DisplayMediaStreamOptions);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  try {
    await video.play();
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    throw error;
  }
  return { stream, video };
}

function nextFrame(video: HTMLVideoElement) {
  return new Promise<void>((done) => {
    const t = setTimeout(done, 400);
    const v = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    v.requestVideoFrameCallback?.(() => {
      clearTimeout(t);
      done();
    });
  });
}

const probe = typeof document === "undefined" ? null : document.createElement("canvas");
function sample(video: HTMLVideoElement, x: number, y: number, w: number, h: number) {
  if (!probe) return "";
  probe.width = 32;
  probe.height = 64;
  const g = probe.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(video, x, y, w, h, 0, 0, 32, 64);
  return Array.from(g.getImageData(0, 0, 32, 64).data, (v) => v >> 3).join(",");
}

export async function shootCard(card: HTMLElement, board: HTMLElement, video: HTMLVideoElement, bottom: () => number, stopped: () => boolean, fresh = true) {
  const place = (row: number) => {
    const b = board.getBoundingClientRect();
    const r = card.getBoundingClientRect();
    board.scrollBy(r.left - b.left - 12, r.top - b.top - 12 + row);
  };
  const check = () => {
    if (stopped()) throw new Stopped();
  };
  place(0);

  const start = Date.now();
  while (card.querySelector("[data-skeleton]") && Date.now() - start < 12000) {
    check();
    await wait(200);
  }

  await wait(1500);
  if (fresh) {
    for (let row = 0; row < card.getBoundingClientRect().height; row += board.clientHeight * 0.8) {
      check();
      place(row);
      await wait(400);
    }
    await wait(1000);
  }
  check();
  const first = card.getBoundingClientRect();
  const w = first.width;
  const h = first.height;
  const s = video.videoWidth / innerWidth;

  const k = Math.min(1, Math.sqrt(16e6 / (w * s * h * s)), 32000 / (h * s));
  const out = document.createElement("canvas");
  out.width = Math.round(w * s * k);
  out.height = Math.round(h * s * k);
  const g = out.getContext("2d")!;
  let covered = 0;
  function band() {
    const b = board.getBoundingClientRect();
    const r = card.getBoundingClientRect();
    const sc = video.videoWidth / innerWidth;
    const top = r.top + covered;
    const end = Math.min(r.bottom, b.bottom, bottom());
    const x = r.left * sc;
    const y = top * sc;
    const width = w * sc;
    const height = (end - top) * sc;
    const fitsAcross = r.width > b.width ||
      (r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && x >= 0 && x + width <= video.videoWidth);
    if (!fitsAcross || sc <= 0 || top < b.top - 0.5 || height <= 0 || y < 0 || end * sc > video.videoHeight) return null;
    return { x, y, width, height, length: end - top };
  }
  while (covered < h - 0.5) {
    let drawn = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      check();
      place(covered);
      await wait(250);
      await nextFrame(video);
      const area = band();
      if (!area) continue;
      let last = "";
      for (let i = 0; i < (fresh ? 3 : 2); i++) {
        const now = sample(video, area.x, area.y, area.width, area.height);
        if (now === last) break;
        last = now;
        await wait(700);
        await nextFrame(video);
      }
      check();
      const current = band();
      if (!current || current.x !== area.x || current.y !== area.y ||
          current.width !== area.width || current.height !== area.height) continue;
      g.drawImage(video, current.x, current.y, current.width, current.height,
        0, covered * s * k, w * s * k, current.length * s * k);
      covered += current.length;
      drawn = true;
      break;
    }
    if (!drawn) throw new Error("사진에 담을 구간이 화면 안에 들어오지 않았어요.");
  }
  return await new Promise<Blob>((done, fail) => out.toBlob((b) => (b ? done(b) : fail(new Error("png"))), "image/png"));
}

export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
