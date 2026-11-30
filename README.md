# 🎄 성탄절 카드 만들기 · Christmas Card Studio

이름(또는 사진)을 넣으면 **실시간으로 크리스마스 카드가 완성**되고, 1080 × 1350 고해상도 PNG로 저장·공유할 수 있는 웹앱입니다.
서버·로그인·결제가 필요 없고, 모든 처리는 브라우저 안에서만 이뤄집니다.

- 스택: **Vite 5 + React 18 + TypeScript**
- 배포: 정적 파일 그대로 Vercel · Netlify · GitHub Pages에 올릴 수 있는 구조
- 카드 합성: **HTML5 Canvas** — 미리보기와 저장 결과가 픽셀 단위로 동일

---

## 주요 기능

### 1. 이름 또는 사진 — 하나만 넣어도, 둘 다 넣어도
- **이름만**: 크리스마스 일러스트·장식(모티프) + 큰 타이포그래피로 완성되는 카드
- **사진만**: 이름 없이 `Merry Christmas` 헤드라인으로 완성
- **둘 다**: 원형 사진 프레임 + 이름 + 인사말의 클래식 구성
- 이름·보내는 사람은 실시간 반영, 긴 이름은 카드 폭에 맞게 자동 축소

### 2. 사진 업로드 & 프레임 조정
- 파일 선택 **또는 드래그 앤 드롭**(패널·카드 어디에 떨어뜨려도 됨)
- 미리보기 썸네일, **확대 슬라이더(1.00× ~ 2.60×)**, **카드 위에서 드래그해 위치 이동**
- `가운데로` 초기화, `빼기`로 사진 제거
- 20MB 이하 이미지 파일 검증, 잘못된 파일 안내 토스트

### 3. 성탄절 테마 4종
| 테마 | 분위기 |
| --- | --- |
| 클래식 레드 & 골드 | 벨벳 레드 + 금박 장식, 큰 원형 사진 |
| 코지 크림 폴라로이드 | 아이보리 종이 + 폴라로이드 프레임 + 마스킹 테이프 |
| 세이지 민트 폴라로이드 | 세이지 그린 종이 + 폴라로이드 프레임 (따뜻한 필름 감성) |
| 에메랄드 파인 | 딥 그린 + 골드 라인, 큰 원형 사진 |

배경 아트는 `images` 생성 도구로 만든 일러스트를 `src/assets/bg/`에 포함했습니다.

### 4. 인사말 & 프리셋
- 자유 입력(300자) + 클릭 한 번으로 채우는 감성 인사말 프리셋 4종
- 줄바꿈·문단 유지, 카드 폭(780px)에 맞춘 한글 줄바꿈, 넘칠 때 자동 축소·말줄임

### 5. 저장 · 공유
- **PNG로 저장**: Canvas에서 바로 1080 × 1350 PNG 생성 (폰트·이미지 깨짐 없음)
- **공유하기**: Web Share API 지원 환경(모바일 Safari/Chrome)에서는 이미지 파일 공유 시트,
  미지원 환경에서는 자연스럽게 PNG 다운로드로 안내

### 6. 반응형 UI
- 데스크톱: 설정 패널 + 미리보기 2단, 미리보기 sticky
- 모바일: 미리보기 → 설정 순서로 세로 배치
- 페이지 배경의 눈 내리는 효과(JavaScript 불필요, CSS 애니메이션 · `prefers-reduced-motion` 존중)

---

## 실행 방법

```bash
cd christmas-card-app
npm install
npm run dev        # http://localhost:5173
```

빌드 및 배포용 결과물:

```bash
npm run build      # dist/ 생성 (타입 체크 포함)
npm run preview    # 빌드 결과를 로컬에서 확인
```

> Node.js 18 이상 필요. `npm run build`는 `tsc -b && vite build`입니다.

### 배포
`dist/` 폴더를 정적 호스팅에 올리면 끝입니다. `vite.config.ts`의 `base: './'` 덕분에
루트 도메인이든 GitHub Pages의 하위 경로(`/repo-name/`)든 그대로 동작합니다.
Vercel/Netlify는 저장소를 연결하면 빌드 명령 `npm run build`, 출력 `dist`로 자동 인식됩니다.

---

## 프로젝트 구조

```
christmas-card-app/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── favicon.svg
└── src/
    ├── main.tsx            # React 진입점
    ├── App.tsx             # 상태 · 업로드 · 저장/공유 · UI
    ├── themes.ts           # 테마 4종 정의(색·레이아웃·배경)
    ├── cardRenderer.ts     # Canvas 카드 렌더러(레이아웃·텍스트·장식)
    ├── styles.css          # UI 스타일(반응형·눈 효과)
    ├── vite-env.d.ts
    └── assets/
        ├── bg/             # 테마 배경 일러스트 (classic · cozy · sage · emerald)
        └── fonts/          # Gowun Batang(한글) · Cormorant Garamond(라틴) 웹폰트
```

---

## 구현 메모

- **미리보기 = 저장 결과**: 화면의 `<canvas>`(1080×1350)에 그린 그대로 `toBlob('image/png')`로 저장합니다.
  DOM으로 만든 미리보기와 달리 폰트·이미지·CORS로 인한 차이가 생기지 않습니다.
- **웹폰트**: 한글 `Gowun Batang`(400/700)과 라틴 `Cormorant Garamond`(가변)를 WOFF2로 서브셋해
  `src/assets/fonts/`에 포함했습니다(외부 CDN 요청 없음). Canvas 렌더 전 `document.fonts.load()`로
  폰트 로딩을 보장합니다.
- **사진 맞춤**: `photoGeometry()`가 사진 비율·확대 배율로 이동 가능 범위를 계산해
  프레임(원/정사각) 밖으로 사진이 비지 않도록 클램프합니다. 프레임 반지름은 레이아웃마다 다릅니다
  (`CLASSIC_PHOTO_R` 206 = 카드 폭 대비 큰 원형, `POLAROID_PHOTO_R` 246 = 폴라로이드 정사각 사진).
- **텍스트**: 한글은 글자 단위, 영문은 단어 단위로 줄바꿈하고, 최대 줄 수를 넘으면
  폰트 크기를 줄인 뒤 말줄임합니다. 사진이 없을 때는 장식·이름·인사말을 한 덩어리로
  세로 중앙 정렬해 어떤 길이의 인사말도 균형 있게 배치합니다.
- **개인정보**: 사진은 브라우저 메모리(Object URL)에서만 사용되고 어디에도 업로드되지 않습니다.

## 브라우저 지원

Chrome · Edge · Safari 16+ · iOS Safari 16+ · Firefox 최신 버전.
Web Share(이미지 파일)는 iOS/Android 모바일 브라우저에서 동작하며, 데스크톱에서는 PNG 저장으로 대체됩니다.
