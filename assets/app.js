/* global L */
(() => {
  "use strict";

  const PARTY_INFO = {
    morena: { short: "MORENA", name: "Ana Elizabeth Ayala Leyva", label: "Morena", color: "#8B1E3F" },
    oposicion: { short: "PAN-PRI-PRD", name: "Brenda Elisa Látigo Ruiz", label: "Fuerza y Corazón por México", color: "#1D4ED8" },
    pan: { short: "PAN (solo)", name: "Boleta individual PAN", label: "Partido Acción Nacional", color: "#1E40AF" },
    pri: { short: "PRI (solo)", name: "Boleta individual PRI", label: "Partido Revolucionario Institucional", color: "#0F766E" },
    prd: { short: "PRD (solo)", name: "Boleta individual PRD", label: "Partido de la Revolución Democrática", color: "#CA8A04" },
    mc: { short: "MC", name: "Bárbara Fox Mora", label: "Movimiento Ciudadano", color: "#EA580C" },
    pvem: { short: "PVEM", name: "Gilberto Esquer Suárez", label: "Partido Verde (PVEM)", color: "#15803D" },
    pt: { short: "PT", name: "Luis Manuel Rivera Villela", label: "Partido del Trabajo (PT)", color: "#DC2626" },
    EMPATE: { short: "EMPATE", name: "Empate técnico", label: "Empate en 1.º lugar", color: "#D97706" },
    SIN_VOTOS: { short: "ANULADA", name: "Casilla anulada", label: "Sin votación válida", color: "#94A3B8" },
  };

  const PARTY_RAMPS = {
    morena: ["#FCE8EE", "#F4B8C8", "#D96B8A", "#B03058", "#6E132F"],
    oposicion: ["#DBEAFE", "#93C5FD", "#3B82F6", "#1D4ED8", "#1E3A8A"],
    pan: ["#DBEAFE", "#93C5FD", "#3B82F6", "#1D4ED8", "#1E3A8A"],
    pri: ["#CCFBF1", "#5EEAD4", "#14B8A6", "#0F766E", "#134E4A"],
    prd: ["#FEF9C3", "#FDE047", "#EAB308", "#CA8A04", "#854D0E"],
    mc: ["#FFEDD5", "#FDBA74", "#FB923C", "#EA580C", "#9A3412"],
    pvem: ["#DCFCE7", "#86EFAC", "#22C55E", "#15803D", "#14532D"],
    pt: ["#FEE2E2", "#FCA5A5", "#EF4444", "#B91C1C", "#7F1D1D"],
  };

  const fmtInt = new Intl.NumberFormat("es-MX");
  const fmtPct = (n) => `${Number(n || 0).toFixed(1)}%`;

  const state = {
    geojson: null,
    resumen: null,
    mode: "computo", // "computo" | "post_tepjf"
    layer: "ganador",
    party: "morena",
    mun: "ALL",
    dl: "ALL",
    tipo: "ALL",
    focus: "ALL",
    mapGeoScope: "ALL", // "ALL" | "AHOME" | "MOCHIS"
    opacity: 0.74,
    selectedSeccion: null,
    rankingSort: "prioridad",
    prioQuery: "",
    actasQuery: "",
    actasFilter: "ALL",
    actasLimit: 200,
    activeView: "mapa",
    map: null,
    geoLayer: null,
    layerBySeccion: new Map(),
    propsBySeccion: new Map(),
    basemaps: {},
    fullBounds: null,
  };

  function getActiveMetrics(props) {
    if (state.mode === "post_tepjf" && props.post_tepjf) {
      return {
        votos: props.post_tepjf.votos,
        ganador: props.post_tepjf.ganador,
        segundo: props.post_tepjf.segundo,
        pct_morena: props.post_tepjf.pct_morena,
        pct_oposicion: props.post_tepjf.pct_oposicion,
        pct_mc: props.post_tepjf.pct_mc,
        pct_pvem: props.post_tepjf.pct_pvem,
        pct_pt: props.post_tepjf.pct_pt,
        pct_nulos: props.post_tepjf.pct_nulos,
        margen_votos: props.post_tepjf.margen_votos,
        margen_pct: props.post_tepjf.margen_pct,
        ventaja_morena_pct: props.post_tepjf.ventaja_morena_pct,
        participacion_pct: props.post_tepjf.participacion_pct,
        abstencion_pct: props.post_tepjf.abstencion_pct,
        abstencion_votos: props.post_tepjf.abstencion_votos,
        clasificacion: props.post_tepjf.clasificacion,
      };
    }
    return {
      votos: props.votos,
      ganador: props.ganador,
      segundo: props.segundo,
      pct_morena: props.pct_morena,
      pct_oposicion: props.pct_oposicion,
      pct_mc: props.pct_mc,
      pct_pvem: props.pct_pvem,
      pct_pt: props.pct_pt,
      pct_nulos: props.pct_nulos,
      margen_votos: props.margen_votos,
      margen_pct: props.margen_pct,
      ventaja_morena_pct: props.ventaja_morena_pct,
      participacion_pct: props.participacion_pct,
      abstencion_pct: props.abstencion_pct,
      abstencion_votos: props.abstencion_votos,
      clasificacion: props.clasificacion,
    };
  }

  function getPartyShare(votos, partyKey) {
    if (!votos || !votos.total) return 0;
    return ((votos[partyKey] || 0) / votos.total) * 100;
  }

  function getPartyBreaks(partyKey) {
    if (partyKey === "morena") return [35, 45, 55, 65];
    if (partyKey === "oposicion") return [15, 25, 35, 45];
    if (partyKey === "pan" || partyKey === "pri") return [6, 12, 18, 26];
    if (partyKey === "mc" || partyKey === "pvem" || partyKey === "pt") return [3, 6, 10, 15];
    return [1, 2.5, 4, 7];
  }

  function pickRampColor(val, breaks, ramp) {
    if (val < breaks[0]) return ramp[0];
    if (val < breaks[1]) return ramp[1];
    if (val < breaks[2]) return ramp[2];
    if (val < breaks[3]) return ramp[3];
    return ramp[4];
  }

  function getFeatureColor(props, m) {
    if (m.votos.total === 0 && state.layer !== "padron") return "#CBD5E1";

    switch (state.layer) {
      case "ganador": {
        if (m.ganador === "EMPATE") return "#D97706";
        if (m.ganador === "morena") {
          if (m.margen_pct >= 20) return "#6E132F";
          if (m.margen_pct >= 10) return "#9E2248";
          if (m.margen_pct >= 5) return "#CF5C7E";
          return "#ECA4B8";
        }
        if (m.ganador === "oposicion") {
          if (m.margen_pct >= 20) return "#1E3A8A";
          if (m.margen_pct >= 10) return "#1D4ED8";
          if (m.margen_pct >= 5) return "#60A5FA";
          return "#93C5FD";
        }
        return (PARTY_INFO[m.ganador] && PARTY_INFO[m.ganador].color) || "#64748B";
      }
      case "abstencion":
        return pickRampColor(m.abstencion_pct, [36, 43, 50, 57], ["#FFEDD5", "#FED7AA", "#FB923C", "#C2410C", "#7C2D12"]);
      case "participacion":
        return pickRampColor(m.participacion_pct, [45, 52, 58, 65], ["#F1F5F9", "#CCFBF1", "#5EEAD4", "#0D9488", "#115E59"]);
      case "fuerza": {
        const pct = getPartyShare(m.votos, state.party);
        const breaks = getPartyBreaks(state.party);
        const ramp = PARTY_RAMPS[state.party] || PARTY_RAMPS.morena;
        return pickRampColor(pct, breaks, ramp);
      }
      case "padron":
        return pickRampColor(props.lista_nominal, [400, 700, 1000, 1400], ["#F1F5F9", "#CBD5E1", "#94A3B8", "#475569", "#0F172A"]);
      case "edad_joven": {
        const in20 = props.inegi_2020 || {};
        if (!in20.disponible) return "#334155";
        return pickRampColor(in20.pct_18_24, [13, 15.5, 18, 21], ["#FEF9C3", "#FDE047", "#F59E0B", "#D97706", "#92400E"]);
      }
      case "edad_mayor": {
        const in20 = props.inegi_2020 || {};
        if (!in20.disponible) return "#334155";
        return pickRampColor(in20.pct_60_mas, [14, 19, 24, 29], ["#E0E7FF", "#A5B4FC", "#6366F1", "#4338CA", "#312E81"]);
      }
      case "prioridad_digital": {
        if (!(props.inegi_2020 || {}).disponible) return "#334155";
        return pickRampColor(props.prioridad_digital || 0, [38, 46, 54, 62], ["#FEF3C7", "#FDE68A", "#F59E0B", "#D97706", "#92400E"]);
      }
      case "prioridad_territorial": {
        if (!(props.inegi_2020 || {}).disponible) return "#334155";
        return pickRampColor(props.prioridad_territorial || 0, [35, 41, 47, 54], ["#E0E7FF", "#A5B4FC", "#6366F1", "#4338CA", "#312E81"]);
      }
      case "canal": {
        if (props.canal_sugerido === "Digital") return "#F59E0B";
        if (props.canal_sugerido === "Híbrido") return "#10B981";
        if (props.canal_sugerido === "Territorial") return "#6366F1";
        return "#334155";
      }
      default:
        return "#64748B";
    }
  }

  function passesMapGeoScope(props) {
    if (state.mapGeoScope === "MOCHIS") return props.localidad === "Los Mochis";
    if (state.mapGeoScope === "AHOME") return props.municipio === "Ahome";
    return true;
  }

  function matchesFilters(props, m) {
    if (!passesMapGeoScope(props)) return false;
    if (state.mun !== "ALL" && props.municipio !== state.mun) return false;
    if (state.dl !== "ALL" && String(props.distrito_local) !== state.dl) return false;
    if (state.tipo !== "ALL" && props.tipo_seccion !== state.tipo) return false;

    if (state.focus === "BISAGRA" && !(m.votos.total > 0 && m.margen_pct < 5.0)) return false;
    if (state.focus === "COMPETIDA" && !(m.votos.total > 0 && m.margen_pct < 10.0)) return false;
    if (state.focus === "ALTA_ABST" && !(m.abstencion_pct > 48.0)) return false;
    if (state.focus === "CANAL_DIGITAL" && props.canal_sugerido !== "Digital") return false;
    if (state.focus === "CANAL_TERRITORIAL" && props.canal_sugerido !== "Territorial") return false;
    if (state.focus === "ANULADAS" && !(props.casillas_anuladas > 0)) return false;

    return true;
  }

  function isUnfilteredFullDistrict() {
    return (
      state.mapGeoScope === "ALL" &&
      state.mun === "ALL" &&
      state.dl === "ALL" &&
      state.tipo === "ALL" &&
      state.focus === "ALL"
    );
  }

  function styleFeature(feature) {
    const props = feature.properties;
    const m = getActiveMetrics(props);
    const active = matchesFilters(props, m);
    const isSelected = state.selectedSeccion === props.seccion;

    if (!active) {
      return {
        fillColor: "#1e293b",
        fillOpacity: 0.14,
        color: "#334155",
        weight: 0.45,
        opacity: 0.25,
      };
    }

    return {
      fillColor: getFeatureColor(props, m),
      fillOpacity: isSelected ? Math.min(0.95, state.opacity + 0.14) : state.opacity,
      color: isSelected ? "#ECEEF0" : "#0B0C0D",
      weight: isSelected ? 2.6 : 0.85,
      opacity: isSelected ? 1 : 0.75,
    };
  }

  function buildTooltipHTML(props) {
    const m = getActiveMetrics(props);
    const winInfo = PARTY_INFO[m.ganador] || PARTY_INFO.SIN_VOTOS;
    let metricLabel = "Ganador";
    let metricVal = `${winInfo.short} (${m.ganador === "morena" ? fmtPct(m.pct_morena) : m.ganador === "oposicion" ? fmtPct(m.pct_oposicion) : fmtPct(m.margen_pct)})`;

    if (state.layer === "abstencion") {
      metricLabel = "Abstención";
      metricVal = `${fmtPct(m.abstencion_pct)} (${fmtInt.format(m.abstencion_votos)} elect.)`;
    } else if (state.layer === "participacion") {
      metricLabel = "Participación";
      metricVal = `${fmtPct(m.participacion_pct)}`;
    } else if (state.layer === "fuerza") {
      const pInfo = PARTY_INFO[state.party];
      const pct = getPartyShare(m.votos, state.party);
      metricLabel = pInfo.short;
      metricVal = `${fmtPct(pct)} (${fmtInt.format(m.votos[state.party] || 0)} v.)`;
    } else if (state.layer === "padron") {
      metricLabel = "Lista Nominal";
      metricVal = `${fmtInt.format(props.lista_nominal)} elect.`;
    } else if (state.layer === "edad_joven") {
      const in20 = props.inegi_2020 || {};
      metricLabel = "Jóvenes 18–24";
      metricVal = in20.disponible ? `${in20.pct_18_24.toFixed(1)}% (${fmtInt.format(in20.pob_18_24)} hab.)` : "Sin dato";
    } else if (state.layer === "edad_mayor") {
      const in20 = props.inegi_2020 || {};
      metricLabel = "Adultos 60+";
      metricVal = in20.disponible ? `${in20.pct_60_mas.toFixed(1)}% (${fmtInt.format(in20.pob_60_mas)} hab.)` : "Sin dato";
    } else if (state.layer === "prioridad_digital") {
      metricLabel = "Prioridad Digital";
      metricVal = (props.inegi_2020 || {}).disponible ? `${(props.prioridad_digital || 0).toFixed(1)} / 100` : "Sin dato";
    } else if (state.layer === "prioridad_territorial") {
      metricLabel = "Prioridad Territorial";
      metricVal = (props.inegi_2020 || {}).disponible ? `${(props.prioridad_territorial || 0).toFixed(1)} / 100` : "Sin dato";
    } else if (state.layer === "canal") {
      metricLabel = "Canal Sugerido";
      metricVal = props.canal_sugerido || "Sin dato";
    }

    return `
      <div class="tt-head">
        <span>Sección ${props.seccion}</span>
        <span style="color:#93C5FD">${props.municipio}</span>
      </div>
      <div class="tt-col">${props.colonia} · ${props.localidad}</div>
      <div class="tt-metric">
        <span>${metricLabel}:</span>
        <strong>${metricVal}</strong>
      </div>
    `;
  }

  function renderLegend() {
    const el = document.getElementById("map-legend");
    let title = "";
    let sub = "";
    let rows = [];

    if (state.layer === "ganador") {
      title = "Ganador Dtto. 02";
      sub = "Ventaja sobre 2.º lugar";
      rows = [
        ["#6E132F", "Ana Ayala sólida (≥ 10 pts)"],
        ["#CF5C7E", "Ana Ayala cerrada (< 10 pts)"],
        ["#60A5FA", "PAN-PRI-PRD cerrado (< 10 pts)"],
        ["#1E3A8A", "PAN-PRI-PRD sólido (≥ 10 pts)"],
        ["#D97706", "Empate / Otro"],
      ];
    } else if (state.layer === "abstencion") {
      title = "Abstencionismo 2024";
      sub = "% de Lista Nominal sin votar";
      rows = [
        ["#7C2D12", "Muy alto (≥ 57%)"],
        ["#C2410C", "Alto (50% – 57%)"],
        ["#FB923C", "Medio (43% – 50%)"],
        ["#FED7AA", "Bajo (< 43%)"],
      ];
    } else if (state.layer === "participacion") {
      title = "Participación (%)";
      sub = "Promedio distrital: 55.9%";
      rows = [
        ["#115E59", "Muy alta (≥ 65%)"],
        ["#0D9488", "Alta (58% – 65%)"],
        ["#5EEAD4", "Media (52% – 58%)"],
        ["#CCFBF1", "Baja (< 52%)"],
      ];
    } else if (state.layer === "fuerza") {
      const pInfo = PARTY_INFO[state.party];
      const breaks = getPartyBreaks(state.party);
      const ramp = PARTY_RAMPS[state.party] || PARTY_RAMPS.morena;
      title = `Fuerza: ${pInfo.short}`;
      sub = "% sobre votación de la sección";
      rows = [
        [ramp[4], `≥ ${breaks[3]}%`],
        [ramp[3], `${breaks[2]}% – ${breaks[3]}%`],
        [ramp[2], `${breaks[1]}% – ${breaks[2]}%`],
        [ramp[1], `${breaks[0]}% – ${breaks[1]}%`],
        [ramp[0], `< ${breaks[0]}%`],
      ];
    } else if (state.layer === "padron") {
      title = "Lista Nominal";
      sub = "Electores por sección";
      rows = [
        ["#0F172A", "≥ 1,400"],
        ["#475569", "1,000 – 1,399"],
        ["#94A3B8", "700 – 999"],
        ["#CBD5E1", "< 700"],
      ];
    } else if (state.layer === "edad_joven") {
      title = "Jóvenes 18–24 (INEGI 2020)";
      sub = "% sobre población 18+";
      rows = [
        ["#92400E", "≥ 21%"],
        ["#D97706", "18% – 21%"],
        ["#F59E0B", "15.5% – 18%"],
        ["#FDE047", "13% – 15.5%"],
        ["#FEF9C3", "< 13%"],
      ];
    } else if (state.layer === "edad_mayor") {
      title = "Adultos 60+ (INEGI 2020)";
      sub = "% sobre población 18+";
      rows = [
        ["#312E81", "≥ 29%"],
        ["#4338CA", "24% – 29%"],
        ["#6366F1", "19% – 24%"],
        ["#A5B4FC", "14% – 19%"],
        ["#E0E7FF", "< 14%"],
      ];
    } else if (state.layer === "prioridad_digital") {
      title = "Prioridad Digital (0–100)";
      sub = "Internet + jóvenes 18–24 + escolaridad";
      rows = [
        ["#92400E", "Máxima (≥ 62)"],
        ["#D97706", "Alta (54 – 62)"],
        ["#F59E0B", "Media (46 – 54)"],
        ["#FDE68A", "Moderada (38 – 46)"],
        ["#FEF3C7", "Baja (< 38)"],
      ];
    } else if (state.layer === "prioridad_territorial") {
      title = "Prioridad Territorial (0–100)";
      sub = "Brecha internet + adultos 60+ + margen";
      rows = [
        ["#312E81", "Máxima (≥ 54)"],
        ["#4338CA", "Alta (47 – 54)"],
        ["#6366F1", "Media (41 – 47)"],
        ["#A5B4FC", "Moderada (35 – 41)"],
        ["#E0E7FF", "Baja (< 35)"],
      ];
    } else if (state.layer === "canal") {
      title = "Canal Sugerido";
      sub = "Comparativa P. Digital vs P. Territorial";
      rows = [
        ["#F59E0B", "Digital (164 secc.)"],
        ["#10B981", "Híbrido (170 secc.)"],
        ["#6366F1", "Territorial (130 secc.)"],
        ["#334155", "Sin dato censal (20 secc.)"],
      ];
    }

    el.innerHTML = `
      <h4 class="legend-title">${title}</h4>
      <p class="legend-sub">${sub}</p>
      <div class="legend-items">
        ${rows
          .map(
            ([col, lbl]) => `
          <div class="legend-row">
            <span class="legend-swatch" style="background:${col}"></span>
            <span>${lbl}</span>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  function renderSummaryPane() {
    const features = state.geojson.features;
    const activeFeatures = [];
    for (const f of features) {
      const m = getActiveMetrics(f.properties);
      if (matchesFilters(f.properties, m)) {
        activeFeatures.push({ props: f.properties, m });
      }
    }

    const agg = {
      morena: 0,
      oposicion: 0,
      pan: 0,
      pri: 0,
      prd: 0,
      coal_combos: 0,
      mc: 0,
      pvem: 0,
      pt: 0,
      nr: 0,
      nulos: 0,
      total: 0,
      ln: 0,
      casillas: 0,
      especiales: 0,
      bisagras: 0,
    };
    const wonCounts = { morena: 0, oposicion: 0, otros: 0 };

    for (const { props, m } of activeFeatures) {
      const v = m.votos;
      agg.morena += v.morena;
      agg.oposicion += v.oposicion;
      agg.pan += v.pan;
      agg.pri += v.pri;
      agg.prd += v.prd;
      agg.coal_combos += v.coal_combos;
      agg.mc += v.mc;
      agg.pvem += v.pvem;
      agg.pt += v.pt;
      agg.nr += v.nr;
      agg.nulos += v.nulos;
      agg.total += v.total;
      agg.ln += props.lista_nominal;
      agg.casillas += props.casillas_total - (state.mode === "post_tepjf" ? props.casillas_anuladas : 0);
      agg.especiales += props.votos_especiales || 0;
      if (v.total > 0 && m.margen_pct < 5.0) agg.bisagras += 1;

      if (m.ganador === "morena") wonCounts.morena += 1;
      else if (m.ganador === "oposicion") wonCounts.oposicion += 1;
      else wonCounts.otros += 1;
    }

    const fullDist = isUnfilteredFullDistrict();
    if (fullDist && state.resumen && state.resumen.mesa_voto_anticipado) {
      const va = state.resumen.mesa_voto_anticipado;
      for (const k of ["morena", "oposicion", "pan", "pri", "prd", "coal_combos", "mc", "pvem", "pt", "nr", "nulos", "total", "casillas"]) {
        agg[k] += va[k] || 0;
      }
    }

    const scopeParts = [];
    if (state.mapGeoScope === "MOCHIS") scopeParts.push("Los Mochis");
    else if (state.mapGeoScope === "AHOME") scopeParts.push("Solo Ahome");
    if (state.mun !== "ALL") scopeParts.push(state.mun);
    if (state.dl !== "ALL") scopeParts.push(`DL 0${state.dl}`);
    if (state.tipo !== "ALL") scopeParts.push(state.tipo);

    document.getElementById("summary-scope-title").textContent =
      scopeParts.length > 0 ? scopeParts.join(" · ") : "Resumen Distrital · Dtto. Federal 02";
    document.getElementById("summary-scope-sub").textContent = `${fmtInt.format(activeFeatures.length)} de 484 secciones · ${
      state.mode === "post_tepjf" ? "Post-TEPJF (SG-JIN-92/2024)" : "Cómputo Oficial INE"
    }`;

    const votosTerr = Math.max(0, agg.total - (fullDist ? state.resumen.mesa_voto_anticipado.total : 0) - agg.especiales);
    const partPct = agg.ln > 0 ? Math.min(100, (votosTerr / agg.ln) * 100) : 0;
    const abstVotos = Math.max(0, agg.ln - votosTerr);

    const candOrder = ["morena", "oposicion", "mc", "pvem", "pt"]
      .map((k) => ({ key: k, votes: agg[k], pct: agg.total > 0 ? (agg[k] / agg.total) * 100 : 0 }))
      .sort((a, b) => b.votes - a.votes);

    const diffVotes = candOrder[0].votes - candOrder[1].votes;
    const diffPct = candOrder[0].pct - candOrder[1].pct;

    document.getElementById("kpi-votos").textContent = fmtInt.format(agg.total);
    document.getElementById("kpi-casillas").textContent = `${fmtInt.format(agg.casillas)} actas`;
    document.getElementById("kpi-ln").textContent = fmtInt.format(agg.ln);
    document.getElementById("kpi-secciones").textContent = `${fmtInt.format(activeFeatures.length)} secciones`;
    document.getElementById("kpi-part").textContent = fmtPct(partPct);
    document.getElementById("kpi-abst").textContent = `${fmtInt.format(abstVotos)} sin votar`;
    document.getElementById("kpi-margen").textContent = `+${fmtInt.format(diffVotes)} (${diffPct.toFixed(2)}%)`;
    document.getElementById("kpi-bisagras").textContent = `${fmtInt.format(agg.bisagras)} secc. bisagra`;

    const winMeta = PARTY_INFO[candOrder[0].key];
    document.getElementById("summary-winner-pill").textContent = agg.total > 0 ? `1.º ${winMeta.short}` : "—";

    const maxCandVotes = Math.max(1, candOrder[0].votes);
    document.getElementById("candidates-bars").innerHTML =
      candOrder
        .map((item) => {
          const info = PARTY_INFO[item.key];
          const w = ((item.votes / maxCandVotes) * 100).toFixed(1);
          return `
          <div class="cand-row">
            <div class="cand-meta">
              <div class="cand-name-wrap">
                <span class="cand-dot" style="background:${info.color}"></span>
                <span class="cand-party">${info.short}</span>
                <span class="cand-person">${info.name}</span>
              </div>
              <span class="cand-nums">${fmtInt.format(item.votes)} · ${item.pct.toFixed(2)}%</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${w}%;background:${info.color}"></div>
            </div>
          </div>`;
        })
        .join("") +
      `
      <div class="cand-row">
        <div class="cand-meta">
          <div class="cand-name-wrap">
            <span class="cand-dot" style="background:#94A3B8"></span>
            <span class="cand-party">Nulos / No reg.</span>
          </div>
          <span class="cand-nums">${fmtInt.format(agg.nulos + agg.nr)} · ${
        agg.total > 0 ? (((agg.nulos + agg.nr) / agg.total) * 100).toFixed(2) : "0.00"
      }%</span>
        </div>
      </div>`;

    const opoTot = Math.max(1, agg.oposicion);
    const coalParts = [
      ["PAN solo", agg.pan],
      ["PRI solo", agg.pri],
      ["PRD solo", agg.prd],
      ["Cruzados", agg.coal_combos],
      ["Total Coal.", agg.oposicion],
    ];
    document.getElementById("coalition-breakdown").innerHTML = coalParts
      .map(
        ([lbl, val]) => `
        <div class="mini-cell">
          <span class="mini-cell-label">${lbl}</span>
          <span class="mini-cell-val">${fmtInt.format(val)}</span>
          <span class="mini-cell-pct">${agg.oposicion > 0 ? ((val / opoTot) * 100).toFixed(1) : "0.0"}%</span>
        </div>`
      )
      .join("");

    const totSec = Math.max(1, activeFeatures.length);
    const wMor = ((wonCounts.morena / totSec) * 100).toFixed(1);
    const wOpo = ((wonCounts.oposicion / totSec) * 100).toFixed(1);
    const wOtr = ((wonCounts.otros / totSec) * 100).toFixed(1);
    document.getElementById("sections-won-strip").innerHTML = `
      <div class="won-bar-visual">
        <div style="width:${wMor}%;background:#8B1E3F"></div>
        <div style="width:${wOpo}%;background:#1D4ED8"></div>
        <div style="width:${wOtr}%;background:#D97706"></div>
      </div>
      <div class="won-legend">
        <span class="won-item"><span class="cand-dot" style="background:#8B1E3F"></span> Ana Ayala: <strong class="mono">${wonCounts.morena}</strong></span>
        <span class="won-item"><span class="cand-dot" style="background:#1D4ED8"></span> PAN-PRI-PRD: <strong class="mono">${wonCounts.oposicion}</strong></span>
        ${
          wonCounts.otros > 0
            ? `<span class="won-item"><span class="cand-dot" style="background:#D97706"></span> Otros/Emp.: <strong class="mono">${wonCounts.otros}</strong></span>`
            : ""
        }
      </div>
    `;

    renderTableroSegments();
  }

  function renderTableroSegments() {
    const tbody = document.getElementById("tablero-segments-tbody");
    if (!tbody || !state.geojson) return;

    const segments = [
      { label: "Municipio: Ahome", fn: (p) => p.municipio === "Ahome" },
      { label: "Municipio: Juan José Ríos", fn: (p) => p.municipio !== "Ahome" },
      { label: "Distrito Local 02", fn: (p) => p.distrito_local === 2 },
      { label: "Distrito Local 03", fn: (p) => p.distrito_local === 3 },
      { label: "Distrito Local 04", fn: (p) => p.distrito_local === 4 },
      { label: "Distrito Local 05", fn: (p) => p.distrito_local === 5 },
      { label: "Entorno Urbano", fn: (p) => p.tipo_seccion === "Urbana" },
      { label: "Entorno Rural / Mixto", fn: (p) => p.tipo_seccion !== "Urbana" },
    ];

    tbody.innerHTML = segments
      .map((seg) => {
        let secs = 0, ln = 0, tot = 0, mor = 0, opo = 0, terr = 0;
        for (const f of state.geojson.features) {
          const p = f.properties;
          if (!seg.fn(p)) continue;
          const m = getActiveMetrics(p);
          secs += 1;
          ln += p.lista_nominal;
          tot += m.votos.total;
          mor += m.votos.morena;
          opo += m.votos.oposicion;
          terr += Math.max(0, m.votos.total - (p.votos_especiales || 0));
        }
        const part = ln > 0 ? Math.min(100, (terr / ln) * 100) : 0;
        const diff = mor - opo;
        const diffPct = tot > 0 ? (diff / tot) * 100 : 0;
        const diffColor = diff >= 0 ? "#FDA4AF" : "#93C5FD";
        const sign = diff >= 0 ? "+" : "";

        return `
          <tr>
            <td><strong>${seg.label}</strong></td>
            <td class="num">${secs}</td>
            <td class="num">${fmtInt.format(ln)}</td>
            <td class="num">${fmtInt.format(tot)}</td>
            <td class="num">${part.toFixed(1)}%</td>
            <td class="num">${fmtInt.format(mor)}</td>
            <td class="num">${fmtInt.format(opo)}</td>
            <td class="num" style="color:${diffColor}"><strong>${sign}${fmtInt.format(diff)} (${sign}${diffPct.toFixed(1)}%)</strong></td>
          </tr>`;
      })
      .join("");

    const inegiTbody = document.getElementById("tablero-inegi-tbody");
    if (inegiTbody) {
      const profiles = [
        { label: "Joven (≥ 17.5% de 18–24 años)", key: "Joven" },
        { label: "Mixta", key: "Mixta" },
        { label: "Adulta mayor (≥ 19% de 60+ años)", key: "Adulta mayor" },
      ];
      inegiTbody.innerHTML = profiles
        .map((prof) => {
          let secs = 0, pob18 = 0, ln = 0, tot = 0, mor = 0, opo = 0, terr = 0;
          for (const f of state.geojson.features) {
            const p = f.properties;
            const in20 = p.inegi_2020 || {};
            if (!in20.disponible || in20.perfil_edad !== prof.key) continue;
            const m = getActiveMetrics(p);
            secs += 1;
            pob18 += in20.pob_18_mas || 0;
            ln += p.lista_nominal;
            tot += m.votos.total;
            mor += m.votos.morena;
            opo += m.votos.oposicion;
            terr += Math.max(0, m.votos.total - (p.votos_especiales || 0));
          }
          const part = ln > 0 ? Math.min(100, (terr / ln) * 100) : 0;
          const morPct = tot > 0 ? (mor / tot) * 100 : 0;
          const opoPct = tot > 0 ? (opo / tot) * 100 : 0;
          const diff = mor - opo;
          const diffPct = tot > 0 ? (diff / tot) * 100 : 0;
          const diffColor = diff >= 0 ? "#FDA4AF" : "#93C5FD";
          const sign = diff >= 0 ? "+" : "";
          return `
            <tr>
              <td><strong>${prof.label}</strong></td>
              <td class="num">${secs}</td>
              <td class="num">${fmtInt.format(pob18)}</td>
              <td class="num">${fmtInt.format(ln)}</td>
              <td class="num">${part.toFixed(1)}%</td>
              <td class="num">${morPct.toFixed(1)}%</td>
              <td class="num">${opoPct.toFixed(1)}%</td>
              <td class="num" style="color:${diffColor}"><strong>${sign}${diffPct.toFixed(1)}%</strong></td>
            </tr>`;
        })
        .join("");
    }
  }

  function renderSectionDetail(secId) {
    const props = state.propsBySeccion.get(secId);
    const emptyEl = document.getElementById("sec-empty-state");
    const detailEl = document.getElementById("sec-detail-content");

    if (!props) {
      emptyEl.classList.remove("hidden");
      detailEl.classList.add("hidden");
      return;
    }

    emptyEl.classList.add("hidden");
    detailEl.classList.remove("hidden");

    const m = getActiveMetrics(props);
    const v = m.votos;

    document.getElementById("sec-dl-tipo").textContent = `${props.municipio} · DL 0${props.distrito_local} · ${props.tipo_seccion}`;
    document.getElementById("sec-id").textContent = String(props.seccion);
    document.getElementById("sec-colonia").textContent = props.colonia || props.localidad;
    document.getElementById("sec-localidad").textContent = `${props.localidad}${props.cp ? ` · C.P. ${props.cp}` : ""}`;

    const refEl = document.getElementById("sec-ref");
    if (props.referencia) {
      refEl.textContent = `Referencia: ${props.referencia}`;
      refEl.classList.remove("hidden");
    } else {
      refEl.classList.add("hidden");
    }

    const alerts = [];
    if (props.casillas_anuladas > 0) {
      alerts.push(
        `<div class="sec-alert warn"><strong>Sentencia TEPJF (SG-JIN-92/2024):</strong> Casilla <code>7-B</code> declarada nula por Sala Regional Guadalajara (18/jul/2024).</div>`
      );
    }
    if (props.tiene_especial) {
      alerts.push(
        `<div class="sec-alert info"><strong>Casilla Especial:</strong> Incluye ${fmtInt.format(
          props.votos_especiales
        )} votos de electores en tránsito.</div>`
      );
    }
    if (props.reseccionada_de) {
      alerts.push(
        `<div class="sec-alert info"><strong>Reseccionamiento 2023:</strong> Subdivisión de ex-sección ${props.reseccionada_de}.</div>`
      );
    }
    document.getElementById("sec-alerts").innerHTML = alerts.join("");

    const winInfo = PARTY_INFO[m.ganador] || PARTY_INFO.SIN_VOTOS;
    const winnerEl = document.getElementById("sec-kpi-winner");
    winnerEl.textContent = winInfo.short;
    winnerEl.style.color = winInfo.color;

    document.getElementById("sec-kpi-margin").textContent =
      v.total > 0 ? `+${fmtInt.format(m.margen_votos)} v. (${m.margen_pct.toFixed(1)}%)` : "Sin cómputo";
    document.getElementById("sec-kpi-prio").textContent = `${props.indice_prioridad} / 100`;
    document.getElementById("sec-kpi-clasif").textContent = m.clasificacion;
    document.getElementById("sec-kpi-part").textContent = fmtPct(m.participacion_pct);
    document.getElementById("sec-kpi-votos").textContent = `${fmtInt.format(v.total)} / ${fmtInt.format(props.lista_nominal)} LN`;
    document.getElementById("sec-kpi-abst").textContent = `${fmtInt.format(m.abstencion_votos)} elect.`;
    document.getElementById("sec-kpi-peso").textContent = `${props.peso_padron_pct.toFixed(2)}% del distrito`;

    const cands = ["morena", "oposicion", "mc", "pvem", "pt"]
      .map((k) => ({ key: k, votes: v[k] || 0, pct: v.total > 0 ? ((v[k] || 0) / v.total) * 100 : 0 }))
      .sort((a, b) => b.votes - a.votes);
    const maxV = Math.max(1, cands[0].votes);

    document.getElementById("sec-bars").innerHTML =
      cands
        .map((c) => {
          const info = PARTY_INFO[c.key];
          const w = ((c.votes / maxV) * 100).toFixed(1);
          return `
          <div class="cand-row">
            <div class="cand-meta">
              <div class="cand-name-wrap">
                <span class="cand-dot" style="background:${info.color}"></span>
                <span class="cand-party">${info.short}</span>
              </div>
              <span class="cand-nums">${fmtInt.format(c.votes)} · ${c.pct.toFixed(1)}%</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${w}%;background:${info.color}"></div>
            </div>
          </div>`;
        })
        .join("") +
      `
      <div class="cand-row">
        <div class="cand-meta">
          <div class="cand-name-wrap">
            <span class="cand-dot" style="background:#94A3B8"></span>
            <span class="cand-party">Nulos / NR</span>
          </div>
          <span class="cand-nums">${fmtInt.format(v.nulos + v.nr)} · ${
        v.total > 0 ? (((v.nulos + v.nr) / v.total) * 100).toFixed(1) : "0.0"
      }%</span>
        </div>
      </div>`;

    const inegiEl = document.getElementById("sec-inegi-content");
    if (inegiEl) {
      const in20 = props.inegi_2020 || {};
      if (!in20.disponible) {
        inegiEl.innerHTML = `<p class="inegi-empty">Sin cobertura censal directa en Censo 2020 (${in20.fuente_tipo || "Sin dato"}).</p>`;
      } else {
        const badgeCls = in20.perfil_edad === "Joven" ? "joven" : in20.perfil_edad === "Adulta mayor" ? "mayor" : "mixta";
        inegiEl.innerHTML = `
          <div class="inegi-head">
            <span class="inegi-badge ${badgeCls}">${in20.perfil_edad}</span>
            <span class="inegi-source">${in20.fuente_tipo} · ${fmtInt.format(in20.pob_tot)} hab.</span>
          </div>
          <div class="inegi-age-bar" title="Distribución de población 18+ (Censo 2020)">
            <span class="inegi-age-seg seg-18" style="width:${in20.pct_18_24}%"></span>
            <span class="inegi-age-seg seg-25" style="width:${in20.pct_25_59}%"></span>
            <span class="inegi-age-seg seg-60" style="width:${in20.pct_60_mas}%"></span>
          </div>
          <div class="inegi-age-legend">
            <span><i style="background:#F59E0B"></i>18–24: <strong>${in20.pct_18_24.toFixed(1)}%</strong></span>
            <span><i style="background:#64748B"></i>25–59: <strong>${in20.pct_25_59.toFixed(1)}%</strong></span>
            <span><i style="background:#6366F1"></i>60+: <strong>${in20.pct_60_mas.toFixed(1)}%</strong></span>
          </div>
          <div class="inegi-grid">
            <div class="inegi-cell"><span>Escolaridad</span><strong>${in20.graproes.toFixed(1)} años</strong></div>
            <div class="inegi-cell"><span>Internet</span><strong>${in20.pct_internet.toFixed(1)}%</strong></div>
            <div class="inegi-cell"><span>Automóvil</span><strong>${in20.pct_auto.toFixed(1)}%</strong></div>
            <div class="inegi-cell"><span>LN'24 / Pob18+</span><strong>${in20.razon_ln_pob18.toFixed(2)}x</strong></div>
            <div class="inegi-cell"><span>P. Digital</span><strong>${(props.prioridad_digital || 0).toFixed(1)}</strong></div>
            <div class="inegi-cell"><span>P. Territorial</span><strong>${(props.prioridad_territorial || 0).toFixed(1)}</strong></div>
          </div>
          <div class="inegi-head" style="margin-top:2px">
            <span class="inegi-source">Canal sugerido:</span>
            <strong style="font-size:0.72rem;color:var(--text-primary)">${props.canal_sugerido || "Sin dato"}</strong>
          </div>`;
      }
    }

    const casList = props.casillas_detalle || [];
    document.getElementById("sec-casillas-tbody").innerHTML = casList
      .map((c) => {
        const rowCls = [c.anulada ? "cas-anulada" : "", c.anulada && state.mode === "post_tepjf" ? "excluded-mode" : ""]
          .filter(Boolean)
          .join(" ");
        const badges = [
          c.anulada ? `<span class="cas-badge anul" title="Anulada por TEPJF (SG-JIN-92/2024)">ANULADA</span>` : "",
          c.especial ? `<span class="cas-badge esp">ESP</span>` : "",
        ].join("");
        const coalTitle = `PAN: ${c.pan} | PRI: ${c.pri} | PRD: ${c.prd} | Cruzados: ${c.coal_combos}`;
        return `
          <tr class="${rowCls}">
            <td><strong>${c.casilla}</strong>${badges}</td>
            <td class="num">${c.especial ? "—" : fmtInt.format(c.ln)}</td>
            <td class="num">${fmtInt.format(c.morena)}</td>
            <td class="num" title="${coalTitle}" style="text-decoration:underline dotted;cursor:help">${fmtInt.format(c.oposicion)}</td>
            <td class="num">${fmtInt.format(c.mc)}</td>
            <td class="num"><strong>${fmtInt.format(c.total)}</strong></td>
          </tr>`;
      })
      .join("");
  }

  function renderAuditView() {
    if (!state.resumen || !state.resumen.auditoria) return;
    const aud = state.resumen.auditoria;

    document.getElementById("audit-reconcile-tbody").innerHTML = (aud.conciliacion_oficial || [])
      .map(
        (r) => `
        <tr class="${r.es_total ? "audit-total-row" : ""}">
          <td>${r.concepto}</td>
          <td class="num">${fmtInt.format(r.computo_mapa)}</td>
          <td class="num">${fmtInt.format(r.computo_ine)}</td>
          <td class="num zero-diff">${r.dif_computo === 0 ? "0 ✓" : fmtInt.format(r.dif_computo)}</td>
          <td class="num">${fmtInt.format(r.post_tepjf_mapa)}</td>
          <td class="num">${fmtInt.format(r.post_tepjf_oficial)}</td>
          <td class="num zero-diff">${r.dif_post_tepjf === 0 ? "0 ✓" : fmtInt.format(r.dif_post_tepjf)}</td>
        </tr>`
      )
      .join("");

    const sent = aud.sentencia_tribunales || {};
    document.getElementById("audit-judicial-summary").textContent = sent.nota_juridica || "";

    document.getElementById("audit-annulled-chips").innerHTML = (sent.casillas_anuladas || [])
      .map((code) => {
        const secNum = code.split("-")[0];
        return `<button type="button" class="casilla-chip" data-jump-sec="${secNum}">Casilla ${code} (Ir a Sección ${secNum})</button>`;
      })
      .join("");

    document.getElementById("audit-docs-list").innerHTML = (aud.documentos_oficiales || [])
      .map((d) => {
        const kb = d.bytes ? `${(d.bytes / 1024).toFixed(0)} KB` : "Portal oficial";
        const shortHash = d.sha256 ? `${d.sha256.slice(0, 12)}…${d.sha256.slice(-8)}` : "";
        const hashBlock = d.sha256
          ? `<div class="doc-hash" title="SHA-256 completo: ${d.sha256}">SHA-256: ${shortHash}</div>`
          : "";
        return `
          <article class="doc-card">
            <div>
              <span class="doc-inst">${d.institucion} · ${kb}</span>
              <h4 class="doc-title">${d.titulo}</h4>
            </div>
            ${hashBlock}
            <a href="${d.url}" target="_blank" rel="noopener noreferrer" class="doc-link">
              <i class="ph-bold ph-arrow-square-out"></i> ${d.dominio}
            </a>
          </article>`;
      })
      .join("");
  }

  function renderRankingTable() {
    if (!state.geojson) return;
    const norm = (s) =>
      String(s || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const q = norm(state.prioQuery.trim());

    const rows = [];
    for (const f of state.geojson.features) {
      const props = f.properties;
      const m = getActiveMetrics(props);
      if (!matchesFilters(props, m)) continue;
      if (q) {
        const hay = `${props.seccion} ${norm(props.colonia)} ${norm(props.localidad)} ${norm(props.municipio)}`;
        if (!hay.includes(q)) continue;
      }
      rows.push({ props, m });
    }

    const sortKey = state.rankingSort;
    rows.sort((a, b) => {
      if (sortKey === "prioridad") return b.props.indice_prioridad - a.props.indice_prioridad;
      if (sortKey === "digital") return (b.props.prioridad_digital || 0) - (a.props.prioridad_digital || 0);
      if (sortKey === "territorial") return (b.props.prioridad_territorial || 0) - (a.props.prioridad_territorial || 0);
      if (sortKey === "bisagra") {
        const ma = a.m.votos.total > 0 ? a.m.margen_pct : 999;
        const mb = b.m.votos.total > 0 ? b.m.margen_pct : 999;
        return ma - mb;
      }
      if (sortKey === "abstencion") return b.m.abstencion_votos - a.m.abstencion_votos;
      if (sortKey === "ln") return b.props.lista_nominal - a.props.lista_nominal;
      if (sortKey === "morena_votos") return b.m.votos.morena - a.m.votos.morena;
      if (sortKey === "oposicion_votos") return b.m.votos.oposicion - a.m.votos.oposicion;
      return 0;
    });

    document.getElementById("prio-count-sub").textContent = `${fmtInt.format(rows.length)} de 484 secciones.`;

    document.getElementById("ranking-tbody").innerHTML = rows
      .map(({ props, m }) => {
        const isMor = m.ganador === "morena";
        const isOpo = m.ganador === "oposicion";
        const pillBg = isMor ? "rgba(139, 30, 63, 0.28)" : isOpo ? "rgba(29, 78, 216, 0.28)" : "rgba(217, 119, 6, 0.25)";
        const pillCol = isMor ? "#FDA4AF" : isOpo ? "#93C5FD" : "#FCD34D";
        const pillTxt = isMor ? "MOR" : isOpo ? "COAL" : m.ganador.toUpperCase().slice(0, 4);

        const selClass = state.selectedSeccion === props.seccion ? "selected-row" : "";
        return `
          <tr class="${selClass}" data-sec="${props.seccion}">
            <td class="rk-sec">${props.seccion}</td>
            <td>
              <span class="rk-col" title="${props.colonia}">${props.colonia}</span>
              <span class="rk-loc">${props.localidad} · ${props.municipio}</span>
            </td>
            <td class="num">${fmtInt.format(props.lista_nominal)}</td>
            <td class="num">${m.participacion_pct.toFixed(1)}%</td>
            <td class="num">${m.margen_pct.toFixed(1)}%</td>
            <td class="num"><strong>${props.indice_prioridad}</strong></td>
            <td class="num">${(props.prioridad_digital || 0).toFixed(1)}</td>
            <td class="num">${(props.prioridad_territorial || 0).toFixed(1)}</td>
            <td class="num"><span class="win-pill" style="background:${props.canal_sugerido === "Digital" ? "rgba(245,158,11,0.2)" : props.canal_sugerido === "Territorial" ? "rgba(99,102,241,0.22)" : "rgba(148,163,184,0.18)"};color:${props.canal_sugerido === "Digital" ? "#FCD34D" : props.canal_sugerido === "Territorial" ? "#A5B4FC" : "#CBD5E1"}">${(props.canal_sugerido || "—").slice(0, 4).toUpperCase()}</span></td>
            <td class="num"><span class="win-pill" style="background:${pillBg};color:${pillCol}">${pillTxt}</span></td>
            <td class="num"><button type="button" class="btn-mini-jump" data-jump-sec="${props.seccion}">Mapa</button></td>
          </tr>`;
      })
      .join("");
  }

  function renderActasTable() {
    const tbody = document.getElementById("actas-tbody");
    if (!tbody || !state.geojson) return;

    const norm = (s) =>
      String(s || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const q = norm(state.actasQuery.trim());
    const filt = state.actasFilter;

    const flat = [];
    for (const f of state.geojson.features) {
      const p = f.properties;
      if (!passesMapGeoScope(p)) continue;
      if (state.mun !== "ALL" && p.municipio !== state.mun) continue;
      for (const c of p.casillas_detalle || []) {
        if (filt === "ANULADAS" && !c.anulada) continue;
        if (filt === "ESPECIALES" && !c.especial) continue;
        if (q) {
          const hay = `${p.seccion} ${p.seccion}-${norm(c.casilla)} ${norm(c.casilla)} ${norm(p.colonia)} ${norm(p.localidad)} ${norm(p.municipio)}`;
          if (!hay.includes(q)) continue;
        }
        flat.push({ p, c });
      }
    }

    const va = state.resumen && state.resumen.mesa_voto_anticipado;
    if (va && va.casillas > 0 && filt === "ALL" && !q && isUnfilteredFullDistrict()) {
      flat.push({
        p: { seccion: "—", colonia: "Mesa de Voto Anticipado", localidad: "Cómputo distrital", municipio: "Dtto. 02" },
        c: { casilla: "VA", ln: 0, morena: va.morena, oposicion: va.oposicion, mc: va.mc, total: va.total, anticipado: true },
      });
    }

    document.getElementById("actas-count-sub").textContent = `${fmtInt.format(flat.length)} actas (${
      state.mode === "post_tepjf" ? "Post-TEPJF" : "Oficial INE"
    }).`;

    const slice = flat.slice(0, state.actasLimit);
    const moreBar = document.getElementById("actas-more");
    if (moreBar) {
      moreBar.classList.toggle("hidden", slice.length >= flat.length);
      document.getElementById("actas-more-text").textContent = `Mostrando ${fmtInt.format(slice.length)} de ${fmtInt.format(flat.length)} actas`;
    }

    tbody.innerHTML = slice
      .map(({ p, c }) => {
        const rowCls = c.anulada ? "cas-anulada" : "";
        const badges = [
          c.anulada ? `<span class="cas-badge anul">ANULADA</span>` : "",
          c.especial ? `<span class="cas-badge esp">ESP</span>` : "",
          c.anticipado ? `<span class="cas-badge va">VA</span>` : "",
        ].join("");
        const jumpBtn = c.anticipado ? "" : `<button type="button" class="btn-mini-jump" data-jump-sec="${p.seccion}">Mapa</button>`;
        return `
          <tr class="${rowCls}">
            <td class="rk-sec">${p.seccion}</td>
            <td class="mono"><strong>${c.casilla}</strong>${badges}</td>
            <td>
              <span class="rk-col" title="${p.colonia}">${p.colonia}</span>
              <span class="rk-loc">${p.localidad} · ${p.municipio}</span>
            </td>
            <td class="num">${c.especial || c.anticipado ? "—" : fmtInt.format(c.ln)}</td>
            <td class="num">${fmtInt.format(c.morena)}</td>
            <td class="num">${fmtInt.format(c.oposicion)}</td>
            <td class="num">${fmtInt.format(c.mc)}</td>
            <td class="num"><strong>${fmtInt.format(c.total)}</strong></td>
            <td class="num">${jumpBtn}</td>
          </tr>`;
      })
      .join("");
  }

  function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("hidden", sec.id !== `view-${viewName}`);
    });

    if (viewName === "mapa" && state.map) {
      setTimeout(() => state.map.invalidateSize(), 60);
    } else if (viewName === "tablero") {
      renderSummaryPane();
    } else if (viewName === "prioridades") {
      renderRankingTable();
    } else if (viewName === "actas") {
      renderActasTable();
    } else if (viewName === "auditoria") {
      renderAuditView();
    }
  }

  function setMapGeoScope(scope) {
    state.mapGeoScope = scope;
    document.getElementById("btn-zoom-mochis").classList.toggle("active", scope === "MOCHIS");
    document.getElementById("btn-zoom-ahome-mun").classList.toggle("active", scope === "AHOME");
    document.getElementById("btn-zoom-df02").classList.toggle("active", scope === "ALL");
    syncMapPolygonVisibility();
    refreshAll();
  }

  function selectSection(secId, fly = false) {
    const targetProps = state.propsBySeccion.get(secId);
    if (targetProps && !passesMapGeoScope(targetProps)) {
      setMapGeoScope("ALL");
    }
    state.selectedSeccion = secId;
    if (state.geoLayer) {
      state.geoLayer.setStyle(styleFeature);
      const lyr = state.layerBySeccion.get(secId);
      if (lyr) {
        if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
          lyr.bringToFront();
        }
        if (fly) {
          state.map.flyToBounds(lyr.getBounds(), { padding: [50, 50], maxZoom: 15, duration: 0.65 });
        }
      }
    }
    renderSectionDetail(secId);
    if (window.innerWidth <= 1024 && state.setPanelOpen) {
      state.setPanelOpen(true);
    }
  }

  function syncMapPolygonVisibility() {
    if (!state.geoLayer) return;
    for (const [sec, lyr] of state.layerBySeccion.entries()) {
      const props = state.propsBySeccion.get(sec);
      const show = props ? passesMapGeoScope(props) : true;
      const has = state.geoLayer.hasLayer(lyr);
      if (show && !has) state.geoLayer.addLayer(lyr);
      else if (!show && has) state.geoLayer.removeLayer(lyr);
    }
  }

  function refreshAll() {
    syncMapPolygonVisibility();
    if (state.geoLayer) {
      state.geoLayer.setStyle(styleFeature);
      state.geoLayer.eachLayer((lyr) => {
        if (lyr.getTooltip()) lyr.setTooltipContent(buildTooltipHTML(lyr.feature.properties));
      });
    }
    renderLegend();
    renderSummaryPane();
    if (state.selectedSeccion) renderSectionDetail(state.selectedSeccion);
    renderRankingTable();
    renderActasTable();
  }

  function exportFilteredCSV() {
    if (!state.geojson) return;
    const headers = [
      "SECCION",
      "MUNICIPIO",
      "DISTRITO_LOCAL",
      "TIPO_SECCION",
      "LOCALIDAD",
      "COLONIA",
      "LISTA_NOMINAL",
      "VOTOS_TOTALES",
      "PARTICIPACION_PCT",
      "ABSTENCION_VOTOS",
      "GANADOR",
      "MARGEN_VOTOS",
      "MARGEN_PCT",
      "PRIORIDAD_ESTRATEGICA",
      "PRIORIDAD_DIGITAL",
      "PRIORIDAD_TERRITORIAL",
      "CANAL_SUGERIDO",
      "MORENA_ANA_AYALA",
      "PAN_PRI_PRD_BRENDA_LATIGO",
      "PAN_SOLO",
      "PRI_SOLO",
      "PRD_SOLO",
      "COAL_CRUZADOS",
      "MC",
      "PVEM",
      "PT",
      "NULOS",
    ];

    const lines = [headers.join(",")];
    const esc = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

    for (const f of state.geojson.features) {
      const p = f.properties;
      const m = getActiveMetrics(p);
      if (!matchesFilters(p, m)) continue;
      const v = m.votos;
      lines.push(
        [
          p.seccion,
          esc(p.municipio),
          p.distrito_local,
          esc(p.tipo_seccion),
          esc(p.localidad),
          esc(p.colonia),
          p.lista_nominal,
          v.total,
          m.participacion_pct,
          m.abstencion_votos,
          esc((PARTY_INFO[m.ganador] || {}).short || m.ganador),
          m.margen_votos,
          m.margen_pct,
          p.indice_prioridad,
          p.prioridad_digital || 0,
          p.prioridad_territorial || 0,
          esc(p.canal_sugerido || ""),
          v.morena,
          v.oposicion,
          v.pan,
          v.pri,
          v.prd,
          v.coal_combos,
          v.mc,
          v.pvem,
          v.pt,
          v.nulos,
        ].join(",")
      );
    }

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `distrito02_sinaloa_ana_ayala_2024_${state.mode}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function setupSearch() {
    const input = document.getElementById("section-search");
    const dropdown = document.getElementById("search-results");
    const normalize = (s) =>
      String(s || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    input.addEventListener("input", () => {
      const q = normalize(input.value.trim());
      if (!q || !state.geojson) {
        dropdown.classList.add("hidden");
        return;
      }

      const matches = [];
      for (const f of state.geojson.features) {
        const p = f.properties;
        const secStr = String(p.seccion);
        let score = 0;
        if (secStr === q) score = 100;
        else if (secStr.startsWith(q)) score = 80;
        else if (normalize(p.colonia).includes(q)) score = 60;
        else if (normalize(p.localidad).includes(q)) score = 45;
        else if (normalize(p.municipio).includes(q)) score = 35;

        if (score > 0) matches.push({ p, score });
      }

      matches.sort((a, b) => b.score - a.score || a.p.seccion - b.p.seccion);
      const top = matches.slice(0, 12);
      if (!top.length) {
        dropdown.innerHTML = `<div class="search-item"><span class="search-item-sub">Sin coincidencias</span></div>`;
        dropdown.classList.remove("hidden");
        return;
      }

      dropdown.innerHTML = top
        .map(({ p }) => {
          const m = getActiveMetrics(p);
          const isMor = m.ganador === "morena";
          const bg = isMor ? "rgba(139, 30, 63, 0.28)" : "rgba(29, 78, 216, 0.28)";
          const col = isMor ? "#FDA4AF" : "#93C5FD";
          const lbl = (PARTY_INFO[m.ganador] || {}).short || m.ganador;
          return `
            <button type="button" class="search-item" data-sec="${p.seccion}">
              <div class="search-item-main">
                <span class="search-item-sec mono">Sección ${p.seccion}</span>
                <span class="search-item-sub">${p.colonia} · ${p.localidad} (${p.municipio})</span>
              </div>
              <span class="search-item-tag" style="background:${bg};color:${col}">${lbl}</span>
            </button>`;
        })
        .join("");
      dropdown.classList.remove("hidden");
    });

    dropdown.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sec]");
      if (!btn) return;
      const secId = Number(btn.dataset.sec);
      dropdown.classList.add("hidden");
      input.value = `Sección ${secId}`;
      selectSection(secId, true);
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".search-wrap")) dropdown.classList.add("hidden");
    });
  }

  function initMap() {
    const map = L.map("map", {
      center: [25.79, -109.02],
      zoom: 11,
      preferCanvas: true,
      zoomControl: false,
    });
    L.control.zoom({ position: "topleft" }).addTo(map);

    state.basemaps.dark = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (Sin API)',
      maxZoom: 19,
    });
    state.basemaps.osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (Sin API)',
      maxZoom: 19,
    });
    state.basemaps.satellite = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Tiles &copy; Esri", maxZoom: 18 }
    );

    state.basemaps.dark.addTo(map);
    document.getElementById("map").classList.add("map-dark-tiles");
    state.map = map;
  }

  function bindUIEvents() {
    document.getElementById("btn-home").addEventListener("click", () => {
      const wasOnMap = state.activeView === "mapa";
      switchView("mapa");
      if (state.setPanelOpen) state.setPanelOpen(false);
      if (wasOnMap && state.map) {
        setMapGeoScope("ALL");
        state.map.setView([25.81, -108.99], 12);
      }
    });

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.mode = btn.dataset.mode;
        refreshAll();
        renderAuditView();
      });
    });

    document.querySelectorAll("#layer-pills .layer-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        document.querySelectorAll("#layer-pills .layer-pill").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        state.layer = pill.dataset.layer;
        document.getElementById("party-select-wrap").classList.toggle("hidden", state.layer !== "fuerza");
        if (state.map) setTimeout(() => state.map.invalidateSize(), 40);
        refreshAll();
      });
    });

    document.querySelectorAll(".party-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".party-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.party = btn.dataset.party;
        refreshAll();
      });
    });

    const syncMun = (val) => {
      state.mun = val;
      document.getElementById("filter-mun").value = val;
      document.getElementById("tab-filter-mun").value = val;
      refreshAll();
    };
    const syncDl = (val) => {
      state.dl = val;
      document.getElementById("filter-dl").value = val;
      document.getElementById("tab-filter-dl").value = val;
      refreshAll();
    };
    const syncTipo = (val) => {
      state.tipo = val;
      document.getElementById("filter-tipo").value = val;
      document.getElementById("tab-filter-tipo").value = val;
      refreshAll();
    };

    document.getElementById("filter-mun").addEventListener("change", (e) => syncMun(e.target.value));
    document.getElementById("tab-filter-mun").addEventListener("change", (e) => syncMun(e.target.value));
    document.getElementById("filter-dl").addEventListener("change", (e) => syncDl(e.target.value));
    document.getElementById("tab-filter-dl").addEventListener("change", (e) => syncDl(e.target.value));
    document.getElementById("filter-tipo").addEventListener("change", (e) => syncTipo(e.target.value));
    document.getElementById("tab-filter-tipo").addEventListener("change", (e) => syncTipo(e.target.value));
    document.getElementById("filter-focus").addEventListener("change", (e) => {
      state.focus = e.target.value;
      refreshAll();
    });

    document.getElementById("btn-zoom-mochis").addEventListener("click", () => {
      setMapGeoScope("MOCHIS");
      state.map.flyTo([25.792, -108.995], 13, { duration: 0.6 });
    });

    document.getElementById("btn-zoom-ahome-mun").addEventListener("click", () => {
      setMapGeoScope("AHOME");
      if (state.fullBounds) state.map.flyToBounds(state.fullBounds, { padding: [20, 20], duration: 0.6 });
    });

    document.getElementById("btn-zoom-df02").addEventListener("click", () => {
      setMapGeoScope("ALL");
      if (state.fullBounds) state.map.flyToBounds(state.fullBounds, { padding: [20, 20], duration: 0.6 });
    });

    document.querySelectorAll(".basemap-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".basemap-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const target = btn.dataset.basemap;
        Object.values(state.basemaps).forEach((layer) => state.map.removeLayer(layer));
        document.getElementById("map").classList.toggle("map-dark-tiles", target === "dark");
        if (target !== "none" && state.basemaps[target]) state.basemaps[target].addTo(state.map);
      });
    });

    document.getElementById("poly-opacity").addEventListener("input", (e) => {
      state.opacity = Number(e.target.value) / 100;
      if (state.geoLayer) state.geoLayer.setStyle(styleFeature);
    });

    document.getElementById("btn-focus-sec").addEventListener("click", () => {
      if (state.selectedSeccion) selectSection(state.selectedSeccion, true);
    });

    document.getElementById("ranking-sort").addEventListener("change", (e) => {
      state.rankingSort = e.target.value;
      renderRankingTable();
    });

    document.getElementById("prio-search").addEventListener("input", (e) => {
      state.prioQuery = e.target.value;
      renderRankingTable();
    });

    document.getElementById("ranking-tbody").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-jump-sec]");
      const tr = e.target.closest("tr[data-sec]");
      const secId = btn ? Number(btn.dataset.jumpSec) : tr ? Number(tr.dataset.sec) : null;
      if (secId) {
        switchView("mapa");
        setTimeout(() => selectSection(secId, true), 90);
      }
    });

    document.getElementById("actas-search").addEventListener("input", (e) => {
      state.actasQuery = e.target.value;
      state.actasLimit = 200;
      renderActasTable();
    });

    document.getElementById("actas-filter").addEventListener("change", (e) => {
      state.actasFilter = e.target.value;
      state.actasLimit = 200;
      renderActasTable();
    });

    document.getElementById("btn-actas-more").addEventListener("click", () => {
      state.actasLimit += 300;
      renderActasTable();
    });
    document.getElementById("btn-actas-all").addEventListener("click", () => {
      state.actasLimit = 100000;
      renderActasTable();
    });

    document.getElementById("actas-tbody").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-jump-sec]");
      if (!btn) return;
      const secId = Number(btn.dataset.jumpSec);
      switchView("mapa");
      setTimeout(() => selectSection(secId, true), 90);
    });

    document.getElementById("audit-annulled-chips").addEventListener("click", (e) => {
      const chip = e.target.closest("[data-jump-sec]");
      if (!chip) return;
      const secId = Number(chip.dataset.jumpSec);
      switchView("mapa");
      setTimeout(() => selectSection(secId, true), 90);
    });

    document.getElementById("btn-export-csv").addEventListener("click", exportFilteredCSV);

    const mobileBtn = document.getElementById("btn-mobile-panel");
    const closePanelBtn = document.getElementById("btn-close-panel");
    const panelEl = document.getElementById("intel-panel");
    const backdropEl = document.getElementById("panel-backdrop");
    const setPanelOpen = (open) => {
      panelEl.classList.toggle("open", open);
      if (backdropEl) backdropEl.classList.toggle("open", open);
      mobileBtn.setAttribute("aria-expanded", String(open));
    };
    state.setPanelOpen = setPanelOpen;
    mobileBtn.addEventListener("click", () => setPanelOpen(!panelEl.classList.contains("open")));
    if (closePanelBtn) closePanelBtn.addEventListener("click", () => setPanelOpen(false));
    if (backdropEl) backdropEl.addEventListener("click", () => setPanelOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && panelEl.classList.contains("open")) setPanelOpen(false);
    });

    const legendBtn = document.getElementById("btn-toggle-legend");
    const legendEl = document.getElementById("map-legend");
    if (legendBtn && legendEl) {
      legendBtn.addEventListener("click", () => {
        const shown = legendEl.classList.toggle("mobile-visible");
        legendBtn.setAttribute("aria-expanded", String(shown));
      });
    }

    const mobileNotice = document.getElementById("mobile-pc-notice");
    const dismissMobileNoticeBtn = document.getElementById("btn-dismiss-mobile-notice");
    if (mobileNotice && dismissMobileNoticeBtn) {
      const dismissNotice = () => {
        mobileNotice.classList.add("hidden");
        try {
          sessionStorage.setItem("df02_mobile_pc_notice_dismissed", "1");
        } catch (_) {}
      };
      let alreadyDismissed = false;
      try {
        alreadyDismissed = sessionStorage.getItem("df02_mobile_pc_notice_dismissed") === "1";
      } catch (_) {}
      if (window.innerWidth <= 767 && !alreadyDismissed) mobileNotice.classList.remove("hidden");
      dismissMobileNoticeBtn.addEventListener("click", dismissNotice);
      mobileNotice.addEventListener("click", (e) => {
        if (e.target === mobileNotice) dismissNotice();
      });
    }

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state.map) state.map.invalidateSize();
        if (window.innerWidth > 1024 && state.setPanelOpen) state.setPanelOpen(false);
      }, 120);
    });
  }

  async function bootstrap() {
    initMap();
    bindUIEvents();
    setupSearch();

    try {
      if (window.__DF02_GEOJSON__ && window.__DF02_RESUMEN__) {
        state.geojson = window.__DF02_GEOJSON__;
        state.resumen = window.__DF02_RESUMEN__;
      } else {
        const [geoResp, resResp] = await Promise.all([
          fetch("./data/distrito02_secciones_2024.geojson"),
          fetch("./data/distrito02_resumen_2024.json"),
        ]);
        if (!geoResp.ok || !resResp.ok) throw new Error("Error al cargar datos del Distrito 02.");
        state.geojson = await geoResp.json();
        state.resumen = await resResp.json();
      }

      for (const f of state.geojson.features) {
        state.propsBySeccion.set(f.properties.seccion, f.properties);
      }

      state.geoLayer = L.geoJSON(state.geojson, {
        style: styleFeature,
        onEachFeature: (feature, layer) => {
          const props = feature.properties;
          state.layerBySeccion.set(props.seccion, layer);
          layer.bindTooltip(buildTooltipHTML(props), { sticky: true, direction: "top", className: "sec-tooltip" });
          layer.on({
            mouseover: (e) => {
              if (state.selectedSeccion !== props.seccion) {
                e.target.setStyle({ weight: 2.2, color: "#EF4444", opacity: 1 });
              }
            },
            mouseout: (e) => {
              if (state.selectedSeccion !== props.seccion) state.geoLayer.resetStyle(e.target);
            },
            click: () => selectSection(props.seccion, false),
          });
        },
      }).addTo(state.map);

      state.fullBounds = state.geoLayer.getBounds();
      state.map.setView([25.81, -108.99], 12);

      refreshAll();
      renderAuditView();
      document.getElementById("map-loader").classList.add("hidden");
    } catch (err) {
      console.error(err);
      document.getElementById("map-loader").innerHTML = `
        <div class="loader-card">
          <p class="loader-title" style="color:#EF4444">Error al cargar los datos</p>
          <p class="loader-sub">Ejecuta <code>python run_pipeline.py</code>.</p>
        </div>`;
    }
  }

  function setupPWAOffline() {
    const applyBasemap = (target) => {
      if (!state.map) return;
      document.querySelectorAll(".basemap-btn").forEach((b) => b.classList.toggle("active", b.dataset.basemap === target));
      Object.values(state.basemaps).forEach((layer) => state.map.removeLayer(layer));
      document.getElementById("map").classList.toggle("map-dark-tiles", target === "dark");
      if (target !== "none" && state.basemaps[target]) state.basemaps[target].addTo(state.map);
    };

    window.addEventListener("offline", () => applyBasemap("none"));
    window.addEventListener("online", () => applyBasemap("dark"));
    if (navigator.onLine === false) applyBasemap("none");

    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    bootstrap();
    setupPWAOffline();
  });
})();
