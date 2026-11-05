"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface CategoryItem {
  name: string;
  bg: string;
  text: string;
  dot: string;
}

interface Schedule {
  id: string;
  user_id: string;
  title: string;
  date: string;
  category?: string | null;
  start_time?: string | null;
  memo?: string | null;
  is_completed: boolean;
}

const COLOR_PALETTE = [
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

const DEFAULT_CATEGORIES: CategoryItem[] = [
  { name: "업무", bg: "bg-blue-100", text: "text-blue-800", dot: "bg-blue-600" },
  { name: "개인", bg: "bg-emerald-100", text: "text-emerald-800", dot: "bg-emerald-600" },
  { name: "중요", bg: "bg-rose-100", text: "text-rose-800", dot: "bg-rose-600" },
  { name: "공부", bg: "bg-amber-100", text: "text-amber-800", dot: "bg-amber-600" },
  { name: "운동", bg: "bg-purple-100", text: "text-purple-800", dot: "bg-purple-600" },
];

const STORAGE_KEY = "my_scheduler_categories_v2";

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

function getKoreanHolidayName(dateStr: string): string | null {
  if (!dateStr) return null;
  if (YEARLY_HOLIDAYS[dateStr]) return YEARLY_HOLIDAYS[dateStr];
  const mmdd = dateStr.slice(5);
  return SOLAR_HOLIDAYS[mmdd] || null;
}

function getCategoryStyle(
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

function toDateStr(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function HomePage() {
  const router = useRouter();

  const [user, setUser] = useState<{ email?: string } | null>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<"day" | "week">("week");
  const [hideCompleted, setHideCompleted] = useState(false);

  const [todayString, setTodayString] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [weekOffset, setWeekOffset] = useState(0);

  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11);

  const fetchSchedules = async () => {
    try {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();

      if (!currentUser) {
        setUser(null);
        setSchedules([]);
        return;
      }

      setUser(currentUser);

      const { data, error } = await supabase
        .from("schedules")
        .select("*")
        .eq("user_id", currentUser.id)
        .order("date", { ascending: true })
        .order("start_time", { ascending: true });

      if (!error && data) {
        setSchedules(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const now = new Date();
    const today = toDateStr(now);
    setTodayString(today);
    setSelectedDate(today);
    setCalYear(now.getFullYear());
    setCalMonth(now.getMonth() + 1);

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCategories(parsed);
        }
      } catch (e) {
        console.error(e);
      }
    }

    fetchSchedules();
  }, []);

  const toggleComplete = async (id: string, currentStatus: boolean) => {
    setSchedules((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, is_completed: !currentStatus } : item
      )
    );

    const { error } = await supabase
      .from("schedules")
      .update({ is_completed: !currentStatus })
      .eq("id", id);

    if (error) {
      alert("상태 변경 실패: " + error.message);
      fetchSchedules();
    }
  };

  const deleteSchedule = async (id: string, title: string) => {
    if (!confirm(`'${title}' 일정을 삭제하시겠습니까?`)) return;

    setSchedules((prev) => prev.filter((item) => item.id !== id));

    const { error } = await supabase.from("schedules").delete().eq("id", id);
    if (error) {
      alert("삭제 실패: " + error.message);
      fetchSchedules();
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSchedules([]);
    router.push("/login");
  };

  const goToAddWithDate = (dateStr: string) => {
    router.push(`/new?date=${dateStr}`);
  };

  const filterList = (list: Schedule[]) =>
    list.filter((item) => (hideCompleted ? !item.is_completed : true));

  const handlePrevMonth = () => {
    if (calMonth === 1) {
      setCalYear((y) => y - 1);
      setCalMonth(12);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 12) {
      setCalYear((y) => y + 1);
      setCalMonth(1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const generateCalendarCells = () => {
    const firstDay = new Date(calYear, calMonth - 1, 1);
    const lastDate = new Date(calYear, calMonth, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: {
      dateStr: string;
      dayNum: number;
      colIdx: number;
      holidayName: string | null;
    }[] = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateStr: "", dayNum: 0, colIdx: i, holidayName: null });
    }
    for (let d = 1; d <= lastDate; d++) {
      const mm = String(calMonth).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      const dateStr = `${calYear}-${mm}-${dd}`;
      const colIdx = (startOffset + d - 1) % 7;
      cells.push({
        dateStr,
        dayNum: d,
        colIdx,
        holidayName: getKoreanHolidayName(dateStr),
      });
    }
    return cells;
  };

  const calendarCells = generateCalendarCells();

  const getWeekDates = () => {
    if (!todayString) return [];
    const [y, m, d] = todayString.split("-").map(Number);
    const curr = new Date(y, m - 1, d);
    const day = curr.getDay();
    const diffToMonday =
      curr.getDate() - day + (day === 0 ? -6 : 1) + weekOffset * 7;

    const monday = new Date(y, m - 1, diffToMonday);
    const week = [];
    const weekDays = ["월", "화", "수", "목", "금", "토", "일"];

    for (let i = 0; i < 7; i++) {
      const nextDate = new Date(monday);
      nextDate.setDate(monday.getDate() + i);
      const dateStr = toDateStr(nextDate);
      const mm = String(nextDate.getMonth() + 1).padStart(2, "0");
      const dd = String(nextDate.getDate()).padStart(2, "0");
      week.push({
        dateStr,
        label: `${mm}.${dd}`,
        dayName: weekDays[i],
        dayIdx: i,
        holidayName: getKoreanHolidayName(dateStr),
        isToday: dateStr === todayString,
      });
    }
    return week;
  };

  const weekList = getWeekDates();
  const weekRangeLabel =
    weekList.length === 7 ? `${weekList[0].label} ~ ${weekList[6].label}` : "";

  const selectedDateSchedules = filterList(
    schedules.filter((item) => item.date === selectedDate)
  );
  const selectedTodos = selectedDateSchedules.filter((item) => !item.start_time);
  const selectedTimed = selectedDateSchedules.filter((item) => item.start_time);
  const selectedHoliday = getKoreanHolidayName(selectedDate);

  const renderCategoryBadge = (categoryName?: string | null) => {
    const cat = getCategoryStyle(categoryName || "업무", categories);
    return (
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md ${cat.bg} ${cat.text}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${cat.dot}`} />
        {cat.name}
      </span>
    );
  };

  return (
    <main className="min-h-screen bg-[#FBF9F5] text-[#2D2A26] pb-28 font-sans selection:bg-[#EBE5DC]">
      <header className="sticky top-0 z-20 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#EBE5DC] px-5 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <span className="text-[10px] font-semibold tracking-[0.2em] text-[#8C827A] uppercase block">
              Personal Journal & Planner
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#23201D]">
              나의 스케줄러
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs font-medium text-[#736B63] cursor-pointer select-none bg-[#F2EEE9] px-3 py-1.5 rounded-lg">
              <input
                type="checkbox"
                checked={hideCompleted}
                onChange={(e) => setHideCompleted(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#2D2A26] cursor-pointer"
              />
              완료 숨기기
            </label>

            {user ? (
              <button
                onClick={handleLogout}
                className="text-xs font-medium text-[#736B63] hover:text-[#23201D] border border-[#DDD6CC] bg-white px-3 py-1.5 rounded-lg transition-colors"
              >
                로그아웃
              </button>
            ) : (
              <Link
                href="/login"
                className="text-xs font-semibold text-white bg-[#2D2A26] hover:bg-[#1E1C1A] px-3.5 py-1.5 rounded-lg transition-colors"
              >
                로그인
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#EBE5DC] p-5 shadow-[0_2px_12px_-4px_rgba(45,42,38,0.04)] lg:sticky lg:top-24">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F2EEE9]">
            <h2 className="text-lg font-bold text-[#23201D]">
              {calYear}년 {calMonth}월
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={handlePrevMonth}
                className="px-2.5 py-1 text-sm font-bold text-[#736B63] hover:text-[#23201D] hover:bg-[#F5F2EC] rounded-lg"
              >
                ‹
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  setCalYear(now.getFullYear());
                  setCalMonth(now.getMonth() + 1);
                  setSelectedDate(todayString);
                  setWeekOffset(0);
                }}
                className="px-2 py-1 text-xs font-semibold text-[#8C6D58] hover:bg-[#F7F2EC] rounded-md"
              >
                오늘
              </button>
              <button
                onClick={handleNextMonth}
                className="px-2.5 py-1 text-sm font-bold text-[#736B63] hover:text-[#23201D] hover:bg-[#F5F2EC] rounded-lg"
              >
                ›
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center text-xs font-bold mb-2">
            <div className="text-[#736B63]">월</div>
            <div className="text-[#736B63]">화</div>
            <div className="text-[#736B63]">수</div>
            <div className="text-[#736B63]">목</div>
            <div className="text-[#736B63]">금</div>
            <div className="text-blue-600">토</div>
            <div className="text-red-600">일</div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateStr) {
                return <div key={`empty-${idx}`} className="h-14" />;
              }

              const dayItems = schedules.filter((s) => s.date === cell.dateStr);
              const isToday = cell.dateStr === todayString;
              const isSelected = cell.dateStr === selectedDate;
              const isSundayOrHoliday =
                cell.colIdx === 6 || Boolean(cell.holidayName);
              const isSaturday = cell.colIdx === 5 && !isSundayOrHoliday;

              let dateTextColor = "text-[#2D2A26]";
              if (isSelected) {
                dateTextColor = "text-white";
              } else if (isSundayOrHoliday) {
                dateTextColor = "text-red-600 font-bold";
              } else if (isSaturday) {
                dateTextColor = "text-blue-600 font-bold";
              }

              return (
                <button
                  key={cell.dateStr}
                  onClick={() => {
                    if (selectedDate === cell.dateStr) {
                      goToAddWithDate(cell.dateStr);
                    } else {
                      setSelectedDate(cell.dateStr);
                      setViewMode("day");
                    }
                  }}
                  className={`h-14 rounded-xl flex flex-col items-center justify-start pt-1.5 relative transition-all ${
                    isSelected
                      ? "bg-[#2D2A26] text-white font-bold shadow-sm"
                      : isToday
                      ? "bg-[#EFEBE4] border border-[#8C6D58]/50 font-bold"
                      : "hover:bg-[#F7F4EE]"
                  }`}
                >
                  <span className={`text-sm leading-none ${dateTextColor}`}>
                    {cell.dayNum}
                  </span>

                  {cell.holidayName && (
                    <span
                      className={`text-[9px] leading-tight mt-0.5 truncate max-w-full px-0.5 ${
                        isSelected ? "text-red-200" : "text-red-500 font-medium"
                      }`}
                    >
                      {cell.holidayName.slice(0, 3)}
                    </span>
                  )}

                  {dayItems.length > 0 && (
                    <div className="flex items-center gap-0.5 mt-auto mb-1.5">
                      {dayItems.slice(0, 3).map((ev) => {
                        const catStyle = getCategoryStyle(
                          ev.category,
                          categories
                        );
                        return (
                          <span
                            key={ev.id}
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected ? "bg-white" : catStyle.dot
                            }`}
                          />
                        );
                      })}
                      {dayItems.length > 3 && (
                        <span
                          className={`text-[8px] leading-none font-bold ${
                            isSelected ? "text-white" : "text-[#8C6D58]"
                          }`}
                        >
                          +
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-[#F2EEE9] flex items-center justify-between">
            <div className="text-xs text-[#8C827A]">
              선택일: <strong className="text-[#23201D]">{selectedDate}</strong>
              {selectedHoliday && (
                <span className="ml-1.5 text-red-600 font-bold">
                  ({selectedHoliday})
                </span>
              )}
            </div>
            <button
              onClick={() => goToAddWithDate(selectedDate)}
              className="text-xs font-bold text-white bg-[#8C6D58] hover:bg-[#735846] px-3 py-1.5 rounded-lg transition-colors"
            >
              + {selectedDate.slice(5)} 일정 등록
            </button>
          </div>
        </section>

        <section className="lg:col-span-7 space-y-4">
          <div className="flex bg-[#EFEBE4] p-1 rounded-xl">
            <button
              onClick={() => setViewMode("week")}
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${
                viewMode === "week"
                  ? "bg-white text-[#23201D] shadow-sm font-bold"
                  : "text-[#736B63] hover:text-[#23201D]"
              }`}
            >
              주간 일정표 (월~일)
            </button>
            <button
              onClick={() => setViewMode("day")}
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${
                viewMode === "day"
                  ? "bg-white text-[#23201D] shadow-sm font-bold"
                  : "text-[#736B63] hover:text-[#23201D]"
              }`}
            >
              선택 날짜 상세 ({selectedDate ? selectedDate.slice(5) : "오늘"})
            </button>
          </div>

          {viewMode === "week" && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-[#EBE5DC] px-4 py-3 flex items-center justify-between shadow-[0_2px_10px_-4px_rgba(45,42,38,0.04)]">
                <button
                  onClick={() => setWeekOffset((w) => w - 1)}
                  className="text-xs sm:text-sm font-semibold text-[#59524C] hover:text-[#23201D] bg-[#F7F4EE] hover:bg-[#EFEBE4] px-3 py-1.5 rounded-lg transition-colors"
                >
                  ‹ 이전 주
                </button>

                <div className="text-center">
                  <span className="text-xs font-bold text-[#8C6D58] block">
                    {weekOffset === 0
                      ? "이번 주"
                      : weekOffset > 0
                      ? `${weekOffset}주 후`
                      : `${Math.abs(weekOffset)}주 전`}
                  </span>
                  <span className="text-sm font-bold text-[#23201D]">
                    {weekRangeLabel}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {weekOffset !== 0 && (
                    <button
                      onClick={() => setWeekOffset(0)}
                      className="text-xs font-semibold text-[#8C6D58] border border-[#8C6D58]/30 px-2.5 py-1.5 rounded-lg hover:bg-[#F7F2EC]"
                    >
                      이번 주
                    </button>
                  )}
                  <button
                    onClick={() => setWeekOffset((w) => w + 1)}
                    className="text-xs sm:text-sm font-semibold text-[#59524C] hover:text-[#23201D] bg-[#F7F4EE] hover:bg-[#EFEBE4] px-3 py-1.5 rounded-lg transition-colors"
                  >
                    다음 주 ›
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {weekList.map((day) => {
                  const daySchedules = filterList(
                    schedules.filter((s) => s.date === day.dateStr)
                  );
                  const isSundayOrHoliday =
                    day.dayIdx === 6 || Boolean(day.holidayName);
                  const isSaturday = day.dayIdx === 5 && !isSundayOrHoliday;

                  let dayTitleColor = "text-[#23201D]";
                  if (isSundayOrHoliday) {
                    dayTitleColor = "text-red-600";
                  } else if (isSaturday) {
                    dayTitleColor = "text-blue-600";
                  }

                  return (
                    <div
                      key={day.dateStr}
                      className={`rounded-2xl p-4 border transition-all ${
                        day.isToday
                          ? "bg-white border-[#8C6D58] shadow-[0_4px_16px_-4px_rgba(140,109,88,0.12)]"
                          : "bg-white border-[#EBE5DC]"
                      }`}
                    >
                      <div className="flex justify-between items-center mb-2.5 pb-2 border-b border-[#F2EEE9]">
                        <button
                          onClick={() => goToAddWithDate(day.dateStr)}
                          className="flex items-center gap-2 text-left group"
                        >
                          <span
                            className={`text-base font-bold group-hover:underline ${dayTitleColor}`}
                          >
                            {day.dayName}요일
                          </span>
                          <span
                            className={`text-xs font-medium ${
                              isSundayOrHoliday
                                ? "text-red-500"
                                : isSaturday
                                ? "text-blue-500"
                                : "text-[#8C827A]"
                            }`}
                          >
                            {day.label}
                          </span>
                          {day.holidayName && (
                            <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-md">
                              {day.holidayName}
                            </span>
                          )}
                          {day.isToday && (
                            <span className="text-[10px] font-bold uppercase bg-[#8C6D58] text-white px-1.5 py-0.5 rounded">
                              Today
                            </span>
                          )}
                        </button>

                        <button
                          onClick={() => goToAddWithDate(day.dateStr)}
                          className="text-xs font-semibold text-[#8C6D58] hover:text-[#23201D] bg-[#F7F4EE] hover:bg-[#EBE5DC] px-2.5 py-1 rounded-lg transition-colors"
                        >
                          + 일정 추가
                        </button>
                      </div>

                      {daySchedules.length === 0 ? (
                        <div
                          onClick={() => goToAddWithDate(day.dateStr)}
                          className="text-xs text-[#B5ADA3] py-2 cursor-pointer hover:text-[#736B63]"
                        >
                          등록된 일정이 없습니다. (터치하여 바로 추가)
                        </div>
                      ) : (
                        <div className="divide-y divide-[#F7F4EE]">
                          {daySchedules.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between py-2.5 group"
                            >
                              <div
                                onClick={() =>
                                  toggleComplete(item.id, item.is_completed)
                                }
                                className="flex items-center flex-wrap gap-2 flex-1 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={item.is_completed}
                                  onChange={() => {}}
                                  className="w-4 h-4 rounded accent-[#2D2A26] cursor-pointer"
                                />
                                {item.start_time ? (
                                  <span className="text-xs font-bold text-[#8C6D58] bg-[#F7F2EC] px-2 py-0.5 rounded">
                                    {item.start_time}
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-medium text-[#736B63] bg-[#F2EEE9] px-1.5 py-0.5 rounded">
                                    할일
                                  </span>
                                )}
                                {renderCategoryBadge(item.category)}

                                <span
                                  className={`text-base ${
                                    item.is_completed
                                      ? "line-through text-[#A39B91]"
                                      : "text-[#23201D] font-medium"
                                  }`}
                                >
                                  {item.title}
                                </span>
                                {item.memo && (
                                  <span className="text-xs text-[#A39B91] truncate max-w-[160px]">
                                    · {item.memo}
                                  </span>
                                )}
                              </div>

                              <button
                                onClick={() =>
                                  deleteSchedule(item.id, item.title)
                                }
                                className="text-xs text-[#C9C2B7] hover:text-[#C84B31] px-2 py-0.5"
                              >
                                삭제
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === "day" && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-[#EBE5DC] p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-[#8C827A] block">
                    선택된 날짜
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <h3 className="text-xl font-bold text-[#23201D]">
                      {selectedDate} {selectedDate === todayString && "(오늘)"}
                    </h3>
                    {selectedHoliday && (
                      <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-md">
                        {selectedHoliday}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => goToAddWithDate(selectedDate)}
                  className="bg-[#2D2A26] hover:bg-[#1E1C1A] text-white text-sm font-bold px-4 py-2.5 rounded-xl transition-colors"
                >
                  + 이 날짜에 추가
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-[#EBE5DC] p-5">
                <h4 className="text-sm font-bold text-[#59524C] mb-3 pb-2 border-b border-[#F2EEE9]">
                  할 일 체크리스트 ({selectedTodos.length})
                </h4>
                {selectedTodos.length === 0 ? (
                  <p className="text-xs text-[#A39B91] py-4 text-center">
                    등록된 할 일이 없습니다.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F5F2EC]">
                    {selectedTodos.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between py-3"
                      >
                        <div
                          onClick={() =>
                            toggleComplete(item.id, item.is_completed)
                          }
                          className="flex items-start gap-3 flex-1 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={item.is_completed}
                            onChange={() => {}}
                            className="w-5 h-5 mt-0.5 rounded accent-[#2D2A26] cursor-pointer"
                          />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-medium text-[#736B63] bg-[#F2EEE9] px-1.5 py-0.5 rounded">
                                할일
                              </span>
                              {renderCategoryBadge(item.category)}
                              <span
                                className={`text-base font-medium ${
                                  item.is_completed
                                    ? "line-through text-[#A39B91]"
                                    : "text-[#23201D]"
                                }`}
                              >
                                {item.title}
                              </span>
                            </div>
                            {item.memo && (
                              <p className="text-xs text-[#8C827A] mt-1">
                                {item.memo}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => deleteSchedule(item.id, item.title)}
                          className="text-xs text-[#B5ADA3] hover:text-[#C84B31] px-2 py-1"
                        >
                          삭제
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-[#EBE5DC] p-5">
                <h4 className="text-sm font-bold text-[#59524C] mb-3 pb-2 border-b border-[#F2EEE9]">
                  시간별 일정 ({selectedTimed.length})
                </h4>
                {selectedTimed.length === 0 ? (
                  <p className="text-xs text-[#A39B91] py-4 text-center">
                    예정된 시간 일정이 없습니다.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F5F2EC]">
                    {selectedTimed.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between py-3"
                      >
                        <div
                          onClick={() =>
                            toggleComplete(item.id, item.is_completed)
                          }
                          className="flex items-start gap-3 flex-1 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={item.is_completed}
                            onChange={() => {}}
                            className="w-5 h-5 mt-0.5 rounded accent-[#2D2A26] cursor-pointer"
                          />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-[#8C6D58] bg-[#F7F2EC] px-2 py-0.5 rounded">
                                {item.start_time}
                              </span>
                              {renderCategoryBadge(item.category)}
                              <span
                                className={`text-base font-medium ${
                                  item.is_completed
                                    ? "line-through text-[#A39B91]"
                                    : "text-[#23201D]"
                                }`}
                              >
                                {item.title}
                              </span>
                            </div>
                            {item.memo && (
                              <p className="text-xs text-[#8C827A] mt-1">
                                {item.memo}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => deleteSchedule(item.id, item.title)}
                          className="text-xs text-[#B5ADA3] hover:text-[#C84B31] px-2 py-1"
                        >
                          삭제
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <button
        onClick={() => goToAddWithDate(selectedDate || todayString)}
        className="fixed bottom-7 right-6 bg-[#2D2A26] hover:bg-[#1E1C1A] text-[#FAF8F5] font-semibold text-base px-6 py-3.5 rounded-full shadow-[0_8px_20px_rgba(45,42,38,0.25)] flex items-center gap-2 transition-transform hover:scale-105 active:scale-95 z-30"
      >
        <span className="text-xl leading-none font-light">+</span>
        <span>일정 추가</span>
      </button>
    </main>
  );
}
