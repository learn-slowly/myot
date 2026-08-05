"use client";

// Open-Meteo에서 현재 위치의 기온·날씨를 가져온다.
// 위치를 물어보기 전에 마지막으로 쓴 좌표를 먼저 써서 화면이 비어 보이지 않게 한다.

import { useState, useEffect } from "react";
import type { Weather } from "@/types";

// WMO weather code → 설명 + 아이콘
const WEATHER_MAP: Record<number, [string, string]> = {
  0: ["맑음", "☀️"], 1: ["대체로 맑음", "🌤"], 2: ["구름 조금", "⛅"], 3: ["흐림", "☁️"],
  45: ["안개", "🌫"], 48: ["안개", "🌫"],
  51: ["이슬비", "🌦"], 53: ["이슬비", "🌦"], 55: ["이슬비", "🌦"],
  61: ["비", "🌧"], 63: ["비", "🌧"], 65: ["폭우", "🌧"],
  71: ["눈", "🌨"], 73: ["눈", "🌨"], 75: ["폭설", "🌨"],
  80: ["소나기", "🌦"], 81: ["소나기", "🌦"], 82: ["소나기", "🌦"],
  95: ["뇌우", "⛈"], 96: ["뇌우+우박", "⛈"], 99: ["뇌우+우박", "⛈"],
};

const SEOUL: [number, number] = [37.5665, 126.978];

export function useWeather() {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  useEffect(() => {
    const fetchWeather = async (lat: number, lon: number) => {
      setWeatherLoading(true);
      try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`);
        const data = await res.json();
        const temp = Math.round(data.current.temperature_2m);
        const code = data.current.weather_code as number;
        const [desc, icon] = WEATHER_MAP[code] || ["맑음", "☀️"];
        setWeather({ temp, desc, icon });
        localStorage.setItem("myot-coords", JSON.stringify({ lat, lon }));
      } catch { setWeather(null); }
      setWeatherLoading(false);
    };

    // 캐싱된 좌표 확인
    const cached = localStorage.getItem("myot-coords");
    if (cached) {
      const { lat, lon } = JSON.parse(cached);
      fetchWeather(lat, lon);
    }

    // 위치 가져오기
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => fetchWeather(pos.coords.latitude, pos.coords.longitude),
        () => { if (!cached) fetchWeather(...SEOUL); } // 서울 기본값
      );
    } else if (!cached) {
      fetchWeather(...SEOUL);
    }
  }, []);

  return { weather, weatherLoading };
}
