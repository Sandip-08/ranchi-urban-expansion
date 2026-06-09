// ---------- Global ----------
let map;
let currentGeojsonLayer = null;
let expansionStore = new Map();

// Helper: extract year-wise expansion from feature properties (flexible keys)
function extractExpansionFromProperties(props) {
    const yearMap = {};
    const targetYears = [1994, 2000, 2005, 2010, 2015, 2020, 2024];
    for (let yr of targetYears) {
        let found = null;
        if (props[yr.toString()] !== undefined) found = props[yr.toString()];
        else if (props[`Urban_${yr}`] !== undefined) found = props[`Urban_${yr}`];
        else if (props[`urban_${yr}`] !== undefined) found = props[`urban_${yr}`];
        else if (props[`year_${yr}`] !== undefined) found = props[`year_${yr}`];
        else if (props[`Y${yr}`] !== undefined) found = props[`Y${yr}`];
        else if (props[`Area_${yr}`] !== undefined) found = props[`Area_${yr}`];
        if (found !== null && !isNaN(parseFloat(found))) {
            yearMap[yr] = parseFloat(found);
        }
    }
    return Object.keys(yearMap).length > 0 ? yearMap : null;
}

// Extract ward ID from properties (supports many field names)
function getWardIdFromFeature(props) {
    if (props.WARD_NO !== undefined && props.WARD_NO !== null) return props.WARD_NO.toString();
    if (props.ward_id !== undefined) return props.ward_id.toString();
    if (props.WardID !== undefined) return props.WardID.toString();
    if (props.id !== undefined) return props.id.toString();
    if (props.ward_number !== undefined) return props.ward_number.toString();
    if (props.Ward_No !== undefined) return props.Ward_No.toString();
    return null;
}

// Get ward name from properties
function getWardName(props) {
    return props.ward_name || props.name || props.Ward_Name || props.WARD_NAME || null;
}

// Update expansionStore from GeoJSON features
function updateExpansionFromGeoJSON(geojson) {
    let updatedCount = 0;
    for (let feature of geojson.features) {
        let wardId = getWardIdFromFeature(feature.properties);
        if (!wardId) continue;
        const expData = extractExpansionFromProperties(feature.properties);
        if (expData) {
            expansionStore.set(wardId.toString(), expData);
            updatedCount++;
        }
    }
    if (updatedCount > 0) {
        showStatus(`✅ Loaded expansion data for ${updatedCount} wards from GeoJSON properties. Click any ward.`);
    } else {
        showStatus(`ℹ️ No year-wise expansion fields found in GeoJSON. Use fields like Urban_1994, Urban_2000...`, false);
    }
}

// Build popup content for a ward
function getPopupContent(wardId, wardName) {
    const expData = expansionStore.get(wardId.toString());
    const displayName = wardName ? wardName : `Ward ${wardId}`;
    if (!expData) {
        return `<div class="popup-title">📍 ${displayName}</div>
                <div style="margin-top:8px; color:#d9a13b;">⚠️ No urban expansion data available for this ward.</div>
                <div style="font-size:0.7rem; margin-top:4px;">Ensure GeoJSON properties contain Urban_1994... fields.</div>`;
    }
    const years = [1994, 2000, 2005, 2010, 2015, 2020, 2024];
    let tableHtml = `<table class="expansion-popup-table">
                        <thead><tr><th>Year</th><th>Urban Area (km²)</th></tr></thead><tbody>`;
    for (let yr of years) {
        let val = expData[yr];
        if (val !== undefined && !isNaN(val)) {
            tableHtml += `<tr><td><strong>${yr}</strong></td><td>${val.toFixed(3)} km²</td></tr>`;
        } else {
            tableHtml += `<tr><td>${yr}</td><td>—</td></tr>`;
        }
    }
    tableHtml += `</tbody></table>`;
    return `<div class="popup-title">🏘️ ${displayName}</div>
            <div style="font-size:0.75rem; margin-bottom:4px;">Urban expansion (sq. km)</div>
            ${tableHtml}
            <div style="font-size:0.7rem; margin-top:6px; text-align:center;">Source: Ranchi Municipal Data</div>`;
}

