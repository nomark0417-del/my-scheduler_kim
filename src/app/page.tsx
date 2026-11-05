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

export default function HomePage() {
  const router = useRouter();

  const [user, setUser] = useState<{ email?: string } | null>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<"today" | "week" | "month">("today");
  const [hideCompleted, setHideCompleted] = useState(false);

  const [todayString, setTodayString] = useState("");
  const [todayFormatted, setTodayFormatted] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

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

      if (error) {
        console.error("일정 불러오기 실패:", error.message);
      } else if (data) {
        setSchedules(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const today = `${yyyy}-${mm}-${dd}`;

    const weekDays = ["일", "월", "화", "수", "목", "금", "토"];
    const dayName = weekDays[now.getDay()];

    setTodayString(today);
    setSelectedDate(today);
    setTodayFormatted(`${yyyy}. ${mm}. ${dd} (${dayName})`);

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

  const filterList = (list: Schedule[]) =>
    list.filter((item) => (hideCompleted ? !item.is_completed : true));

  const todaySchedules = filterList(
    schedules.filter((item) => item.date === todayString)
  );
  const todayTodos = todaySchedules.filter((item) => !item.start_time);
  const todayTimed = todaySchedules.filter((item) => item.start_time);

  const getWeekDates = () => {
    if (!todayString) return [];
    const [y, m, d] = todayString.split("-").map(Number);
    const curr = new Date(y, m - 1, d);
    const day = curr.getDay();
    const diff = curr.getDate() - day + (day === 0 ? -6 : 1);

    const monday = new Date(curr.setDate(diff));
    const week = [];
    const weekDays = ["월", "화", "수", "목", "금", "토", "일"];

    for (let i = 0; i < 7; i++) {
      const nextDate = new Date(monday);
      nextDate.setDate(monday.getDate() + i);
      const yyyy = nextDate.getFullYear();
      const mm = String(nextDate.getMonth() + 1).padStart(2, "0");
      const dd = String(nextDate.getDate()).padStart(2, "0");
      week.push({
        dateStr: `${yyyy}-${mm}-${dd}`,
        label: `${mm}.${dd}`,
        dayName: weekDays[i],
        isToday: `${yyyy}-${mm}-${dd}` === todayString,
      });
    }
    return week;
  };

  const weekList = getWeekDates();

  return (
    <main className="min-h-screen bg-[#FBF9F5] text-[#2D2A26] pb-32 font-sans selection:bg-[#EBE5DC]">
      {/* 1. 상단 아날로그 헤더 */}
      <header className="sticky top-0 z-10 bg-[#FBF9F5]/90 backdrop-blur-md border-b border-[#EBE5DC] px-6 py-5">
        <div className="max-w-xl mx-auto flex items-end justify-between">
          <div>
            <span className="text-[11px] font-semibold tracking-[0.2em] text-[#8C827A] uppercase block mb-1">
              Personal Journal & Planner
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#23201D]">
              나의 스케줄러
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#8C827A] hidden sm:inline">
                  {user.email?.split("@")[0]}
                </span>
                <button
                  onClick={handleLogout}
                  className="text-xs font-medium text-[#736B63] hover:text-[#23201D] border border-[#DDD6CC] bg-white/70 px-3 py-1.5 rounded-lg transition-colors"
                >
                  로그아웃
                </button>
              </div>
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

      <div className="max-w-xl mx-auto px-5 mt-6 space-y-6">
        {/* 2. 오늘 날짜 & 상태 요약 바 */}
        <div className="flex items-baseline justify-between border-b border-[#EBE5DC] pb-3">
          <p className="text-sm font-medium text-[#59524C]">
            {todayFormatted || "오늘의 일정"}
          </p>
          <label className="flex items-center gap-2 text-xs font-medium text-[#736B63] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideCompleted}
              onChange={(e) => setHideCompleted(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-[#2D2A26] cursor-pointer"
            />
            완료 항목 숨기기
          </label>
        </div>

        {/* 3. 정갈한 탭 메뉴 */}
        <nav className="flex bg-[#EFEBE4] p-1 rounded-xl">
          <button
            onClick={() => setActiveTab("today")}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "today"
                ? "bg-white text-[#23201D] shadow-sm font-bold"
                : "text-[#736B63] hover:text-[#23201D]"
            }`}
          >
            오늘
          </button>
          <button
            onClick={() => setActiveTab("week")}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "week"
                ? "bg-white text-[#23201D] shadow-sm font-bold"
                : "text-[#736B63] hover:text-[#23201D]"
            }`}
          >
            이번 주
          </button>
          <button
            onClick={() => setActiveTab("month")}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === "month"
                ? "bg-white text-[#23201D] shadow-sm font-bold"
                : "text-[#736B63] hover:text-[#23201D]"
            }`}
          >
            월간 달력
          </button>
        </nav>

        {/* 4. [오늘] 탭 화면 */}
        {activeTab === "today" && (
          <div className="space-y-6">
            {/* 할 일(체크리스트) */}
            <section className="bg-white rounded-2xl border border-[#EBE5DC] p-5 shadow-[0_2px_12px_-4px_rgba(45,42,38,0.04)]">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#F2EEE9]">
                <h2 className="text-sm font-bold tracking-wide text-[#59524C] uppercase">
                  오늘의 할 일
                </h2>
                <span className="text-xs font-medium text-[#A39B91]">
                  {todayTodos.filter((t) => t.is_completed).length} / {todayTodos.length}
                </span>
              </div>

              {todayTodos.length === 0 ? (
                <p className="text-xs text-[#A39B91] py-4 text-center">
                  등록된 할 일이 없습니다.
                </p>
              ) : (
                <div className="divide-y divide-[#F5F2EC]">
                  {todayTodos.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between py-3.5 group transition-colors"
                    >
                      <div
                        onClick={() => toggleComplete(item.id, item.is_completed)}
                        className="flex items-start gap-3 flex-1 cursor-pointer"
                      >
                        <div
                          className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center transition-all ${
                            item.is_completed
                              ? "bg-[#2D2A26] border-[#2D2A26] text-white"
                              : "border-[#C9C2B7] bg-white hover:border-[#8C827A]"
                          }`}
                        >
                          {item.is_completed && (
                            <svg
                              className="w-3.5 h-3.5"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2.5"
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                          )}
                        </div>
                        <div>
                          <p
                            className={`text-base leading-snug font-medium transition-all ${
                              item.is_completed
                                ? "line-through text-[#A39B91]"
                                : "text-[#23201D]"
                            }`}
                          >
                            {item.title}
                          </p>
                          {item.memo && (
                            <p className="text-xs text-[#8C827A] mt-1 leading-relaxed">
                              {item.memo}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => deleteSchedule(item.id, item.title)}
                        className="opacity-0 group-hover:opacity-100 text-xs text-[#B5ADA3] hover:text-[#C84B31] px-2 py-1 transition-all"
                      >
                        삭제
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 시간별 일정 */}
            <section className="bg-white rounded-2xl border border-[#EBE5DC] p-5 shadow-[0_2px_12px_-4px_rgba(45,42,38,0.04)]">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#F2EEE9]">
                <h2 className="text-sm font-bold tracking-wide text-[#59524C] uppercase">
                  시간별 일정
                </h2>
                <span className="text-xs font-medium text-[#A39B91]">
                  {todayTimed.length}개
                </span>
              </div>

              {todayTimed.length === 0 ? (
                <p className="text-xs text-[#A39B91] py-4 text-center">
                  예정된 시간 일정이 없습니다.
                </p>
              ) : (
                <div className="divide-y divide-[#F5F2EC]">
                  {todayTimed.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between py-3.5 group transition-colors"
                    >
                      <div
                        onClick={() => toggleComplete(item.id, item.is_completed)}
                        className="flex items-start gap-3.5 flex-1 cursor-pointer"
                      >
                        <span className="text-xs font-bold text-[#8C6D58] bg-[#F7F2EC] px-2 py-1 rounded-md mt-0.5 tracking-wider">
                          {item.start_time}
                        </span>
                        <div>
                          <p
                            className={`text-base leading-snug font-medium transition-all ${
                              item.is_completed
                                ? "line-through text-[#A39B91]"
                                : "text-[#23201D]"
                            }`}
                          >
                            {item.title}
                          </p>
                          {item.memo && (
                            <p className="text-xs text-[#8C827A] mt-1 leading-relaxed">
                              {item.memo}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => deleteSchedule(item.id, item.title)}
                        className="opacity-0 group-hover:opacity-100 text-xs text-[#B5ADA3] hover:text-[#C84B31] px-2 py-1 transition-all"
                      >
                        삭제
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* 5. [이번 주] 탭 (월요일 시작 플래너 뷰) */}
        {activeTab === "week" && (
          <div className="space-y-3">
            {weekList.map((day) => {
              const daySchedules = filterList(
                schedules.filter((s) => s.date === day.dateStr)
              );

              return (
                <div
                  key={day.dateStr}
                  className={`rounded-2xl p-4.5 border transition-all ${
                    day.isToday
                      ? "bg-white border-[#8C6D58] shadow-[0_4px_16px_-4px_rgba(140,109,88,0.12)]"
                      : "bg-[#F7F4EE] border-[#E8E2D8]"
                  }`}
                >
                  <div className="flex justify-between items-baseline mb-3 pb-2 border-b border-[#EDE6DC]">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-bold ${
                          day.isToday ? "text-[#8C6D58]" : "text-[#403B35]"
                        }`}
                      >
                        {day.dayName}요일
                      </span>
                      <span className="text-xs text-[#8C827A]">{day.label}</span>
                      {day.isToday && (
                        <span className="text-[10px] font-bold tracking-wider uppercase bg-[#8C6D58] text-white px-1.5 py-0.5 rounded">
                          Today
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#A39B91]">
                      {daySchedules.length}건
                    </span>
                  </div>

                  {daySchedules.length === 0 ? (
                    <p className="text-xs text-[#B5ADA3] py-1">일정 없음</p>
                  ) : (
                    <div className="space-y-2">
                      {daySchedules.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => toggleComplete(item.id, item.is_completed)}
                          className="flex items-center justify-between text-sm py-1 cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                item.is_completed
                                  ? "bg-[#C9C2B7]"
                                  : "bg-[#8C6D58]"
                              }`}
                            />
                            {item.start_time && (
                              <span className="text-xs font-semibold text-[#8C6D58]">
                                {item.start_time}
                              </span>
                            )}
                            <span
                              className={`text-sm ${
                                item.is_completed
                                  ? "line-through text-[#A39B91]"
                                  : "text-[#23201D] font-medium"
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteSchedule(item.id, item.title);
                            }}
                            className="opacity-0 group-hover:opacity-100 text-xs text-[#B5ADA3] hover:text-[#C84B31]"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 6. [월간 달력] 탭 */}
        {activeTab === "month" && (
          <div className="bg-white rounded-2xl border border-[#EBE5DC] p-6 space-y-6">
            <div>
              <label className="text-xs font-bold tracking-wider text-[#8C827A] uppercase block mb-2">
                날짜 선택
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full text-base px-4 py-3 rounded-xl border border-[#DDD6CC] bg-[#FBF9F5] focus:outline-none focus:border-[#2D2A26] font-medium"
              />
            </div>

            <div className="pt-4 border-t border-[#F2EEE9]">
              <h3 className="text-sm font-bold text-[#403B35] mb-3">
                {selectedDate} 일정 목록
              </h3>
              {filterList(schedules.filter((s) => s.date === selectedDate)).length ===
              0 ? (
                <p className="text-xs text-[#A39B91] py-6 text-center">
                  등록된 일정이 없습니다.
                </p>
              ) : (
                <div className="divide-y divide-[#F5F2EC]">
                  {filterList(schedules.filter((s) => s.date === selectedDate)).map(
                    (item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between py-3"
                      >
                        <div
                          onClick={() => toggleComplete(item.id, item.is_completed)}
                          className="flex items-center gap-3 cursor-pointer"
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              item.is_completed
                                ? "bg-[#C9C2B7]"
                                : "bg-[#8C6D58]"
                            }`}
                          />
                          {item.start_time && (
                            <span className="text-xs font-bold text-[#8C6D58]">
                              {item.start_time}
                            </span>
                          )}
                          <span
                            className={`text-sm ${
                              item.is_completed
                                ? "line-through text-[#A39B91]"
                                : "text-[#23201D] font-medium"
                            }`}
                          >
                            {item.title}
                          </span>
                        </div>
                        <button
                          onClick={() => deleteSchedule(item.id, item.title)}
                          className="text-xs text-[#B5ADA3] hover:text-[#C84B31]"
                        >
                          삭제
                        </button>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 7. 우측 하단 플래너 전용 플로팅 추가 버튼 */}
      <Link
        href="/new"
        className="fixed bottom-7 right-6 sm:right-1/2 sm:translate-x-[260px] bg-[#2D2A26] hover:bg-[#1E1C1A] text-[#FAF8F5] font-semibold text-base px-6 py-3.5 rounded-full shadow-[0_8px_20px_rgba(45,42,38,0.2)] flex items-center gap-2.5 transition-transform hover:scale-105 active:scale-95"
      >
        <span className="text-xl leading-none font-light">+</span>
        <span>일정 추가</span>
      </Link>
    </main>
  );
}