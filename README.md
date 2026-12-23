# 서비스 흐름판

흐름판은 방문자가 거치는 화면을 차례대로 배치하고, 각 화면을 카드 안에서 직접 살펴보거나 사진으로 받는 React 부품입니다.

## 예시 띄우기

Node.js 22와 pnpm 10을 준비한 뒤 이 저장소의 최상위 폴더에서 실행합니다.

```sh
pnpm i && pnpm --filter example dev
```

브라우저에서 `http://localhost:3000`을 엽니다. 첫 화면, 목록, 상세, 문의, 오류 카드는 모두 예시 앱 안의 페이지를 표시합니다.

## 내 서비스에 붙이기

React 19와 React DOM 19를 쓰는 프로젝트에서 다음 명령으로 흐름판 폴더만 설치합니다.

```sh
pnpm add 'github:RUNNERS-IM/service-kit-boilerplate#main&path:/packages/flow'
```

이 패키지는 TypeScript 원본과 완성된 스타일 파일을 제공합니다. Next.js에서는 `next.config.mjs`에 다음 설정을 넣습니다. 일반 React 앱에서는 의존성의 TSX를 읽을 수 있는 빌드 도구가 필요합니다. 흐름판은 Next.js의 주소 이동이나 테마 기능을 사용하지 않습니다.

```js
export default { transpilePackages: ["@runners/flow"] };
```

화면 표는 카드의 이름과 주소, 그리고 카드를 보여 줄 순서를 담습니다. 아래 주소를 자기 서비스에서 실제로 열리는 주소로 바꾸세요. 다른 사이트의 화면은 그 사이트가 외부 페이지 안에 표시되는 것을 허용해야 합니다.

```tsx
"use client";
import { FlowCanvas, type Lane } from "@runners/flow";
import "@runners/flow/style.css";

const lane: Lane = {
  brand: "sample", tab: "방문자", title: "자료 안내", host: "",
  steps: [[{ name: "목록", url: "/list/" }, { name: "상세", url: "/detail/" }]],
  tabs: [{ name: "자료 찾기", main: ["/list/", "/detail/"], branches: [] }]
};

export default function Page() {
  return <main style={{ height: "100dvh" }}>
    <FlowCanvas lane={lane} labels={{ download: "사진 받기" }} />
  </main>;
}
```

`Screen`은 카드 하나입니다. `h`는 화면 높이, `via`는 그 화면으로 가기 위해 누르는 항목입니다. `Tab`은 별도 흐름 하나이며 `main`에 기본 순서를 적습니다. `Branch`는 기본 순서에서 갈라지는 경로입니다. `at`에 출발 주소를, `urls`에 이어지는 주소를 적습니다. 이 주소들은 모두 `Lane.steps`에도 등록합니다.

감싸는 요소에 `--flow-accent`, `--flow-surface`, `--flow-text`, `--flow-font`를 지정하면 색과 글꼴이 바뀝니다. 기본값은 무채색입니다. 상위 요소의 `.dark` 클래스 또는 `mode="dark"`로 어두운 화면을 선택합니다. 카드 안 페이지에도 `?mode=dark` 또는 `?mode=light`가 전달되며 해당 페이지가 직접 밝기를 적용합니다. 바꿀 수 있는 단추와 안내 문구는 `defaultLabels`에 모여 있습니다.

npm에서는 같은 저장소의 커밋 압축 파일을 설치할 수 있습니다. 아래의 `COMMIT`을 사용할 커밋 전체 번호로 바꾸세요.

```sh
npm install '@runners/flow@https://codeload.github.com/RUNNERS-IM/service-kit-boilerplate/tar.gz/COMMIT'
```

`branchLayout="below"`를 주면 갈래 카드를 원래 카드 아래 한 줄에 가로로 나란히 놓고, 갈래마다 위에서 내려오는 화살표로 잇습니다. 주지 않으면 갈래마다 줄을 바꿔 왼쪽에서 오른쪽 화살표로 잇습니다.

`preview`로 카드 높이를 조절할 수 있습니다. `windowHeights`와 `measuredHeights`는 주소별·기기 폭별 픽셀 높이 표입니다. 팝업 높이, 화면 표의 고정 높이, 카드가 보낸 높이, 미리 측정한 높이 순서로 적용합니다. 카드가 다른 이름으로 높이를 알리면 `heightMessage`에 그 이름을 지정합니다. `allowedHostSuffix`로 미리보기를 허용할 호스트의 끝부분을 제한할 수 있습니다.

## 내려받기

단추를 누르고 브라우저에서 현재 흐름판 탭을 공유하세요. 흐름판은 각 탭의 카드를 차례로 찍고, 긴 카드는 아래로 이동하며 사진을 이어 붙입니다. 탭별 폴더에 PNG 사진을 담은 ZIP 파일 한 개가 저장됩니다. 촬영 중 같은 단추를 다시 누르면 중단합니다. 탭 공유를 취소한 경우 단추를 다시 누르세요. 탭 공유가 가능한 데스크톱 브라우저와 HTTPS 또는 localhost가 필요합니다.

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `packages/flow` | 흐름판, 화면 표 타입, 문구, 스타일, 사진 내려받기 |
| `apps/example` | 같은 앱 안의 다섯 화면을 연결한 Next.js 예시 |
| `packages/design` | 다음 판의 디자인 공통 화면 틀 |
| `packages/deck` | 다음 판의 발표 자료 틀 |
