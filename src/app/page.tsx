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
  getLocalImportantMap,
  setLocalImportant,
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
  is_important?: boolean;
}

function toDateStr(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function HomePage() {
  const router = useRouter();

  const [user, setUser] = useState<{ email?: string; id?: string } | null>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<"week" | "day">("week");
  const [hideCompleted, setHideCompleted] = useState(false);

  // 그리드 & 캘린더 글자 크기 조절 상태: 'normal'(보통) | 'large'(크게) | 'xl'(아주 크게)
  const [fontSizeMode, setFontSizeMode] = useState<"normal" | "large" | "xl">("normal");

  const [todayString, setTodayString] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [weekOffset, setWeekOffset] = useState(0);

  // 3분할 주간 핵심 메모
  const [memoGoal, setMemoGoal] = useState("");
  const [memoTask, setMemoTask] = useState("");
  const [memoReview, setMemoReview] = useState("");

  // 좌측 빠른 일정 등록 상태
  const [quickDate, setQuickDate] = useState("");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickTime, setQuickTime] = useState("");
  const [quickCategory, setQuickCategory] = useState("업무");
  const [quickIsImportant, setQuickIsImportant] = useState(false);
  const [quickLoading, setQuickLoading] = useState(false);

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
        const impMap = getLocalImportantMap();
        const formatted = data.map((item) => ({
          ...item,
          is_important: item.is_important ?? Boolean(impMap[item.id]),
        }));
        setSchedules(formatted);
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
    setQuickDate(today);
    setCalYear(now.getFullYear());
    setCalMonth(now.getMonth() + 1);

    const loadedCats = loadStoredCategories();
    setCategories(loadedCats);
    if (loadedCats.length > 0) {
      setQuickCategory(loadedCats[0].name);
    }

    const savedFontSize = localStorage.getItem("my_scheduler_grid_font_size") as
      | "normal"
      | "large"
      | "xl"
      | null;
    if (savedFontSize) {
      setFontSizeMode(savedFontSize);
    }

    fetchSchedules();
  }, []);

  const handleFontSizeChange = (mode: "normal" | "large" | "xl") => {
    setFontSizeMode(mode);
    localStorage.setItem("my_scheduler_grid_font_size", mode);
  };

  const handleCalendarDateClick = (dateStr: string) => {
    setSelectedDate(dateStr);
    setQuickDate(dateStr);

    if (todayString) {
      const [ty, tm, td] = todayString.split("-").map(Number);
      const todayDate = new Date(ty, tm - 1, td);
      const tDay = todayDate.getDay();
      const todayMonday = new Date(todayDate);
      todayMonday.setDate(todayDate.getDate() - tDay + (tDay === 0 ? -6 : 1));

      const [cy, cm, cd] = dateStr.split("-").map(Number);
      const clickDate = new Date(cy, cm - 1, cd);
      const cDay = clickDate.getDay();
      const clickMonday = new Date(clickDate);
      clickMonday.setDate(clickDate.getDate() - cDay + (cDay === 0 ? -6 : 1));

      const diffDays = Math.round(
        (clickMonday.getTime() - todayMonday.getTime()) / (1000 * 60 * 60 * 24)
      );
      const calculatedOffset = Math.round(diffDays / 7);
      setWeekOffset(calculatedOffset);
    }
  };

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
    setLocalImportant(id, false);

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

  const goToEditSchedule = (id: string) => {
    router.push(`/new?editId=${id}`);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) {
      alert("일정 제목을 입력해 주세요.");
      return;
    }
    if (!quickDate) {
      alert("날짜를 선택해 주세요.");
      return;
    }
    if (!user) {
      alert("로그인이 필요합니다.");
      router.push("/login");
      return;
    }

    setQuickLoading(true);
    try {
      const payload = {
        user_id: user.id,
        title: quickTitle.trim(),
        date: quickDate,
        category: quickCategory,
        start_time: quickTime.trim() ? quickTime : null,
        is_completed: false,
        is_important: quickIsImportant,
      };

      let { data: inserted, error } = await supabase
        .from("schedules")
        .insert(payload)
        .select();

      if (error && error.message?.includes("is_important")) {
        const fallbackPayload = {
          user_id: user.id,
          title: quickTitle.trim(),
          date: quickDate,
          category: quickCategory,
          start_time: quickTime.trim() ? quickTime : null,
          is_completed: false,
        };
        const retry = await supabase
          .from("schedules")
          .insert(fallbackPayload)
          .select();
        inserted = retry.data;
        error = retry.error;
      }

      if (error) {
        alert("등록 실패: " + error.message);
      } else {
        if (inserted && inserted[0]?.id) {
          setLocalImportant(inserted[0].id, quickIsImportant);
        }
        setQuickTitle("");
        setQuickTime("");
        setQuickIsImportant(false);
        fetchSchedules();
      }
    } finally {
      setQuickLoading(false);
    }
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
        dayNumStr: `${dd}`,
        monthStr: `${mm}`,
        dayName: weekDays[i],
        dayIdx: i,
        holidayName: getKoreanHolidayName(dateStr),
        isToday: dateStr === todayString,
        isSelected: dateStr === selectedDate,
      });
    }
    return week;
  };

  const weekList = getWeekDates();
  const weekRangeLabel =
    weekList.length === 7 ? `${weekList[0].label} ~ ${weekList[6].label}` : "";

  useEffect(() => {
    if (weekRangeLabel) {
      setMemoGoal(localStorage.getItem(`weekly_memo_goal_${weekRangeLabel}`) || "");
      setMemoTask(localStorage.getItem(`weekly_memo_task_${weekRangeLabel}`) || "");
      setMemoReview(localStorage.getItem(`weekly_memo_review_${weekRangeLabel}`) || "");
    }
  }, [weekRangeLabel]);

  const handleGoalChange = (val: string) => {
    setMemoGoal(val);
    if (weekRangeLabel) localStorage.setItem(`weekly_memo_goal_${weekRangeLabel}`, val);
  };

  const handleTaskChange = (val: string) => {
    setMemoTask(val);
    if (weekRangeLabel) localStorage.setItem(`weekly_memo_task_${weekRangeLabel}`, val);
  };

  const handleReviewChange = (val: string) => {
    setMemoReview(val);
    if (weekRangeLabel) localStorage.setItem(`weekly_memo_review_${weekRangeLabel}`, val);
  };

  const weekDateSet = new Set(weekList.map((w) => w.dateStr));
  const weekAllSchedules = schedules.filter((s) => weekDateSet.has(s.date));
  const weekTotalCount = weekAllSchedules.length;
  const weekCompletedCount = weekAllSchedules.filter((s) => s.is_completed).length;
  const weekProgressRate =
    weekTotalCount > 0
      ? Math.round((weekCompletedCount / weekTotalCount) * 100)
      : 0;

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

  const renderImportantBadge = () => {
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-red-100 text-red-700 border border-red-200 shrink-0 shadow-sm"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
        중요
      </span>
    );
  };

  // 캘린더 및 그리드 UI 전용 글자 크기 매핑 (일정 내용은 딱 보기 좋은 크기로 고정)
  const gridUIClass = {
    // 요일 카드 안의 대형 날짜 숫자
    dayNum:
      fontSizeMode === "xl"
        ? "text-4xl font-black"
        : fontSizeMode === "large"
        ? "text-3xl font-black"
        : "text-2xl font-black",
    // 요일 이름 (월요일, 화요일 ...)
    dayTitle:
      fontSizeMode === "xl"
        ? "text-lg font-bold"
        : fontSizeMode === "large"
        ? "text-base font-bold"
        : "text-sm font-bold",
    // 캘린더 날짜 숫자
    calNum:
      fontSizeMode === "xl"
        ? "text-base font-bold"
        : fontSizeMode === "large"
        ? "text-sm font-semibold"
        : "text-xs font-medium",
    // 캘린더 요일 헤더 (월~일)
    calHeader:
      fontSizeMode === "xl"
        ? "text-sm font-bold"
        : fontSizeMode === "large"
        ? "text-xs font-bold"
        : "text-[11px] font-semibold",
    // 메모장 및 부제목 글씨
    memoLabel:
      fontSizeMode === "xl"
        ? "text-sm font-bold"
        : fontSizeMode === "large"
        ? "text-xs font-bold"
        : "text-[11px] font-bold",
    memoText:
      fontSizeMode === "xl"
        ? "text-sm font-medium"
        : fontSizeMode === "large"
        ? "text-xs font-medium"
        : "text-xs",
  };

  return (
    <main className="min-h-screen bg-[#FBF9F5] text-[#2D2A26] pb-28 font-sans selection:bg-[#EBE5DC]">
      {/* 1. 상단 화면 전체 100% 풀 와이드 헤더 */}
      <header className="sticky top-0 z-20 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#EBE5DC] px-4 sm:px-8 py-3.5">
        <div className="w-full flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-semibold tracking-[0.2em] text-[#8C827A] uppercase hidden sm:block">
              Journal & Planner
            </span>
            <span className="hidden sm:inline text-slate-300">|</span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#23201D]">
              나의 스케줄러
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4">
            {/* 그리드 & 캘린더 전용 글자 크기 조절 버튼 */}
            <div className="flex items-center gap-1.5 bg-[#EFEBE4] px-2 py-1 rounded-xl border border-[#DDD6CC]">
              <span className="text-[11px] font-bold text-[#736B63] hidden md:inline mr-1">
                달력·그리드 크기:
              </span>
              <button
                onClick={() => handleFontSizeChange("normal")}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  fontSizeMode === "normal"
                    ? "bg-white text-[#23201D] shadow-sm font-bold"
                    : "text-[#736B63] hover:text-[#23201D]"
                }`}
                title="보통 크기"
              >
                보통
              </button>
              <button
                onClick={() => handleFontSizeChange("large")}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  fontSizeMode === "large"
                    ? "bg-white text-[#23201D] shadow-sm font-bold"
                    : "text-[#736B63] hover:text-[#23201D]"
                }`}
                title="크게"
              >
                크게
              </button>
              <button
                onClick={() => handleFontSizeChange("xl")}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  fontSizeMode === "xl"
                    ? "bg-white text-[#23201D] shadow-sm font-black"
                    : "text-[#736B63] hover:text-[#23201D]"
                }`}
                title="아주 크게"
              >
                아주 크게
              </button>
            </div>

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

      {/* 2. 메인 컨테이너 */}
      <div className="w-full px-4 sm:px-6 lg:px-8 mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* ==================== [좌측 사이드바: 달력 크기 조절 연동] ==================== */}
        <aside className="lg:col-span-4 xl:col-span-3 space-y-4 lg:sticky lg:top-24">
          {/* 달력 */}
          <div className="bg-white rounded-2xl border border-[#EBE5DC] p-4 sm:p-5 shadow-[0_2px_12px_-4px_rgba(45,42,38,0.04)]">
            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-[#F2EEE9]">
              <h2
                className={`font-bold text-[#23201D] transition-all ${
                  fontSizeMode === "xl"
                    ? "text-xl"
                    : fontSizeMode === "large"
                    ? "text-lg"
                    : "text-base"
                }`}
              >
                {calYear}년 {calMonth}월
              </h2>
              <div className="flex items-center gap-1">
                <button
                  onClick={handlePrevMonth}
                  className="px-2 py-0.5 text-sm font-bold text-[#736B63] hover:text-[#23201D] hover:bg-[#F5F2EC] rounded-lg"
                >
                  ‹
                </button>
                <button
                  onClick={() => {
                    const now = new Date();
                    setCalYear(now.getFullYear());
                    setCalMonth(now.getMonth() + 1);
                    handleCalendarDateClick(todayString);
                  }}
                  className="px-2 py-0.5 text-xs font-semibold text-[#8C6D58] hover:bg-[#F7F2EC] rounded-md"
                >
                  오늘
                </button>
                <button
                  onClick={handleNextMonth}
                  className="px-2 py-0.5 text-sm font-bold text-[#736B63] hover:text-[#23201D] hover:bg-[#F5F2EC] rounded-lg"
                >
                  ›
                </button>
              </div>
            </div>

            {/* 달력 요일 헤더 크기 조절 연동 */}
            <div className={`grid grid-cols-7 text-center mb-2 font-bold ${gridUIClass.calHeader}`}>
              <div className="text-[#736B63]">월</div>
              <div className="text-[#736B63]">화</div>
              <div className="text-[#736B63]">수</div>
              <div className="text-[#736B63]">목</div>
              <div className="text-[#736B63]">금</div>
              <div className="text-blue-600">토</div>
              <div className="text-red-600">일</div>
            </div>

            {/* 달력 날짜 그리드 크기 조절 연동 */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell.dateStr) {
                  return <div key={`empty-${idx}`} className="h-12" />;
                }

                const dayActiveItems = schedules.filter(
                  (s) => s.date === cell.dateStr && !s.is_completed
                );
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
                    onClick={() => handleCalendarDateClick(cell.dateStr)}
                    className={`h-12 rounded-xl flex flex-col items-center justify-start pt-1 relative transition-all ${
                      isSelected
                        ? "bg-[#2D2A26] text-white font-bold shadow-sm"
                        : isToday
                        ? "bg-[#EFEBE4] border border-[#8C6D58]/50 font-bold"
                        : "hover:bg-[#F7F4EE]"
                    }`}
                  >
                    <span className={`leading-none ${gridUIClass.calNum} ${dateTextColor}`}>
                      {cell.dayNum}
                    </span>

                    {cell.holidayName && (
                      <span
                        className={`leading-tight mt-0.5 truncate max-w-full px-0.5 font-medium ${
                          fontSizeMode === "xl" ? "text-[10px]" : "text-[8px]"
                        } ${isSelected ? "text-red-200" : "text-red-500"}`}
                      >
                        {cell.holidayName.slice(0, 3)}
                      </span>
                    )}

                    {dayActiveItems.length > 0 && (
                      <div className="flex items-center gap-0.5 mt-auto mb-1">
                        {dayActiveItems.slice(0, 3).map((ev) => {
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
                        {dayActiveItems.length > 3 && (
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

            <div className="mt-3 pt-2.5 border-t border-[#F2EEE9] flex items-center justify-between">
              <div className="text-xs text-[#8C827A] truncate">
                선택일: <strong className="text-[#23201D]">{selectedDate}</strong>
                {selectedHoliday && (
                  <span className="ml-1 text-red-600 font-bold">
                    ({selectedHoliday})
                  </span>
                )}
              </div>
              <button
                onClick={() => goToAddWithDate(selectedDate)}
                className="text-xs font-bold text-white bg-[#8C6D58] hover:bg-[#735846] px-2.5 py-1 rounded-lg transition-colors shrink-0"
              >
                + 상세 등록
              </button>
            </div>
          </div>

          {/* 주간 달성률 */}
          <div className="bg-white rounded-2xl border border-[#EBE5DC] p-4 sm:p-5 shadow-[0_2px_12px_-4px_rgba(45,42,38,0.04)]">
            <div className="flex items-center justify-between mb-2">
              <span className={`font-bold text-[#8C6D58] uppercase tracking-wider ${gridUIClass.memoLabel}`}>
                주간 실천 달성률
              </span>
              <span
                className={`font-black text-[#23201D] ${
                  fontSizeMode === "xl" ? "text-xl" : "text-base"
                }`}
              >
                {weekProgressRate}%
              </span>
            </div>

            <div className="w-full bg-[#EFEBE4] h-2.5 rounded-full overflow-hidden mb-2.5">
              <div
                className="bg-gradient-to-r from-[#8C6D58] to-[#2D2A26] h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${weekProgressRate}%` }}
              />
            </div>

            <div className="flex justify-between text-xs text-[#8C827A]">
              <span>
                완료 <strong className="text-[#23201D]">{weekCompletedCount}</strong>건
              </span>
              <span>
                남은 일정 <strong className="text-[#8C6D58]">{weekTotalCount - weekCompletedCount}</strong>건
              </span>
            </div>
          </div>

          {/* 빠른 일정 등록 */}
          <div className="bg-white rounded-2xl border border-[#EBE5DC] p-4 sm:p-5 shadow-[0_2px_12px_-4px_rgba(45,42,38,0.04)]">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#F2EEE9]">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#8C6D58]" />
                <span className={`font-bold text-[#23201D] uppercase tracking-wider ${gridUIClass.memoLabel}`}>
                  빠른 일정 등록
                </span>
              </div>
              <span className="text-[10px] text-[#8C827A]">선택일 자동연동</span>
            </div>

            <form onSubmit={handleQuickAdd} className="space-y-2.5">
              <div>
                <label className="text-[11px] font-semibold text-[#736B63] block mb-1">
                  등록 날짜 선택
                </label>
                <input
                  type="date"
                  required
                  value={quickDate}
                  onChange={(e) => setQuickDate(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-[#DDD6CC] bg-[#FBF9F5] focus:bg-white focus:outline-none font-medium text-[#23201D]"
                />
              </div>

              <input
                type="text"
                required
                placeholder="일정 내용 입력..."
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-[#DDD6CC] bg-[#FBF9F5] focus:bg-white focus:outline-none focus:border-[#2D2A26] placeholder:text-[#A8A196]"
              />

              <div className="flex items-center gap-2">
                <select
                  value={quickCategory}
                  onChange={(e) => setQuickCategory(e.target.value)}
                  className="flex-1 text-xs px-2 py-1.5 rounded-lg border border-[#DDD6CC] bg-[#FBF9F5] focus:outline-none font-medium truncate"
                >
                  {categories.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <input
                  type="time"
                  value={quickTime}
                  onChange={(e) => setQuickTime(e.target.value)}
                  className="w-24 text-xs px-2 py-1.5 rounded-lg border border-[#DDD6CC] bg-[#FBF9F5] focus:outline-none shrink-0"
                  title="시작 시간 (비워두면 할 일로 등록)"
                />

                <label
                  className="flex items-center gap-1 text-xs font-bold text-red-600 cursor-pointer select-none shrink-0 px-1.5 py-1 rounded hover:bg-red-50 transition-colors"
                  title="중요 일정으로 등록"
                >
                  <input
                    type="checkbox"
                    checked={quickIsImportant}
                    onChange={(e) => setQuickIsImportant(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-red-600 cursor-pointer"
                  />
                  중요
                </label>

                <button
                  type="submit"
                  disabled={quickLoading}
                  className="text-xs font-bold text-white bg-[#2D2A26] hover:bg-[#1E1C1A] px-3.5 py-1.5 rounded-lg transition-colors shrink-0"
                >
                  {quickLoading ? "..." : "+ 추가"}
                </button>
              </div>
            </form>
          </div>
        </aside>

        {/* ==================== [우측 메인 섹션: 그리드 타이포그래피 크기 조절 연동] ==================== */}
        <section className="lg:col-span-8 xl:col-span-9 space-y-4">
          <div className="flex bg-[#EFEBE4] p-1 rounded-xl">
            <button
              onClick={() => setViewMode("week")}
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${
                viewMode === "week"
                  ? "bg-white text-[#23201D] shadow-sm font-bold"
                  : "text-[#736B63] hover:text-[#23201D]"
              }`}
            >
              주간 일정표 (집계 + 월~일 2열 보드)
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

          {/* ---------------- A. 주간 플래너 뷰 ---------------- */}
          {viewMode === "week" && (
            <div className="space-y-4">
              {/* 내비게이션 바 */}
              <div className="bg-white rounded-2xl border border-[#EBE5DC] px-5 py-3 flex items-center justify-between shadow-[0_2px_10px_-4px_rgba(45,42,38,0.04)]">
                <button
                  onClick={() => setWeekOffset((w) => w - 1)}
                  className="text-xs sm:text-sm font-semibold text-[#59524C] hover:text-[#23201D] bg-[#F7F4EE] hover:bg-[#EFEBE4] px-3.5 py-1.5 rounded-lg transition-colors"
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
                  <span
                    className={`font-bold text-[#23201D] ${
                      fontSizeMode === "xl"
                        ? "text-lg"
                        : fontSizeMode === "large"
                        ? "text-base"
                        : "text-sm sm:text-base"
                    }`}
                  >
                    {weekRangeLabel}
                  </span>
                </div>

                <div className="flex items-center gap-2">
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
                    className="text-xs sm:text-sm font-semibold text-[#59524C] hover:text-[#23201D] bg-[#F7F4EE] hover:bg-[#EFEBE4] px-3.5 py-1.5 rounded-lg transition-colors"
                  >
                    다음 주 ›
                  </button>
                </div>
              </div>

              {/* 3분할 주간 핵심 메모 그리드 (라벨 및 인풋 글자 크기 연동) */}
              <div className="bg-white rounded-2xl border border-[#EBE5DC] p-4 sm:p-5 shadow-[0_2px_10px_-4px_rgba(45,42,38,0.04)]">
                <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#F2EEE9]">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#8C6D58]" />
                    <h3 className={`font-bold text-[#23201D] ${gridUIClass.dayTitle}`}>
                      {weekRangeLabel} 주간 핵심 플랜 & 회고 (3분할 메모)
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#8C827A]">
                    입력 시 자동 저장
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="bg-[#FBF9F5] p-3 rounded-xl border border-[#EBE5DC] flex flex-col">
                    <span className={`font-bold text-[#8C6D58] uppercase tracking-wider mb-1.5 flex items-center gap-1.5 ${gridUIClass.memoLabel}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#8C6D58]" />
                      ① 이번 주 핵심 목표
                    </span>
                    <textarea
                      value={memoGoal}
                      onChange={(e) => handleGoalChange(e.target.value)}
                      placeholder="이번 주 반드시 완수할 핵심 목표 1~2가지..."
                      rows={3}
                      className={`w-full bg-transparent focus:bg-white p-2 rounded-lg border border-transparent focus:border-[#DDD6CC] focus:outline-none placeholder:text-[#A8A196] resize-none leading-relaxed flex-1 ${gridUIClass.memoText}`}
                    />
                  </div>

                  <div className="bg-[#FBF9F5] p-3 rounded-xl border border-[#EBE5DC] flex flex-col">
                    <span className={`font-bold text-[#59524C] uppercase tracking-wider mb-1.5 flex items-center gap-1.5 ${gridUIClass.memoLabel}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#59524C]" />
                      ② 중점 추진 업무 / To-Do
                    </span>
                    <textarea
                      value={memoTask}
                      onChange={(e) => handleTaskChange(e.target.value)}
                      placeholder="우선순위가 높은 세부 실천 항목들을 메모하세요..."
                      rows={3}
                      className={`w-full bg-transparent focus:bg-white p-2 rounded-lg border border-transparent focus:border-[#DDD6CC] focus:outline-none placeholder:text-[#A8A196] resize-none leading-relaxed flex-1 ${gridUIClass.memoText}`}
                    />
                  </div>

                  <div className="bg-[#FBF9F5] p-3 rounded-xl border border-[#EBE5DC] flex flex-col">
                    <span className={`font-bold text-[#736B63] uppercase tracking-wider mb-1.5 flex items-center gap-1.5 ${gridUIClass.memoLabel}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#736B63]" />
                      ③ 주간 회고 & 주의사항
                    </span>
                    <textarea
                      value={memoReview}
                      onChange={(e) => handleReviewChange(e.target.value)}
                      placeholder="한 주의 피드백, 개선점, 아이디어를 적어보세요..."
                      rows={3}
                      className={`w-full bg-transparent focus:bg-white p-2 rounded-lg border border-transparent focus:border-[#DDD6CC] focus:outline-none placeholder:text-[#A8A196] resize-none leading-relaxed flex-1 ${gridUIClass.memoText}`}
                    />
                  </div>
                </div>
              </div>

              {/* 주간 카드 그리드 (2열) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* 1번: SUM 주간 카테고리 집계표 (텍스트 크기 연동) */}
                <div className="rounded-2xl p-4 sm:p-5 border border-[#E5DEC9] bg-[#F7F4EE] shadow-[0_2px_8px_-2px_rgba(45,42,38,0.03)] border-t-[3px] border-t-red-500 flex flex-col justify-between h-[235px] overflow-hidden">
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#E8E1D5] shrink-0">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#2D2A26] text-white text-[10px] font-black px-1.5 py-0.5 rounded tracking-wider leading-none">
                        SUM
                      </span>
                      <h4 className={`font-bold text-[#23201D] tracking-tight ${gridUIClass.dayTitle}`}>
                        주간 카테고리 집계
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold text-[#8C827A] tracking-widest uppercase">
                      INDEX
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto pr-1 my-2 grid grid-cols-2 gap-2 content-start">
                    {categories.map((cat) => {
                      const count = weekAllSchedules.filter(
                        (s) => (s.category || "업무") === cat.name
                      ).length;

                      return (
                        <div
                          key={cat.name}
                          className="bg-white rounded-xl p-2.5 border border-[#EBE5DC] flex items-center justify-between shadow-sm"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-3 h-3 rounded-sm ${cat.dot} shrink-0`} />
                            <span
                              className={`font-bold text-[#23201D] truncate ${
                                fontSizeMode === "xl" ? "text-base" : "text-xs sm:text-sm"
                              }`}
                            >
                              {cat.name}
                            </span>
                          </div>
                          <span
                            className={`font-black text-[#23201D] shrink-0 ml-1 ${
                              fontSizeMode === "xl" ? "text-base" : "text-xs sm:text-sm"
                            }`}
                          >
                            {count}
                            <span className="text-[11px] font-medium text-[#8C827A] ml-0.5">건</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-[#E8E1D5] text-[11px] text-[#8C827A] flex justify-between shrink-0">
                    <span>전체 {categories.length}개 분류</span>
                    <span>주간 합계: <strong className="text-[#23201D]">{weekTotalCount}건</strong></span>
                  </div>
                </div>

                {/* 2~8번: 월요일 ~ 일요일 요일 카드 */}
                {weekList.map((day) => {
                  const daySchedules = filterList(
                    schedules.filter((s) => s.date === day.dateStr)
                  );
                  const isSundayOrHoliday =
                    day.dayIdx === 6 || Boolean(day.holidayName);
                  const isSaturday = day.dayIdx === 5 && !isSundayOrHoliday;

                  const dayCategoryNames = Array.from(
                    new Set(daySchedules.map((s) => s.category || "업무"))
                  );

                  let dayTitleColor = "text-[#23201D]";
                  let dayNumColor = "text-[#23201D]";
                  if (isSundayOrHoliday) {
                    dayTitleColor = "text-red-600";
                    dayNumColor = "text-red-600";
                  } else if (isSaturday) {
                    dayTitleColor = "text-blue-600";
                    dayNumColor = "text-blue-600";
                  }

                  return (
                    <div
                      key={day.dateStr}
                      className={`rounded-2xl border flex flex-col justify-between transition-all h-[235px] overflow-hidden ${
                        day.isSelected
                          ? "bg-white border-[#2D2A26] shadow-[0_4px_16px_-4px_rgba(45,42,38,0.15)] ring-2 ring-[#2D2A26]"
                          : day.isToday
                          ? "bg-white border-[#8C6D58] shadow-[0_4px_16px_-4px_rgba(140,109,88,0.12)] ring-1 ring-[#8C6D58]/30"
                          : "bg-white border-[#EBE5DC] shadow-[0_2px_8px_-2px_rgba(45,42,38,0.03)]"
                      }`}
                    >
                      {/* 상단 모서리 카테고리 컬러 바 */}
                      <div className="h-1.5 w-full flex shrink-0">
                        {dayCategoryNames.length === 0 ? (
                          <div className="w-full bg-[#EBE5DC]" />
                        ) : (
                          dayCategoryNames.map((cName) => {
                            const cStyle = getCategoryStyle(cName, categories);
                            return (
                              <div
                                key={cName}
                                className={`flex-1 ${cStyle.dot}`}
                                title={cName}
                              />
                            );
                          })
                        )}
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between overflow-hidden">
                        <div>
                          {/* 요일 헤더: 대형 볼드 날짜 숫자 및 요일 텍스트 크기 조절 연동 */}
                          <div className="flex justify-between items-center pb-2.5 border-b border-[#F2EEE9] shrink-0">
                            <button
                              onClick={() => goToAddWithDate(day.dateStr)}
                              className="flex items-center gap-2.5 text-left group truncate"
                              title="이 날짜에 새 일정 추가"
                            >
                              {/* [크기 조절 연동] 대형 볼드 날짜 숫자 */}
                              <span
                                className={`tracking-tight leading-none transition-all ${gridUIClass.dayNum} ${dayNumColor}`}
                              >
                                {day.dayNumStr}
                              </span>

                              <div className="flex flex-col">
                                <div className="flex items-center gap-1.5">
                                  {/* [크기 조절 연동] 요일 이름 */}
                                  <span
                                    className={`group-hover:underline transition-all ${gridUIClass.dayTitle} ${dayTitleColor}`}
                                  >
                                    {day.dayName}요일
                                  </span>
                                  <span className="text-xs font-medium text-[#8C827A]">
                                    ({day.monthStr}월)
                                  </span>
                                </div>
                                {day.holidayName && (
                                  <span className="text-[10px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded truncate max-w-[90px] mt-0.5">
                                    {day.holidayName}
                                  </span>
                                )}
                              </div>

                              {day.isSelected && (
                                <span className="text-[9px] font-bold uppercase bg-[#2D2A26] text-white px-1.5 py-0.5 rounded ml-1">
                                  선택됨
                                </span>
                              )}
                              {day.isToday && !day.isSelected && (
                                <span className="text-[9px] font-bold uppercase bg-[#8C6D58] text-white px-1.5 py-0.5 rounded ml-1">
                                  Today
                                </span>
                              )}
                            </button>

                            <button
                              onClick={() => goToAddWithDate(day.dateStr)}
                              className="text-xs font-semibold text-[#8C6D58] hover:text-[#23201D] bg-[#F7F4EE] hover:bg-[#EBE5DC] px-2.5 py-1 rounded-lg transition-colors shrink-0"
                              title="새 일정 등록"
                            >
                              + 추가
                            </button>
                          </div>

                          {/* 일정 목록 (일정 텍스트 크기는 딱 알맞게 고정) */}
                          <div className="overflow-y-auto pr-1 my-1 max-h-[115px]">
                            {daySchedules.length === 0 ? (
                              <div
                                onClick={() => goToAddWithDate(day.dateStr)}
                                className="py-7 flex items-center justify-center text-xs text-[#B5ADA3] cursor-pointer hover:text-[#736B63]"
                                title="클릭하여 새 일정 추가"
                              >
                                일정 없음 (클릭하여 추가)
                              </div>
                            ) : (
                              <div className="divide-y divide-[#F7F4EE] space-y-0.5">
                                {daySchedules.map((item) => (
                                  <div
                                    key={item.id}
                                    className="flex items-center justify-between py-1.5 group"
                                  >
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                      <input
                                        type="checkbox"
                                        checked={item.is_completed}
                                        onChange={(e) => {
                                          e.stopPropagation();
                                          toggleComplete(item.id, item.is_completed);
                                        }}
                                        className="w-4 h-4 rounded accent-[#2D2A26] cursor-pointer shrink-0"
                                      />

                                      <div
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          goToEditSchedule(item.id);
                                        }}
                                        className="flex items-center flex-wrap gap-1.5 flex-1 cursor-pointer min-w-0 hover:opacity-80 transition-opacity"
                                        title="터치하여 일정 수정"
                                      >
                                        {item.start_time ? (
                                          <span className="text-[11px] font-bold text-[#8C6D58] bg-[#F7F2EC] px-1.5 py-0.5 rounded shrink-0">
                                            {item.start_time}
                                          </span>
                                        ) : (
                                          <span className="text-[10px] font-medium text-[#736B63] bg-[#F2EEE9] px-1.5 py-0.5 rounded shrink-0">
                                            할일
                                          </span>
                                        )}
                                        {item.is_important && renderImportantBadge()}
                                        {renderCategoryBadge(item.category)}

                                        {/* 일정 제목 글자 크기는 가장 가독성 높은 text-sm~base로 고정 */}
                                        <span
                                          className={`text-sm font-medium truncate ${
                                            item.is_completed
                                              ? "line-through text-[#A39B91]"
                                              : "text-[#23201D]"
                                          }`}
                                        >
                                          {item.title}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0 ml-1.5">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          goToEditSchedule(item.id);
                                        }}
                                        className="text-[11px] font-semibold text-[#8C6D58] hover:underline px-1 py-0.5"
                                      >
                                        수정
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          deleteSchedule(item.id, item.title);
                                        }}
                                        className="text-[11px] text-[#C9C2B7] hover:text-[#C84B31] px-1 py-0.5"
                                      >
                                        삭제
                                      </button>
                                    </div>
                                  </div>
                                ))}

                                <div
                                  onClick={() => goToAddWithDate(day.dateStr)}
                                  className="py-1 text-center text-[10px] text-[#C9C2B7] hover:text-[#8C6D58] cursor-pointer"
                                  title="이 날짜에 새 일정 추가"
                                >
                                  + 새 일정 추가
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="pt-1.5 border-t border-[#F2EEE9] text-[11px] text-[#8C827A] flex justify-between shrink-0">
                          <span>총 {daySchedules.length}건</span>
                          <span>완료 {daySchedules.filter((s) => s.is_completed).length}건</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------------- B. 선택 날짜 상세 뷰 ---------------- */}
          {viewMode === "day" && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-[#EBE5DC] p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-[#8C827A] block">
                    선택된 날짜 상세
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl border border-[#EBE5DC] p-5 shadow-[0_2px_8px_-2px_rgba(45,42,38,0.03)]">
                  <h4 className="text-sm font-bold text-[#59524C] mb-3 pb-2 border-b border-[#F2EEE9]">
                    할 일 체크리스트 ({selectedTodos.length})
                  </h4>
                  {selectedTodos.length === 0 ? (
                    <p className="text-xs text-[#A39B91] py-8 text-center">
                      등록된 할 일이 없습니다.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F5F2EC]">
                      {selectedTodos.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between py-2.5"
                        >
                          <div className="flex items-start gap-2.5 flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={item.is_completed}
                              onChange={(e) => {
                                e.stopPropagation();
                                toggleComplete(item.id, item.is_completed);
                              }}
                              className="w-4 h-4 mt-0.5 rounded accent-[#2D2A26] cursor-pointer shrink-0"
                            />
                            <div
                              onClick={() => goToEditSchedule(item.id)}
                              className="cursor-pointer hover:opacity-80 transition-opacity flex-1 min-w-0"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {item.is_important && renderImportantBadge()}
                                {renderCategoryBadge(item.category)}
                                <span
                                  className={`text-sm font-medium ${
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

                          <div className="flex items-center gap-1 shrink-0 ml-1.5">
                            <button
                              onClick={() => goToEditSchedule(item.id)}
                              className="text-xs font-semibold text-[#8C6D58] hover:underline px-1 py-0.5"
                            >
                              수정
                            </button>
                            <button
                              onClick={() => deleteSchedule(item.id, item.title)}
                              className="text-xs text-[#B5ADA3] hover:text-[#C84B31] px-1 py-0.5"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-[#EBE5DC] p-5 shadow-[0_2px_8px_-2px_rgba(45,42,38,0.03)]">
                  <h4 className="text-sm font-bold text-[#59524C] mb-3 pb-2 border-b border-[#F2EEE9]">
                    시간별 일정 ({selectedTimed.length})
                  </h4>
                  {selectedTimed.length === 0 ? (
                    <p className="text-xs text-[#A39B91] py-8 text-center">
                      예정된 시간 일정이 없습니다.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F5F2EC]">
                      {selectedTimed.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between py-2.5"
                        >
                          <div className="flex items-start gap-2.5 flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={item.is_completed}
                              onChange={(e) => {
                                e.stopPropagation();
                                toggleComplete(item.id, item.is_completed);
                              }}
                              className="w-4 h-4 mt-0.5 rounded accent-[#2D2A26] cursor-pointer shrink-0"
                            />
                            <div
                              onClick={() => goToEditSchedule(item.id)}
                              className="cursor-pointer hover:opacity-80 transition-opacity flex-1 min-w-0"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[11px] font-bold text-[#8C6D58] bg-[#F7F2EC] px-1.5 py-0.5 rounded">
                                  {item.start_time}
                                </span>
                                {item.is_important && renderImportantBadge()}
                                {renderCategoryBadge(item.category)}
                                <span
                                  className={`text-sm font-medium ${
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

                          <div className="flex items-center gap-1 shrink-0 ml-1.5">
                            <button
                              onClick={() => goToEditSchedule(item.id)}
                              className="text-xs font-semibold text-[#8C6D58] hover:underline px-1 py-0.5"
                            >
                              수정
                            </button>
                            <button
                              onClick={() => deleteSchedule(item.id, item.title)}
                              className="text-xs text-[#B5ADA3] hover:text-[#C84B31] px-1 py-0.5"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 우측 하단 플로팅 일정 추가 버튼 */}
      <button
        onClick={() => goToAddWithDate(selectedDate || todayString)}
        className="fixed bottom-8 right-8 bg-[#2D2A26] hover:bg-[#1E1C1A] text-[#FAF8F5] font-semibold text-base px-6 py-3.5 rounded-full shadow-[0_8px_20px_rgba(45,42,38,0.25)] flex items-center gap-2 transition-transform hover:scale-105 active:scale-95 z-30"
      >
        <span className="text-xl leading-none font-light">+</span>
        <span>일정 추가</span>
      </button>
    </main>
  );
}
