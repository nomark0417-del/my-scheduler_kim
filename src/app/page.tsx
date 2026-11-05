"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface Schedule {
  id: string;
  user_id: string;
  title: string;
  date: string;
  start_time?: string | null;
  memo?: string | null;
  is_completed: boolean;
}

// 로컬 날짜를 YYYY-MM-DD 문자열로 변환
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
  const [loading, setLoading] = useState(true);

  // 뷰 모드: 'day'(선택 날짜 상세) | 'week'(주간 뷰)
  const [viewMode, setViewMode] = useState<"day" | "week">("week");
  const [hideCompleted, setHideCompleted] = useState(false);

  // 기준 날짜 상태
  const [todayString, setTodayString] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

  // 주간 이동 오프셋 (0: 이번 주, -1: 지난주, +1: 다음 주 ...)
  const [weekOffset, setWeekOffset] = useState(0);

  // 월간 달력 연/월 상태
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11); // 1~12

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

    fetchSchedules();
  }, []);

  // 완료 상태 토글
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

  // 일정 삭제
  const deleteSchedule = async (id: string, title: string) => {
    if (!confirm(`'${title}' 일정을 삭제하시겠습니까?`)) return;

    setSchedules((prev) => prev.filter((item) => item.id !== id));

    const { error } = await supabase.from("schedules").delete().eq("id", id);
    if (error) {
      alert("삭제 실패: " + error.message);
      fetchSchedules();
    }
  };

  // 로그아웃
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSchedules([]);
    router.push("/login");
  };

  // 특정 날짜로 바로 일정 등록 페이지 이동
  const goToAddWithDate = (dateStr: string) => {
    router.push(`/new?date=${dateStr}`);
  };

  // 완료 필터 적용 함수
  const filterList = (list: Schedule[]) =>
    list.filter((item) => (hideCompleted ? !item.is_completed : true));

  // ---------------- 월간 달력 계산 (월요일 시작 기준) ----------------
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
    // 월요일=0, 화=1 ... 일=6 변환
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: { dateStr: string; dayNum: number }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateStr: "", dayNum: 0 });
    }
    for (let d = 1; d <= lastDate; d++) {
      const mm = String(calMonth).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ dateStr: `${calYear}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  };

  const calendarCells = generateCalendarCells();

  // ---------------- 주간 날짜 계산 (weekOffset 반영, 월요일 시작) ----------------
  const getWeekDates = () => {
    if (!todayString) return [];
    const [y, m, d] = todayString.split("-").map(Number);
    const curr = new Date(y, m - 1, d);
    const day = curr.getDay();
    const diffToMonday = curr.getDate() - day + (day === 0 ? -6 : 1) + weekOffset * 7;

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
        isToday: dateStr === todayString,
        isSelected: dateStr === selectedDate,
      });
    }
    return week;
  };

  const weekList = getWeekDates();
  const weekRangeLabel =
    weekList.length === 7 ? `${weekList[0].label} ~ ${weekList[6].label}` : "";

  // 선택된 날짜의 일정 목록
  const selectedDateSchedules = filterList(
    schedules.filter((item) => item.date === selectedDate)
  );
  const selectedTodos = selectedDateSchedules.filter((item) => !item.start_time);
  const selectedTimed = selectedDateSchedules.filter((item) => item.start_time);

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

      {/* 2. 메인 본문: 좌측(상시 월간 달력) + 우측(주간/일간 일정) */}
      <div className="max-w-5xl mx-auto px-4 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ==================== [상시 노출 월간 달력] (좌측 5칸) ==================== */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#EBE5DC] p-5 shadow-[0_2px_12px_-4px_rgba(45,42,38,0.04)] lg:sticky lg:top-24">
          {/* 달력 상단 연/월 이동 */}
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F2EEE9]">
            <h2 className="text-lg font-bold text-[#23201D]">
              {calYear}년 {calMonth}월
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={handlePrevMonth}
                className="px-2.5 py-1 text-sm font-bold text-[#736B63] hover:text-[#23201D] hover:bg-[#F5F2EC] rounded-lg"
                title="이전 달"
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
                title="다음 달"
              >
                ›
              </button>
            </div>
          </div>

          {/* 요일 헤더 (월~일) */}
          <div className="grid grid-cols-7 text-center text-xs font-semibold text-[#8C827A] mb-2">
            <div>월</div>
            <div>화</div>
            <div>수</div>
            <div>목</div>
            <div>금</div>
            <div className="text-[#8C6D58]">토</div>
            <div className="text-[#C84B31]">일</div>
          </div>

          {/* 날짜 그리드 */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateStr) {
                return <div key={`empty-${idx}`} className="h-12" />;
              }

              const dayItems = schedules.filter((s) => s.date === cell.dateStr);
              const incompleteCount = dayItems.filter((s) => !s.is_completed).length;
              const isToday = cell.dateStr === todayString;
              const isSelected = cell.dateStr === selectedDate;

              return (
                <button
                  key={cell.dateStr}
                  onClick={() => {
                    if (selectedDate === cell.dateStr) {
                      // 이미 선택된 날짜를 한 번 더 누르면 바로 일정 추가 창으로 이동
                      goToAddWithDate(cell.dateStr);
                    } else {
                      setSelectedDate(cell.dateStr);
                      setViewMode("day");
                    }
                  }}
                  className={`h-12 rounded-xl flex flex-col items-center justify-center relative transition-all ${
                    isSelected
                      ? "bg-[#2D2A26] text-white font-bold shadow-sm"
                      : isToday
                      ? "bg-[#EFEBE4] text-[#8C6D58] font-bold border border-[#8C6D58]/40"
                      : "hover:bg-[#F7F4EE] text-[#2D2A26]"
                  }`}
                >
                  <span className="text-sm leading-none">{cell.dayNum}</span>

                  {/* 일정 있는 날 점(Dot) 표시 */}
                  {dayItems.length > 0 && (
                    <div className="flex items-center gap-0.5 mt-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected
                            ? "bg-[#FBF9F5]"
                            : incompleteCount > 0
                            ? "bg-[#8C6D58]"
                            : "bg-[#C9C2B7]"
                        }`}
                      />
                      {dayItems.length > 1 && (
                        <span
                          className={`text-[9px] leading-none font-bold ${
                            isSelected ? "text-[#EBE5DC]" : "text-[#8C6D58]"
                          }`}
                        >
                          +{dayItems.length - 1}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* 달력 하단 빠른 안내 및 바로 추가 버튼 */}
          <div className="mt-4 pt-3 border-t border-[#F2EEE9] flex items-center justify-between">
            <span className="text-xs text-[#8C827A]">
              선택일: <strong className="text-[#23201D]">{selectedDate}</strong>
            </span>
            <button
              onClick={() => goToAddWithDate(selectedDate)}
              className="text-xs font-bold text-white bg-[#8C6D58] hover:bg-[#735846] px-3 py-1.5 rounded-lg transition-colors"
            >
              + {selectedDate.slice(5)} 일정 등록
            </button>
          </div>
        </section>

        {/* ==================== [우측: 주간 뷰 / 선택 날짜 상세 뷰] (우측 7칸) ==================== */}
        <section className="lg:col-span-7 space-y-4">
          {/* 모드 전환 탭: [주간 플래너] vs [선택한 날 상세] */}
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

          {/* ---------------- A. 주간 플래너 뷰 (이전 주 / 이번 주 / 다음 주 이동) ---------------- */}
          {viewMode === "week" && (
            <div className="space-y-4">
              {/* 주간 이동 컨트롤 바 */}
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

              {/* 요일별 카드 목록 (요일 헤더 클릭 시 해당 요일 일정 즉시 추가) */}
              <div className="space-y-3">
                {weekList.map((day) => {
                  const daySchedules = filterList(
                    schedules.filter((s) => s.date === day.dateStr)
                  );

                  return (
                    <div
                      key={day.dateStr}
                      className={`rounded-2xl p-4 border transition-all ${
                        day.isToday
                          ? "bg-white border-[#8C6D58] shadow-[0_4px_16px_-4px_rgba(140,109,88,0.12)]"
                          : "bg-white border-[#EBE5DC]"
                      }`}
                    >
                      {/* 요일 상단 바: 클릭하면 바로 해당 요일로 일정 추가 */}
                      <div className="flex justify-between items-center mb-2.5 pb-2 border-b border-[#F2EEE9]">
                        <button
                          onClick={() => goToAddWithDate(day.dateStr)}
                          className="flex items-center gap-2 text-left group"
                          title="클릭하여 이 날짜에 일정 추가"
                        >
                          <span
                            className={`text-base font-bold group-hover:underline ${
                              day.isToday ? "text-[#8C6D58]" : "text-[#23201D]"
                            }`}
                          >
                            {day.dayName}요일
                          </span>
                          <span className="text-xs text-[#8C827A]">{day.label}</span>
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

                      {/* 해당 요일의 일정 목록 */}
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
                              className="flex items-center justify-between py-2 group"
                            >
                              <div
                                onClick={() =>
                                  toggleComplete(item.id, item.is_completed)
                                }
                                className="flex items-center gap-2.5 flex-1 cursor-pointer"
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
                                  <span className="text-xs text-[#A39B91] truncate max-w-[140px]">
                                    · {item.memo}
                                  </span>
                                )}
                              </div>

                              <button
                                onClick={() => deleteSchedule(item.id, item.title)}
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

          {/* ---------------- B. 선택 날짜 상세 뷰 (할 일 / 시간별 분리) ---------------- */}
          {viewMode === "day" && (
            <div className="space-y-5">
              {/* 선택 날짜 배너 */}
              <div className="bg-white rounded-2xl border border-[#EBE5DC] p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-[#8C827A] block">
                    선택된 날짜
                  </span>
                  <h3 className="text-xl font-bold text-[#23201D] mt-0.5">
                    {selectedDate} {selectedDate === todayString && "(오늘)"}
                  </h3>
                </div>
                <button
                  onClick={() => goToAddWithDate(selectedDate)}
                  className="bg-[#2D2A26] hover:bg-[#1E1C1A] text-white text-sm font-bold px-4 py-2.5 rounded-xl transition-colors"
                >
                  + 이 날짜에 추가
                </button>
              </div>

              {/* 시간 없는 할 일 */}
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
                            <p
                              className={`text-base font-medium ${
                                item.is_completed
                                  ? "line-through text-[#A39B91]"
                                  : "text-[#23201D]"
                              }`}
                            >
                              {item.title}
                            </p>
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

              {/* 시간별 일정 */}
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
                          <span className="text-xs font-bold text-[#8C6D58] bg-[#F7F2EC] px-2 py-1 rounded mt-0.5">
                            {item.start_time}
                          </span>
                          <div>
                            <p
                              className={`text-base font-medium ${
                                item.is_completed
                                  ? "line-through text-[#A39B91]"
                                  : "text-[#23201D]"
                              }`}
                            >
                              {item.title}
                            </p>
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

      {/* 3. 우측 하단 플로팅 일정 추가 버튼 (현재 선택된 날짜로 연결) */}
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