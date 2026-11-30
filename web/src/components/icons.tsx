// Small decorative icons (aria-hidden). Each takes `className` for size and inherits `currentColor`.
import type { ReactNode } from "react";

type IconProps = { className?: string };

function icon(path: ReactNode, stroke = false) {
  return function Icon({ className = "size-5" }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        aria-hidden="true"
        focusable="false"
        fill={stroke ? "none" : "currentColor"}
        stroke={stroke ? "currentColor" : undefined}
        strokeWidth={stroke ? 2 : undefined}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {path}
      </svg>
    );
  };
}

export const SunIcon = icon(
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </>,
  true,
);
export const MoonIcon = icon(<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />, true);
export const FlameIcon = icon(
  <path d="M12 2c.6 3.2-1 5-2.6 6.8C7.8 10.6 6 12.6 6 15.5A6 6 0 0 0 18 15.6c0-2.3-1-4.2-2.3-5.6-.2 1.4-.9 2.6-2 3.1.6-3.8-.4-8.2-1.7-11.1Z" />,
);
export const CheckIcon = icon(<path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 11-11-1.4-1.4z" />);
export const PlayIcon = icon(<path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z" />);
export const LockIcon = icon(
  <path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z" />,
);
export const CrownIcon = icon(<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5L3 7Z" />);
export const DiamondIcon = icon(<path d="M12 2 22 12 12 22 2 12z" />);
export const StarIcon = icon(<path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />);
export const BookIcon = icon(
  <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v16H6.5a1.5 1.5 0 0 0 0 3H20v1H6.5A3.5 3.5 0 0 1 3 18.5V5Z" />,
);
export const BoltIcon = icon(<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />);
export const CodeIcon = icon(
  <path d="M8.6 16.6 4 12l4.6-4.6L7.2 6 1.2 12l6 6 1.4-1.4Zm6.8 0L20 12l-4.6-4.6L16.8 6l6 6-6 6-1.4-1.4Z" />,
);

// Whiteboard toolbar, stroke style like Excalidraw's.
export const PointerIcon = icon(<path d="M6 3.5 18 12l-5.4 1.1L15.5 19l-2.3 1-2.9-5.8L6 18z" />, true);
export const RectIcon = icon(<rect x="4" y="4" width="16" height="16" rx="2.5" />, true);
export const DiamondOutlineIcon = icon(<path d="M12 3.5 20.5 12 12 20.5 3.5 12z" />, true);
export const EllipseIcon = icon(<circle cx="12" cy="12" r="8.5" />, true);
export const ArrowIcon = icon(<path d="M5 19 19 5M10 5h9v9" />, true);
export const LineIcon = icon(<path d="M5 19 19 5" />, true);
export const PencilIcon = icon(<path d="M4 20l1.2-4.6L16 4.6a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8zM14 6.6l3.4 3.4" />, true);
export const TextIcon = icon(<path d="M5 7V4.5h14V7M12 4.5v15M9 19.5h6" />, true);
export const EraserIcon = icon(<path d="M8 20h12M5.4 15.6 14.6 6.4a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 20H9.8zM9.5 11.5l5 5" />, true);
export const HandIcon = icon(
  <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5v-1a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V11m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-4.8-2.4L4.6 15.4a1.6 1.6 0 0 1 2.4-2z" />,
  true,
);
export const FillIcon = icon(
  <>
    <rect x="4" y="4" width="16" height="16" rx="2.5" />
    <path d="M4 12 12 4M4 19 19 4M11 20l9-9" />
  </>,
  true,
);
export const UndoIcon = icon(<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />, true);
export const RedoIcon = icon(<path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />, true);
export const TrashIcon = icon(<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />, true);
export const ClearBoardIcon = icon(
  <>
    <rect x="3" y="4" width="18" height="13" rx="2" />
    <path d="m9.5 8 5 5m0-5-5 5M8 21h8" />
  </>,
  true,
);
export const DownloadIcon = icon(<path d="M12 4v11m-5-5 5 5 5-5M5 20h14" />, true);
