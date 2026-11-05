"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isSignUp) {
        // 1. 회원가입 요청
        const { error } = await supabase.auth.signUp({
          email,
          password,
        });

        if (error) {
          alert("회원가입 실패: " + error.message);
        } else {
          alert("회원가입이 완료되었습니다! 바로 로그인 상태가 됩니다.");
          router.push("/");
          router.refresh();
        }
      } else {
        // 2. 로그인 요청
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          alert("로그인 실패: " + error.message);
        } else {
          alert("로그인되었습니다!");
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

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
        <div className="text-center pb-6 border-b border-slate-100">
          <h1 className="text-2xl font-bold text-slate-800">나만의 스케줄러</h1>
          <p className="text-sm text-slate-500 mt-1">
            {isSignUp ? "새 계정을 만듭니다" : "나만의 일정 관리를 시작하세요"}
          </p>
        </div>

        {/* 로그인 / 회원가입 전환 탭 */}
        <div className="flex bg-slate-100 p-1 rounded-xl mt-6">
          <button
            type="button"
            onClick={() => setIsSignUp(false)}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${
              !isSignUp ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"
            }`}
          >
            로그인
          </button>
          <button
            type="button"
            onClick={() => setIsSignUp(true)}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${
              isSignUp ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"
            }`}
          >
            회원가입
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              이메일 주소
            </label>
            <input
              type="email"
              required
              placeholder="example@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full text-base px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              비밀번호
            </label>
            <input
              type="password"
              required
              placeholder="6자리 이상 비밀번호 입력"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full text-base px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 mt-2 text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 font-bold text-lg rounded-xl shadow-md transition-colors"
          >
            {loading ? "처리 중..." : isSignUp ? "계정 만들기" : "로그인하기"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="text-sm font-medium text-slate-500 hover:text-slate-800"
          >
            ← 메인 화면으로 돌아가기
          </Link>
        </div>
      </div>
    </main>
  );
}