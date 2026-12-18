import {
  BatteryCharging,
  Box,
  Cable,
  Cctv,
  Cpu,
  HardDrive,
  Headphones,
  Keyboard,
  Laptop,
  Monitor,
  Printer,
  Router,
  ScanBarcode,
  Server,
  Smartphone,
  Store,
  type LucideIcon,
} from "lucide-react";

export const categoryIcons: Record<string, LucideIcon> = {
  box: Box,
  laptop: Laptop,
  monitor: Monitor,
  printer: Printer,
  network: Router,
  pos: Store,
  scanner: ScanBarcode,
  components: Cpu,
  storage: HardDrive,
  peripherals: Keyboard,
  server: Server,
  cctv: Cctv,
  power: BatteryCharging,
  cables: Cable,
  audio: Headphones,
  phone: Smartphone,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = categoryIcons[name] ?? Box;
  return <Icon className={className} aria-hidden />;
}
