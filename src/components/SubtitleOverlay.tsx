import { DialogueCue, splitSubtitleTokens } from '../film/timeline';

interface SubtitleOverlayProps {
  cue: DialogueCue | null;
  visible: boolean;
  showEnglishGloss: boolean;
  controlsVisible: boolean;
}

export function SubtitleOverlay({
  cue,
  visible,
  showEnglishGloss,
  controlsVisible,
}: SubtitleOverlayProps) {
  if (!visible || !cue) return null;

  const tokens = splitSubtitleTokens(cue.hindiText, cue.redHighlights);

  return (
    <div
      data-testid="subtitle-overlay"
      aria-live="polite"
      className={`pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center px-6 text-center transition-all duration-200 ${
        controlsVisible ? 'bottom-[15%]' : 'bottom-[7%]'
      }`}
    >
      <div className="max-w-4xl rounded-md bg-black/55 px-5 py-2.5 backdrop-blur-[2px]">
        <p className="mb-1 text-[11px] font-medium tracking-[0.16em] text-zinc-400">
          {cue.speakerLabel}
        </p>
        <p className="font-hindi subtitle-outline text-xl leading-snug font-bold tracking-[0.01em] text-white sm:text-2xl md:text-[28px]">
          {tokens.map((tok, idx) =>
            tok.highlighted ? (
              <span key={idx} className="text-red-500">
                {tok.text}
              </span>
            ) : (
              <span key={idx}>{tok.text}</span>
            )
          )}
        </p>
        {showEnglishGloss && (
          <p className="subtitle-outline mt-1 text-xs font-medium tracking-wide text-zinc-300/90 sm:text-sm">
            {cue.englishMeaning}
          </p>
        )}
      </div>
    </div>
  );
}
