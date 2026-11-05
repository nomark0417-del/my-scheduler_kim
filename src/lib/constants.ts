export interface CategoryItem {
  name: string;
  bg: string;
  text: string;
  dot: string;
}

// 선택 가능한 10가지 카테고리 색상 팔레트
export const COLOR_PALETTE = [
  { label: "블루", bg: "bg-blue-100", text: "text-blue-800", dot: "bg-blue-600" },
  { label: "그린", bg: "bg-emerald-100", text: "text-emerald-800", dot: "bg-emerald-600" },
  { label: "레드", bg: "bg-rose-100", text: "text-rose-800", dot: "bg-rose-600" },
  { label: "옐로우", bg: "bg-amber-100", text: "text-amber-800", dot: "bg-amber-600" },
  { label: "퍼플", bg: "bg-purple-100", text: "text-purple-800", dot: "bg-purple-600" },
  { label: "민트", bg: "bg-teal-100", text: "text-teal-800", dot: "bg-teal-600" },
  { label: "인디고", bg: "bg-indigo-100", text: "text-indigo-800", dot: "bg-indigo-600" },
  { label: "핑크", bg: "bg-pink-100", text: "text-pink-800", dot: "bg-pink-600" },
  { label: "오렌지", bg: "bg-orange-100", text: "text-orange-800", dot: "bg-orange-600" },
  { label: "브라운", bg: "bg-stone-200", text: "text-stone-800", dot: "bg-stone-600" },
];

// 초기 기본 카테고리 (최초 1회 세팅되며 이후 자유롭게 수정/삭제 가능)
export const DEFAULT_CATEGORIES: CategoryItem[] = [
  { name: "업무", bg: "bg-blue-100", text: "text-blue-800", dot: "bg-blue-600" },
  { name: "개인", bg: "bg-emerald-100", text: "text-emerald-800", dot: "bg-emerald-600" },
  { name: "중요", bg: "bg-rose-100", text: "text-rose-800", dot: "bg-rose-600" },
  { name: "공부", bg: "bg-amber-100", text: "text-amber-800", dot: "bg-amber-600" },
  { name: "운동", bg: "bg-purple-100", text: "text-purple-800", dot: "bg-purple-600" },
];

export const CATEGORIES_STORAGE_KEY = "my_scheduler_categories_v2";

// 저장된 전체 카테고리 목록 불러오기
export function loadStoredCategories(): CategoryItem[] {
  if (typeof window === "undefined") return DEFAULT_CATEGORIES;
  const saved = localStorage.getItem(CATEGORIES_STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch (e) {
      console.error(e);
    }
  }
  return DEFAULT_CATEGORIES;
}

// 카테고리 이름으로 색상 스타일 가져오기
export function getCategoryStyle(
  categoryName?: string | null,
  categoryList: CategoryItem[] = DEFAULT_CATEGORIES
): CategoryItem {
  const found = categoryList.find((c) => c.name === categoryName);
  if (found) return found;

  const name = categoryName || "일반";
  const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const palette = COLOR_PALETTE[hash % COLOR_PALETTE.length];
  return { name, bg: palette.bg, text: palette.text, dot: palette.dot };
}

// 대한민국 양력 고정 공휴일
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

// 연도별 음력 공휴일 및 대체공휴일 (2025~2027)
const YEARLY_HOLIDAYS: Record<string, string> = {
  "2025-01-28": "설날 연휴",
  "2025-01-29": "설날",
  "2025-01-30": "설날 연휴",
  "2025-03-03": "대체공휴일",
  "2025-05-06": "부처님오신날/대체",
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
  "