// Render GeoJSON on map and attach popup on click
function renderGeoJSON(geojson) {
    if (currentGeojsonLayer) map.removeLayer(currentGeojsonLayer);
    const style = {
        color: "#7a9f8a",
        weight: 1.5,
        fillColor: "#2a3a32",
        fillOpacity: 0.6
    };
    const highlightStyle = {
        weight: 3,
        color: "#e0b354",
        fillOpacity: 0.8
    };

    const layer = L.geoJSON(geojson, {
        style: style,
        onEachFeature: (feature, layerFeature) => {
            let wardId = getWardIdFromFeature(feature.properties);
            if (!wardId) wardId = feature.id || "unknown";
            const wardName = getWardName(feature.properties) || `Ward ${wardId}`;

            layerFeature.bindPopup(() => {
                return getPopupContent(wardId, wardName);
            }, { maxWidth: 280, minWidth: 200, className: 'dark-popup' });

            layerFeature.on('mouseover', () => {
                layerFeature.setStyle(highlightStyle);
            });
            layerFeature.on('mouseout', () => {
                if (currentGeojsonLayer) currentGeojsonLayer.resetStyle(layerFeature);
            });
            layerFeature.feature = feature;
        }
    });
    currentGeojsonLayer = layer;
    layer.addTo(map);
    try { map.fitBounds(layer.getBounds()); } catch(e) { console.warn(e); }

    updateExpansionFromGeoJSON(geojson);
    showStatus(`Loaded ${geojson.features.length} wards. Click any ward for expansion details.`);
}

// ---------- Default Ranchi GeoJSON with embedded expansion (Urban_YYYY fields) ----------
function getDefaultRanchiGeoJSON() {
    const features = [];
    const offsets = [
        {id:1, latOff:0.015, lngOff:-0.012, w:0.025, h:0.022, name:"Doranda"},
        {id:2, latOff:0.005, lngOff:-0.005, w:0.018, h:0.018, name:"Upper Bazar"},
        {id:3, latOff:-0.008, lngOff:0.003, w:0.02, h:0.019, name:"Lower Bazar"},
        {id:4, latOff:0.022, lngOff:0.008, w:0.023, h:0.021, name:"Kanke Road"},
        {id:5, latOff:-0.018, lngOff:-0.015, w:0.024, h:0.02, name:"Hinoo"},
        {id:6, latOff:0.008, lngOff:0.025, w:0.019, h:0.024, name:"Lalpur"},
        {id:7, latOff:-0.003, lngOff:-0.025, w:0.022, h:0.02, name:"Kadru"},
        {id:8, latOff:0.028, lngOff:-0.008, w:0.021, h:0.018, name:"Morabadi"},
        {id:9, latOff:-0.025, lngOff:0.012, w:0.022, h:0.023, name:"Bariatu"},
        {id:10, latOff:0.012, lngOff:-0.032, w:0.026, h:0.024, name:"Ashok Nagar"},
        {id:11, latOff:-0.014, lngOff:0.022, w:0.017, h:0.022, name:"Harmu"},
        {id:12, latOff:0.019, lngOff:0.032, w:0.024, h:0.02, name:"Piska More"},
        {id:13, latOff:-0.028, lngOff:-0.009, w:0.023, h:0.022, name:"Tati Silwai"},
        {id:14, latOff:0.004, lngOff:-0.042, w:0.022, h:0.021, name:"Hatia"}
    ];
    const demoExp = {
        1: {1994:0.28,2000:0.45,2005:0.78,2010:1.22,2015:1.85,2020:2.47,2024:3.02},
        2: {1994:0.35,2000:0.52,2005:0.91,2010:1.45,2015:2.10,2020:2.86,2024:3.41},
        3: {1994:0.19,2000:0.33,2005:0.62,2010:1.05,2015:1.67,2020:2.33,2024:2.89},
        4: {1994:0.41,2000:0.63,2005:1.02,2010:1.59,2015:2.34,2020:3.11,2024:3.78},
        5: {1994:0.23,2000:0.38,2005:0.67,2010:1.11,2015:1.72,2020:2.39,2024:2.95},
        6: {1994:0.52,2000:0.79,2005:1.24,2010:1.88,2015:2.65,2020:3.48,2024:4.12},
        7: {1994:0.31,2000:0.48,2005:0.84,2010:1.33,2015:1.98,2020:2.64,2024:3.21},
        8: {1994:0.27,2000:0.44,2005:0.73,2010:1.19,2015:1.77,2020:2.42,2024:2.97},
        9: {1994:0.38,2000:0.58,2005:0.96,2010:1.48,2015:2.19,2020:2.94,2024:3.55},
        10:{1994:0.46,2000:0.68,2005:1.13,2010:1.74,2015:2.47,2020:3.23,2024:3.90},
        11:{1994:0.22,2000:0.36,2005:0.61,2010:0.98,2015:1.52,2020:2.11,2024:2.68},
        12:{1994:0.33,2000:0.51,2005:0.88,2010:1.39,2015:2.02,2020:2.76,2024:3.34},
        13:{1994:0.29,2000:0.47,2005:0.76,2010:1.21,2015:1.82,2020:2.53,2024:3.09},
        14:{1994:0.44,2000:0.66,2005:1.07,2010:1.63,2015:2.29,2020:3.05,2024:3.66}
    };
    const baseLat = 23.3441, baseLng = 85.3096;
    offsets.forEach(off => {
        const minLat = baseLat + off.latOff;
        const maxLat = minLat + off.h;
        const minLng = baseLng + off.lngOff;
        const maxLng = minLng + off.w;
        const coordinates = [[[minLng, minLat], [maxLng, minLat], [maxLng, maxLat], [minLng, maxLat], [minLng, minLat]]];
        const exp = demoExp[off.id];
        features.push({
            type: "Feature",
            properties: {
                ward_id: off.id.toString(),
                WARD_NO: off.id.toString(),
                ward_name: off.name,
                Urban_1994: exp[1994], Urban_2000: exp[2000], Urban_2005: exp[2005],
                Urban_2010: exp[2010], Urban_2015: exp[2015], Urban_2020: exp[2020], Urban_2024: exp[2024]
            },
            geometry: { type: "Polygon", coordinates: coordinates }
        });
    });
    return { type: "FeatureCollection", features: features };
}

