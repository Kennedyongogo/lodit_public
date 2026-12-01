import React, { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Box, Button, ButtonGroup, Typography } from "@mui/material";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import SatelliteAltRoundedIcon from "@mui/icons-material/SatelliteAltRounded";
import { HOME as BRAND_HOME } from "../Home/homeShared";

const HOME = {
  ...BRAND_HOME,
  fontDisplay: '"Inter", system-ui, -apple-system, sans-serif',
  fontBody: '"Inter", system-ui, -apple-system, sans-serif',
};

const FALLBACK_CENTER = [-1.286389, 36.817223]; // Nairobi CBD
const DEFAULT_ZOOM = 14;
const MAP_HEIGHT = 300;

const TILES = {
  osm: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxNativeZoom: 19,
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri",
    maxNativeZoom: 19,
  },
};

function pinIcon(accent = HOME.gold) {
  return L.divIcon({
    className: "lodit-book-pin",
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:${accent};transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 6px 16px rgba(6,20,40,0.35);"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });
}

function MapClickPlace({ onPlace }) {
  useMapEvents({
    click(e) {
      onPlace?.(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ lat, lng, zoom }) {
  const map = useMap();
  const last = useRef("");
  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const key = `${lat.toFixed(5)},${lng.toFixed(5)},${zoom ?? ""}`;
    if (last.current === key) return;
    last.current = key;
    map.setView([lat, lng], zoom ?? Math.max(map.getZoom(), DEFAULT_ZOOM), {
      animate: true,
    });
  }, [lat, lng, zoom, map]);
  return null;
}

function FixSize() {
  const map = useMap();
  useEffect(() => {
    const run = () => {
      try {
        map.invalidateSize({ pan: false });
      } catch {
        /* disposing */
      }
    };
    run();
    const ids = [50, 150, 400, 800].map((ms) => setTimeout(run, ms));
    const onResize = () => run();
    window.addEventListener("resize", onResize);
    return () => {
      ids.forEach(clearTimeout);
      window.removeEventListener("resize", onResize);
    };
  }, [map]);
  return null;
}

export default function LocationPickerMap({
  mapId = "picker",
  title,
  hint,
  latitude,
  longitude,
  viewLatitude,
  viewLongitude,
  onChange,
  accent = HOME.gold,
  showMyLocation = false,
  defaultBase = "osm",
}) {
  const hostRef = useRef(null);
  const autoLocated = useRef(false);
  const [baseKey, setBaseKey] = useState(
    defaultBase === "satellite" ? "satellite" : "osm"
  );

  const parseCoord = (value) => {
    if (value === null || value === undefined || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };

  const lat = parseCoord(latitude);
  const lng = parseCoord(longitude);
  const viewLat = parseCoord(viewLatitude);
  const viewLng = parseCoord(viewLongitude);
  // Empty strings become Number("") === 0 → Null Island in the ocean — ignore those
  const hasPoint = lat != null && lng != null && !(lat === 0 && lng === 0);
  const hasView =
    viewLat != null && viewLng != null && !(viewLat === 0 && viewLng === 0);

  // Always have a camera target so tiles paint immediately (Nairobi default)
  const centerLat = hasPoint ? lat : hasView ? viewLat : FALLBACK_CENTER[0];
  const centerLng = hasPoint ? lng : hasView ? viewLng : FALLBACK_CENTER[1];
  const center = useMemo(
    () => [centerLat, centerLng],
    [centerLat, centerLng]
  );

  const icon = useMemo(() => pinIcon(accent), [accent]);
  const tile = TILES[baseKey] || TILES.osm;

  const place = (la, lo) => {
    onChange?.({
      latitude: Number(Number(la).toFixed(7)),
      longitude: Number(Number(lo).toFixed(7)),
    });
  };

  const goMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => place(pos.coords.latitude, pos.coords.longitude),
      () => {},
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  // Pickup: seed pin from GPS once so the map shows your area by default
  useEffect(() => {
    if (!showMyLocation || autoLocated.current || hasPoint) return;
    autoLocated.current = true;
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => place(pos.coords.latitude, pos.coords.longitude),
      () => {},
      { enableHighAccuracy: true, timeout: 12000 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount for pickup
  }, [showMyLocation, hasPoint]);

  // Keep tiles healthy when scrolled into view
  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        window.dispatchEvent(new Event("resize"));
      },
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const layerBtnSx = (active) => ({
    textTransform: "none",
    fontFamily: HOME.fontBody,
    fontWeight: 700,
    fontSize: "0.78rem",
    px: 1.25,
    py: 0.55,
    color: active ? "#fff" : HOME.navyDeep,
    bgcolor: active ? HOME.navyDeep : "#fff",
    borderColor: HOME.border,
    "&:hover": {
      bgcolor: active ? HOME.navyMid : "rgba(11,31,58,0.04)",
      borderColor: HOME.border,
    },
  });

  return (
    <Box
      ref={hostRef}
      sx={{
        width: "100%",
        borderRadius: 2,
        overflow: "hidden",
        border: `1px solid ${HOME.border}`,
        bgcolor: "#fff",
        boxShadow: HOME.shadowSm,
        transform: "none",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          flexWrap: "wrap",
          px: { xs: 1.5, sm: 2 },
          py: 1.25,
          borderBottom: `1px solid ${HOME.border}`,
          background: "linear-gradient(180deg, #fff 0%, #F7F9FC 100%)",
          position: "relative",
          zIndex: 5,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 700,
              fontSize: "0.95rem",
              color: HOME.navyDeep,
            }}
          >
            {title}
          </Typography>
          <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, fontFamily: HOME.fontBody }}>
            {hint || "Tap the map or drag the pin"}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
          <ButtonGroup size="small" variant="outlined" aria-label={`${mapId} base layer`}>
            <Button
              type="button"
              startIcon={<MapRoundedIcon sx={{ fontSize: 16 }} />}
              onClick={() => setBaseKey("osm")}
              sx={layerBtnSx(baseKey === "osm")}
            >
              Map
            </Button>
            <Button
              type="button"
              startIcon={<SatelliteAltRoundedIcon sx={{ fontSize: 16 }} />}
              onClick={() => setBaseKey("satellite")}
              sx={layerBtnSx(baseKey === "satellite")}
            >
              Satellite
            </Button>
          </ButtonGroup>
          {showMyLocation ? (
            <Button
              type="button"
              size="small"
              startIcon={<MyLocationRoundedIcon />}
              onClick={goMyLocation}
              sx={{
                textTransform: "none",
                fontFamily: HOME.fontBody,
                fontWeight: 700,
                color: HOME.navyDeep,
                border: `1px solid ${HOME.border}`,
                borderRadius: 1.25,
                bgcolor: "#fff",
                "&:hover": { borderColor: accent, bgcolor: "rgba(241,90,34,0.06)" },
              }}
            >
              My location
            </Button>
          ) : null}
        </Box>
      </Box>

      <Box
        className="lodit-leaflet-host"
        sx={{
          width: "100%",
          height: MAP_HEIGHT,
          minHeight: MAP_HEIGHT,
          position: "relative",
          bgcolor: "#cfd8e3",
          "& .leaflet-container": {
            width: "100%",
            height: `${MAP_HEIGHT}px`,
            background: "#cfd8e3",
            fontFamily: HOME.fontBody,
          },
          "& .leaflet-tile-container img, & img.leaflet-tile": {
            maxWidth: "none !important",
            maxHeight: "none !important",
            width: "256px !important",
            height: "256px !important",
          },
          "& .lodit-book-pin": { background: "transparent", border: 0 },
        }}
      >
        <MapContainer
          key={`${mapId}-${baseKey}`}
          center={center}
          zoom={DEFAULT_ZOOM}
          minZoom={2}
          maxZoom={22}
          scrollWheelZoom
          style={{ width: "100%", height: MAP_HEIGHT }}
        >
          <TileLayer
            attribution={tile.attribution}
            url={tile.url}
            maxZoom={22}
            maxNativeZoom={tile.maxNativeZoom}
          />
          <FixSize />
          <Recenter lat={centerLat} lng={centerLng} zoom={DEFAULT_ZOOM} />
          <MapClickPlace onPlace={place} />
          {hasPoint ? (
            <Marker
              position={[lat, lng]}
              icon={icon}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const p = e.target.getLatLng();
                  place(p.lat, p.lng);
                },
              }}
            />
          ) : null}
        </MapContainer>
      </Box>

      <Box
        sx={{
          px: { xs: 1.5, sm: 2 },
          py: 1,
          borderTop: `1px solid ${HOME.border}`,
          display: "flex",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, fontFamily: HOME.fontBody }}>
          Lat:{" "}
          <Box component="span" sx={{ color: HOME.navyDeep, fontWeight: 700 }}>
            {hasPoint ? lat.toFixed(7) : "tap map to set"}
          </Box>
        </Typography>
        <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted, fontFamily: HOME.fontBody }}>
          Lng:{" "}
          <Box component="span" sx={{ color: HOME.navyDeep, fontWeight: 700 }}>
            {hasPoint ? lng.toFixed(7) : "tap map to set"}
          </Box>
        </Typography>
        <Typography sx={{ fontSize: "0.78rem", color: HOME.inkSoft, fontFamily: HOME.fontBody }}>
          {baseKey === "satellite" ? "Satellite" : "Street map"}
        </Typography>
      </Box>
    </Box>
  );
}
