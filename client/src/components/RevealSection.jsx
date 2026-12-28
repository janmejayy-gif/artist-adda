import { motion } from 'framer-motion';

export const STUDIO_EASE = [0.22, 1, 0.36, 1];
const hasIO = typeof IntersectionObserver !== 'undefined';

/**
 * Smoothly reveals a section once when it enters the viewport.
 * Honors prefers-reduced-motion via MotionConfig in App.jsx.
 */
export function RevealSection({ children, className = '', as = 'section', delay = 0, ...props }) {
  if (!hasIO) {
    const Tag = as;
    return (
      <Tag className={className} {...props}>
        {children}
      </Tag>
    );
  }
  const Component = motion[as] || motion.section;
  return (
    <Component
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.55, delay, ease: STUDIO_EASE }}
      className={className}
      {...props}
    >
      {children}
    </Component>
  );
}

export function MotionStagger({ children, className = '', ...props }) {
  if (!hasIO) {
    return (
      <div className={className} {...props}>
        {children}
      </div>
    );
  }
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: 0.055 },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function MotionItem({ children, className = '', as = 'article', ...props }) {
  if (!hasIO) {
    const Tag = as;
    return (
      <Tag className={className} {...props}>
        {children}
      </Tag>
    );
  }
  const Component = motion[as] || motion.article;
  return (
    <Component
      variants={{
        hidden: { opacity: 0, y: 14 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.45, ease: STUDIO_EASE },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </Component>
  );
}

export default RevealSection;
