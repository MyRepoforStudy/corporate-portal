import {
  ArrowLeftRight,
  BadgeCheck,
  Building2,
  Calculator,
  CircleDollarSign,
  ClipboardCheck,
  Code,
  Coins,
  Cpu,
  CreditCard,
  FilePen,
  FolderKanban,
  Gauge,
  Gavel,
  GraduationCap,
  HandCoins,
  Headset,
  HeartHandshake,
  House,
  Landmark,
  Layers,
  LifeBuoy,
  MapPinned,
  Monitor,
  PiggyBank,
  Receipt,
  Rocket,
  Scale,
  ScanSearch,
  Server,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Siren,
  Store,
  Target,
  TrendingUp,
  Users,
  Vault,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

// Icons of the departments on the org chart (instead of the head's photo, which the head's own card already shows).
// Department.icon holds one of these keys; when it is empty the icon is picked from the department's name.

export interface DepartmentIconOption {
  key: string;
  /** What the admin sees in the picker. */
  label: string;
  icon: LucideIcon;
}

export const DEPARTMENT_ICONS: DepartmentIconOption[] = [
  { key: "building", label: "Здание (общее)", icon: Building2 },
  { key: "landmark", label: "Банк / Правление", icon: Landmark },
  { key: "gavel", label: "Совет директоров", icon: Gavel },
  { key: "file-pen", label: "Секретарь / документы", icon: FilePen },
  { key: "clipboard-check", label: "Аудит", icon: ClipboardCheck },
  { key: "badge-check", label: "Комплаенс", icon: BadgeCheck },
  { key: "shield-alert", label: "Антифрод", icon: ShieldAlert },
  { key: "shield-check", label: "Информационная безопасность", icon: ShieldCheck },
  { key: "shield", label: "Безопасность", icon: Shield },
  { key: "siren", label: "Инциденты", icon: Siren },
  { key: "gauge", label: "Риски", icon: Gauge },
  { key: "vault", label: "Казначейство", icon: Vault },
  { key: "dollar", label: "Валюта", icon: CircleDollarSign },
  { key: "transfers", label: "Платежи и переводы", icon: ArrowLeftRight },
  { key: "credit-card", label: "Карты", icon: CreditCard },
  { key: "wallet", label: "Касса", icon: Wallet },
  { key: "piggy-bank", label: "Депозиты", icon: PiggyBank },
  { key: "house", label: "Залоги", icon: House },
  { key: "life-buoy", label: "Проблемные займы", icon: LifeBuoy },
  { key: "heart-handshake", label: "Защита клиентов", icon: HeartHandshake },
  { key: "scale", label: "Юридический", icon: Scale },
  { key: "hand-coins", label: "Кредиты", icon: HandCoins },
  { key: "receipt", label: "Налоги", icon: Receipt },
  { key: "calculator", label: "Бухгалтерия и отчётность", icon: Calculator },
  { key: "coins", label: "Финансы", icon: Coins },
  { key: "code", label: "Разработка", icon: Code },
  { key: "server", label: "ИТ-инфраструктура", icon: Server },
  { key: "cpu", label: "Цифровые технологии", icon: Cpu },
  { key: "monitor", label: "ИТ", icon: Monitor },
  { key: "users", label: "Персонал (HR)", icon: Users },
  { key: "graduation-cap", label: "Подбор и обучение", icon: GraduationCap },
  { key: "wrench", label: "Хозяйственная служба", icon: Wrench },
  { key: "trending-up", label: "Продажи", icon: TrendingUp },
  { key: "shopping-bag", label: "Розничный бизнес", icon: ShoppingBag },
  { key: "store", label: "Малый и средний бизнес", icon: Store },
  { key: "rocket", label: "Развитие бизнеса", icon: Rocket },
  { key: "headset", label: "Работа с клиентами", icon: Headset },
  { key: "settings", label: "Операции", icon: Settings },
  { key: "target", label: "Стратегия", icon: Target },
  { key: "folder-kanban", label: "Проекты", icon: FolderKanban },
  { key: "scan-search", label: "Проверка и верификация", icon: ScanSearch },
  { key: "map-pinned", label: "Филиал", icon: MapPinned },
  { key: "layers", label: "Направление (группа)", icon: Layers },
];

export const DEPARTMENT_ICON_KEYS = DEPARTMENT_ICONS.map((option) => option.key);

const BY_KEY = new Map(DEPARTMENT_ICONS.map((option) => [option.key, option]));

/** Lower case, "ё" as "е", single spaces. */
const normalize = (text: string) => text.toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();

/** "ИТ" / "IT" as a separate word ("Отдел ИТ", but not "кредИТ"). */
const IT_WORD = /(^|[^a-zа-я])(ит|it)([^a-zа-я]|$)/;

// The first rule whose word occurs in the name wins, so the more specific words come first
// ("Управление финансовых рисков" is about risks, "Отдел по работе с проблемными кредитами" - about problem loans).
// A word is found anywhere in the name; a RegExp is for the words that hide inside others.
const RULES: { words: (string | RegExp)[]; key: string }[] = [
  { words: ["совет директоров", "совету директоров"], key: "gavel" },
  // "Правление" (the board), but not "управление" (a unit called "Управление ...", which says nothing by itself).
  { words: [/(^|[^а-яё])правлени/], key: "landmark" },
  { words: ["секретар"], key: "file-pen" },
  { words: ["аудит"], key: "clipboard-check" },
  { words: ["комплаенс"], key: "badge-check" },
  { words: ["антифрод", "мошенни"], key: "shield-alert" },
  { words: ["инцидент"], key: "siren" },
  { words: ["информационной безопасност", "систем безопасност"], key: "shield-check" },
  { words: ["безопасност"], key: "shield" },
  { words: ["риск"], key: "gauge" },
  { words: ["казначейств"], key: "vault" },
  { words: ["валютн"], key: "dollar" },
  { words: ["платеж", "перевод"], key: "transfers" },
  { words: ["карточн", "карт "], key: "credit-card" },
  { words: ["кассов", "касса"], key: "wallet" },
  { words: ["депозит"], key: "piggy-bank" },
  { words: ["залог"], key: "house" },
  { words: ["проблемн"], key: "life-buoy" },
  { words: ["потребител"], key: "heart-handshake" },
  { words: ["юридическ", "досудебн", "правов"], key: "scale" },
  { words: ["верификац"], key: "scan-search" },
  { words: ["кредит", "займ"], key: "hand-coins" },
  { words: ["налог"], key: "receipt" },
  { words: ["бухгалтер", "главной книги", "учета", "отчетност"], key: "calculator" },
  { words: ["финанс"], key: "coins" },
  { words: ["разработк"], key: "code" },
  { words: ["инфраструктур"], key: "server" },
  { words: ["цифров"], key: "cpu" },
  { words: ["подбор", "обучени"], key: "graduation-cap" },
  { words: ["hr", "персонал", "кадр"], key: "users" },
  { words: ["административно", "хозяйствен"], key: "wrench" },
  { words: ["продаж"], key: "trending-up" },
  { words: ["розничн"], key: "shopping-bag" },
  { words: ["малого бизнес", "мсб", "даму"], key: "store" },
  { words: ["развития бизнес"], key: "rocket" },
  { words: ["клиент"], key: "headset" },
  { words: ["операцион"], key: "settings" },
  { words: ["стратеги"], key: "target" },
  { words: ["проектн"], key: "folder-kanban" },
  { words: ["филиал"], key: "map-pinned" },
  { words: ["функциональная область"], key: "layers" },
];

/** The icon that fits the department's name (the general "building" when nothing fits). */
export function autoDepartmentIconKey(name: string): string {
  const text = normalize(name);
  // "IT" is checked after the more specific IT words ("разработка", "инфраструктура") but before the rest.
  for (const rule of RULES) {
    if (rule.key === "graduation-cap" && IT_WORD.test(text)) return "monitor";
    if (rule.words.some((word) => (typeof word === "string" ? text.includes(word) : word.test(text)))) return rule.key;
  }
  return IT_WORD.test(text) ? "monitor" : "building";
}

/** The icon the admin chose, or the automatic one. An unknown stored key falls back to the automatic one too. */
export function departmentIconKey(department: { name: string; icon?: string | null }): string {
  return department.icon && BY_KEY.has(department.icon) ? department.icon : autoDepartmentIconKey(department.name);
}

export function departmentIcon(department: { name: string; icon?: string | null }): LucideIcon {
  return BY_KEY.get(departmentIconKey(department))?.icon ?? Building2;
}

export function departmentIconOption(key: string): DepartmentIconOption | undefined {
  return BY_KEY.get(key);
}
