/**
 * One icon set: 24px grid, 1.5 stroke, current text color.
 * Directional icons carry `icon-dir` so they mirror in right-to-left pages.
 */
interface IconProps {
  size?: number;
  className?: string;
}

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

/** Points toward the end of the line: right in LTR, left in RTL. */
export function ArrowForward({ size = 18, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`icon-dir shrink-0 ${className}`}
    >
      <path d="M5 12h14m0 0l-5.5-5.5M19 12l-5.5 5.5" {...stroke} />
    </svg>
  );
}

/** Points toward the start of the line: left in LTR, right in RTL. */
export function ArrowBack({ size = 18, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`icon-dir shrink-0 ${className}`}
    >
      <path d="M19 12H5m0 0l5.5-5.5M5 12l5.5 5.5" {...stroke} />
    </svg>
  );
}

export function ArrowDown({ size = 18, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
    >
      <path d="M12 5v14m0 0l-5.5-5.5M12 19l5.5-5.5" {...stroke} />
    </svg>
  );
}

export function Download({ size = 18, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
    >
      <path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19.5h14" {...stroke} />
    </svg>
  );
}

export function Check({ size = 18, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" {...stroke} />
    </svg>
  );
}

export function Plus({ size = 18, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
    >
      <path d="M12 5v14M5 12h14" {...stroke} />
    </svg>
  );
}

export function Alert({ size = 16, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
    >
      <circle cx="12" cy="12" r="9" {...stroke} />
      <path d="M12 7.5v5.5M12 16.5v.01" {...stroke} />
    </svg>
  );
}

export function Moon({ size = 18, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
    >
      <path d="M15 3a9 9 0 1 0 6 15.7A8 8 0 0 1 15 3z" {...stroke} />
    </svg>
  );
}

/**
 * The product's signature: an eight-pointed star made of two squares, the shape
 * that marks Quran divisions in a mushaf. Used for the logo and for completed days.
 */
export function Star({
  size = 16,
  filled = false,
  className = '',
}: IconProps & { filled?: boolean }) {
  // Thin lines on a 24 grid keep both squares readable down to 14px.
  const paint = filled
    ? {
        fill: 'currentColor',
        stroke: 'currentColor',
        strokeWidth: 1,
        strokeLinejoin: 'round' as const,
      }
    : { ...stroke, strokeWidth: size >= 20 ? 1.25 : 1.5 };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
    >
      <path d="M5.5 5.5h13v13h-13z" {...paint} />
      <path d="M12 2.8L21.2 12 12 21.2 2.8 12z" {...paint} />
    </svg>
  );
}

/** Take one back: an arrow curling toward the start of the line. */
export function Undo({ size = 18, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`icon-dir shrink-0 ${className}`}
    >
      <path d="M9 14L4 9l5-5" {...stroke} />
      <path d="M4 9h10.5a5.5 5.5 0 010 11H11" {...stroke} />
    </svg>
  );
}

/** Back to zero: an open circle with its arrowhead. */
export function Reset({ size = 18, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
    >
      <path d="M4 12a8 8 0 108-8 8.6 8.6 0 00-6 2.5L4 8.5" {...stroke} />
      <path d="M4 4v4.5h4.5" {...stroke} />
    </svg>
  );
}
