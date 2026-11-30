import classicBg from './assets/bg/classic.jpg';
import cozyBg from './assets/bg/cozy.jpg';
import sageBg from './assets/bg/sage.jpg';
import emeraldBg from './assets/bg/emerald.jpg';

export type ThemeId = 'classic' | 'cozy' | 'sage' | 'emerald';
export type LayoutId = 'classic' | 'polaroid';

export interface CardTheme {
  id: ThemeId;
  name: string;
  mood: string;
  background: string;
  layout: LayoutId;
  /** 카드 배경(이미지 로딩 전) 색 */
  fallback: string;
  /** 이름 · 큰 제목 */
  ink: string;
  /** 인사말 본문 */
  body: string;
  /** 상단 캡션 · 연도 */
  caption: string;
  /** 장식 · 테두리 */
  accent: string;
  /** 비네트(가독성 확보) 색 */
  scrim: string;
  /** 사진 테두리 */
  ring: string;
  /** 폴라로이드 종이 */
  paper: string;
  /** 폴라로이드 안 글자 */
  paperInk: string;
  /** 폴라로이드 마스킹 테이프 */
  tape: string;
  /** 테마 선택 카드용 대표색 */
  swatch: [string, string];
}

/* 테마 노출 순서: 2×2 그리드 상단에 폴라로이드 2종, 하단에 클래식 2종 */
export const THEMES: CardTheme[] = [
  {
    id: 'cozy',
    name: '코지 크림 폴라로이드',
    mood: '아이보리 종이 · 필름 감성',
    background: cozyBg,
    layout: 'polaroid',
    fallback: '#F3E9D6',
    ink: '#4A3726',
    body: '#5C4632',
    caption: '#A97846',
    accent: '#BE8E58',
    scrim: '#FFF8EB',
    ring: '#D8C3A2',
    paper: '#FFFDF8',
    paperInk: '#7A5A3A',
    tape: '#F2E3C4',
    swatch: ['#F3E9D6', '#BE8E58'],
  },
  {
    id: 'sage',
    name: '세이지 민트 폴라로이드',
    mood: '세이지 그린 종이 · 필름 감성',
    background: sageBg,
    layout: 'polaroid',
    fallback: '#E7EDDF',
    ink: '#33452F',
    body: '#465741',
    caption: '#5F7A55',
    accent: '#8CA37A',
    scrim: '#F7FAF0',
    ring: '#CBD8BC',
    paper: '#FDFCF6',
    paperInk: '#4E6246',
    tape: '#EFE4C9',
    swatch: ['#E7EDDF', '#8CA37A'],
  },
  {
    id: 'classic',
    name: '클래식 레드 & 골드',
    mood: '벨벳 레드 · 금박 장식',
    background: classicBg,
    layout: 'classic',
    fallback: '#4b0b16',
    ink: '#F7E4BA',
    body: '#EBD8B6',
    caption: '#D8B071',
    accent: '#E4C07C',
    scrim: '#2C040C',
    ring: '#EACB8B',
    paper: '#FBF4E6',
    paperInk: '#6B4A2B',
    tape: '#F2E3C4',
    swatch: ['#5E0B18', '#E4C07C'],
  },
  {
    id: 'emerald',
    name: '에메랄드 파인',
    mood: '딥 그린 · 골드 라인',
    background: emeraldBg,
    layout: 'classic',
    fallback: '#0a2a1e',
    ink: '#F7ECCB',
    body: '#E9DEC2',
    caption: '#CFBB8A',
    accent: '#DEC791',
    scrim: '#041C14',
    ring: '#E6D3A2',
    paper: '#FAF6EA',
    paperInk: '#4F4230',
    tape: '#F2E3C4',
    swatch: ['#0C2B1F', '#DEC791'],
  },
];

export const THEME_BY_ID: Record<ThemeId, CardTheme> = THEMES.reduce(
  (acc, theme) => ({ ...acc, [theme.id]: theme }),
  {} as Record<ThemeId, CardTheme>,
);
