// Загрузка в неоморфизме: вдавленное кольцо, по нему бежит дуга, в центре лого.
export default function NeuLoader({ label = 'Загрузка…', className = '' }) {
  return (
    <div className={`flex flex-col items-center gap-5 ${className}`} role="status" aria-live="polite">
      <div className="relative w-24 h-24 rounded-full neu-pressed">
        <div className="absolute inset-0 rounded-full neu-spinner-arc" aria-hidden="true" />
        <div className="absolute inset-[18px] rounded-full neu-raised-sm flex items-center justify-center">
          <img src="/icon/logo-mark.png" alt="" className="w-8 h-auto" draggable="false" />
        </div>
      </div>
      <span className="text-sm font-medium neu-muted">{label}</span>
    </div>
  );
}
