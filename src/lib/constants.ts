export interface CategoryItem {
  name: string;
  bg: string;
  text: string;
  dot: string;
}

// 1. 시각적으로 명확하게 구분되는 10가지 고대비 컬러 팔레트
export const COLOR_PALETTE = [
  { label: "블루", bg: "bg-blue-100", text: "text-blue-900", dot: "bg-blue-600" },
  { label: "에메랄드", bg: "bg-emerald-100", text: "text-emerald-900", dot: "bg-emerald-600" },
  { label: "레드", bg: "bg-red-100", text: "text-red-900", dot: "bg-red-600" },
  { label: "앰버", bg: "bg-amber-100", text: "text-amber-900", dot: "bg-amber-500" },
  { label: "퍼플", bg: "bg-purple-100", text: "text-purple-900", dot: "bg-purple-600" },
  { label: "시안(하늘)", bg: "bg-cyan-100", text: "text-cyan-900", dot: "bg-cyan-500" },
  { label: "핑크", bg: "bg-pink-100", text: "text-pink-900", dot: "bg-pink-500" },
  { label: "오렌지", bg: "bg-orange-100", text: "text-orange-900", dot: "bg-orange-500" },
  { label: "라임(연두)", bg: "bg-lime-100", text: "text-lime-900", dot: "bg-lime-600" },
  { label: "슬레이트(먹색)", bg: "bg-slate-200", text: "text-slate-900", dot: "bg-slate-700" },
];

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  { name: "업무", bg: "bg-blue-100", text: "text-blue-900", dot: "bg-blue-600" },
  { name: "개인", bg: "bg-emerald-100", text: "text-emerald-900", dot: "bg-emerald-600" },
  { name: "긴급", bg: "bg-red-100", text: "text-red-900", dot: "bg-red-600" },
  { name: "제출", bg: "bg-amber-100", text: "text-amber-900", dot: "bg-amber-500" },
];

export const STORAGE_KEY = "my_scheduler_categories_v3";
export const CATEGORIES_STORAGE_KEY = "my_scheduler_categories_v3";

export const IMPORTANT_STORAGE_KEY = "my_scheduler_important_items";

export function getLocalImportantMap(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(IMPORTANT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error(e);
    return {};
  }
}

export function setLocalImportant(id: string, isImportant: boolean) {
  if (typeof window === "undefined") return;
  try {
    const map = getLocalImportantMap();
    if (isImportant) {
      map[id] = true;
    } else {
      delete map[id];
    }
    localStorage.setItem(IMPORTANT_STORAGE_KEY, JSON.stringify(map));
  } catch (e) {
    console.error(e);
  }
}

export function loadStoredCategories(): CategoryItem[] {
  if (typeof window === "undefined") return DEFAULT_CATEGORIES;
  const saved =
    localStorage.getItem(CATEGORIES_STORAGE_KEY) ||
    localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {
      console.error(e);
    }
  }
  return DEFAULT_CATEGORIES;
}

export function getCategoryStyle(
  categoryName?: string | null,
  categoryList: CategoryItem[] = DEFAULT_CATEGORIES
): CategoryItem {
  const found = categoryList.find((c) => c.name === categoryName);
  if (found) return found;
  const name = categoryName || "업무";
  const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const palette = COLOR_PALETTE[hash % COLOR_PALETTE.length];
  return { name, bg: palette.bg, text: palette.text, dot: palette.dot };
}

const SOLAR_HOLIDAYS: Record<string, string> = {
  "01-01": "신정",
  "03-01": "삼일절",
  "05-05": "어린이날",
  "06-06": "현충일",
  "08-15": "광복절",
  "10-03": "개천절",
  "10-09": "한글날",
  "12-25": "성탄절",
};

const YEARLY_HOLIDAYS: Record<string, string> = {
  "2025-01-28": "설날 연휴",
  "2025-01-29": "설날",
  "2025-01-30": "설날 연휴",
  "2025-03-03": "대체공휴일",
  "2025-05-06": "부처님오신날",
  "2025-10-05": "추석 연휴",
  "2025-10-06": "추석",
  "2025-10-07": "추석 연휴",
  "2025-10-08": "대체공휴일",
  "2026-02-16": "설날 연휴",
  "2026-02-17": "설날",
  "2026-02-18": "설날 연휴",
  "2026-03-02": "대체공휴일",
  "2026-05-24": "부처님오신날",
  "2026-05-25": "대체공휴일",
  "2026-08-17": "대체공휴일",
  "2026-09-24": "추석 연휴",
  "2026-09-25": "추석",
  "2026-09-26": "추석 연휴",
  "2026-10-05": "대체공휴일",
  "2027-02-06": "설날 연휴",
  "2027-02-07": "설날",
  "2027-02-08": "설날 연휴",
  "2027-02-09": "대체공휴일",
  "2027-05-13": "부처님오신날",
  "2027-08-16": "대체공휴일",
  "2027-09-14": "추석 연휴",
  "2027-09-15": "추석",
  "2027-09-16": "추석 연휴",
  "2027-10-04": "대체공휴일",
  "2027-10-11": "대체공휴일",
};

export function getKoreanHolidayName(dateStr: string): string | null {
  if (!dateStr) return null;
  if (YEARLY_HOLIDAYS[dateStr]) return YEARLY_HOLIDAYS[dateStr];
  const mmdd = dateStr.slice(5);
  return SOLAR_HOLIDAYS[mmdd] || null;
}
