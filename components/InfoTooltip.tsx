import { useId, useState } from 'react';
import { HelpCircle } from 'lucide-react';

export default function InfoTooltip({ content }: { content: string }) {
  const id = useId();
  const [offset, setOffset] = useState<number | null>(null);

  function show(element: HTMLElement) {
    const { left, width } = element.getBoundingClientRect();
    const center = left + width / 2;
    const margin = Math.min(144, window.innerWidth / 2);
    setOffset(Math.max(margin, Math.min(window.innerWidth - margin, center)) - center);
  }

  return (
    <span className="relative ml-1 inline-flex items-center align-middle"
      onPointerEnter={event => show(event.currentTarget)} onPointerLeave={() => setOffset(null)}>
      <button type="button" aria-label="More information" aria-describedby={id}
        onFocus={event => show(event.currentTarget)} onBlur={() => setOffset(null)}
        onClick={event => show(event.currentTarget)}
        onKeyDown={event => { if (event.key === 'Escape') setOffset(null); }}
        className="cursor-help p-1 text-slate-600 hover:text-blue-700">
        <HelpCircle size={15} />
      </button>
      <span role="tooltip" id={id} hidden={offset === null}
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1 w-64 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl bg-white px-4 py-3 text-left text-sm font-normal tracking-normal text-slate-900 normal-case shadow-xl"
        style={{ marginLeft: offset ?? 0 }}>
        {content}
      </span>
    </span>
  );
}
