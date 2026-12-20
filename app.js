/* =========================================================
   HSN · HOWSTREAMY WEATHER NETWORK — LIVE BROADCAST ENGINE
   ========================================================= */
(() => {
  const $ = (id) => document.getElementById(id);

  const WMO = {
    0: ["Clear Sky", "☀️", "clear"],
    1: ["Mainly Clear", "🌤️", "clear"],
    2: ["Partly Cloudy", "⛅", "partly"],
    3: ["Overcast", "☁️", "cloudy"],
    45: ["Fog", "🌫️", "cloudy"],
    48: ["Rime Fog", "🌫️", "cloudy"],
    51: ["Light Drizzle", "🌦️", "rain"],
    53: ["Moderate Drizzle", "🌦️", "rain"],
    55: ["Dense Drizzle", "🌧️", "rain"],
    56: ["Freezing Drizzle", "🌧️", "rain"],
    57: ["Heavy Freezing Drizzle", "🌧️", "rain"],
    61: ["Light Rain", "🌦️", "rain"],
    63: ["Moderate Rain", "🌧️", "rain"],
    65: ["Heavy Rain", "🌧️", "rain"],
    66: ["Freezing Rain", "🌧️", "rain"],
    67: ["Heavy Freezing Rain", "🌧️", "rain"],
    71: ["Light Snow", "🌨️", "snow"],
    73: ["Moderate Snow", "❄️", "snow"],
    75: ["Heavy Snow", "❄️", "snow"],
    77: ["Snow Grains", "🌨️", "snow"],
    80: ["Rain Showers", "🌦️", "rain"],
    81: ["Moderate Showers", "🌧️", "rain"],
    82: ["Violent Showers", "⛈️", "storm"],
    85: ["Snow Showers", "🌨️", "snow"],
    86: ["Heavy Snow Showers", "❄️", "snow"],
    95: ["Thunderstorm", "⛈️", "storm"],
    96: ["Storm w/ Hail", "⛈️", "storm"],
    99: ["Severe Hailstorm", "⛈️", "storm"]
  };

  const POSES = [
    { key: "sunny", src: "assets/pose-sunny.webp", mood: "CLEAR & BRIGHT" },
    { key: "hype", src: "assets/pose-hype.webp", mood: "HEAT WAVE / HYPED" },
    { key: "desk", src: "assets/pose-desk.webp", mood: "PARTLY CLOUDY" },
    { key: "analyst", src: "assets/pose-analyst.webp", mood: "OVERCAST / ANALYST" },
    { key: "rain", src: "assets/pose-rain.webp", mood: "RAIN / CHILLY" },
    { key: "alert", src: "assets/pose-alert.webp", mood: "STORM ALERT" },
    { key: "night", src: "assets/pose-night.webp", mood: "NIGHT WATCH" },
    { key: "tablet", src: "assets/pose-tablet.webp", mood: "DATA FORECAST" },
    { key: "listen", src: "assets/pose-listen.webp", mood: "LIVE DESK" },
    { key: "onair", src: "assets/pose-onair.webp", mood: "ON AIR SPEAKING" }
  ];

  const WORLD_BUREAUS = [
    { name: "Los Angeles", region: "California, US", lat: 34.0522, lon: -118.2437 },
    { name: "New York", region: "New York, US", lat: 40.7128, lon: -74.006 },
    { name: "Tokyo", region: "Japan", lat: 35.6762, lon: 139.6503 },
    { name: "London", region: "United Kingdom", lat: 51.5072, lon: -0.1276 },
    { name: "Miami", region: "Florida, US", lat: 25.7617, lon: -80.1918 },
    { name: "Chicago", region: "Illinois, US", lat: 41.8781, lon: -87.6298 }
  ];

  const DEFAULT_FAVS = [
    { name: "Los Angeles", region: "California, US", lat: 34.0522, lon: -118.2437 },
    { name: "New York", region: "New York, US", lat: 40.7128, lon: -74.006 },
    { name: "Tokyo", region: "Japan", lat: 35.6762, lon: 139.6503 },
    { name: "London", region: "United Kingdom", lat: 51.5072, lon: -0.1276 }
  ];

  let useF = localStorage.getItem("hsn_weather_unit") !== "C";
  let studioMode = localStorage.getItem("hsn_studio_mode") || "global";
  let radarOverlay = "radar";
  let currentPlace = loadLastPlace() || DEFAULT_FAVS[0];
  let weatherData = null;
  let worldTemps = [];
  let isSpeaking = false;
  let currentPoseKey = "listen";
  let fxMode = "clear";
  let acTimer = null;

  function loadLastPlace() {
    try {
      const raw = localStorage.getItem("hsn_last_place");
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function loadFavs() {
    try {
      const raw = localStorage.getItem("hsn_fav_cities");
      const arr = raw ? JSON.parse(raw) : null;
      return Array.isArray(arr) && arr.length ? arr : DEFAULT_FAVS.slice();
    } catch { return DEFAULT_FAVS.slice(); }
  }

  function saveFavs(arr) {
    try { localStorage.setItem("hsn_fav_cities", JSON.stringify(arr)); } catch {}
  }

  let favs = loadFavs();

  function fmtTemp(c) {
    if (c == null || Number.isNaN(c)) return "--°";
    return Math.round(useF ? (c * 9) / 5 + 32 : c) + (useF ? "°F" : "°C");
  }

  function fmtTempNum(c) {
    if (c == null || Number.isNaN(c)) return "--°";
    return Math.round(useF ? (c * 9) / 5 + 32 : c) + "°";
  }

  function fmtWind(kmh) {
    if (kmh == null) return "--";
    return useF ? Math.round(kmh * 0.621371) + " mph" : Math.round(kmh) + " km/h";
  }

  function fmtVis(meters) {
    if (meters == null) return "--";
    return useF ? (meters / 1609.34).toFixed(1) + " mi" : (meters / 1000).toFixed(1) + " km";
  }

  function degToCompass(deg) {
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return dirs[Math.round(((deg || 0) % 360) / 45) % 8];
  }

  function showToast(msg) {
    const el = $("statusToast");
    el.textContent = msg;
    if (msg) {
      clearTimeout(showToast._t);
      showToast._t = setTimeout(() => { el.textContent = ""; }, 4200);
    }
  }

  /* CLOCKS */
  function updateClocks() {
    const now = new Date();
    const tz = weatherData?.timezone || undefined;
    try {
      $("localClock").textContent = now.toLocaleTimeString([], {
        hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: tz
      });
    } catch {
      $("localClock").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }
    const uh = String(now.getUTCHours()).padStart(2, "0");
    const um = String(now.getUTCMinutes()).padStart(2, "0");
    $("utcClock").textContent = uh + ":" + um + " UTC";
  }
  setInterval(updateClocks, 1000);
  updateClocks();

  /* STUDIO BACKGROUND */
  function applyStudioMode() {
    const img = $("studioBgImg");
    const btn = $("studioToggleBtn");
    if (studioMode === "taurus") {
      img.src = "assets/desk-taurus-studio.webp";
      btn.textContent = "Studio: Taurus";
    } else {
      img.src = "assets/desk-global-studio.webp";
      btn.textContent = "Studio: Global";
    }
  }

  $("studioToggleBtn").addEventListener("click", () => {
    studioMode = studioMode === "global" ? "taurus" : "global";
    try { localStorage.setItem("hsn_studio_mode", studioMode); } catch {}
    applyStudioMode();
  });
  applyStudioMode();

  /* FULLSCREEN */
  $("fullscreenBtn").addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  /* FAVORITE CHIPS */
  function renderFavChips() {
    const wrap = $("favChips");
    wrap.innerHTML = "";
    favs.forEach((f, idx) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "city-chip" + (currentPlace && f.name === currentPlace.name ? " active" : "");
      chip.innerHTML = `<span>${escapeHtml(f.name)}</span><span class="chip-del" title="Remove">×</span>`;
      chip.addEventListener("click", (e) => {
        if (e.target.classList.contains("chip-del")) {
          favs.splice(idx, 1);
          saveFavs(favs);
          renderFavChips();
          return;
        }
        loadCityWeather(f);
      });
      wrap.appendChild(chip);
    });
    const isSaved = favs.some((f) => currentPlace && Math.abs(f.lat - currentPlace.lat) < 0.05 && Math.abs(f.lon - currentPlace.lon) < 0.05);
    $("favSaveBtn").textContent = isSaved ? "★ Saved" : "☆ Save City";
  }

  $("favSaveBtn").addEventListener("click", () => {
    if (!currentPlace) return;
    const idx = favs.findIndex((f) => Math.abs(f.lat - currentPlace.lat) < 0.05 && Math.abs(f.lon - currentPlace.lon) < 0.05);
    if (idx >= 0) {
      favs.splice(idx, 1);
      showToast(`Removed ${currentPlace.name} from saved cities.`);
    } else {
      favs.unshift({ name: currentPlace.name, region: currentPlace.region || "", lat: currentPlace.lat, lon: currentPlace.lon });
      if (favs.length > 8) favs.pop();
      showToast(`Saved ${currentPlace.name} to quick cities.`);
    }
    saveFavs(favs);
    renderFavChips();
  });

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  /* ANCHOR POSE & COMMENTARY */
  function setAnchorPose(poseKey) {
    currentPoseKey = poseKey;
    const found = POSES.find((p) => p.key === poseKey) || POSES[0];
    $("anchorPortrait").src = found.src;
    $("anchorMoodBadge").textContent = found.mood;
  }

  $("cyclePoseBtn").addEventListener("click", () => {
    const idx = POSES.findIndex((p) => p.key === currentPoseKey);
    const next = POSES[(idx + 1) % POSES.length];
    setAnchorPose(next.key);
  });

  function pickWeatherPose(code, tempC, isDay, windKmh) {
    const info = WMO[code] || ["Clear", "🌤️", "clear"];
    const cat = info[2];
    if (cat === "storm" || windKmh >= 42) return "alert";
    if (cat === "rain" || cat === "snow") return "rain";
    if (!isDay) return "night";
    if (cat === "cloudy") return "analyst";
    if (cat === "partly") return "desk";
    if (tempC >= 28) return "hype";
    return "sunny";
  }

  function buildBroadcastScript(place, cur, daily, nextRainProb) {
    const wmo = WMO[cur.weather_code] || ["Clear", "🌤️", "clear"];
    const cond = wmo[0];
    const tempStr = fmtTemp(cur.temperature_2m);
    const feelsStr = fmtTemp(cur.apparent_temperature);
    const windStr = fmtWind(cur.wind_speed_10m);
    const dir = degToCompass(cur.wind_direction_10m);
    const hiStr = fmtTemp(daily.temperature_2m_max[0]);
    const loStr = fmtTemp(daily.temperature_2m_min[0]);
    const uv = Math.round(daily.uv_index_max?.[0] ?? 0);

    let vibe = "Conditions are looking smooth out there — great window to get outside.";
    if (wmo[2] === "storm") {
      vibe = "Active storm cells are on radar — stay indoors and keep an eye on our live radar feed.";
    } else if (wmo[2] === "rain") {
      vibe = "Grab a jacket or umbrella before heading out; wet roads and passing showers are in play.";
    } else if (wmo[2] === "snow") {
      vibe = "Bundle up in warm layers — wintry precipitation and slick spots are moving through.";
    } else if (cur.temperature_2m >= 30) {
      vibe = "Heat is cranked up across the grid — stay hydrated and watch that peak UV.";
    } else if (cur.temperature_2m <= 5) {
      vibe = "Crisp, cold air has settled in — layer up if you're stepping out.";
    } else if (nextRainProb >= 55) {
      vibe = `Skies are holding for now, though rain odds climb to ${nextRainProb}% over the next few hours.`;
    } else if (!cur.is_day) {
      vibe = "Quiet night-watch conditions across the skyline — calm skies for the evening.";
    }

    const headline = `${place.name.toUpperCase()} LIVE: ${tempStr} & ${cond.toUpperCase()}`;
    const commentary = `This is HSN Weather live from the desk. Right now in ${place.name}, we're tracking ${cond.toLowerCase()} at ${tempStr}, feeling like ${feelsStr}, with ${dir} winds at ${windStr}. Today's range runs from ${loStr} to ${hiStr} with a peak UV of ${uv}. ${vibe}`;

    const badge = wmo[2] === "storm" ? "STORM ALERT" : (cur.temperature_2m >= 33 ? "HEAT WATCH" : "LIVE FORECAST");
    const chyron = `${place.name.toUpperCase()}: ${tempStr} · ${cond.toUpperCase()} — FEELS LIKE ${feelsStr} · WIND ${dir} ${windStr} · HIGH ${hiStr} / LOW ${loStr}`;

    return { headline, commentary, badge, chyron };
  }

  /* SPEECH SYNTHESIS (ON AIR REPORT) */
  function toggleSpeak() {
    if (!("speechSynthesis" in window)) {
      showToast("Speech synthesis is not supported in this browser.");
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setSpeakingUI(false);
      return;
    }
    const text = $("anchorCommentary").textContent;
    if (!text) return;

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.02;
    utter.pitch = 1.06;

    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((v) => /en/i.test(v.lang) && /female|samantha|victoria|zira|google us english/i.test(v.name)) || voices.find((v) => /en/i.test(v.lang));
    if (preferred) utter.voice = preferred;

    const prevPose = currentPoseKey;
    utter.onstart = () => {
      setSpeakingUI(true);
      setAnchorPose("onair");
    };
    utter.onend = () => {
      setSpeakingUI(false);
      setAnchorPose(prevPose === "onair" ? "sunny" : prevPose);
    };
    utter.onerror = () => {
      setSpeakingUI(false);
      setAnchorPose(prevPose === "onair" ? "sunny" : prevPose);
    };

    window.speechSynthesis.speak(utter);
  }

  function setSpeakingUI(active) {
    isSpeaking = active;
    $("onAirBadge").classList.toggle("active", active);
    $("onAirText").textContent = active ? "ON AIR · LIVE" : "DESK READY";
    $("anchorPortraitWrap").classList.toggle("speaking", active);
    $("speakBtn").classList.toggle("speaking", active);
    $("speakBtn").textContent = active ? "⏹ Stop Broadcast" : "🔊 On Air Report";
    $("quickSpeakBtn").textContent = active ? "⏹ Stop" : "▶ Speak Broadcast";
  }

  $("speakBtn").addEventListener("click", toggleSpeak);
  $("quickSpeakBtn").addEventListener("click", toggleSpeak);

  /* VOICE SEARCH (Preserved from Weather-Bot 3000) */
  $("voiceBtn").addEventListener("click", () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      showToast("Voice recognition is not available in this browser.");
      return;
    }
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    showToast("🎤 Listening — say a city name...");
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        $("cityInput").value = spoken;
        showToast(`Heard: "${spoken}" — tuning broadcast...`);
        searchCityQuery(spoken);
      }
    };
    rec.onerror = () => showToast("Voice search timed out — try typing a city.");
    rec.start();
  });

  /* GEOCODING & SEARCH */
  async function geocodeQuery(q) {
    const clean = q.trim();
    if (!clean) return [];

    // Support 5-digit US ZIP codes cleanly
    if (/^d{5}$/.test(clean)) {
      try {
        const zr = await fetch(`https://api.zippopotam.us/us/${clean}`);
        if (zr.ok) {
          const z = await zr.json();
          const p = z.places?.[0];
          if (p) {
            return [{
              name: p["place name"],
              region: `${p["state abbreviation"]}, US (${clean})`,
              lat: parseFloat(p.latitude),
              lon: parseFloat(p.longitude)
            }];
          }
        }
      } catch {}
    }

    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=6&language=en&format=json`;
    const r = await fetch(url);
    if (!r.ok) return [];
    const data = await r.json();
    return (data.results || []).map((item) => ({
      name: item.name,
      region: [item.admin1, item.country_code].filter(Boolean).join(", "),
      lat: item.latitude,
      lon: item.longitude
    }));
  }

  async function searchCityQuery(q) {
    const list = $("autocompleteList");
    list.classList.remove("open");
    if (!q || !q.trim()) return;
    setAnchorPose("tablet");
    showToast(`Locating "${q.trim()}"...`);
    try {
      const results = await geocodeQuery(q);
      if (!results.length) {
        showToast(`No matching city found for "${q}". Try another name or ZIP.`);
        return;
      }
      await loadCityWeather(results[0]);
    } catch {
      showToast("Search error — please check your connection.");
    }
  }

  $("searchBtn").addEventListener("click", () => searchCityQuery($("cityInput").value));
  $("cityInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      searchCityQuery($("cityInput").value);
    }
  });

  $("cityInput").addEventListener("input", () => {
    const val = $("cityInput").value.trim();
    clearTimeout(acTimer);
    const list = $("autocompleteList");
    if (val.length < 2) {
      list.classList.remove("open");
      return;
    }
    acTimer = setTimeout(async () => {
      try {
        const items = await geocodeQuery(val);
        if (!items.length) {
          list.classList.remove("open");
          return;
        }
        list.innerHTML = "";
        items.forEach((it) => {
          const div = document.createElement("div");
          div.className = "ac-item";
          div.innerHTML = `<strong>${escapeHtml(it.name)}</strong><span class="ac-sub">${escapeHtml(it.region)}</span>`;
          div.addEventListener("click", () => {
            $("cityInput").value = it.name;
            list.classList.remove("open");
            loadCityWeather(it);
          });
          list.appendChild(div);
        });
        list.classList.add("open");
      } catch {}
    }, 240);
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".hsn-search-wrap")) {
      $("autocompleteList").classList.remove("open");
    }
  });

  /* MY LOCATION */
  $("locBtn").addEventListener("click", () => {
    if (!navigator.geolocation) {
      showToast("Geolocation is not supported here.");
      return;
    }
    setAnchorPose("tablet");
    showToast("Acquiring GPS signal...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        let name = "My Location";
        let region = `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
        try {
          const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`);
          if (r.ok) {
            const g = await r.json();
            name = g.address?.city || g.address?.town || g.address?.village || g.address?.county || name;
            region = [g.address?.state, g.address?.country_code?.toUpperCase()].filter(Boolean).join(", ") || region;
          }
        } catch {}
        loadCityWeather({ name, region, lat, lon });
      },
      () => {
        showToast("Location permission denied — use city search or quick chips.");
      },
      { timeout: 8000 }
    );
  });

  /* UNIT TOGGLE & REFRESH */
  $("unitBtn").addEventListener("click", () => {
    useF = !useF;
    try { localStorage.setItem("hsn_weather_unit", useF ? "F" : "C"); } catch {}
    $("unitBtn").textContent = useF ? "°F / °C (Using °F)" : "°F / °C (Using °C)";
    if (weatherData) renderWeather();
    if (worldTemps.length) renderWorldBureaus();
  });

  $("refreshBtn").addEventListener("click", () => {
    if (currentPlace) {
      showToast(`Refreshing telemetry for ${currentPlace.name}...`);
      loadCityWeather(currentPlace);
    }
  });

  /* RADAR LAYERS */
  $("radarLayers").addEventListener("click", (e) => {
    const btn = e.target.closest(".radar-pill");
    if (!btn) return;
    radarOverlay = btn.dataset.overlay;
    document.querySelectorAll(".radar-pill").forEach((b) => b.classList.toggle("active", b === btn));
    if (currentPlace) updateRadar(currentPlace.lat, currentPlace.lon);
  });

  function updateRadar(lat, lon) {
    const tempUnit = useF ? "%C2%B0F" : "%C2%B0C";
    const windUnit = useF ? "mph" : "km%2Fh";
    const product = radarOverlay === "radar" ? "radar" : "ecmwf";
    const url = `https://embed.windy.com/embed2.html?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}&detailLat=${lat.toFixed(3)}&detailLon=${lon.toFixed(3)}&width=650&height=420&zoom=7&level=surface&overlay=${radarOverlay}&product=${product}&menu=&message=true&marker=true&calendar=now&pressure=&type=map&location=coordinates&detail=&metricWind=${windUnit}&metricTemp=${tempUnit}&radarRange=-1`;
    $("radarIframe").src = url;
  }

  /* FETCH WEATHER */
  async function loadCityWeather(place) {
    currentPlace = place;
    try { localStorage.setItem("hsn_last_place", JSON.stringify(place)); } catch {}
    renderFavChips();
    updateRadar(place.lat, place.lon);

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=temperature_2m,precipitation_probability,weather_code,visibility,dew_point_2m,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max&timezone=auto&forecast_days=7`;

    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error("Weather fetch failed");
      weatherData = await r.json();
      renderWeather();
      showToast("");
    } catch (err) {
      showToast("Unable to reach weather telemetry right now. Tap Refresh to retry.");
    }
  }

  function renderWeather() {
    if (!weatherData || !currentPlace) return;
    const cur = weatherData.current;
    const daily = weatherData.daily;
    const hourly = weatherData.hourly;
    const wmo = WMO[cur.weather_code] || ["Clear Sky", "☀️", "clear"];

    // Find current hour index
    const curTimePrefix = (cur.time || "").slice(0, 13);
    let hIdx = hourly.time.findIndex((t) => t.startsWith(curTimePrefix));
    if (hIdx < 0) hIdx = 0;

    const nextRainProb = Math.max(
      hourly.precipitation_probability?.[hIdx] ?? 0,
      hourly.precipitation_probability?.[hIdx + 1] ?? 0,
      hourly.precipitation_probability?.[hIdx + 2] ?? 0
    );

    // Stage hero
    $("stageCityBadge").textContent = currentPlace.name.toUpperCase();
    $("cityName").textContent = currentPlace.name;
    $("cityRegion").textContent = currentPlace.region || "";
    $("currentDate").textContent = new Date().toLocaleDateString([], {
      weekday: "long", month: "long", day: "numeric", year: "numeric"
    });
    $("heroTemp").textContent = fmtTemp(cur.temperature_2m);
    $("heroIcon").textContent = !cur.is_day && wmo[2] === "clear" ? "🌙" : wmo[1];
    $("heroCondition").textContent = wmo[0];
    $("heroFeels").textContent = "Feels " + fmtTemp(cur.apparent_temperature);
    $("heroHiLo").textContent = `H ${fmtTempNum(daily.temperature_2m_max[0])} / L ${fmtTempNum(daily.temperature_2m_min[0])}`;

    // Anchor portrait & script
    const pose = pickWeatherPose(cur.weather_code, cur.temperature_2m, cur.is_day, cur.wind_speed_10m);
    if (!isSpeaking) setAnchorPose(pose);

    const script = buildBroadcastScript(currentPlace, cur, daily, nextRainProb);
    $("anchorHeadline").textContent = script.headline;
    $("anchorCommentary").textContent = script.commentary;
    $("chyronBadge").textContent = script.badge;
    $("chyronHeadline").textContent = script.chyron;

    // Weather canvas FX
    fxMode = !cur.is_day && wmo[2] === "clear" ? "night" : wmo[2];

    // Metrics
    $("lastUpdated").textContent = "Updated " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const hum = Math.round(cur.relative_humidity_2m ?? 0);
    $("mHumidity").textContent = hum + "%";
    $("mHumidityBar").style.width = Math.min(100, Math.max(0, hum)) + "%";
    $("mDewPoint").textContent = "Dew point " + fmtTemp(hourly.dew_point_2m?.[hIdx]);

    $("mWind").textContent = fmtWind(cur.wind_speed_10m) + " " + degToCompass(cur.wind_direction_10m);
    $("mWindGust").textContent = "Gusts " + fmtWind(cur.wind_gusts_10m);
    $("windArrowGroup").setAttribute("transform", `rotate(${cur.wind_direction_10m || 0} 24 24)`);

    const uvNow = hourly.uv_index?.[hIdx] ?? daily.uv_index_max?.[0] ?? 0;
    $("mUv").textContent = uvNow.toFixed(1);
    const uvMeta = uvNow < 3 ? ["LOW", "#86efac", "rgba(34,197,94,0.2)"]
      : uvNow < 6 ? ["MODERATE", "#fde047", "rgba(234,179,8,0.2)"]
      : uvNow < 8 ? ["HIGH", "#fdba74", "rgba(249,115,22,0.24)"]
      : uvNow < 11 ? ["VERY HIGH", "#fda4af", "rgba(244,63,94,0.26)"]
      : ["EXTREME", "#e879f9", "rgba(192,38,211,0.3)"];
    const uvBadge = $("mUvBadge");
    uvBadge.textContent = uvMeta[0];
    uvBadge.style.color = uvMeta[1];
    uvBadge.style.background = uvMeta[2];
    uvBadge.style.borderColor = uvMeta[1];
    $("mUvNote").textContent = `Peak today: ${(daily.uv_index_max?.[0] ?? 0).toFixed(1)}`;

    $("mPrecip").textContent = (cur.precipitation ?? 0).toFixed(1) + " mm";
    $("mPrecipProb").textContent = `Next hr rain chance: ${hourly.precipitation_probability?.[hIdx] ?? 0}%`;

    const pres = Math.round(cur.surface_pressure ?? 1013);
    $("mPressure").textContent = pres + " hPa";
    $("mPressureNote").textContent = pres > 1020 ? "High pressure · Stable" : pres < 1005 ? "Low pressure · Unsettled" : "Normal barometric";

    $("mVisibility").textContent = fmtVis(hourly.visibility?.[hIdx]);
    $("mCloudCover").textContent = `Cloud cover: ${Math.round(cur.cloud_cover ?? 0)}%`;

    // Daylight arc
    const sr = daily.sunrise?.[0] || "";
    const ss = daily.sunset?.[0] || "";
    $("mSunrise").textContent = sr ? sr.slice(11, 16) : "--:--";
    $("mSunset").textContent = ss ? ss.slice(11, 16) : "--:--";
    updateSunArc(sr, ss, cur.time);

    $("mCoords").textContent = `${currentPlace.lat.toFixed(2)}°, ${currentPlace.lon.toFixed(2)}°`;
    $("mTimezone").textContent = weatherData.timezone || "Auto";

    // Hourly 24h
    renderHourly(hourly, hIdx);

    // 7-day
    renderDaily(daily);

    // Ticker
    updateTicker(cur, daily, hourly, hIdx);
    updateClocks();
  }

  function updateSunArc(sr, ss, curTime) {
    let pct = 0.5;
    if (sr && ss && curTime) {
      const t0 = new Date(sr).getTime();
      const t1 = new Date(ss).getTime();
      const tn = new Date(curTime).getTime();
      if (t1 > t0) pct = Math.min(1, Math.max(0, (tn - t0) / (t1 - t0)));
    }
    const angle = Math.PI * (1 - pct);
    const cx = 90 + 76 * Math.cos(angle);
    const cy = 54 - 48 * Math.sin(angle);
    $("sunDot").setAttribute("cx", cx.toFixed(1));
    $("sunDot").setAttribute("cy", cy.toFixed(1));
  }

  function renderHourly(hourly, startIdx) {
    const slice = [];
    for (let i = 0; i < 24; i++) {
      const idx = startIdx + i;
      if (idx >= hourly.time.length) break;
      slice.push({
        time: hourly.time[idx],
        tempC: hourly.temperature_2m[idx],
        rain: hourly.precipitation_probability?.[idx] ?? 0,
        code: hourly.weather_code?.[idx] ?? 0
      });
    }

    // Cards
    const cardsEl = $("hourlyCards");
    cardsEl.innerHTML = "";
    slice.forEach((h, i) => {
      const hr = parseInt(h.time.slice(11, 13), 10);
      const label = i === 0 ? "NOW" : (hr === 0 ? "12 AM" : hr < 12 ? hr + " AM" : hr === 12 ? "12 PM" : (hr - 12) + " PM");
      const w = WMO[h.code] || ["", "🌤️"];
      const card = document.createElement("div");
      card.className = "hour-card" + (i === 0 ? " now" : "");
      card.innerHTML = `
        <div class="hc-time">${label}</div>
        <div class="hc-ico">${w[1]}</div>
        <div class="hc-temp">${fmtTempNum(h.tempC)}</div>
        <div class="hc-rain">💧 ${h.rain}%</div>
      `;
      cardsEl.appendChild(card);
    });

    // Interactive SVG Chart
    const svg = $("hourlyChartSvg");
    const W = 960, H = 205, padL = 36, padR = 24, padT = 26, padB = 34;
    const temps = slice.map((s) => (useF ? (s.tempC * 9) / 5 + 32 : s.tempC));
    const minT = Math.min(...temps) - 3;
    const maxT = Math.max(...temps) + 3;
    const spanT = Math.max(4, maxT - minT);

    const xAt = (i) => padL + (i / Math.max(1, slice.length - 1)) * (W - padL - padR);
    const yAt = (v) => padT + (1 - (v - minT) / spanT) * (H - padT - padB);

    let pts = [];
    let bars = "";
    let labels = "";
    let dots = "";

    slice.forEach((s, i) => {
      const x = xAt(i);
      const tv = temps[i];
      const y = yAt(tv);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);

      // Rain bar
      const barH = (s.rain / 100) * (H - padT - padB) * 0.55;
      bars += `<rect x="${(x - 10).toFixed(1)}" y="${(H - padB - barH).toFixed(1)}" width="20" height="${barH.toFixed(1)}" rx="3" fill="rgba(56,189,248,0.25)" />`;

      if (i % 2 === 0) {
        const hr = parseInt(s.time.slice(11, 13), 10);
        const lbl = i === 0 ? "NOW" : (hr === 0 ? "12a" : hr < 12 ? hr + "a" : hr === 12 ? "12p" : (hr - 12) + "p");
        labels += `<text x="${x.toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#9ab3d6" font-size="11" font-family="Inter">${lbl}</text>`;
        labels += `<text x="${x.toFixed(1)}" y="${(y - 10).toFixed(1)}" text-anchor="middle" fill="#e0f7ff" font-size="11" font-weight="700" font-family="Orbitron">${Math.round(tv)}°</text>`;
      }

      const hr = parseInt(s.time.slice(11, 13), 10);
      const fullLbl = i === 0 ? "Now" : (hr === 0 ? "12:00 AM" : hr < 12 ? hr + ":00 AM" : hr === 12 ? "12:00 PM" : (hr - 12) + ":00 PM");
      dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="#00e5ff" stroke="#060b1f" stroke-width="2" class="chart-dot" data-info="${fullLbl} · ${Math.round(tv)}${useF ? "°F" : "°C"} · Rain ${s.rain}% · ${(WMO[s.code] || [""])[0]}" style="cursor:pointer" />`;
    });

    const areaPath = `M ${xAt(0).toFixed(1)},${H - padB} L ${pts.join(" L ")} L ${xAt(slice.length - 1).toFixed(1)},${H - padB} Z`;
    const linePath = `M ${pts.join(" L ")}`;

    svg.innerHTML = `
      <defs>
        <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#00e5ff" stop-opacity="0.34" />
          <stop offset="100%" stop-color="#b44cff" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="rgba(255,255,255,0.12)" />
      ${bars}
      <path d="${areaPath}" fill="url(#tempFill)" />
      <path d="${linePath}" fill="none" stroke="#00e5ff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />
      ${labels}
      ${dots}
    `;

    svg.querySelectorAll(".chart-dot").forEach((dot) => {
      const show = () => { $("chartTooltip").textContent = dot.getAttribute("data-info"); };
      dot.addEventListener("mouseenter", show);
      dot.addEventListener("click", show);
    });
  }

  function renderDaily(daily) {
    const list = $("dailyList");
    list.innerHTML = "";
    const weekMin = Math.min(...daily.temperature_2m_min);
    const weekMax = Math.max(...daily.temperature_2m_max);
    const span = Math.max(1, weekMax - weekMin);

    daily.time.forEach((dStr, i) => {
      const dt = new Date(dStr + "T12:00:00");
      const name = i === 0 ? "Today" : dt.toLocaleDateString([], { weekday: "short" });
      const w = WMO[daily.weather_code[i]] || ["Clear", "🌤️"];
      const lo = daily.temperature_2m_min[i];
      const hi = daily.temperature_2m_max[i];
      const rain = daily.precipitation_probability_max?.[i] ?? 0;

      const leftPct = ((lo - weekMin) / span) * 100;
      const widthPct = Math.max(10, ((hi - lo) / span) * 100);

      const row = document.createElement("div");
      row.className = "day-row";
      row.innerHTML = `
        <div class="day-name">${name}</div>
        <div class="day-ico">${w[1]}</div>
        <div class="day-cond">${w[0]}</div>
        <div class="day-rain">💧${rain}%</div>
        <div class="day-lo">${fmtTempNum(lo)}</div>
        <div class="day-bar-track"><div class="day-bar-fill" style="left:${leftPct.toFixed(1)}%;width:${Math.min(100 - leftPct, widthPct).toFixed(1)}%"></div></div>
        <div class="day-hi">${fmtTempNum(hi)}</div>
      `;
      list.appendChild(row);
    });
  }

  function updateTicker(cur, daily, hourly, hIdx) {
    const parts = [
      `LIVE IN ${currentPlace.name.toUpperCase()}: ${fmtTemp(cur.temperature_2m)} (FEELS ${fmtTemp(cur.apparent_temperature)})`,
      `WIND: ${fmtWind(cur.wind_speed_10m)} ${degToCompass(cur.wind_direction_10m)} · GUSTS ${fmtWind(cur.wind_gusts_10m)}`,
      `HUMIDITY: ${Math.round(cur.relative_humidity_2m ?? 0)}%`,
      `UV INDEX: ${(hourly.uv_index?.[hIdx] ?? 0).toFixed(1)}`,
      `PRESSURE: ${Math.round(cur.surface_pressure ?? 1013)} hPa`,
      `SUNRISE ${(daily.sunrise?.[0] || "").slice(11, 16)} · SUNSET ${(daily.sunset?.[0] || "").slice(11, 16)}`
    ];
    if (worldTemps.length) {
      parts.push("GLOBAL BUREAUS: " + worldTemps.map((w) => `${w.name.toUpperCase()} ${fmtTemp(w.tempC)}`).join(" · "));
    }
    parts.push("STAY CONNECTED · STAY INFORMED · ONLY ON HOWSTREAMY WEATHER NETWORK");
    $("tickerContent").textContent = parts.join("   ★   ");
  }

  /* WORLD BUREAUS */
  async function loadWorldBureaus() {
    try {
      const lats = WORLD_BUREAUS.map((b) => b.lat).join(",");
      const lons = WORLD_BUREAUS.map((b) => b.lon).join(",");
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,weather_code&timezone=auto`);
      if (!r.ok) return;
      const data = await r.json();
      const arr = Array.isArray(data) ? data : [data];
      worldTemps = WORLD_BUREAUS.map((b, i) => ({
        ...b,
        tempC: arr[i]?.current?.temperature_2m,
        code: arr[i]?.current?.weather_code ?? 0
      }));
      renderWorldBureaus();
      if (weatherData) {
        const curTimePrefix = (weatherData.current.time || "").slice(0, 13);
        const hIdx = Math.max(0, weatherData.hourly.time.findIndex((t) => t.startsWith(curTimePrefix)));
        updateTicker(weatherData.current, weatherData.daily, weatherData.hourly, hIdx);
      }
    } catch {}
  }

  function renderWorldBureaus() {
    const grid = $("worldGrid");
    grid.innerHTML = "";
    worldTemps.forEach((b) => {
      const w = WMO[b.code] || ["Clear", "🌤️"];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "world-card";
      btn.innerHTML = `
        <div class="wc-city">${escapeHtml(b.name)}</div>
        <div class="wc-row">
          <span class="wc-temp">${fmtTemp(b.tempC)}</span>
          <span class="wc-ico">${w[1]}</span>
        </div>
        <div class="wc-cond">${w[0]}</div>
      `;
      btn.addEventListener("click", () => {
        loadCityWeather({ name: b.name, region: b.region, lat: b.lat, lon: b.lon });
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      grid.appendChild(btn);
    });
  }

  /* SUBTLE WEATHER MOOD CANVAS FX */
  const canvas = $("weatherFxCanvas");
  const ctx = canvas.getContext("2d");
  let particles = [];
  let flashAlpha = 0;

  function resizeFx() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeFx);
  resizeFx();

  for (let i = 0; i < 65; i++) {
    particles.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      s: Math.random() * 2 + 1,
      vx: (Math.random() - 0.5) * 0.6,
      vy: Math.random() * 1.4 + 0.5,
      a: Math.random() * 0.5 + 0.2
    });
  }

  function tickFx() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (fxMode === "storm" && Math.random() < 0.004) {
      flashAlpha = 0.22;
    }
    if (flashAlpha > 0.005) {
      ctx.fillStyle = `rgba(180, 225, 255, ${flashAlpha})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      flashAlpha *= 0.88;
    }

    for (const p of particles) {
      if (fxMode === "rain" || fxMode === "storm") {
        p.x -= 1.4;
        p.y += p.s * 5.2;
        ctx.strokeStyle = `rgba(110, 220, 255, ${p.a * 0.55})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 4, p.y + 14);
        ctx.stroke();
      } else if (fxMode === "snow") {
        p.x += Math.sin(p.y * 0.02) * 0.7;
        p.y += p.s * 0.85;
        ctx.fillStyle = `rgba(230, 245, 255, ${p.a * 0.75})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s * 1.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        p.x += p.vx * 0.35;
        p.y -= p.vy * 0.22;
        const col = fxMode === "night" ? "180, 120, 255" : "0, 229, 255";
        ctx.fillStyle = `rgba(${col}, ${p.a * 0.35})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p.y > canvas.height + 20) { p.y = -20; p.x = Math.random() * canvas.width; }
      if (p.y < -20) { p.y = canvas.height + 20; p.x = Math.random() * canvas.width; }
      if (p.x < -20) p.x = canvas.width + 20;
      if (p.x > canvas.width + 20) p.x = -20;
    }

    requestAnimationFrame(tickFx);
  }
  tickFx();

  /* AUTO-HEIGHT FOR WORDPRESS EMBED */
  function postHeight() {
    try {
      const h = document.documentElement.scrollHeight;
      window.parent?.postMessage({ type: "hsn-weather-height", height: h }, "*");
    } catch {}
  }
  setInterval(postHeight, 1200);
  window.addEventListener("resize", postHeight);

  /* BOOT */
  $("unitBtn").textContent = useF ? "°F / °C (Using °F)" : "°F / °C (Using °C)";
  renderFavChips();
  loadCityWeather(currentPlace);
  loadWorldBureaus();
})();
