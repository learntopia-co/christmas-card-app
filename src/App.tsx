import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  CARD_H,
  CARD_W,
  CLASSIC_PHOTO_R,
  POLAROID_PHOTO_R,
  photoGeometry,
  renderCard,
} from './cardRenderer';
import { THEMES, type ThemeId } from './themes';

interface Preset {
  title: string;
  text: string;
}

const PRESETS: Preset[] = [
  {
    title: '따뜻한 연말 인사',
    text: '한 해 동안 고생 많으셨어요.\n따뜻한 불빛 아래에서 포근한 연말 보내시고,\n새해에는 웃을 일이 더 많기를 바랍니다.',
  },
  {
    title: '멀리서 전하는 마음',
    text: '메리 크리스마스!\n멀리 있어도 늘 고맙고 그리운 마음입니다.\n건강하고 행복한 연말 보내세요.',
  },
  {
    title: '소중한 분께',
    text: '소중한 분과 함께하는 크리스마스가 되기를 바랍니다.\n작은 카드에 큰 마음을 담아 전해요.',
  },
  {
    title: '감사와 새해 인사',
    text: '올해도 함께해 주셔서 감사합니다.\n남은 한 해 마음 편히 마무리하시고,\n복된 새해 맞이하세요.',
  },
];

const MESSAGE_LIMIT = 300;

type PhotoState = {
  url: string;
  img: HTMLImageElement;
  fileName: string;
};

type Toast = { id: number; text: string };

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** 배경 이미지 로더 (테마 전환 시 캐시 사용) */
function useLoadedImage(src: string | null): HTMLImageElement | null {
  const cache = useRef<Map<string, HTMLImageElement>>(new Map());
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!src) {
      setImage(null);
      return;
    }
    const cached = cache.current.get(src);
    if (cached) {
      setImage(cached);
      return;
    }
    setImage(null);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      cache.current.set(src, img);
      setImage(img);
    };
    img.src = src;
    return () => {
      img.onload = null;
    };
  }, [src]);

  return image;
}

