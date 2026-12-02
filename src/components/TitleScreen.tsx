import { Play, Volume2 } from 'lucide-react';
import { FILM_ARTWORK } from '../film/assets';
import { SCENES, formatTimecode } from '../film/timeline';

interface TitleScreenProps {
  onStartFilm: () => void;
  onStartAtScene: (startTime: number) => void;
  artworkReady: boolean;
}

export function TitleScreen({
  onStartFilm,
  onStartAtScene,
  artworkReady,
}: TitleScreenProps) {
  return (
    <main className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#050505] text-[#F4F4F5]">
      {/* Full-bleed dark anime horror poster backdrop with measured contrast scrim */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <img
          src={FILM_ARTWORK.corridorGirl}
          alt="Dark abandoned hotel corridor leading to Room 309"
          referrerPolicy="no-referrer"
          className="h-full w-full scale-105 object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#050505] via-[#050505]/86 to-[#050505]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-transparent to-[#050505]/70" />
      </div>

      {/* Minimal Top Bar Contract (single wordmark, clean nav links, single CTA) */}
      <header className="relative z-10 mx-auto flex w-full max-w-[1280px] items-center justify-between gap-8 px-6 py-6 sm:px-10">
        <span className="font-display shrink-0 text-base font-bold tracking-[0.2em] whitespace-nowrap text-zinc-100">
          ROOM NO. 309
        </span>

        <nav
          aria-label="Film sections"
          className="hidden items-center gap-7 text-sm font-medium text-zinc-400 md:flex"
        >
          <button
            type="button"
            onClick={() => onStartAtScene(0)}
            className="shrink-0 whitespace-nowrap transition-colors hover:text-zinc-100"
          >
            The Call
          </button>
          <button
            type="button"
            onClick={() => onStartAtScene(50)}
            className="shrink-0 whitespace-nowrap transition-colors hover:text-zinc-100"
          >
            Royal Crown Hotel
          </button>
          <button
            type="button"
            onClick={() => onStartAtScene(100)}
            className="shrink-0 whitespace-nowrap transition-colors hover:text-zinc-100"
          >
            The Corridor
          </button>
          <button
            type="button"
            onClick={() => onStartAtScene(215)}
            className="shrink-0 whitespace-nowrap transition-colors hover:text-zinc-100"
          >
            The Truth
          </button>
        </nav>

        <button
          type="button"
          onClick={onStartFilm}
          className="shrink-0 rounded-lg border border-zinc-700/80 bg-zinc-950/80 px-4 py-2 text-xs font-medium whitespace-nowrap text-zinc-100 transition-colors hover:border-rose-600 hover:bg-rose-950/40 focus-visible:outline-2 focus-visible:outline-rose-500"
        >
          Play From Start
        </button>
      </header>

      {/* Main Cinema Hero Split */}
      <section className="relative z-10 mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-12 px-6 py-8 sm:px-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-zinc-400">
            <span>2D Animated Psychological Horror</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">06:00 Continuous Cut</span>
            <span aria-hidden="true">·</span>
            <span>Hindi Audio &amp; Subtitles</span>
          </div>

          <h1
            className="font-display mt-5 text-4xl leading-[1.08] font-bold tracking-tight text-white sm:text-5xl lg:text-6xl"
            style={{ textWrap: 'balance' }}
          >
            Room No. 309
          </h1>
          <p className="font-display mt-2 text-lg font-medium tracking-[0.22em] text-rose-500 sm:text-xl">
            THE LAST RECORDING
          </p>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-zinc-300">
            At 2:17 AM, investigative journalist Arjun receives a frantic voice
            message from his younger sister who vanished seven years ago—pleading
            for help from Room 309 of the abandoned Royal Crown Hotel.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={onStartFilm}
              className="inline-flex min-h-[48px] items-center gap-3 rounded-lg bg-rose-700 px-7 py-3.5 text-sm font-semibold whitespace-nowrap text-white shadow-lg shadow-rose-950/40 transition-all hover:bg-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Watch Full Film</span>
            </button>

            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Volume2 className="h-4 w-4 text-zinc-500" />
              <span>Headphones recommended for horror sound design</span>
            </div>
          </div>

          {/* Unboxed Cast Metadata Strip */}
          <div className="mt-10 grid max-w-xl grid-cols-3 gap-6 border-t border-zinc-800/80 pt-6">
            <div>
              <p className="text-xs text-zinc-500">Protagonist</p>
              <p className="mt-1 text-sm font-semibold text-zinc-100">Arjun</p>
              <p className="mt-0.5 text-xs text-zinc-400">Investigative Journalist</p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Apparition</p>
              <p className="mt-1 text-sm font-semibold text-zinc-100">The Girl</p>
              <p className="mt-0.5 text-xs text-zinc-400">Room 309</p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Caretaker</p>
              <p className="mt-1 text-sm font-semibold text-zinc-100">Hotel Manager</p>
              <p className="mt-0.5 text-xs text-zinc-400">Royal Crown Hotel</p>
            </div>
          </div>
        </div>

        {/* Right Preview Frame */}
        <div className="lg:col-span-5">
          <div className="relative overflow-hidden rounded-xl border border-zinc-800/90 bg-zinc-950 shadow-2xl">
            <div className="aspect-video w-full overflow-hidden">
              <img
                src={FILM_ARTWORK.mirrorGhost}
                alt="Dark anime horror still from Room No. 309"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="border-t border-zinc-800/80 bg-[#09090b] p-5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>7 Continuous Chapters</span>
                <span className="font-mono-tabular">
                  {artworkReady ? '00:00 – 06:00' : 'Preparing Film...'}
                </span>
              </div>
              <div className="mt-3 space-y-1">
                {SCENES.map((scene) => (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => onStartAtScene(scene.start)}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white"
                  >
                    <span className="truncate">
                      {String(scene.number).padStart(2, '0')}. {scene.title}
                    </span>
                    <span className="font-mono-tabular ml-3 shrink-0 text-zinc-500">
                      {formatTimecode(scene.start)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-4 border-t border-zinc-900 px-6 py-5 text-xs text-zinc-500 sm:px-10">
        <span>Room No. 309 – The Last Recording</span>
        <span>Contains sudden jump scares, flashing visuals, and psychological horror</span>
      </footer>
    </main>
  );
}
