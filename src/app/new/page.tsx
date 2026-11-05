"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  DEFAULT_CATEGORIES,
  EXTRA_COLOR_PALETTE,
  CategoryItem,
} from "@/lib/constants";

export default function NewSchedulePage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState("업무");
  const [customCategories, setCustomCategories] = useState<CategoryItem[]>([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [showAddCategory, setShowAddCategory] = useState(false);

  const [hasTime, setHasTime] = useState(false);
  const [startTime, setStartTime] = useState("09:00");
  const [memo, setMemo] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramDate = params.get("date");

    if (paramDate) {
      setDate(paramDate);
    } else {
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      setDate(`${yyyy}-${mm}-${dd}`);
    }

    // 저장된 사용자 정의 카테고리 불러오기
    const saved = localStorage.getItem("custom_categories");
    if (saved) {
      try {
        setCustomCategories(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }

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

  const allCategories = [...DEFAULT_CATEGORIES, ...customCategories];

  // 새 카테고리 추가 함수
  const handleAddCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (allCategories.some((c) => c.name === trimmed)) {
      setCategory(trimmed);
      setNewCategoryName("");
      setShowAddCategory(false);
      return;
    }

    const palette =
      EXTRA_COLOR_PALETTE[customCategories.length % EXTRA_COLOR_PALETTE.length];
    const newItem: CategoryItem = { name: trimmed, ...palette };
    const updated = [...customCategories, newItem];

    setCustomCategories(updated);
    localStorage.setItem("custom_categories", JSON.stringify(updated));
    setCategory(trimmed);
    setNewCategoryName("");
    setShowAddCategory(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      alert("일정 제목을 입력해 주세요.");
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

      const { error } = await supabase.from("schedules").insert({
        user_id: user.id,
        title: title.trim(),
        date,
        category,
        start_time: hasTime ? startTime : null,
        memo: memo.trim() ? memo.trim() : null,
        is_completed: false,
      });

      if (error) {
        alert("일정 등록 실패: " + error.message);
      } else {
        router.push("/");
      }
    } catch (err) {
      alert("오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FBF9F5] text-[#2D2A26] py-8 px-4 font-sans">
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-[#EBE5DC] p-7 md:p-9 shadow-[0_4px_24px_-8px_rgba(45,42,38,0.06)]">
        <div className="flex items-center justify-between pb-5 border-b border-[#F2EEE9]">
          <div>
            <span className="text-[10px] font-bold tracking-[0.2em] text-[#8C827A] uppercase block mb-1">
              New Entry
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#23201D]">
              새 일정 기록
            </h1>
          </div>
          <Link
            href="/"
            className="text-xs font-medium text-[#736B63] hover:text-[#23201D] border border-[#DDD6CC] px-3 py-1.5 rounded-lg transition-colors"
          >
            닫기
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* 1. 날짜 */}
          <div>
            <label className="block text-xs font-bold tracking-wider text-[#736B63] uppercase mb-2">
              선택된 날짜 <span className="text-[#8C6D58]">*</span>
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full text-base font-bold px-4 py-3 rounded-xl border border-[#DDD6CC] bg-[#F7F4EE] focus:bg-white focus:outline-none focus:border-[#2D2A26]"
            />
          </div>

          {/* 2. 카테고리 선택 및 직접 추가 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold tracking-wider text-[#736B63] uppercase">
                카테고리 분류
              </label>
              <button
                type="button"
                onClick={() => setShowAddCategory(!showAddCategory)}
                className="text-xs font-semibold text-[#8C6D58] hover:underline"
              >
                {showAddCategory ? "닫기" : "+ 새 카테고리 만들기"}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {allCategories.map((cat) => {
                const isSelected = category === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setCategory(cat.name)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all border ${
                      isSelected
                        ? `${cat.bg} ${cat.text} border-current shadow-sm scale-105`
                        : "bg-[#F7F4EE] text-[#736B63] border-transparent hover:bg-[#EFEBE4]"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${cat.dot}`} />
                    {cat.name}
                  </button>
                );
              })}
            </div>

            {showAddCategory && (
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  placeholder="새 카테고리 이름 (예: 가족, 독서)"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="flex-1 text-sm px-3.5 py-2 rounded-xl border border-[#DDD6CC] bg-[#FBF9F5] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#2D2A26] rounded-xl hover:bg-[#1E1C1A]"
                >
                  추가
                </button>
              </div>
            )}
          </div>

          {/* 3. 제목 */}
          <div>
            <label className="block text-xs font-bold tracking-wider text-[#736B63] uppercase mb-2">
              일정 내용 <span className="text-[#8C6D58]">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="예: 주간 기획 회의, 장보기"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-lg px-4 py-3.5 rounded-xl border border-[#DDD6CC] bg-[#FBF9F5] focus:bg-white focus:outline-none focus:border-[#2D2A26] placeholder:text-[#A8A196]"
            />
          </div>

          {/* 4. 시작 시간 */}
          <div className="bg-[#F7F4EE] p-4 rounded-2xl border border-[#EBE5DC]">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-[#403B35] block">
                  시작 시간 지정
                </span>
                <span className="text-xs text-[#8C827A]">
                  체크 해제 시 시간 없는 할 일로 등록됩니다.
                </span>
              </div>
              <input
                type="checkbox"
                id="hasTime"
                checked={hasTime}
                onChange={(e) => setHasTime(e.target.checked)}
                className="w-4 h-4 rounded accent-[#2D2A26] cursor-pointer"
              />
            </div>

            {hasTime && (
              <div className="mt-3 pt-3 border-t border-[#E8E2D8]">
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full text-base px-4 py-2.5 rounded-xl border border-[#DDD6CC] bg-white focus:outline-none focus:border-[#2D2A26]"
                />
              </div>
            )}
          </div>

          {/* 5. 메모 */}
          <div>
            <label className="block text-xs font-bold tracking-wider text-[#736B63] uppercase mb-2">
              메모 <span className="text-[10px] font-normal text-[#A39B91]">(선택)</span>
            </label>
            <textarea
              rows={3}
              placeholder="참고사항이나 준비물을 적어두세요."
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="w-full text-base px-4 py-3 rounded-xl border border-[#DDD6CC] bg-[#FBF9F5] focus:bg-white focus:outline-none focus:border-[#2D2A26] placeholder:text-[#A8A196] resize-none"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <Link
              href="/"
              className="w-1/3 py-3.5 text-center text-sm font-semibold text-[#736B63] bg-[#EFEBE4] hover:bg-[#E5E0D8] rounded-xl transition-colors"
            >
              취소
            </Link>
            <button
              type="submit"
              disabled={loading}
              className="w-2/3 py-3.5 text-center text-white bg-[#2D2A26] hover:bg-[#1E1C1A] disabled:bg-[#8C827A] font-bold text-base rounded-xl shadow-md transition-all"
            >
              {loading ? "기록 중..." : "일정 저장"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}