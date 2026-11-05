export interface CategoryItem {
  name: string;
  bg: string;
  text: string;
  dot: string;
}

// 기본 제공 카테고리 및 새 카테고리용 색상 팔레트
export const DEFAULT_CATEGORIES: CategoryItem[] = [
  { name: "업무", bg: "bg-blue-100", text: "text-blue-800", dot: "bg-blue-600" },
  { name: "개인", bg: "bg-emerald-100", text: "text-emerald-800", dot: "bg-emerald-600" },
  { name: "중요", bg: "bg-rose-100", text: "text-rose-800", dot: "bg-rose-600" },
  { name: "공부", bg: "bg-amber-100", text: "text-amber-800", dot: "bg-amber-600" },
  { name: "운동", bg: "bg-purple-100", text: "text-purple-800", dot: "bg-purple-600" },
];

export const EXTRA_COLOR_PALETTE = [
  { bg: "bg-teal-100", text: "text-teal-800", dot: "bg-teal-600" },
  { bg: "bg-indigo-100", text: "text-indigo-800", dot: "bg-indigo-600" },
  { bg: "bg-pink-100", text: "text-pink-800", dot: "bg-pink-600" },
  { bg: "bg-orange-100", text: "text-orange-800", dot: "bg-orange-600" },
  { bg: "bg-cyan-100", text: "text-cyan-800", dot: "bg-cyan-600" },
];

// 카테고리 이름으로 색상 스타일 가져오기
export function getCategoryStyle(
  categoryName?: string | null,
  customList: CategoryItem[] = []
): CategoryItem {
  const all = [...DEFAULT_CATEGORIES, ...customList];
  const found = all.find((c) => c.name === categoryName);
  if (found) return found;

  // 등록되지 않은 사용자 정의 카테고리도 고유 색상 자동 배정
  const name = categoryName || "일반";
  const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const palette = EXTRA_COLOR_PALETTE[hash % EXTRA_COLOR_PALETTE.length];
  return { name, ...palette };
}

// 대한민국 양력 고정 공휴일 (매년 공통)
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
  // 2025년
  "2025-01-28": "설날 연휴",
  "2025-01-29": "설날",
  "2025-01-30": "설날 연휴",
  "2025-03-03": "대체공휴일",
  "2025-05-06": "부처님오신날/대체",
  "2025-10-05": "추석 연휴",
  "2025-10-06": "추석",
  "2025-10-07": "추석 연휴",
  "2025-10-08": "대체공휴일",
  // 2026년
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
  // 2027년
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

// 특정 날짜(YYYY-MM-DD)가 공휴일이면 공휴일 이름 반환
export function getKoreanHolidayName(dateStr: string): string | null {
  if (!dateStr) return null;
  if (YEARLY_HOLIDAYS[dateStr]) return YEARLY_HOLIDAYS[dateStr];
  const mmdd = dateStr.slice(5);
  return SOLAR_HOLIDAYS[mmdd] || null;
}