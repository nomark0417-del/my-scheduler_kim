"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  DEFAULT_CATEGORIES,
  COLOR_PALETTE,
  CATEGORIES_STORAGE_KEY,
  STORAGE_KEY,
  loadStoredCategories,
  CategoryItem,
  getLocalImportantMap,
  setLocalImportant,
} from "@/lib/constants";

export default function NewSchedulePage() {
  const router = useRouter();

  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [categories, setCategories] = useState<CategoryItem[]>(DEFAULT_CATEGORIES);
  const [category, setCategory] = useState("업무");

  // 카테고리 추가 및 수정 상태
  const [editingOriginalName, setEditingOriginalName] = useState<string | null>(null);
  const [catInputName, setCatInputName] = useState("");
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  const [hasTime, setHasTime] = useState(false);
  const [startTime, setStartTime] = useState("09:00");
  const [isImportant, setIsImportant] = useState(false);
  const [memo, setMemo] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(false);

  // [핵심 해결] 마운트 및 URL 파라미터 감지 시 상태 완벽 리셋
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramDate = params.get("date");
    const paramEditId = params.get("editId");

    const loaded = loadStoredCategories();
    setCategories(loaded);

    if (paramEditId) {
      // 수정 모드: 해당 ID의 일정 정보 불러오기
      setEditId(paramEditId);
      setFetchingData(true);

      async function fetchExistingSchedule() {
        const { data, error } = await supabase
          .from("schedules")
          .select("*")
          .eq("id", paramEditId)
          .single();

        if (data && !error) {
          setTitle(data.title || "");
          setDate(data.date || "");
          setCategory(data.category || (loaded[0]?.name ?? "업무"));
          const impMap = getLocalImportantMap();
          setIsImportant(data.is_important ?? Boolean(impMap[paramEditId]));
          if (data.start_time) {
            setHasTime(true);
            setStartTime(data.start_time);
          } else {
            setHasTime(false);
            setStartTime("09:00");
          }
          setMemo(data.memo || "");
        } else {
          alert("일정 정보를 불러오지 못했습니다.");
          router.push("/");
        }
        setFetchingData(false);
      }

      fetchExistingSchedule();
    } else {
      // 새 일정 추가 모드: 무조건 모든 필드를 빈 상태로 초기화!
      setEditId(null);
      setTitle("");
      setMemo("");
      setIsImportant(false);
      setHasTime(false);
      setStartTime("09:00");
      setEditingOriginalName(null);
      setCatInputName("");

      if (paramDate) {
        setDate(paramDate);
      } else {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, "0");
        const dd = String(now.getDate()).padStart(2, "0");
        setDate(`${yyyy}-${mm}-${dd}`);
      }

      if (loaded.length > 0) {
        setCategory(loaded[0].name);
      }
    }

    async function checkAuth() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        alert("로그인이 필요합니다.");
        router.push("/login");
      }
    }
    checkAuth();
  }, [router]);

  const saveCategoriesToStorage = (updated: CategoryItem[]) => {
    setCategories(updated);
    const storageKey = CATEGORIES_STORAGE_KEY || STORAGE_KEY;
    localStorage.setItem(storageKey, JSON.stringify(updated));
  };

  const startEditCategory = (item: CategoryItem) => {
    setEditingOriginalName(item.name);
    setCatInputName(item.name);
    const foundColorIdx = COLOR_PALETTE.findIndex((p) => p.dot === item.dot);
    setSelectedColorIdx(foundColorIdx >= 0 ? foundColorIdx : 0);
  };

  const handleSaveCategory = async () => {
    const trimmed = catInputName.trim();
    if (!trimmed) {
      alert("카테고리 이름을 입력해 주세요.");
      return;
    }

    const chosenPalette = COLOR_PALETTE[selectedColorIdx] || COLOR_PALETTE[0];
    const newCatItem: CategoryItem = {
      name: trimmed,
      bg: chosenPalette.bg,
      text: chosenPalette.text,
      dot: chosenPalette.dot,
    };

    if (editingOriginalName) {
      if (
        trimmed !== editingOriginalName &&
        categories.some((c) => c.name === trimmed)
      ) {
        alert("이미 존재하는 카테고리 이름입니다.");
        return;
      }

      const updated = categories.map((c) =>
        c.name === editingOriginalName ? newCatItem : c
      );
      saveCategoriesToStorage(updated);
      setCategory(trimmed);

      if (trimmed !== editingOriginalName) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from("schedules")
            .update({ category: trimmed })
            .eq("user_id", user.id)
            .eq("category", editingOriginalName);
        }
      }

      setEditingOriginalName(null);
      setCatInputName("");
    } else {
      if (categories.some((c) => c.name === trimmed)) {
        alert("이미 존재하는 카테고리 이름입니다.");
        return;
      }

      const updated = [...categories, newCatItem];
      saveCategoriesToStorage(updated);
      setCategory(trimmed);
      setCatInputName("");
      setSelectedColorIdx((selectedColorIdx + 1) % COLOR_PALETTE.length);
    }
  };

  const handleDeleteCategory = (targetName: string) => {
    if (categories.length <= 1) {
      alert("최소 1개의 카테고리는 남아있어야 합니다.");
      return;
    }

    if (!confirm(`'${targetName}' 카테고리를 삭제하시겠습니까?`)) return;

    const updated = categories.filter((c) => c.name !== targetName);
    saveCategoriesToStorage(updated);

    if (category === targetName && updated.length > 0) {
      setCategory(updated[0].name);
    }
    if (editingOriginalName === targetName) {
      setEditingOriginalName(null);
      setCatInputName("");
    }
  };

  const handleResetCategories = () => {
    if (!confirm("기본 카테고리로 초기화할까요?")) return;
    saveCategoriesToStorage(DEFAULT_CATEGORIES);
    setCategory(DEFAULT_CATEGORIES[0].name);
    setEditingOriginalName(null);
    setCatInputName("");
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

      const payload = {
        title: title.trim(),
        date,
        category,
        start_time: hasTime ? startTime : null,
        memo: memo.trim() ? memo.trim() : null,
        is_important: isImportant,
      };

      if (editId) {
        let { error } = await supabase
          .from("schedules")
          .update(payload)
          .eq("id", editId)
          .eq("user_id", user.id);

        if (error && error.message?.includes("is_important")) {
          const fallbackPayload = {
            title: title.trim(),
            date,
            category,
            start_time: hasTime ? startTime : null,
            memo: memo.trim() ? memo.trim() : null,
          };
          const retry = await supabase
            .from("schedules")
            .update(fallbackPayload)
            .eq("id", editId)
            .eq("user_id", user.id);
          error = retry.error;
        }

        if (error) {
          alert("수정 실패: " + error.message);
        } else {
          setLocalImportant(editId, isImportant);
          setTitle("");
          setMemo("");
          setIsImportant(false);
          setHasTime(false);
          router.push("/");
          router.refresh();
        }
      } else {
        let { data: inserted, error } = await supabase
          .from("schedules")
          .insert({
            user_id: user.id,
            ...payload,
            is_completed: false,
          })
          .select();

        if (error && error.message?.includes("is_important")) {
          const fallbackPayload = {
            title: title.trim(),
            date,
            category,
            start_time: hasTime ? startTime : null,
            memo: memo.trim() ? memo.trim() : null,
          };
          const retry = await supabase
            .from("schedules")
            .insert({
              user_id: user.id,
              ...fallbackPayload,
              is_completed: false,
            })
            .select();
          inserted = retry.data;
          error = retry.error;
        }

        if (error) {
          alert("등록 실패: " + error.message);
        } else {
          if (inserted && inserted[0]?.id) {
            setLocalImportant(inserted[0].id, isImportant);
          }
          setTitle("");
          setMemo("");
          setIsImportant(false);
          setHasTime(false);
          router.push("/");
          router.refresh();
        }
      }
    } catch (err) {
      alert("오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  if (fetchingData) {
    return (
      <main className="min-h-screen bg-[#FBF9F5] text-[#2D2A26] flex items-center justify-center font-sans">
        <p className="text-sm font-medium text-[#8C827A]">일정 정보를 불러오는 중...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FBF9F5] text-[#2D2A26] py-8 px-4 font-sans">
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-[#EBE5DC] p-6 md:p-8 shadow-[0_4px_24px_-8px_rgba(45,42,38,0.06)]">
        <div className="flex items-center justify-between pb-5 border-b border-[#F2EEE9]">
          <div>
            <span className="text-[10px] font-bold tracking-[0.2em] text-[#8C827A] uppercase block mb-1">
              {editId ? "Edit Schedule" : "New Entry"}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#23201D]">
              {editId ? "일정 내용 수정" : "새 일정 기록"}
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
              날짜 선택 <span className="text-[#8C6D58]">*</span>
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full text-base font-bold px-4 py-3 rounded-xl border border-[#DDD6CC] bg-[#F7F4EE] focus:bg-white focus:outline-none focus:border-[#2D2A26]"
            />
          </div>

          {/* 2. 카테고리 선택 및 관리 */}
          <div className="bg-[#F7F4EE] p-4 rounded-2xl border border-[#EBE5DC] space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold tracking-wider text-[#59524C] uppercase">
                카테고리 선택 · 수정 · 삭제
              </label>
              <button
                type="button"
                onClick={handleResetCategories}
                className="text-[11px] text-[#8C827A] hover:text-[#23201D] underline"
              >
                기본값 초기화
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const isSelected = category === cat.name;
                return (
                  <div
                    key={cat.name}
                    className={`inline-flex items-center rounded-xl border transition-all ${
                      isSelected
                        ? `${cat.bg} ${cat.text} border-current shadow-sm ring-2 ring-[#2D2A26]/20`
                        : "bg-white text-[#59524C] border-[#DDD6CC]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setCategory(cat.name)}
                      className="flex items-center gap-1.5 pl-3 pr-2 py-1.5 text-sm font-bold"
                    >
                      <span className={`w-2 h-2 rounded-full ${cat.dot}`} />
                      {cat.name}
                    </button>

                    <button
                      type="button"
                      onClick={() => startEditCategory(cat)}
                      className="px-2 py-1.5 text-xs font-semibold text-[#8C6D58] hover:underline border-l border-[#DDD6CC]"
                    >
                      수정
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.name)}
                      className="px-2 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 rounded-r-xl border-l border-[#DDD6CC]"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#E5DEC9] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#403B35]">
                  {editingOriginalName
                    ? `✎ '${editingOriginalName}' 이름·색상 변경 중`
                    : "+ 새 카테고리 만들기"}
                </span>
                {editingOriginalName && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOriginalName(null);
                      setCatInputName("");
                    }}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    수정 취소
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {COLOR_PALETTE.map((pal, idx) => (
                  <button
                    key={pal.label}
                    type="button"
                    onClick={() => setSelectedColorIdx(idx)}
                    title={pal.label}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform ${
                      pal.bg
                    } ${
                      selectedColorIdx === idx
                        ? "ring-2 ring-[#2D2A26] scale-110"
                        : "opacity-70 hover:opacity-100"
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${pal.dot}`} />
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={
                    editingOriginalName
                      ? "바꿀 카테고리 이름 입력"
                      : "새 카테고리 이름 입력"
                  }
                  value={catInputName}
                  onChange={(e) => setCatInputName(e.target.value)}
                  className="flex-1 text-sm px-3 py-2 rounded-xl border border-[#DDD6CC] bg-white focus:outline-none focus:border-[#2D2A26]"
                />
                <button
                  type="button"
                  onClick={handleSaveCategory}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#8C6D58] hover:bg-[#735846] rounded-xl transition-colors"
                >
                  {editingOriginalName ? "변경 저장" : "카테고리 추가"}
                </button>
              </div>
            </div>
          </div>

          {/* 중요 일정 지정 */}
          <div
            className={`p-4 rounded-2xl border transition-all cursor-pointer ${
              isImportant
                ? "bg-red-50/70 border-red-300 ring-1 ring-red-300/50"
                : "bg-[#F7F4EE] border-[#EBE5DC]"
            }`}
            onClick={() => setIsImportant(!isImportant)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-md transition-colors ${
                    isImportant
                      ? "bg-red-100 text-red-700 border border-red-300"
                      : "bg-[#EAE4DC] text-[#736B63]"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isImportant ? "bg-red-600" : "bg-[#A39B91]"
                    }`}
                  />
                  중요
                </span>
                <div>
                  <span className="text-sm font-bold text-[#403B35] block">
                    중요 일정으로 지정
                  </span>
                  <span className="text-xs text-[#8C827A]">
                    체크 시 요일 그리드에서 카테고리 앞에 붉은색 &apos;중요&apos; 배지가 표시됩니다.
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                id="isImportant"
                checked={isImportant}
                onChange={(e) => {
                  e.stopPropagation();
                  setIsImportant(e.target.checked);
                }}
                className="w-4 h-4 rounded accent-red-600 cursor-pointer"
              />
            </div>
          </div>

          {/* 3. 제목 (완전 리셋 보장) */}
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
              {loading ? "저장 중..." : editId ? "수정 완료" : "일정 저장"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
