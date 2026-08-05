"use client";

// DB에서 읽어오는 모든 데이터와, 거기서 바로 계산되는 값들을 담당한다.
// 화면 상태(어느 탭인지, 뭘 편집 중인지)는 여기 두지 않는다.

import { useState, useEffect, useCallback, useMemo } from "react";
import type { CategoryKey, ClothingItem, Season, StyleTag, WishItem } from "@/data/closet";
import { supabase } from "@/lib/db";
import type { DbCombo, LetgoItem, OotdLog, SavedCombo, UserProfile, WishStatus } from "@/types";

// 한 명이 쓰는 앱이라 프로필은 한 줄만 둔다. 여러 사람 계정이 생기면 사용자별 키로 바꾼다.
const PROFILE_ID = "me";

export function useClosetData() {
  const [allItems, setAllItems] = useState<ClothingItem[]>([]);
  const [combos, setCombos] = useState<DbCombo[]>([]);
  const [wishlist, setWishlist] = useState<WishItem[]>([]);
  const [ootdLogs, setOotdLogs] = useState<OotdLog[]>([]);
  const [wishStatuses, setWishStatuses] = useState<WishStatus[]>([]);
  const [letgoItems, setLetgoItems] = useState<LetgoItem[]>([]);
  const [customCats, setCustomCats] = useState<Record<string, string>>({});
  const [savedCombos, setSavedCombos] = useState<SavedCombo[]>([]);
  const [loading, setLoading] = useState(true);
  // 스타일 프로필. 아직 온보딩을 안 했으면 null (한 줄짜리 테이블, id는 항상 PROFILE_ID)
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const fetchData = useCallback(async () => {
    const [itemsRes, combosRes, wishRes, ootdRes, statusRes, letgoRes, customCatsRes, savedCombosRes, profileRes] = await Promise.all([
      supabase.from("clothing_items").select("*").order("id"),
      supabase.from("combos").select("*"),
      supabase.from("wish_items").select("*").order("created_at"),
      supabase.from("ootd_logs").select("*").order("date", { ascending: false }),
      supabase.from("wish_statuses").select("*").order("sort_order"),
      supabase.from("letgo_items").select("*").order("created_at"),
      supabase.from("custom_categories").select("*"),
      supabase.from("saved_combos").select("*").order("saved_at"),
      supabase.from("user_profile").select("*"),
    ]);
    const profileRow = (profileRes.data as Record<string, unknown>[] | null)?.[0];
    setProfile(profileRow ? {
      styleAxes: (profileRow.style_axes as string[]) || [],
      personalColor: (profileRow.personal_color as string) || undefined,
      principles: (profileRow.principles as string[]) || [],
    } : null);
    if (itemsRes.data) setAllItems(itemsRes.data.map((r: Record<string, unknown>) => ({
      id: r.id as string, cat: r.cat as CategoryKey, name: r.name as string, brand: r.brand as string | undefined,
      color: r.color as string | undefined, season: r.season as Season[] | undefined,
      tags: ((r.tags as string[]) || []) as StyleTag[], note: r.note as string | undefined, image_url: r.image_url as string | undefined,
      purchased_at: r.purchased_at as string | undefined, last_cleaned_at: r.last_cleaned_at as string | undefined,
      acquired_via: r.acquired_via as string | undefined, size: r.size as string | undefined,
      price: r.price as number | undefined,
    })));
    if (combosRes.data) setCombos(combosRes.data as DbCombo[]);
    if (wishRes.data) setWishlist(wishRes.data.map((r: Record<string, unknown>) => ({
      id: r.id as string, name: r.name as string, price: r.price as string | undefined,
      status: r.status as string, note: (r.note as string) || "", link: r.link as string | undefined, image_url: r.image_url as string | undefined,
    })));
    if (ootdRes.data) setOotdLogs(ootdRes.data.map((r: Record<string, unknown>) => ({
      id: r.id as string, date: r.date as string, items: r.items as string[],
      description: (r.description as string) || "", image_url: r.image_url as string | undefined, memo: (r.memo as string) || undefined,
    })));
    if (statusRes.data) setWishStatuses(statusRes.data as WishStatus[]);
    if (letgoRes.data) setLetgoItems(letgoRes.data.map((r: Record<string, unknown>) => ({
      dbId: r.id as string, id: r.item_id as string, reason: (r.reason as string) || undefined, addedAt: (r.added_at as string) || "", status: (r.status as string) || "undecided",
    })));
    if (customCatsRes.data) {
      const cats: Record<string, string> = {};
      customCatsRes.data.forEach((r: Record<string, unknown>) => { cats[r.key as string] = r.label as string; });
      setCustomCats(cats);
    }
    if (savedCombosRes.data) setSavedCombos(savedCombosRes.data.map((r: Record<string, unknown>) => ({
      key: r.combo_key as string, combo: r.combo as SavedCombo["combo"], savedAt: r.saved_at as string,
    })));
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const getItem = useCallback((id: string) => allItems.find(i => i.id === id), [allItems]);
  const clothingItems = useMemo(() => allItems.filter(i => i.cat !== "accessories"), [allItems]);

  // 이름이 겹치는 아이템은 브랜드를 덧붙여 구분 (예: "스트레이트 청바지 진청 · 플랙")
  const dupNames = useMemo(() => {
    const counts: Record<string, number> = {};
    allItems.forEach(i => { counts[i.name] = (counts[i.name] || 0) + 1; });
    return new Set(Object.entries(counts).filter(([, n]) => n > 1).map(([name]) => name));
  }, [allItems]);
  const itemLabel = useCallback((item: ClothingItem) =>
    dupNames.has(item.name) && item.brand ? `${item.name} · ${item.brand}` : item.name,
    [dupNames]);

  // 착용 빈도 계산
  const wearData = useMemo(() => {
    const counts: Record<string, number> = {};
    const lastDates: Record<string, string> = {};
    ootdLogs.forEach(log => {
      log.items.forEach(id => {
        counts[id] = (counts[id] || 0) + 1;
        if (!lastDates[id] || log.date > lastDates[id]) lastDates[id] = log.date;
      });
    });
    return { counts, lastDates };
  }, [ootdLogs]);

  // 온보딩·설정에서 프로필 저장. 성공 여부를 돌려줘 실패를 삼키지 않는다.
  const saveProfile = useCallback(async (p: UserProfile) => {
    const { error } = await supabase.from("user_profile").upsert({
      id: PROFILE_ID,
      style_axes: p.styleAxes,
      personal_color: p.personalColor || null,
      principles: p.principles,
      updated_at: new Date().toISOString(),
    });
    if (error) return error;
    await fetchData();
    return null;
  }, [fetchData]);

  return {
    allItems, combos, wishlist, ootdLogs, wishStatuses, letgoItems, customCats, savedCombos, loading,
    profile, saveProfile,
    fetchData, getItem, itemLabel, clothingItems, wearData,
  };
}
