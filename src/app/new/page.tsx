"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function NewSchedulePage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [hasTime, setHasTime] = useState(false);
  const [startTime, setStartTime] = useState("09:00");
  const [memo, setMemo] = useState("");
  const [loading, setLoading] = useState(false);

  // 날짜 초기화 및 로그인 상태 확인
  useEffect(() => {
    // 1. 브라우저에서 안전하게 오늘 날짜(YYYY-MM-DD) 설정
    const today = new Date().toISOString().split("T")[0];
    setDate(today);

    // 2. 로그인 확인
    async function checkAuth() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        alert("일정을 추가하려면 먼저 로그인해 주세요.");
        router.push("/login");
      }
    }
    checkAuth();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      alert("일정 제목을 입력해 주세요.");
      return;
    }

    if (!date) {
      alert("날짜를 선택해 주세요.");
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        alert("로그인 세션이 만료되었습니다. 다시 로그인해 주세요.");
        router.push("/login");
        return;
      }

      // Supabase schedules 테이블에 실제 데이터 저장
      const { error } = await supabase.from("schedules").insert({
        user_id: user.id,
        title: title.trim(),
        date,
        start_time: hasTime ? startTime : null,
        memo: memo.trim() ? memo.trim() : null,
        is_completed: false,
      });

      if (error) {
        alert("일정 등록 실패: " + error.message);
      } else {
        alert("새 일정이 저장되었습니다!");
        router.push("/");
      }
    } catch (err) {
      alert("오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 py-6 px-4">
      <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8">
        <div className="flex items-center justify-between pb-5 border-b border-slate-100">
          <h1 className="text-2xl font-bold text-slate-800">새 일정 추가</h1>
          <Link
            href="/"
            className="text-sm font-medium text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            닫기
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              어떤 일인가요? <span className="text-blue-600">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="예: 주간 기획 회의, 마트 장보기"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-lg px-4 py-3.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent placeholder:text-slate-400"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              날짜 <span className="text-blue-600">*</span>
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full text-base px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
            />
          </div>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-base font-semibold text-slate-800 block">
                  시작 시간 지정
                </span>
                <span className="text-xs text-slate-500">
                  체크 해제 시 시간 없는 '오늘의 할 일'로 등록됩니다.
                </span>
              </div>
              <input
                type="checkbox"
                id="hasTime"
                checked={hasTime}
                onChange={(e) => setHasTime(e.target.checked)}
                className="w-5 h-5 rounded text-blue-600 cursor-pointer"
              />
            </div>

            {hasTime && (
              <div className="mt-3 pt-3 border-t border-slate-200">
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full text-base px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              메모 <span className="text-xs font-normal text-slate-400">(선택)</span>
            </label>
            <textarea
              rows={3}
              placeholder="필요한 메모나 세부 내용을 적어두세요."
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="w-full text-base px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent placeholder:text-slate-400 resize-none"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <Link
              href="/"
              className="w-1/3 py-3.5 text-center text-slate-700 bg-slate-100 hover:bg-slate-200 font-semibold rounded-xl transition-colors"
            >
              취소
            </Link>
            <button
              type="submit"
              disabled={loading}
              className="w-2/3 py-3.5 text-center text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 font-bold text-lg rounded-xl shadow-md transition-colors"
            >
              {loading ? "저장 중..." : "저장하기"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}