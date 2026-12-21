import type { ReactNode } from "react";

const icon = (children: ReactNode) =>
  function Icon() {
    return <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">{children}</svg>;
  };

export const MenuIcon = icon(<path d="M4 8h16M4 16h11" />);
export const HeartIcon = icon(<path d="M12 20S4 15 4 9a4.3 4.3 0 0 1 8-2a4.3 4.3 0 0 1 8 2c0 6-8 11-8 11z" />);
export const BagIcon = icon(<path d="M5 8h14l1 12H4zM9 8V7a3 3 0 0 1 6 0v1" />);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const CrossIcon = icon(<path d="M6 6l12 12M18 6L6 18" />);
export const ChevronLeftIcon = icon(<path d="M14.5 6l-6 6l6 6" />);
export const ChevronRightIcon = icon(<path d="M9.5 6l6 6l-6 6" />);
export const PauseIcon = icon(<path d="M9 6v12M15 6v12" />);
export const PlayIcon = icon(<path d="M8 5l11 7l-11 7z" />);
export const EyeIcon = icon(<><path d="M2.5 12s3.4-5.5 9.5-5.5s9.5 5.5 9.5 5.5s-3.4 5.5-9.5 5.5S2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.5" /></>);
export const SizeIcon = icon(<><path d="M5 19L19 5l2 2L7 21z" /><path d="M14.5 7.5l2 2M11.5 10.5l2 2M8.5 13.5l2 2" /></>);
export const InstagramIcon = icon(
  <><rect x="4" y="4" width="16" height="16" rx="4.5" /><circle cx="12" cy="12" r="3.6" /><path d="M16.6 7.4h.01" /></>,
);
export const StarIcon = ({ filled = true }: { filled?: boolean }) => (
  <svg viewBox="0 0 24 24" className="icon qv-star" aria-hidden="true" style={filled ? { fill: "currentColor", stroke: "none" } : undefined}>
    <path d="M12 2.8l2.8 5.8l6.4.9l-4.6 4.5l1.1 6.4L12 17.4l-5.7 3l1.1-6.4L2.8 9.5l6.4-.9z" />
  </svg>
);
export const SparkleIcon = icon(<path d="M12 3l2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1z" />);
export const RefreshIcon = icon(<><path d="M4 12a8 8 0 0 1 13.7-5.6L20 9" /><path d="M20 4v5h-5" /><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15" /><path d="M4 20v-5h5" /></>);
export const MessageIcon = icon(<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.8A8.5 8.5 0 1 1 21 11.5z" />);
