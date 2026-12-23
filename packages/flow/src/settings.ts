import { createContext } from "react";

export const defaultLabels = {
  "dark": "dark",
  "light": "light",
  "archiveName": "{title}-{device}-{mode}-{day}.zip",
  "overview": "한눈에 보기",
  "address": "전체 보기",
  "denied": "탭 공유를 시작하지 못했습니다. 내려받기를 다시 누르고 현재 탭을 선택해 주세요.",
  "unsupported": "이 브라우저는 화면 찍기를 못 합니다. PC 크롬 · 엣지에서 눌러 주세요",
  "wrongTab": "이 탭을 골라 공유해 주세요",
  "retry": "찍다가 멈췄습니다. 다시 눌러 주세요",
  "stop": "찍기 멈추기",
  "downloadTitle": "모든 흐름 카드 사진을 zip 으로 받기",
  "interacting": "만지는 중",
  "download": "내려받기",
  "toolbar": "확대 · 기기 · 내려받기",
  "out": "축소",
  "reset": "100%로 되돌리기",
  "zoom": "확대",
  "fit": "맞춤",
  "devices": "기기 크기",
  "tabs": "판 고르기",
  "cards": "쪽 카드",
  "pc": "PC",
  "tablet": "태블릿",
  "phone": "휴대폰",
  "from": "에서",
  "to": "카드로",
  "inTab": "탭에서 보기",
  "pages": "쪽",
  "branches": "창 · 상태",
  "progress": "찍는 중",
  "previewFailed": "미리보기를 표시할 수 없습니다",
  "openWindow": "새 창에서 열기"
};
type HeightTable = Record<string, Record<string, number>>;
export interface PreviewOptions {
  measuredHeights?: HeightTable;
  windowHeights?: HeightTable;
  heightMessage?: string;
  allowedHostSuffix?: string;
}
/** 갈래 카드 놓는 법. side: 원래 카드 아래 줄마다 왼쪽에서 오른쪽 화살표로(기본). below: 원래 카드 아래 한 줄에 가로로 나란히, 갈래마다 위에서 내려오는 화살표로 */
export type BranchLayout = "side" | "below";
export const Settings = createContext<{labels: typeof defaultLabels; mode: "light" | "dark" | null; preview?: PreviewOptions; branchLayout?: BranchLayout}>({labels: defaultLabels, mode: null});