// Reset to default Ranchi wards
function resetToDefault() {
    const defaultGeojson = getDefaultRanchiGeoJSON();
    renderGeoJSON(defaultGeojson);
    showStatus("Reset to default Ranchi municipality wards with embedded expansion data.");
}

// ---------- File Upload Handlers ----------
function handleGeoJSONUpload(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const geojson = JSON.parse(e.target.result);
            if (!geojson.type || geojson.type !== "FeatureCollection") throw new Error("Invalid GeoJSON: need FeatureCollection");
            renderGeoJSON(geojson);
        } catch (err) { showStatus("GeoJSON error: " + err.message, true); }
    };
    reader.onerror = () => showStatus("File read error", true);
    reader.readAsText(file);
}

function handleShapefileUpload(file) {
    const reader = new FileReader();
    reader.onload = async (evt) => {
        try {
            const geojson = await shp(evt.target.result);
            if (!geojson || !geojson.features) throw new Error("Shapefile conversion failed");
            renderGeoJSON(geojson);
        } catch (err) { showStatus("Shapefile error: " + err.message, true); }
    };
    reader.readAsArrayBuffer(file);
}

function showStatus(msg, isError = false) {
    const statusDiv = document.getElementById("statusMsg");
    statusDiv.innerHTML = `<i class="fas ${isError ? 'fa-exclamation-triangle' : 'fa-info-circle'}"></i> ${msg}`;
    statusDiv.style.color = isError ? "#e09d6e" : "#9cc0ae";
    if (window.statusTimeout) clearTimeout(window.statusTimeout);
    window.statusTimeout = setTimeout(() => {
        if (document.getElementById("statusMsg"))
            document.getElementById("statusMsg").innerHTML = '<i class="fas fa-map-marked-alt"></i> Ready. Click on any ward for expansion details.';
    }, 5000);
}

// ---------- Initialize Map (Dark Theme) ----------
function initMap() {
    map = L.map('map').setView([23.3441, 85.3096], 12);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> & <a href="https://carto.com/">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 18,
        minZoom: 10
    }).addTo(map);
    resetToDefault();
}

// Event listeners
document.addEventListener("DOMContentLoaded", () => {
    initMap();
    document.getElementById("geojsonFileInput").addEventListener("change", (e) => {
        if (e.target.files.length) handleGeoJSONUpload(e.target.files[0]);
    });
    document.getElementById("shapefileInput").addEventListener("change", (e) => {
        if (e.target.files.length) handleShapefileUpload(e.target.files[0]);
    });
    document.getElementById("resetDefaultBtn").addEventListener("click", resetToDefault);
});