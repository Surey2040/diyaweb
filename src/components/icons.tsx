import type { ReactNode } from "react";

const icon = (children: ReactNode) =>
  function Icon() {
    return <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">{children}</svg>;
  };

export const MenuIcon = icon(<path d="M4 8h16M4 16h11" />);
export const HeartIcon = icon(<path d="M12 20S4 15 4 9a4.3 4.3 0 0 1 8-2a4.3 4.3 0 0 1 8 2c0 6-8 11-8 11z" />);
export const BagIcon = icon(<path d="M5 8h14l1 12H4zM9 8V7a3 3 0 0 1 6 0v1" />);
export const SearchIcon = icon(<><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>);
export const UserIcon = icon(<><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20.5c1-3.8 4-5.8 7.5-5.8s6.5 2 7.5 5.8" /></>);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const CrossIcon = icon(<path d="M6 6l12 12M18 6L6 18" />);
export const TrashIcon = icon(<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />);
export const ChevronLeftIcon = icon(<path d="M14.5 6l-6 6l6 6" />);
export const ArrowLeftIcon = icon(<path d="M19 12H5M11 6l-6 6l6 6" />);
export const ShareIcon = icon(<path d="M12 15V4M8 8l4-4l4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" />);
export const ArrowRightIcon = icon(<path d="M5 12h14M13 6l6 6l-6 6" />);
export const ClockIcon = icon(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>);
export const MailIcon = icon(<><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M4 7l8 6l8-6" /></>);
export const FilterIcon = icon(<path d="M4 7h16M7 12h10M10 17h4" />);
export const ChevronRightIcon = icon(<path d="M9.5 6l6 6l-6 6" />);
export const ChevronDownIcon = icon(<path d="M6 9.5l6 6l6-6" />);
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
export const TruckIcon = icon(<><path d="M2 7h11v9H2zM13 10h4.2l2.8 3v3h-7z" /><circle cx="6.5" cy="17.5" r="1.5" /><circle cx="16.5" cy="17.5" r="1.5" /></>);
export const VideoIcon = icon(<><rect x="3" y="6.5" width="13" height="11" rx="2.5" /><path d="M16 10l5-2.5v9L16 14z" /></>);
export const PinIcon = icon(<><path d="M12 21s-6-5.7-6-10.2A6 6 0 1 1 18 10.8C18 15.3 12 21 12 21z" /><circle cx="12" cy="10.5" r="2.2" /></>);
export const ShieldIcon = icon(<><path d="M12 3l7 3v5.5c0 4.5-3 7.8-7 9.5c-4-1.7-7-5-7-9.5V6z" /><path d="M9.5 12l1.8 1.8l3.5-3.8" /></>);
export const CheckBadgeIcon = () => (
  <svg viewBox="0 0 24 24" className="icon ig-verified" aria-hidden="true">
    <path fill="currentColor" stroke="none" d="M12 2l2.3 1.7l2.9-.2l1 2.7l2.5 1.5l-.8 2.8l1 2.7l-2.3 1.8l-.6 2.9l-2.9.2L12 20l-2.3-1.9l-2.9-.2l-.6-2.9l-2.3-1.8l1-2.7l-.8-2.8l2.5-1.5l1-2.7l2.9.2z" />
    <path d="M9 12l2 2l4-4" stroke="#ffffff" strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const LayersIcon = icon(<><rect x="7" y="7" width="12" height="12" rx="2.5" /><path d="M15 4H7.5A3.5 3.5 0 0 0 4 7.5V15" /></>);
export const HomeIcon = icon(<><path d="M3.5 10.5L12 3.5l8.5 7V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z" /></>);
export const GridIcon = icon(<><rect x="4" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" /></>);
