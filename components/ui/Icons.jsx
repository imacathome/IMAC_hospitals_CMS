import {
  FiCheck,
  FiChevronDown,
  FiChevronUp,
  FiDownload,
  FiEye,
  FiEyeOff,
  FiFileText,
  FiGlobe,
  FiGrid,
  FiLock,
  FiLogOut,
  FiMail,
  FiMenu,
  FiMessageSquare,
  FiMoon,
  FiPlus,
  FiSettings,
  FiShield,
  FiSun,
  FiUserCheck,
  FiUsers,
  FiX,
  FiZap,
} from "react-icons/fi";

const ICON_MAP = {
  dash: FiGrid,
  leads: FiUsers,
  users: FiUserCheck,
  blog: FiFileText,
  quote: FiMessageSquare,
  auto: FiZap,
  tpl: FiMail,
  site: FiGlobe,
  set: FiSettings,
  dl: FiDownload,
  plus: FiPlus,
  x: FiX,
  menu: FiMenu,
  sun: FiSun,
  moon: FiMoon,
  up: FiChevronUp,
  down: FiChevronDown,
  eye: FiEye,
  eyeOff: FiEyeOff,
  logout: FiLogOut,
  lock: FiLock,
  shield: FiShield,
  check: FiCheck,
};

export function Icon({ name, size = 16 }) {
  const Component = ICON_MAP[name];
  if (!Component) return null;
  return <Component size={size} aria-hidden="true" />;
}
