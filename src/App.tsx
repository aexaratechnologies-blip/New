import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ListVideo,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  LoadedFilmImages,
  preloadFilmArtwork,
  renderFilmFrame,
} from './film/renderer';
import { HorrorAudioEngine } from './film/soundEngine';
import {
  FILM_DURATION_SECONDS,
  SCENES,
  SceneSegment,
  clampFilmTime,
  formatTimecode,
  getActiveDialogue,
  getActiveScene,
} from './film/timeline';
import { SceneDrawer } from './components/SceneDrawer';
import { SubtitleOverlay } from './components/SubtitleOverlay';
import { TitleScreen } from './components/TitleScreen';

type TheaterMode = 'lobby' | 'playing' | 'paused' | 'ended';

export default function App() {
  const [mode, setMode] = useState<TheaterMode>('lobby');
  const [displayTime, setDisplayTime] = useState<number>(0);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(true);
  const [englishGloss, setEnglishGloss] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [artworkReady, setArtworkReady] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<LoadedFilmImages>({
    apartment: null,
    hotelExterior: null,
    hotelManager: null,
    corridorGirl: null,
    room309: null,
    mirrorGhost: null,
  });
  const audioRef = useRef<HorrorAudioEngine | null>(null);

  // High-frequency playback refs (avoid 60Hz React re-renders)
  const timeRef = useRef<number>(0);
  const playingRef = useRef<boolean>(false);
  const lastFrameTsRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef<number>(0);
  const hideTimerRef = useRef<number | null>(null);

  if (!audioRef.current) {
    audioRef.current = new HorrorAudioEngine();
  }

  const drawCurrentFrame = useCallback((t: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderFilmFrame(ctx, t, imagesRef.current);
  }, []);

  // Preload all 6 dark anime horror plates once
  useEffect(() => {
    let active = true;
    void preloadFilmArtwork().then((loaded) => {
      if (!active) return;
      imagesRef.current = loaded;
      setArtworkReady(true);
      drawCurrentFrame(timeRef.current);
    });
    return () => {
      active = false;
    };
  }, [drawCurrentFrame]);

  // Support ?autostart=1 and optional ?t=seconds for instant screening or testing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const startParam = Number(params.get('t') ?? '0');
      const startAt = Number.isFinite(startParam) ? clampFilmTime(startParam) : 0;
      timeRef.current = startAt;
      setDisplayTime(startAt);
      playingRef.current = true;
      lastFrameTsRef.current = null;
      setMode('playing');
    }
  }, []);

  const revealControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      if (playingRef.current) {
        setControlsVisible(false);
      }
    }, 3200);
  }, []);

  const startPlaybackAt = useCallback(
    async (startTime: number) => {
      const clamped = clampFilmTime(startTime);
      timeRef.current = clamped;
      setDisplayTime(clamped);
      lastFrameTsRef.current = null;
      playingRef.current = true;
      setMode('playing');
      revealControlsTemporarily();

      await audioRef.current?.unlock();
      audioRef.current?.setMuted(muted);
      audioRef.current?.resetTriggersForTime(clamped);
      drawCurrentFrame(clamped);
    },
    [drawCurrentFrame, muted, revealControlsTemporarily]
  );

  const togglePlayPause = useCallback(async () => {
    if (mode === 'ended') {
      await startPlaybackAt(0);
      return;
    }
    if (playingRef.current) {
      playingRef.current = false;
      setMode('paused');
      setControlsVisible(true);
      audioRef.current?.pause();
    } else {
      await audioRef.current?.unlock();
      audioRef.current?.setMuted(muted);
      playingRef.current = true;
      lastFrameTsRef.current = null;
      setMode('playing');
      revealControlsTemporarily();
    }
  }, [mode, muted, revealControlsTemporarily, startPlaybackAt]);

  const seekTo = useCallback(
    (newTime: number) => {
      const clamped = clampFilmTime(newTime);
      timeRef.current = clamped;
      setDisplayTime(clamped);
      lastFrameTsRef.current = null;
      audioRef.current?.resetTriggersForTime(clamped);
      drawCurrentFrame(clamped);
      if (mode === 'ended' && clamped < FILM_DURATION_SECONDS) {
        setMode('paused');
      }
    },
    [drawCurrentFrame, mode]
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial inside sandboxed iframes
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Main continuous 60fps animation loop (renders canvas continuously without 60Hz React state churn)
  useEffect(() => {
    if (mode === 'lobby') return;

    let rafId = 0;
    const tick = (now: number) => {
      if (playingRef.current) {
        if (lastFrameTsRef.current === null) {
          lastFrameTsRef.current = now;
        }
        const dt = Math.min(0.1, (now - lastFrameTsRef.current) / 1000);
        lastFrameTsRef.current = now;
        const nextTime = timeRef.current + dt;

        if (nextTime >= FILM_DURATION_SECONDS) {
          timeRef.current = FILM_DURATION_SECONDS;
          playingRef.current = false;
          setDisplayTime(FILM_DURATION_SECONDS);
          setMode('ended');
          setControlsVisible(true);
          audioRef.current?.pause();
        } else {
          timeRef.current = nextTime;
          audioRef.current?.update(nextTime, true);
          if (now - lastUiSyncRef.current >= 100) {
            lastUiSyncRef.current = now;
            setDisplayTime(nextTime);
          }
        }
      } else {
        lastFrameTsRef.current = null;
      }

      drawCurrentFrame(timeRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    drawCurrentFrame(timeRef.current);
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [drawCurrentFrame, mode]);

  // Keyboard shortcuts during screening
  useEffect(() => {
    if (mode === 'lobby') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlayPause();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      } else if (e.key === 'c' || e.key === 'C') {
        setSubtitlesEnabled((v) => !v);
      } else if (e.key === 'f' || e.key === 'F') {
        void toggleFullscreen();
      } else if (e.key === 'ArrowRight') {
        seekTo(timeRef.current + 5);
      } else if (e.key === 'ArrowLeft') {
        seekTo(timeRef.current - 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, seekTo, toggleFullscreen, toggleMute, togglePlayPause]);

  if (mode === 'lobby') {
    return (
      <div data-state="lobby">
        <TitleScreen
          artworkReady={artworkReady}
          onStartFilm={() => void startPlaybackAt(0)}
          onStartAtScene={(start) => void startPlaybackAt(start)}
        />
      </div>
    );
  }

  const activeScene = getActiveScene(displayTime);
  const activeCue = getActiveDialogue(displayTime);
  const progressPct = (displayTime / FILM_DURATION_SECONDS) * 100;

  return (
    <div
      ref={stageRef}
      data-state={mode}
      data-scene={activeScene.number}
      onMouseMove={revealControlsTemporarily}
      className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-[#020203] select-none"
    >
      {/* Continuous 16:9 Cinema Canvas Stage */}
      <div className="relative flex h-full w-full items-center justify-center">
        <div className="relative aspect-video max-h-full w-full max-w-[177.78vh] overflow-hidden bg-black shadow-2xl">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            data-testid="film-canvas"
            onClick={() => void togglePlayPause()}
            className="h-full w-full cursor-pointer object-contain"
          />

          {/* Synchronized Hindi Subtitles with Red-Highlighted Horror Words */}
          <SubtitleOverlay
            cue={activeCue}
            visible={subtitlesEnabled}
            showEnglishGloss={englishGloss}
            controlsVisible={controlsVisible || mode !== 'playing'}
          />

          {/* End-of-Film Replay Overlay */}
          {mode === 'ended' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/70 px-6 text-center backdrop-blur-[2px]">
              <p className="font-display text-3xl font-bold tracking-[0.18em] text-white sm:text-5xl">
                ROOM NO. 309
              </p>
              <p className="font-display mt-2 text-sm tracking-[0.26em] text-rose-500">
                THE LAST RECORDING
              </p>
              <div className="mt-8 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => void startPlaybackAt(0)}
                  className="inline-flex items-center gap-2 rounded-lg bg-rose-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-rose-600 focus-visible:outline-2 focus-visible:outline-rose-500"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Watch Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.pause();
                    setMode('lobby');
                  }}
                  className="rounded-lg border border-zinc-700 bg-zinc-950/80 px-5 py-3 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
                >
                  Title Screen
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Subtle Top Cinema Bar (auto-hides during uninterrupted playback) */}
      <header
        className={`absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-6 bg-gradient-to-b from-black/90 via-black/50 to-transparent px-5 py-4 transition-opacity duration-300 sm:px-8 ${
          controlsVisible || mode !== 'playing' ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => {
              playingRef.current = false;
              audioRef.current?.pause();
              setMode('lobby');
            }}
            className="font-display shrink-0 text-sm font-bold tracking-[0.16em] whitespace-nowrap text-zinc-100 transition-colors hover:text-rose-400"
          >
            ROOM NO. 309
          </button>
          <span aria-hidden="true" className="text-zinc-600">
            ·
          </span>
          <span className="truncate text-xs font-medium text-zinc-300">
            Scene {activeScene.number}: {activeScene.title}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open film chapters"
          className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border border-zinc-800 bg-black/65 px-3.5 py-2 text-xs font-medium whitespace-nowrap text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white focus-visible:outline-2 focus-visible:outline-rose-500"
        >
          <ListVideo className="h-4 w-4" />
          <span>Scenes</span>
        </button>
      </header>

      {/* Bottom Cinema Transport Controls (auto-hides on mouse idle) */}
      <div
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-5 pt-10 pb-4 transition-opacity duration-300 sm:px-8 ${
          controlsVisible || mode !== 'playing' ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="mx-auto max-w-6xl">
          {/* Continuous 6:00 Scrubber with subtle 7-scene tick marks */}
          <div className="relative flex items-center py-2">
            <div className="pointer-events-none absolute inset-x-0 h-1 rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-rose-600"
                style={{ width: `${progressPct}%` }}
              />
              {SCENES.slice(1).map((scene) => (
                <span
                  key={scene.id}
                  style={{ left: `${(scene.start / FILM_DURATION_SECONDS) * 100}%` }}
                  className="absolute top-1/2 h-2.5 w-[2px] -translate-y-1/2 bg-zinc-500/80"
                />
              ))}
            </div>
            <input
              type="range"
              aria-label="Film timeline scrubber"
              min={0}
              max={FILM_DURATION_SECONDS}
              step={0.1}
              value={displayTime}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="cinema-scrubber relative z-10 w-full"
            />
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => void togglePlayPause()}
                aria-label={mode === 'playing' ? 'Pause film' : 'Play film'}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900/90 text-white transition-colors hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-rose-500"
              >
                {mode === 'playing' ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={() => void startPlaybackAt(0)}
                aria-label="Restart film"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white focus-visible:outline-2 focus-visible:outline-rose-500"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white focus-visible:outline-2 focus-visible:outline-rose-500"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-500" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>

              <span
                data-testid="timecode"
                className="font-mono-tabular ml-1 text-xs font-medium text-zinc-300"
              >
                {formatTimecode(displayTime)} / {formatTimecode(FILM_DURATION_SECONDS)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubtitlesEnabled((v) => !v)}
                aria-label={subtitlesEnabled ? 'Hide Hindi subtitles' : 'Show Hindi subtitles'}
                aria-pressed={subtitlesEnabled}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
                  subtitlesEnabled
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                <Subtitles className="h-4 w-4" />
                <span className="hidden sm:inline">Hindi Subtitles</span>
              </button>

              {subtitlesEnabled && (
                <button
                  type="button"
                  onClick={() => setEnglishGloss((v) => !v)}
                  aria-label="Toggle English translation line"
                  aria-pressed={englishGloss}
                  className={`h-10 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
                    englishGloss
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  EN Gloss
                </button>
              )}

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white focus-visible:outline-2 focus-visible:outline-rose-500"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <SceneDrawer
        open={drawerOpen}
        activeSceneNumber={activeScene.number}
        onSelectScene={(scene: SceneSegment) => void startPlaybackAt(scene.start)}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
