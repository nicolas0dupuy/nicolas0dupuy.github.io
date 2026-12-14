(function () {
  "use strict";

  const DATA = window.BAAC_DATA;
  if (!DATA) {
    console.error("BAAC_DATA introuvable.");
    return;
  }

  const YEARS = DATA.meta.years;
  const AGE_GROUPS = DATA.meta.age_groups;

  const I18N = {
    fr: {
      pageTitle: "Accidents de la route en France (2005–2025) — BAAC",
      btnBack: "← Retour",
      title: "Accidents de la route en France (2005–2025)",
      subtitle: "Bilan annuel cumulé entre deux 1er janvier (segments colorés par volume) et profil par âge rapporté à la population française (INSEE).",
      seriesLabel: "Indicateur",
      btnDeces: "Décès",
      btnGraves: "Décès + Blessés graves",
      btnGravesShort: "Décès + Graves",
      m2Label: "Calibrer les hospitalisés sur les décès (×1,37 dès 2018)",
      m2LabelShort: "Calibrage ×1,37 dès 2018",
      metricLabel: "Unité (âge)",
      btnRate: "Pour 100 000 hab.",
      btnRateShort: "/ 100k hab.",
      btnCount: "Effectifs",
      warnTitle: "Rupture de mesure (2018–2019) :",
      warnText: " à partir de 2018, des évolutions dans les procédures de saisie des forces de l'ordre ont conduit à classer certains blessés graves en blessés légers lors d'enregistrements précoces, créant une baisse artificielle. Le calibrage prolonge le ratio hospitalisés/décès d'avant 2018 (2013–2017) pour corriger la série.",
      cumulTitle: "Cumul des victimes & rythme annuel",
      cumulHint: "Cliquer une année pour inspecter son profil par âge",
      ageTitle: "Profil par âge — ",
      tabCumul: "Cumul",
      tabAge: "Âge",
      kpiTotal: "Total annuel",
      kpiRate: "Taux global",
      kpiDelta: "vs année préc.",
      source: "Sources : base nationale BAAC (data.gouv.fr, France entière, 2005–2025) & démographie INSEE. Rendu 100 % local (Plotly.js embarqué, zéro requête externe).",
      yCumul: "Victimes cumulées",
      colorbarDeces: "Décès / an",
      colorbarGraves: "Victimes / an",
      yRates: "Victimes / 100 000 hab.",
      yCounts: "Nombre de victimes",
      xAge: "Tranche d'âge (ans)",
      hoverYear: "Année",
      hoverDeces: "Décès annuels",
      hoverGraves: "Victimes annuelles",
      hoverCumul: "Cumul fin d'année",
      hoverPop: "Population INSEE",
      ageNote: (unk, tot) => unk > 0
        ? `Âge non renseigné : ${fmtNum(unk, "fr")} victime(s) sur ${fmtNum(tot, "fr")} (non affichées dans les tranches).`
        : "Toutes les victimes ont un âge renseigné.",
      m2Note: " (calibré)",
    },
    en: {
      pageTitle: "Road Traffic Casualties in France (2005–2025) — BAAC",
      btnBack: "← Back",
      title: "Road Traffic Casualties in France (2005–2025)",
      subtitle: "Cumulative annual toll between Jan 1st dates (segments colored by volume) and age profile normalized by French population (INSEE).",
      seriesLabel: "Indicator",
      btnDeces: "Fatalities",
      btnGraves: "Fatalities + Hospitalized",
      btnGravesShort: "Deaths + Hosp.",
      m2Label: "Calibrate hospitalized on deaths (×1.37 from 2018)",
      m2LabelShort: "Calibrate ×1.37 (2018+)",
      metricLabel: "Age unit",
      btnRate: "Per 100,000 pop.",
      btnRateShort: "/ 100k pop.",
      btnCount: "Raw counts",
      warnTitle: "Measurement break (2018–2019):",
      warnText: " starting in 2018, changes in police recording procedures led to some severe injuries being initially classified as slight, creating an artificial drop. The calibration extends the pre-2018 hospitalized-to-death ratio (2013–2017) to adjust the series.",
      cumulTitle: "Cumulative casualties & annual pace",
      cumulHint: "Click a year to inspect its age profile",
      ageTitle: "Age profile — ",
      tabCumul: "Cumulative",
      tabAge: "Age",
      kpiTotal: "Annual total",
      kpiRate: "Overall rate",
      kpiDelta: "vs prev. year",
      source: "Sources: French BAAC road-accident database (data.gouv.fr, 2005–2025) & INSEE population data. 100% local rendering (bundled Plotly.js, zero external requests).",
      yCumul: "Cumulative casualties",
      colorbarDeces: "Deaths / yr",
      colorbarGraves: "Casualties / yr",
      yRates: "Casualties / 100,000 pop.",
      yCounts: "Casualties",
      xAge: "Age group (years)",
      hoverYear: "Year",
      hoverDeces: "Annual deaths",
      hoverGraves: "Annual casualties",
      hoverCumul: "Year-end cumulative",
      hoverPop: "INSEE population",
      ageNote: (unk, tot) => unk > 0
        ? `Missing age: ${fmtNum(unk, "en")} out of ${fmtNum(tot, "en")} casualties (omitted from age bars).`
        : "All casualties have a recorded age.",
      m2Note: " (calibrated)",
    },
  };

  const state = {
    lang: "fr",
    series: "deces", // "deces" | "graves"
    useM2: false,
    metric: "rates", // "rates" | "counts"
    activeYear: 2025,
    cumulInitialized: false,
  };

  function activeModeKey() {
    if (state.series === "deces") return "deces";
    return state.useM2 ? "graves_m2" : "graves_raw";
  }

  function fmtNum(val, lang, decimals = 0) {
    const loc = lang === "fr" ? "fr-FR" : "en-US";
    return Number(val).toLocaleString(loc, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  // Interpolation linéaire sur 3 couleurs : bleu sarcelle -> or doux -> corail
  function slopeToColor(t) {
    const clamped = Math.max(0, Math.min(1, t));
    const stops = [
      [78, 168, 222],  // #4ea8de
      [233, 196, 106], // #e9c46a
      [231, 111, 81],  // #e76f51
    ];
    let c0, c1, u;
    if (clamped < 0.5) {
      c0 = stops[0];
      c1 = stops[1];
      u = clamped * 2;
    } else {
      c0 = stops[1];
      c1 = stops[2];
      u = (clamped - 0.5) * 2;
    }
    const r = Math.round(c0[0] + (c1[0] - c0[0]) * u);
    const g = Math.round(c0[1] + (c1[1] - c0[1]) * u);
    const b = Math.round(c0[2] + (c1[2] - c0[2]) * u);
    return `rgb(${r},${g},${b})`;
  }

  function computeAgeMax(modeKey, metric) {
    let maxVal = 0;
    for (const y of YEARS) {
      const arr = DATA.years_data[String(y)][modeKey][metric];
      for (const v of arr) {
        if (v > maxVal) maxVal = v;
      }
    }
    return maxVal * 1.1;
  }

  function updateTexts() {
    const t = I18N[state.lang];
    const mobile = window.innerWidth <= 640;
    document.documentElement.lang = state.lang;
    document.title = t.pageTitle;
    const backEl = document.getElementById("btn-back");
    if (backEl) backEl.textContent = t.btnBack;
    document.getElementById("ui-title").textContent = t.title;
    document.getElementById("ui-subtitle").textContent = t.subtitle;
    document.getElementById("ui-series-label").textContent = t.seriesLabel;
    document.getElementById("btn-deces").textContent = t.btnDeces;
    document.getElementById("btn-graves").textContent = mobile ? t.btnGravesShort : t.btnGraves;
    document.getElementById("ui-m2-label").textContent = mobile ? t.m2LabelShort : t.m2Label;
    document.getElementById("ui-metric-label").textContent = t.metricLabel;
    document.getElementById("btn-rate").textContent = mobile ? t.btnRateShort : t.btnRate;
    document.getElementById("btn-count").textContent = t.btnCount;
    document.getElementById("ui-warn-title").textContent = t.warnTitle;
    document.getElementById("ui-warn-text").textContent = t.warnText;
    document.getElementById("ui-cumul-title").textContent = t.cumulTitle;
    document.getElementById("ui-cumul-hint").textContent = t.cumulHint;
    document.getElementById("ui-age-title").firstChild.textContent = t.ageTitle;
    document.getElementById("tab-cumul").textContent = t.tabCumul;
    document.getElementById("tab-age").textContent = `${t.tabAge} (${state.activeYear})`;
    document.getElementById("ui-kpi-total-label").textContent = t.kpiTotal;
    document.getElementById("ui-kpi-rate-label").textContent = t.kpiRate;
    document.getElementById("ui-kpi-delta-label").textContent = t.kpiDelta;
    document.getElementById("ui-source").textContent = t.source;
    document.querySelectorAll("[data-story-lang]").forEach((el) => {
      el.hidden = el.dataset.storyLang !== state.lang;
    });
  }

  function renderCumul() {
    const t = I18N[state.lang];
    const modeKey = activeModeKey();
    const jan1Cum = DATA.jan1_cum[modeKey];
    const jan1Dates = DATA.jan1_dates;
    const slopes = YEARS.map((_, i) => jan1Cum[i + 1] - jan1Cum[i]);
    const minSlope = Math.min(...slopes);
    const maxSlope = Math.max(...slopes);
    const span = maxSlope - minSlope || 1;

    const traces = [];

    // 1. Polygone des 1er janvier : un segment par année coloré par pente
    for (let i = 0; i < YEARS.length; i++) {
      const y = YEARS[i];
      const slope = slopes[i];
      const norm = (slope - minSlope) / span;
      const color = slopeToColor(norm);
      const isSelected = y === state.activeYear;
      const midDate = `${y}-07-02`;
      const midVal = (jan1Cum[i] + jan1Cum[i + 1]) / 2;

      traces.push({
        type: "scatter",
        mode: "lines+markers",
        x: [jan1Dates[i], midDate, jan1Dates[i + 1]],
        y: [jan1Cum[i], midVal, jan1Cum[i + 1]],
        customdata: [y, y, y],
        line: {
          color: isSelected ? "#ffffff" : color,
          width: isSelected ? 5.5 : 3.2,
        },
        marker: {
          size: [isSelected ? 7 : 4, 0, isSelected ? 7 : 4],
          color: color,
          opacity: [1, 0, 1],
        },
        hovertemplate:
          `<b>${t.hoverYear} ${y}</b><br>` +
          `${state.series === "deces" ? t.hoverDeces : t.hoverGraves} : ${fmtNum(slope, state.lang, 0)}<br>` +
          `${t.hoverCumul} : ${fmtNum(jan1Cum[i + 1], state.lang, 0)}<extra></extra>`,
        showlegend: false,
      });
    }

    // 3. Trace invisible pour afficher l'échelle de couleur en haut à gauche (intérieur)
    const colorbarTitle = state.series === "deces" ? t.colorbarDeces : t.colorbarGraves;
    traces.push({
      type: "scatter",
      mode: "markers",
      x: [jan1Dates[0], jan1Dates[0]],
      y: [null, null],
      marker: {
        color: [minSlope, maxSlope],
        cmin: minSlope,
        cmax: maxSlope,
        colorscale: [
          [0, "rgb(78,168,222)"],
          [0.5, "rgb(233,196,106)"],
          [1, "rgb(231,111,81)"],
        ],
        showscale: true,
        colorbar: {
          orientation: "h",
          x: 0.02,
          y: 0.96,
          xanchor: "left",
          yanchor: "top",
          len: window.innerWidth <= 640 ? 0.54 : 0.34,
          thickness: 10,
          nticks: 4,
          bgcolor: "rgba(20, 23, 28, 0.72)",
          borderwidth: 0,
          outlinewidth: 0,
          title: { text: colorbarTitle, side: "top", font: { color: "#d6dce6", size: 11 } },
          tickfont: { color: "#8b95a5", size: 10 },
        },
      },
      hoverinfo: "skip",
      showlegend: false,
    });

    const shapes = [];
    const annotations = [];

    // Bande de surbrillance de l'année active (index 0 pour relayout rapide)
    shapes.push({
      type: "rect",
      x0: `${state.activeYear}-01-01`,
      x1: `${state.activeYear + 1}-01-01`,
      y0: 0,
      y1: 1,
      yref: "paper",
      fillcolor: "rgba(127, 179, 200, 0.08)",
      line: { width: 0 },
      layer: "below",
    });

    // Annotation rupture 2018 si graves
    if (state.series === "graves") {
      shapes.push({
        type: "line",
        x0: "2018-01-01",
        x1: "2018-01-01",
        y0: 0,
        y1: 1,
        yref: "paper",
        line: { color: "rgba(201, 122, 126, 0.65)", width: 1.5, dash: "dash" },
      });
      annotations.push({
        x: "2018-01-01",
        y: 0.96,
        yref: "paper",
        text: state.lang === "fr" ? "Rupture 2018" : "2018 break",
        showarrow: false,
        xanchor: "left",
        xshift: 5,
        font: { color: "#f0b8bb", size: 11 },
      });
    }

    const mobile = window.innerWidth <= 640;
    const layout = {
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      margin: mobile ? { t: 10, r: 6, b: 30, l: 40 } : { t: 16, r: 16, b: 40, l: 64 },
      font: { color: "#d6dce6", family: "system-ui, sans-serif" },
      xaxis: {
        type: "date",
        gridcolor: "rgba(44, 51, 64, 0.6)",
        zeroline: false,
        tickfont: { color: "#8b95a5", size: mobile ? 10 : 11 },
      },
      yaxis: {
        title: mobile ? undefined : { text: t.yCumul, font: { color: "#8b95a5", size: 12 } },
        tickformat: mobile ? "~s" : undefined,
        gridcolor: "rgba(44, 51, 64, 0.6)",
        zerolinecolor: "#2c3340",
        tickfont: { color: "#8b95a5", size: mobile ? 10 : 11 },
      },
      hovermode: "closest",
      shapes,
      annotations,
    };

    const config = {
      responsive: true,
      displayModeBar: false,
    };

    const el = document.getElementById("chart-cumul");
    if (el.offsetParent === null) return;
    Plotly.react(el, traces, layout, config);

    if (!state.cumulInitialized) {
      state.cumulInitialized = true;
      el.on("plotly_click", (evt) => {
        const pt = evt.points && evt.points[0];
        if (pt && typeof pt.customdata === "number") {
          state.activeYear = pt.customdata;
          renderAgeCard();
          renderCumul();
          const ageTab = document.getElementById("tab-age");
          ageTab.classList.remove("pulse");
          void ageTab.offsetWidth;
          ageTab.classList.add("pulse");
        }
      });
    }
  }

  function renderAgeCard() {
    const t = I18N[state.lang];
    const modeKey = activeModeKey();
    const y = state.activeYear;
    const yStr = String(y);
    const yData = DATA.years_data[yStr];
    const mData = yData[modeKey];

    document.getElementById("active-year").textContent =
      yStr + (modeKey === "graves_m2" ? t.m2Note : "");
    document.getElementById("tab-age").textContent = `${t.tabAge} (${yStr})`;

    // KPIs
    const dec = modeKey === "graves_m2" ? 0 : 0;
    document.getElementById("kpi-total").textContent = fmtNum(mData.total, state.lang, dec);
    document.getElementById("kpi-rate").textContent =
      fmtNum(mData.rate_global, state.lang, 1) + " / 100k";

    const prevData = DATA.years_data[String(y - 1)];
    if (prevData) {
      const prevTot = prevData[modeKey].total;
      const pct = ((mData.total - prevTot) / prevTot) * 100;
      const sign = pct > 0 ? "+" : "";
      document.getElementById("kpi-delta").textContent =
        `${sign}${fmtNum(pct, state.lang, 1)} %`;
    } else {
      document.getElementById("kpi-delta").textContent = "—";
    }

    document.getElementById("ui-age-note").textContent = t.ageNote(
      mData.unknown_age,
      mData.total
    );

    const values = mData[state.metric];
    const yMax = computeAgeMax(modeKey, state.metric);
    const customHover = AGE_GROUPS.map((_, i) => [
      fmtNum(mData.counts[i], state.lang, modeKey === "graves_m2" ? 1 : 0),
      fmtNum(mData.rates[i], state.lang, 1),
      fmtNum(yData.pop[i], state.lang, 0),
    ]);

    const barTrace = {
      type: "bar",
      x: AGE_GROUPS,
      y: values,
      customdata: customHover,
      marker: {
        color: state.series === "deces" ? "#7fb3c8" : (state.useM2 ? "#8fb996" : "#d99b66"),
        line: { width: 0 },
      },
      hovertemplate:
        `<b>%{x}</b><br>` +
        `${t.yCounts} : %{customdata[0]}<br>` +
        `${t.yRates} : %{customdata[1]}<br>` +
        `${t.hoverPop} : %{customdata[2]}<extra></extra>`,
    };

    const mobile = window.innerWidth <= 640;
    const layout = {
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      margin: mobile ? { t: 8, r: 6, b: 44, l: 36 } : { t: 10, r: 10, b: 52, l: 52 },
      font: { color: "#d6dce6", family: "system-ui, sans-serif" },
      xaxis: {
        title: mobile ? undefined : { text: t.xAge, font: { color: "#8b95a5", size: 11 } },
        tickangle: -45,
        tickfont: { color: "#8b95a5", size: mobile ? 9 : 10 },
        gridcolor: "rgba(44, 51, 64, 0.4)",
      },
      yaxis: {
        title: mobile ? undefined : {
          text: state.metric === "rates" ? t.yRates : t.yCounts,
          font: { color: "#8b95a5", size: 11 },
        },
        tickformat: mobile && state.metric === "counts" ? "~s" : undefined,
        range: [0, yMax],
        gridcolor: "rgba(44, 51, 64, 0.6)",
        zerolinecolor: "#2c3340",
        tickfont: { color: "#8b95a5", size: 10 },
      },
      bargap: 0.18,
    };

    const ageEl = document.getElementById("chart-age");
    if (ageEl.offsetParent !== null) {
      Plotly.react(
        ageEl,
        [barTrace],
        layout,
        { responsive: true, displayModeBar: false }
      );
    }
  }

  function renderAll() {
    const showGraves = state.series === "graves";
    document.getElementById("m2-group").hidden = !showGraves;
    document.getElementById("warning-banner").hidden = !showGraves;
    updateTexts();
    renderCumul();
    renderAgeCard();
  }

  function bindEvents() {
    // Langue
    document.querySelectorAll(".btn-lang").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".btn-lang").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.lang = btn.dataset.lang;
        renderAll();
      });
    });

    // Série : Décès / Décès + Blessés graves
    document.querySelectorAll("[data-series]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-series]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.series = btn.dataset.series;
        renderAll();
      });
    });

    // Méthode 2
    document.getElementById("chk-m2").addEventListener("change", (e) => {
      state.useM2 = e.target.checked;
      renderAll();
    });

    // Métrique barplot : taux / effectifs
    document.querySelectorAll("[data-metric]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-metric]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.metric = btn.dataset.metric;
        renderAgeCard();
      });
    });

    // Navigation année
    document.getElementById("btn-prev-year").addEventListener("click", () => {
      state.activeYear = Math.max(YEARS[0], state.activeYear - 1);
      renderAgeCard();
      renderCumul();
    });

    document.getElementById("btn-next-year").addEventListener("click", () => {
      state.activeYear = Math.min(YEARS[YEARS.length - 1], state.activeYear + 1);
      renderAgeCard();
      renderCumul();
    });

    let wasMobile = window.innerWidth <= 640;
    window.addEventListener("resize", () => {
      const nowMobile = window.innerWidth <= 640;
      if (nowMobile !== wasMobile) {
        wasMobile = nowMobile;
        renderAll();
      }
    });

    // Onglets mobile (< 980px)
    document.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll("[data-tab]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById("main-grid").dataset.mobileTab = tab;
        requestAnimationFrame(() => {
          if (tab === "age") {
            renderAgeCard();
            Plotly.Plots.resize(document.getElementById("chart-age"));
          } else {
            renderCumul();
            Plotly.Plots.resize(document.getElementById("chart-cumul"));
          }
        });
      });
    });
  }

  bindEvents();
  renderAll();
})();
