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

  // 상단 탭: 'today'(오늘), 'week'(이번 주), 'month'(월간 달력)
  const [activeTab, setActiveTab] = useState<"today" | "week" | "month">("today");
  const [hideCompleted, setHideCompleted] = useState(false);

  // 날짜 관련 상태 (Next.js prerender 에러 방지를 위해 useEffect에서 초기화)
  const [todayString, setTodayString] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

  // 1. 초기 데이터 및 로그인 상태 불러오기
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

    setTodayString(today);
    setSelectedDate(today);

    fetchSchedules();
  }, []);

  // 2. 완료 상태 토글 (Supabase 즉시 반영)
  const toggleComplete = async (id: string, currentStatus: boolean) => {
    // 화면에 먼저 반영 (빠른 체감 속도)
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
      fetchSchedules(); // 실패 시 원상 복구
    }
  };

  // 3. 일정 삭제
  const deleteSchedule = async (id: string, title: string) => {
    if (!confirm(`'${title}' 일정을 삭제하시겠습니까?`)) return;

    setSchedules((prev) => prev.filter((item) => item.id !== id));

    const { error } = await supabase.from("schedules").delete().eq("id", id);
    if (error) {
      alert("삭제 실패: " + error.message);
      fetchSchedules();
    }
  };

  // 4. 로그아웃
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSchedules([]);
    router.push("/login");
  };

  // 필터 처리 (완료 건 숨기기)
  const filterList = (list: Schedule[]) =>
    list.filter((item) => (hideCompleted ? !item.is_completed : true));

  // 오늘 날짜 기준 데이터
  const todaySchedules = filterList(
    schedules.filter((item) => item.date === todayString)
  );
  const todayTodos = todaySchedules.filter((item) => !item.start_time);
  const todayTimed = todaySchedules.filter((item) => item.start_time);

  // 이번 주(월요일 시작) 날짜 목록 생성
  const getWeekDates = () => {
    if (!todayString) return [];
    const [y, m, d] = todayString.split("-").map(Number);
    const curr = new Date(y, m - 1, d);
    const day = curr.getDay();
    const diff = curr.getDate() - day + (day === 0 ? -6 : 1); // 월요일 계산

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
        label: `${mm}/${dd} (${weekDays[i]})`,
        isToday: `${yyyy}-${mm}-${dd}` === todayString,
      });
    }
    return week;
  };

  const weekList = getWeekDates();

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 pb-28">
      {/* 1. 상단 헤더 */}
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 shadow-sm">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-800">
              나만의 스케줄러
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {todayString ? `${todayString} 기준` : "일정 관리"}
            </p>
          </div>

          <div>
            {user ? (
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500 hidden sm:inline">
                  {user.email}
                </span>
                <button
                  onClick={handleLogout}
                  className="text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-colors"
                >
                  로그아웃
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 rounded-lg transition-colors"
              >
                로그인
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-xl mx-auto px-4 mt-5 space-y-5">
        {/* 비로그인 알림 배너 */}
        {!loading && !user && (
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-amber-900 flex justify-between items-center">
            <span className="text-sm font-medium">
              로그인 후 나만의 일정을 안전하게 저장해 보세요.
            </span>
            <Link
              href="/login"
              className="text-xs font-bold text-white bg-amber-600 px-3 py-1.5 rounded-lg hover:bg-amber-700"
            >
              로그인하기
            </Link>
          </div>
        )}

        {/* 2. 상단 탭 (오늘 / 이번 주 / 월간 달력) */}
        <nav className="flex bg-slate-200 p-1.5 rounded-xl font-medium">
          <button
            onClick={() => setActiveTab("today")}
            className={`flex-1 py-2.5 rounded-lg text-base transition-all ${
              activeTab === "today"
                ? "bg-white text-slate-900 shadow-sm font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            오늘
          </button>
          <button
            onClick={() => setActiveTab("week")}
            className={`flex-1 py-2.5 rounded-lg text-base transition-all ${
              activeTab === "week"
                ? "bg-white text-slate-900 shadow-sm font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            이번 주
          </button>
          <button
            onClick={() => setActiveTab("month")}
            className={`flex-1 py-2.5 rounded-lg text-base transition-all ${
              activeTab === "month"
                ? "bg-white text-slate-900 shadow-sm font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            월간 달력
          </button>
        </nav>

        {/* 3. 완료 항목 숨기기 필터 */}
        <div className="flex items-center justify-between px-1">
          <span className="text-sm text-slate-500">
            {activeTab === "today" && `오늘의 일정: ${todaySchedules.length}개`}
            {activeTab === "week" && "한 주간의 일정"}
            {activeTab === "month" && `선택 날짜: ${selectedDate}`}
          </span>
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideCompleted}
              onChange={(e) => setHideCompleted(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            완료 항목 숨기기
          </label>
        </div>

        {/* 4. [오늘] 탭 내용 */}
        {activeTab === "today" && (
          <div className="space-y-6">
            {/* 시간 없는 오늘의 할 일 */}
            <section className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
              <h2 className="text-base font-bold text-slate-700 mb-3 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                오늘의 할 일 (체크리스트)
              </h2>

              {todayTodos.length === 0 ? (
                <p className="text-slate-400 text-sm py-4 text-center">
                  등록된 할 일이 없습니다.
                </p>
              ) : (
                <div className="space-y-2">
                  {todayTodos.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border transition-all ${
                        item.is_completed
                          ? "bg-slate-50 border-slate-200 opacity-60"
                          : "bg-white border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div
                        onClick={() => toggleComplete(item.id, item.is_completed)}
                        className="flex items-start gap-3 flex-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={item.is_completed}
                          onChange={() => {}}
                          className="w-5 h-5 mt-0.5 rounded text-blue-600 cursor-pointer"
                        />
                        <div>
                          <span
                            className={`text-lg block leading-snug ${
                              item.is_completed
                                ? "line-through text-slate-400"
                                : "text-slate-800 font-medium"
                            }`}
                          >
                            {item.title}
                          </span>
                          {item.memo && (
                            <p className="text-sm text-slate-500 mt-1">{item.memo}</p>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => deleteSchedule(item.id, item.title)}
                        className="text-xs text-slate-400 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50"
                      >
                        삭제
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 시간 있는 일정 */}
            <section className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
              <h2 className="text-base font-bold text-slate-700 mb-3 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                시간별 일정
              </h2>

              {todayTimed.length === 0 ? (
                <p className="text-slate-400 text-sm py-4 text-center">
                  예정된 시간 일정이 없습니다.
                </p>
              ) : (
                <div className="space-y-2">
                  {todayTimed.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border transition-all ${
                        item.is_completed
                          ? "bg-slate-50 border-slate-200 opacity-60"
                          : "bg-white border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div
                        onClick={() => toggleComplete(item.id, item.is_completed)}
                        className="flex items-start gap-3 flex-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={item.is_completed}
                          onChange={() => {}}
                          className="w-5 h-5 mt-0.5 rounded text-blue-600 cursor-pointer"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 text-xs font-bold bg-blue-100 text-blue-700 rounded-md">
                              {item.start_time}
                            </span>
                            <span
                              className={`text-lg leading-snug ${
                                item.is_completed
                                  ? "line-through text-slate-400"
                                  : "text-slate-800 font-medium"
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>
                          {item.memo && (
                            <p className="text-sm text-slate-500 mt-1 pl-1">
                              {item.memo}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => deleteSchedule(item.id, item.title)}
                        className="text-xs text-slate-400 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50"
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

        {/* 5. [이번 주] 탭 내용 (월요일 시작) */}
        {activeTab === "week" && (
          <div className="space-y-4">
            {weekList.map((day) => {
              const daySchedules = filterList(
                schedules.filter((s) => s.date === day.dateStr)
              );

              return (
                <div
                  key={day.dateStr}
                  className={`bg-white p-4 rounded-2xl border ${
                    day.isToday ? "border-blue-400 shadow-sm" : "border-slate-200"
                  }`}
                >
                  <div className="flex justify-between items-center mb-2.5 pb-2 border-b border-slate-100">
                    <span
                      className={`text-base font-bold ${
                        day.isToday ? "text-blue-600" : "text-slate-800"
                      }`}
                    >
                      {day.label} {day.isToday && "(오늘)"}
                    </span>
                    <span className="text-xs text-slate-400">
                      {daySchedules.length}건
                    </span>
                  </div>

                  {daySchedules.length === 0 ? (
                    <p className="text-slate-300 text-sm py-1">일정 없음</p>
                  ) : (
                    <div className="space-y-1.5">
                      {daySchedules.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => toggleComplete(item.id, item.is_completed)}
                          className="flex items-center justify-between text-sm py-1 cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={item.is_completed}
                              onChange={() => {}}
                              className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                            />
                            {item.start_time && (
                              <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                                {item.start_time}
                              </span>
                            )}
                            <span
                              className={
                                item.is_completed
                                  ? "line-through text-slate-400"
                                  : "text-slate-800"
                              }
                            >
                              {item.title}
                            </span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteSchedule(item.id, item.title);
                            }}
                            className="text-xs text-slate-300 hover:text-red-500"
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

        {/* 6. [월간 달력] 탭 내용 */}
        {activeTab === "month" && (
          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-800 mb-3">
                날짜를 선택해 일정을 확인하세요
              </h3>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full text-base px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white"
              />
            </div>

            <div className="pt-2 border-t border-slate-100">
              <h4 className="text-sm font-bold text-slate-700 mb-2">
                {selectedDate} 의 일정
              </h4>
              {filterList(schedules.filter((s) => s.date === selectedDate)).length ===
              0 ? (
                <p className="text-slate-400 text-sm py-4 text-center">
                  해당 날짜에 등록된 일정이 없습니다.
                </p>
              ) : (
                <div className="space-y-2">
                  {filterList(schedules.filter((s) => s.date === selectedDate)).map(
                    (item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50"
                      >
                        <div
                          onClick={() => toggleComplete(item.id, item.is_completed)}
                          className="flex items-center gap-2.5 flex-1 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={item.is_completed}
                            onChange={() => {}}
                            className="w-4 h-4 rounded text-blue-600"
                          />
                          {item.start_time && (
                            <span className="text-xs font-semibold text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded">
                              {item.start_time}
                            </span>
                          )}
                          <span
                            className={
                              item.is_completed
                                ? "line-through text-slate-400"
                                : "text-slate-800 font-medium"
                            }
                          >
                            {item.title}
                          </span>
                        </div>
                        <button
                          onClick={() => deleteSchedule(item.id, item.title)}
                          className="text-xs text-slate-400 hover:text-red-500"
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

      {/* 7. 우측 하단 [+ 일정 추가] 플로팅 버튼 */}
      <Link
        href="/new"
        className="fixed bottom-6 right-6 sm:right-1/2 sm:translate-x-[260px] bg-blue-600 hover:bg-blue-700 text-white font-bold text-lg px-5 py-4 rounded-full shadow-lg flex items-center gap-2 transition-transform hover:scale-105 active:scale-95"
      >
        <span className="text-2xl leading-none">+</span>
        <span>일정 추가</span>
      </Link>
    </main>
  );
}