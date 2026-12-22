/**
 * Inline SVG icon set — single stroke weight, currentColor, no icon font and no
 * emoji. Sized by the `size` prop; defaults to 18px.
 */
const base = (size) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
});

export const PlayIcon = ({ size = 18 }) => (
  <svg {...base(size)} fill="currentColor" stroke="none">
    <path d="M8 5.5v13l11-6.5z" />
  </svg>
);

export const PauseIcon = ({ size = 18 }) => (
  <svg {...base(size)} fill="currentColor" stroke="none">
    <rect x="7" y="5" width="3.5" height="14" rx="0.5" />
    <rect x="13.5" y="5" width="3.5" height="14" rx="0.5" />
  </svg>
);

export const ArrowRightIcon = ({ size = 16 }) => (
  <svg {...base(size)}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
);

export const ArrowUpRightIcon = ({ size = 14 }) => (
  <svg {...base(size)}>
    <path d="M7 17 17 7M9 7h8v8" />
  </svg>
);

export const BellIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7" />
    <path d="M10.3 20a2 2 0 0 0 3.4 0" />
  </svg>
);

export const MenuIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);

export const CloseIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const CheckIcon = ({ size = 16 }) => (
  <svg {...base(size)}>
    <path d="M4 12.5 9 17.5 20 6.5" />
  </svg>
);

export const LockIcon = ({ size = 16 }) => (
  <svg {...base(size)}>
    <rect x="4.5" y="10.5" width="15" height="9.5" rx="1.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </svg>
);

export const SearchIcon = ({ size = 16 }) => (
  <svg {...base(size)}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </svg>
);

export const UploadIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
  </svg>
);

export const MusicIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <circle cx="7" cy="18" r="2.5" />
    <circle cx="18" cy="15.5" r="2.5" />
    <path d="M9.5 18V6.5L20.5 4v11.5" />
  </svg>
);

export const ShieldIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <path d="M12 3 5 6v6c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6z" />
    <path d="M9.5 12l1.8 1.8 3.4-3.4" />
  </svg>
);

export const ChevronDownIcon = ({ size = 14 }) => (
  <svg {...base(size)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const SendIcon = ({ size = 16 }) => (
  <svg {...base(size)}>
    <path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z" />
  </svg>
);

export const AlertIcon = ({ size = 16 }) => (
  <svg {...base(size)}>
    <path d="M12 4 3 20h18z" />
    <path d="M12 10v4M12 17.2v.1" />
  </svg>
);

export const UsersIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <circle cx="9" cy="8" r="3.4" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <path d="M16 5.2a3.4 3.4 0 0 1 0 5.6M17.5 14.2A6.5 6.5 0 0 1 21.5 20" />
  </svg>
);

export const FileIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <path d="M6 3h8l4 4v14H6z" />
    <path d="M14 3v4h4M9 12h6M9 16h6" />
  </svg>
);

export const DiscIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2.4" />
    <path d="M12 3a9 9 0 0 1 9 9" opacity=".45" />
  </svg>
);

export const VerifiedIcon = ({ size = 14 }) => (
  <svg {...base(size)}>
    <path d="m12 3 2.2 2 2.9-.3.6 2.9 2.3 1.8-1.3 2.6 1.3 2.6-2.3 1.8-.6 2.9-2.9-.3-2.2 2-2.2-2-2.9.3-.6-2.9L3.9 17l1.3-2.6L3.9 9l2.3-1.8.6-2.9 2.9.3z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const InboxIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <path d="M4 13h4l1.5 2.5h5L16 13h4" />
    <path d="M5.5 5h13l1.5 8v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5z" />
  </svg>
);

export const LogOutIcon = ({ size = 16 }) => (
  <svg {...base(size)}>
    <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4" />
    <path d="M10 8 6 12l4 4M6 12h9" />
  </svg>
);

export const SettingsIcon = ({ size = 16 }) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.8v2.4M12 18.8v2.4M4.5 7.5l2 1.2M17.5 15.3l2 1.2M4.5 16.5l2-1.2M17.5 8.7l2-1.2" />
  </svg>
);

export const ChartIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </svg>
);

export const MessageIcon = ({ size = 18 }) => (
  <svg {...base(size)}>
    <path d="M4 5h16v11H9l-5 4z" />
  </svg>
);

export default {
  PlayIcon,
  PauseIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BellIcon,
  MenuIcon,
  CloseIcon,
  CheckIcon,
  LockIcon,
  SearchIcon,
  UploadIcon,
  MusicIcon,
  ShieldIcon,
  ChevronDownIcon,
  SendIcon,
  AlertIcon,
  UsersIcon,
  FileIcon,
  DiscIcon,
  VerifiedIcon,
  InboxIcon,
  LogOutIcon,
  SettingsIcon,
  ChartIcon,
  MessageIcon,
};
