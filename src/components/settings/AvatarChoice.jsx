// Кружок аватарки в галерее настроек. Закрытая (lockedLevel) — серая, с замком
// и уровнем, на котором откроется; нажать на неё нельзя.
export default function AvatarChoice({ src, alt, index, selected, onPick, lockedLevel = null }) {
  const locked = lockedLevel != null;
  return (
    <button
      type="button"
      onClick={locked ? undefined : onPick}
      disabled={locked}
      aria-pressed={selected}
      title={locked ? `${alt}: откроется на ${lockedLevel} уровне` : alt}
      className={`relative aspect-square rounded-full ring-2 ring-offset-2 ring-offset-transparent transition-all ${
        selected ? 'ring-brand-400 shadow-lg shadow-brand-200' : locked ? 'ring-transparent cursor-not-allowed' : 'ring-transparent hover:ring-brand-300'
      }`}
      style={{ animation: `iconFadeIn 0.3s ease-out ${index * 0.04}s both` }}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        draggable="false"
        className={`w-full h-full rounded-full object-cover ${locked ? 'grayscale opacity-40 blur-[1px]' : ''}`}
      />
      {locked && (
        <span className="absolute inset-0 flex flex-col items-center justify-center text-gray-700">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          <span className="text-[10px] font-bold leading-none mt-0.5">ур. {lockedLevel}</span>
        </span>
      )}
    </button>
  );
}