const SNOWFLAKES = Array.from({ length: 36 }, (_, i) => {
  const size = 2 + Math.random() * 4.5;
  return {
    id: i,
    left: Math.random() * 100,
    size,
    duration: 14 + Math.random() * 18,
    delay: -Math.random() * 30,
    opacity: 0.25 + Math.random() * 0.55,
    drift: (Math.random() * 2 - 1) * 14,
  };
});

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [themeId, setThemeId] = useState<ThemeId>('classic');
  const [name, setName] = useState('');
  const [from, setFrom] = useState('');
  const [message, setMessage] = useState(PRESETS[0].text);
  const [photo, setPhoto] = useState<PhotoState | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [fileOver, setFileOver] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [busy, setBusy] = useState(false);

  const theme = useMemo(
    () => THEMES.find((t) => t.id === themeId) ?? THEMES[0],
    [themeId],
  );
  const background = useLoadedImage(theme.background);

  const dragState = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  /* 폰트 준비 (Canvas에서 한글/라틴 서체가 의도대로 그려지도록) */
  useEffect(() => {
    let alive = true;
    const faces = [
      '700 80px "Gowun Batang"',
      '400 32px "Gowun Batang"',
      '500 30px "Cormorant Garamond"',
      '600 30px "Cormorant Garamond"',
      'italic 500 30px "Cormorant Garamond"',
    ];
    const done = () => {
      if (alive) setFontsReady(true);
    };
    if (typeof document === 'undefined' || !('fonts' in document)) {
      done();
      return;
    }
    Promise.all(faces.map((f) => document.fonts.load(f, '가나다Merry2026')))
      .then(done)
      .catch(done);
    return () => {
      alive = false;
    };
  }, []);

  /* 실시간 카드 렌더링 */
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    renderCard(ctx, {
      theme,
      background,
      photo: photo?.img ?? null,
      name,
      from,
      message,
      zoom,
      offsetX: offset.x,
      offsetY: offset.y,
    });
  }, [theme, background, photo, name, from, message, zoom, offset, fontsReady]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  /* ---------------------------------------------------------------- */
  /* 사진                                                              */
  /* ---------------------------------------------------------------- */

  const acceptFile = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      if (file.type && !file.type.startsWith('image/')) {
        showToast('이미지 파일(JPG, PNG 등)만 올릴 수 있어요.');
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        showToast('20MB 이하 사진을 사용해 주세요.');
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        setPhoto((prev) => {
          if (prev) URL.revokeObjectURL(prev.url);
          return { url, img, fileName: file.name };
        });
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        showToast('사진을 넣었어요. 사진을 끌어 위치를 옮길 수 있어요.');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        showToast('사진을 불러오지 못했어요. 다른 파일로 시도해 주세요.');
      };
      img.src = url;
    },
    [showToast],
  );

  const removePhoto = useCallback(() => {
    setPhoto((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setFileOver(false);
      const file = Array.from(event.dataTransfer.files ?? [])[0];
      acceptFile(file);
    },
    [acceptFile],
  );

  /* 캔버스 등 페이지 다른 곳에 파일을 떨어뜨려도 브라우저가 페이지를 열지 않도록 */
  useEffect(() => {
    const prevent = (event: DragEvent) => event.preventDefault();
    window.addEventListener('dragover', prevent);
    window.addEventListener('drop', prevent);
    return () => {
      window.removeEventListener('dragover', prevent);
      window.removeEventListener('drop', prevent);
    };
  }, []);

  /* 사진 드래그 이동 */
  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!photo) return;
    dragState.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragState.current;
    if (!drag || !photo) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = CARD_W / rect.width;
    const geo = photoGeometry(
      photo.img,
      zoom,
      theme.layout === 'polaroid' ? POLAROID_PHOTO_R : CLASSIC_PHOTO_R,
    );
    const nextX = clamp(drag.ox + (event.clientX - drag.x) * scale, -geo.maxX, geo.maxX);
    const nextY = clamp(drag.oy + (event.clientY - drag.y) * scale, -geo.maxY, geo.maxY);
    setOffset({ x: nextX, y: nextY });
  };

  const endDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragState.current) return;
    dragState.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  /* ---------------------------------------------------------------- */
  /* 저장 · 공유                                                       */
  /* ---------------------------------------------------------------- */

  const safeFileName = useMemo(() => {
    const base = (name.trim() || 'merry-christmas').replace(/[\\/:*?"<>|\s]+/g, '-');
    return `christmas-card-${base}.png`;
  }, [name]);

  const canvasToBlob = () =>
    new Promise<Blob | null>((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        resolve(null);
        return;
      }
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });

  const downloadBlob = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeFileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      const blob = await canvasToBlob();
      if (!blob) {
        showToast('이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
        return;
      }
      downloadBlob(blob);
      showToast('카드를 PNG 파일로 저장했어요.');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    setBusy(true);
    try {
      const blob = await canvasToBlob();
      if (!blob) {
        showToast('이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
        return;
      }
      const file = new File([blob], safeFileName, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data?: { files?: File[] }) => boolean;
        share?: (data?: { files?: File[]; title?: string; text?: string }) => Promise<void>;
      };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: '성탄절 카드' });
        } catch (error) {
          if ((error as Error)?.name !== 'AbortError') {
            showToast('공유를 완료하지 못했어요. PNG로 저장합니다.');
            downloadBlob(blob);
          }
        }
      } else {
        downloadBlob(blob);
        showToast('이 브라우저는 공유를 지원하지 않아 PNG로 저장했어요.');
      }
    } finally {
      setBusy(false);
    }
  };

  /* ---------------------------------------------------------------- */

  return (
    <div className="app">
      <div className="snow" aria-hidden="true">
        {SNOWFLAKES.map((flake) => (
          <span
            key={flake.id}
            className="snowflake"
            style={{
              left: `${flake.left}%`,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              ['--drift' as string]: `${flake.drift}vw`,
            }}
          />
        ))}
      </div>

      <header className="site-header">
        <p className="eyebrow">
          <span aria-hidden="true">✦</span> Christmas Card Studio
        </p>
        <h1>성탄절 카드 만들기</h1>
        <p className="subtitle">
          이름만 넣어도, 사진을 더하면 더 특별하게. 만든 카드는 고해상도 PNG로 바로 저장할 수 있어요.
        </p>
      </header>

      <main className="layout">
        <section className="panel" aria-label="카드 설정">
          <div className="field">
            <div className="field-head">
              <span className="label">테마</span>
              <span className="field-note">분위기를 골라 보세요</span>
            </div>
            <div className="theme-grid" role="radiogroup" aria-label="카드 테마">
              {THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={item.id === themeId}
                  className={`theme-chip${item.id === themeId ? ' is-active' : ''}`}
                  style={{ backgroundImage: `url(${item.background})` }}
                  onClick={() => setThemeId(item.id)}
                >
                  <span className="theme-chip-scrim" />
                  <span className="theme-chip-text">
                    <strong>{item.name}</strong>
                    <em>{item.mood}</em>
                  </span>
                  <span className="theme-swatch" aria-hidden="true">
                    <i style={{ background: item.swatch[0] }} />
                    <i style={{ background: item.swatch[1] }} />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="name">
              이름 <span className="optional">받는 분 · 주인공</span>
            </label>
            <input
              id="name"
              type="text"
              value={name}
              maxLength={24}
              placeholder="예) 김민수"
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
            />
            <p className="hint">비워 두면 &lsquo;Merry Christmas&rsquo; 타이포그래피 카드로 완성돼요.</p>
          </div>

          <div className="field">
            <label className="label" htmlFor="from">
              보내는 사람 <span className="optional">선택</span>
            </label>
            <input
              id="from"
              type="text"
              value={from}
              maxLength={20}
              placeholder="예) 최태영"
              autoComplete="off"
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>

          <div className="field">
            <div className="field-head">
              <span className="label">사진</span>
              <span className="field-note">선택 · 드래그 앤 드롭 가능</span>
            </div>

            {!photo ? (
              <div
                className={`dropzone${fileOver ? ' is-over' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setFileOver(true);
                }}
                onDragLeave={() => setFileOver(false)}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click();
                }}
                aria-label="사진 올리기"
              >
                <span className="dropzone-icon" aria-hidden="true">
                  ❄
                </span>
                <strong>사진을 끌어다 놓거나 클릭해 올리기</strong>
                <span className="dropzone-sub">JPG · PNG · WEBP / 20MB 이하</span>
              </div>
            ) : (
              <div className="photo-editor">
                <div className="photo-row">
                  <img className="photo-thumb" src={photo.url} alt="올린 사진 미리보기" />
                  <div className="photo-meta">
                    <span className="photo-name" title={photo.fileName}>
                      {photo.fileName}
                    </span>
                    <span className="photo-tip">카드에서 사진을 끌면 위치가 바뀝니다.</span>
                  </div>
                  <button type="button" className="btn tiny" onClick={removePhoto}>
                    빼기
                  </button>
                </div>
                <label className="slider" htmlFor="zoom">
                  <span>확대</span>
                  <input
                    id="zoom"
                    type="range"
                    min={1}
                    max={2.6}
                    step={0.02}
                    value={zoom}
                    onChange={(event) => setZoom(Number(event.target.value))}
                  />
                  <span className="slider-value">{zoom.toFixed(2)}×</span>
                </label>
                <div className="photo-actions">
                  <button type="button" className="link" onClick={() => fileInputRef.current?.click()}>
                    사진 바꾸기
                  </button>
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      setZoom(1);
                      setOffset({ x: 0, y: 0 });
                    }}
                  >
                    가운데로
                  </button>
                  <span className="photo-actions-note" />
                </div>
              </div>
            )}
            <input
              ref={fileInputRef}
              className="visually-hidden"
              type="file"
              accept="image/*"
              onChange={(event) => {
                acceptFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </div>

          <div className="field">
            <div className="field-head">
              <label className="label" htmlFor="message">
                인사말
              </label>
              <span className="field-note">
                {message.length} / {MESSAGE_LIMIT}
              </span>
            </div>
            <div className="preset-row">
              {PRESETS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  className={`preset${message === preset.text ? ' is-active' : ''}`}
                  onClick={() => {
                    setMessage(preset.text);
                    showToast(`‘${preset.title}’ 인사말을 넣었어요.`);
                  }}
                >
                  {preset.title}
                </button>
              ))}
            </div>
            <textarea
              id="message"
              value={message}
              maxLength={MESSAGE_LIMIT}
              rows={5}
              placeholder="전하고 싶은 말을 적어 주세요."
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
        </section>

        <section className="stage" aria-label="카드 미리보기">
          <div className="card-frame" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
            <canvas
              ref={canvasRef}
              width={CARD_W}
              height={CARD_H}
              className={photo ? `card-canvas has-photo${dragging ? ' is-dragging' : ''}` : 'card-canvas'}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              aria-label="성탄절 카드 미리보기"
              role="img"
            />
          </div>

          <div className="stage-actions">
            <button type="button" className="btn primary" onClick={handleDownload} disabled={busy}>
              PNG로 저장
            </button>
            <button type="button" className="btn ghost" onClick={handleShare} disabled={busy}>
              공유하기
            </button>
          </div>
          <p className="stage-hint">
            1080 × 1350 고해상도 PNG · 인스타그램 스토리 비율(4:5)에 잘 맞아요.
          </p>
        </section>
      </main>

      <footer className="site-footer">
        <span>메리 크리스마스 · Happy Holidays</span>
        <span className="dot" aria-hidden="true">•</span>
        <span>모든 이미지는 내 브라우저 안에서만 만들어져요.</span>
      </footer>

      {toast && (
        <div key={toast.id} className="toast" role="status">
          {toast.text}
        </div>
      )}

    </div>
  );
}
