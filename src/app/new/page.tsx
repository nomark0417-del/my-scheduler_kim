"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  DEFAULT_CATEGORIES,
  COLOR_PALETTE,
  CATEGORIES_STORAGE_KEY,
  loadStoredCategories,
  CategoryItem,
} from "@/lib/constants";

export default function NewSchedulePage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [categories, setCategories] = useState<CategoryItem[]>(DEFAULT_CATEGORIES);
  const [category, setCategory] = useState("업무");

  // 카테고리 관리 패널 상태
  const [isManagingCategories, setIsManagingCategories] = useState(false);
  const [editingOriginalName, setEditingOriginalName] = useState<string | null>(null);
  const [catInputName, setCatInputName] = useState("");
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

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

    const loaded = loadStoredCategories();
    setCategories(loaded);
    if (loaded.length > 0) {
      setCategory(loaded[0].name);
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

  // 카테고리 목록 로컬 저장 헬퍼
  const saveCategoriesToStorage = (updated: CategoryItem[]) => {
    setCategories(updated);
    localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(updated));
  };

  // 수정 모드 시작
  const startEditCategory = (item: CategoryItem) => {
    setEditingOriginalName(item.name);
    setCatInputName(item.name);
    const foundColorIdx = COLOR_PALETTE.findIndex((p) => p.dot === item.dot);
    setSelectedColorIdx(foundColorIdx >= 0 ? foundColorIdx : 0);
  };

  // 추가 또는 수정 저장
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
      // 이름 중복 체크 (자기 자신 제외)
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

      // 이름이 바뀌었다면 기존 DB 일정들의 카테고리 이름도 함께 업데이트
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
      // 새 카테고리 추가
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

  // 카테고리 삭제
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

          {/* 2. 카테고리 선택 및 수정·삭제 관리 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold tracking-wider text-[#736B63] uppercase">
                카테고리 분류
              </label>
              <button
                type="button"
                onClick={() => {
                  setIsManagingCategories(!isManagingCategories);
                  setEditingOriginalName(null);
                  setCatInputName("");
                }}
                className="text-xs font-semibold text-[#8C6D58] hover:underline"
              >
                {isManagingCategories
                  ? "관리 닫기"
                  : "⚙ 카테고리 관리 (추가·수정·삭제)"}
              </button>
            </div>

            {/* 카테고리 선택 버튼들 */}
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const isSelected = category === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setCategory(cat.name)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all border ${
                      isSelected
                        ? `${cat.bg}${cat.text} border-current shadow-sm scale-105`
                        : "bg-[#F7F4EE] text-[#736B63] border-transparent hover:bg-[#EFEBE4]"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${cat.dot}`} />
                    {cat.name}
                  </button>
                );
              })}
            </div>

            {/* 카테고리 관리(수정/삭제/추가) 패널 */}
            {isManagingCategories && (
              <div className="mt-3 p-4 rounded-2xl bg-[#F7F4EE] border border-[#E5DEC9] space-y-4">
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-[#59524C] block">
                    등록된 카테고리 (수정 또는 삭제)
                  </span>
                  <div className="divide-y divide-[#EBE5DC] bg-white rounded-xl border border-[#EBE5DC] px-3">
                    {categories.map((cat) => (
                      <div
                        key={cat.name}
                        className="flex items-center justify-between py-2 text-sm"
                      >
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${cat.dot}`} />
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded ${cat.bg} ${cat.text}`}
                          >
                            {cat.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditCategory(cat)}
                            className="text-xs font-semibold text-[#8C6D58] hover:underline px-1.5 py-0.5"
                          >
                            수정
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.name)}
                            className="text-xs font-semibold text-red-600 hover:underline px-1.5 py-0.5"
                          >
                            삭제
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 카테고리 추가 / 수정 입력 폼 */}
                <div className="pt-2 border-t border-[#E5DEC9] space-y-3">
                  <span className="text-xs font-bold text-[#59524C] block">
                    {editingOriginalName
                      ? `'${editingOriginalName}' 카테고리 수정`
                      : "새 카테고리 추가"}
                  </span>

                  {/* 색상 선택 동그라미 */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {COLOR_PALETTE.map((pal, idx) => (
                      <button
                        key={pal.label