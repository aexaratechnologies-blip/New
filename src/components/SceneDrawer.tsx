import { X } from 'lucide-react';
import { SCENES, SceneSegment, formatTimecode } from '../film/timeline';

interface SceneDrawerProps {
  open: boolean;
  activeSceneNumber: number;
  onSelectScene: (scene: SceneSegment) => void;
  onClose: () => void;
}

export function SceneDrawer({
  open,
  activeSceneNumber,
  onSelectScene,
  onClose,
}: SceneDrawerProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Film Chapters"
      className="fixed inset-0 z-40 flex justify-end bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-zinc-800/90 bg-[#0b0b0d] p-6 text-zinc-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-zinc-100">
              Continuous Timeline
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              7 Scenes · 06:00 Unbroken Cut
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chapters drawer"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white focus-visible:outline-2 focus-visible:outline-rose-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav
          aria-label="Scene index"
          className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1"
        >
          {SCENES.map((scene) => {
            const isActive = scene.number === activeSceneNumber;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => {
                  onSelectScene(scene);
                  onClose();
                }}
                className={`w-full rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-rose-500 ${
                  isActive
                    ? 'border-rose-600/80 bg-rose-950/25'
                    : 'border-zinc-800/80 bg-zinc-950/60 hover:border-zinc-700 hover:bg-zinc-900/70'
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-semibold text-zinc-100">
                    {String(scene.number).padStart(2, '0')}. {scene.title}
                  </span>
                  <span className="font-mono-tabular shrink-0 text-xs text-zinc-400">
                    {formatTimecode(scene.start)}–{formatTimecode(scene.end)}
                  </span>
                </div>
                <p className="font-hindi mt-1 text-xs text-rose-400/90">
                  {scene.hindiTitle}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  {scene.summary}
                </p>
              </button>
            );
          })}
        </nav>
      </aside>
    </div>
  );
}
