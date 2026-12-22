import { useEffect, useMemo, useRef, useState } from 'react';

function prefersReducedMotion() {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
}

/**
 * Mandatory B11 tagline reveal section.
 * Words start in a muted tone and activate one at a time in reading order
 * using IntersectionObserver per word, or immediately under reduced motion.
 */
export function TaglineReveal({ lines, eyebrow = 'Why artists choose Artist Adda' }) {
  const tokens = useMemo(() => {
    const result = [];
    lines.forEach((line, lineIndex) => {
      const words = line.trim().split(/\s+/);
      words.forEach((word, wordIndex) => {
        result.push({
          key: `${lineIndex}-${wordIndex}`,
          word,
          lineBreakAfter: wordIndex === words.length - 1 && lineIndex < lines.length - 1,
        });
      });
    });
    return result;
  }, [lines]);

  const [activeCount, setActiveCount] = useState(() =>
    typeof IntersectionObserver === 'undefined' || prefersReducedMotion() ? tokens.length : 0,
  );
  const wordRefs = useRef([]);

  useEffect(() => {
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setActiveCount(tokens.length);
      return undefined;
    }

    const observers = [];
    wordRefs.current.forEach((node, index) => {
      if (!node) return;
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setActiveCount((prev) => Math.max(prev, index + 1));
              observer.disconnect();
              break;
            }
          }
        },
        { rootMargin: '0px 0px -15% 0px', threshold: 0.2 },
      );
      observer.observe(node);
      observers.push(observer);
    });

    return () => observers.forEach((obs) => obs.disconnect());
  }, [tokens.length]);

  return (
    <section className="tagline-reveal-section" aria-label="Core promise">
      <div className="container">
        <span className="section-index">{eyebrow}</span>
        <p className="tagline-reveal-copy heading-2">
          {tokens.map((item, idx) => {
            const isActive = idx < activeCount;
            return (
              <span key={item.key}>
                <span
                  ref={(el) => {
                    wordRefs.current[idx] = el;
                  }}
                  className={`tagline-word ${isActive ? 'is-active' : ''}`}
                  style={{ transitionDelay: `${Math.min(idx * 25, 250)}ms` }}
                >
                  {item.word}
                </span>
                {item.lineBreakAfter ? <br /> : ' '}
              </span>
            );
          })}
        </p>
      </div>
    </section>
  );
}

export default TaglineReveal;
