"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  DEFAULT_CATEGORIES,
  getCategoryStyle,
  getKoreanHolidayName,
  loadStoredCategories,
  CategoryItem,
} from "@/lib/constants";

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

    setCategories(loadStoredCategories());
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
      {/* 1. 상단 헤더 */}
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

      {/* 2. 메인 본문 */}
      <div className="max-w-5xl mx-auto px-4 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ==================== [좌측: 상시 노출 월간 달력] ==================== */}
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
                className="px-2.5 py-1 text-sm font-bold text-[#736B63] hover:text-[#23201D] hover:bg-