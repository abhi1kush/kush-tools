import { useEffect, useRef, useState } from 'react';
import type { ToolDefinition } from '../tools/types';
import { ToolPosterCard } from './ToolPosterCard';

export function CategoryShelf({
  title,
  description,
  tools,
}: {
  title: string;
  description?: string;
  tools: ToolDefinition[];
}) {
  const scrollerRef = useRef<HTMLUListElement>(null);
  const [canScrollBackward, setCanScrollBackward] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }

    function updateScrollButtons() {
      const element = scrollerRef.current;
      if (!element) {
        return;
      }
      setCanScrollBackward(element.scrollLeft > 8);
      setCanScrollForward(element.scrollLeft + element.clientWidth < element.scrollWidth - 8);
    }

    updateScrollButtons();
    scroller.addEventListener('scroll', updateScrollButtons, { passive: true });
    const observer = new ResizeObserver(updateScrollButtons);
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener('scroll', updateScrollButtons);
      observer.disconnect();
    };
  }, [tools.length]);

  function scrollRow(direction: -1 | 1) {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const distance = Math.max(260, Math.round(scroller.clientWidth * 0.82));
    scroller.scrollBy({ left: direction * distance, behavior: 'smooth' });
  }

  return (
    <section className="category-shelf">
      <div className="shelf-heading">
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      <div className="shelf-row">
        {canScrollBackward ? (
          <button
            type="button"
            className="shelf-scroll shelf-scroll-back"
            aria-label={`Scroll ${title} backward`}
            onClick={() => scrollRow(-1)}
          >
            <Chevron direction="left" />
          </button>
        ) : null}
        <ul className="shelf-scroller" ref={scrollerRef}>
          {tools.map((tool) => (
            <li key={tool.id}>
              <ToolPosterCard tool={tool} />
            </li>
          ))}
        </ul>
        {canScrollForward ? (
          <button
            type="button"
            className="shelf-scroll shelf-scroll-forward"
            aria-label={`Scroll ${title} forward`}
            onClick={() => scrollRow(1)}
          >
            <Chevron direction="right" />
          </button>
        ) : null}
      </div>
    </section>
  );
}

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {direction === 'left' ? (
        <path
          d="M14.5 6.5 9 12l5.5 5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M9.5 6.5 15 12l-5.5 5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
