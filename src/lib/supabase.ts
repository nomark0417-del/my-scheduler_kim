import { createClient } from "@supabase/supabase-js";

// 빌드 시점에 주소가 비어있어도 에러로 중단되지 않게 안전장치 추가
const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);