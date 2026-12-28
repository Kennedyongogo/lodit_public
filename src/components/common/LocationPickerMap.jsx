import React, { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, useMap, useMapEvents } from "react-leaflet";
import BasemapLayer from "./Basemap";
import { BASEMAPS } from "./basemaps";
import TerrainRoundedIcon from "@mui/icons-material/TerrainRounded";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Box,
  Button,
  ButtonGroup,
  CircularProgress,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import SatelliteAltRoundedIcon from "@mui/icons-material/SatelliteAltRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import { HOME as BRAND_HOME } from "../Home/homeShared";
import { sessionAuthHeaders } from "../../auth/sessionAuth";

const HOME = {
  ...BRAND_HOME,
  fontDisplay: '"Inter", system-ui, -apple-system, sans-serif',
  fontBody: '"Inter", system-ui, -apple-system, sans-serif',
};

const FALLBACK_CENTER = [-1.286389, 36.817223]; // Nairobi CBD
const DEFAULT_ZOOM = 14;
const SEARCH_ZOOM = 16;
const MAP_HEIGHT = 300;

const BASE_OPTIONS = [
  { key: "map", Icon: MapRoundedIcon },
  { key: "detailed", Icon: TerrainRoundedIcon },
  { key: "satellite", Icon: SatelliteAltRoundedIcon },
];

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

function Recenter({ lat, lng, zoom, flyNonce }) {
  const map = useMap();
  const last = useRef("");
  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const key = `${lat.toFixed(5)},${lng.toFixed(5)},${zoom ?? ""},${flyNonce}`;
    if (last.current === key) return;
    last.current = key;
    if (flyNonce > 0) {
      map.flyTo([lat, lng], zoom ?? SEARCH_ZOOM, { duration: 0.85 });
    } else {
      map.setView([lat, lng], zoom ?? Math.max(map.getZoom(), DEFAULT_ZOOM), {
        animate: true,
      });
    }
  }, [lat, lng, zoom, flyNonce, map]);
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

async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(
      `/api/map/reverse?lat=${Number(lat).toFixed(5)}&lng=${Number(lng).toFixed(5)}`,
      { headers: sessionAuthHeaders({ json: false }) }
    );
    if (res.ok) {
      const body = await res.json().catch(() => null);
      if (body?.data?.label) return body.data.label;
    }
  } catch {
    /* fall back to OpenStreetMap */
  }
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data) return null;
    const a = data.address || {};
    const primary =
      data.name ||
      a.road ||
      a.neighbourhood ||
      a.suburb ||
      a.city_district ||
      a.town ||
      a.city;
    const secondary = [a.suburb, a.city_district, a.city || a.town || a.county]
      .filter((v, i, arr) => v && v !== primary && arr.indexOf(v) === i)
      .slice(0, 2)
      .join(", ");
    if (primary) return secondary ? `${primary}, ${secondary}` : primary;
    if (data.display_name) {
      return String(data.display_name).split(",").slice(0, 3).join(",").trim();
    }
    return null;
  } catch {
    return null;
  }
}

export default function LocationPickerMap({
  mapId = "picker",
  title,
  hint,
  searchPlaceholder = "Search a place (e.g. Westlands, Kilimani, CBD)…",
  address = "",
  latitude,
  longitude,
  viewLatitude,
  viewLongitude,
  onChange,
  accent = HOME.gold,
  showMyLocation = false,
  defaultBase = "map",
}) {
  const hostRef = useRef(null);
  const autoLocated = useRef(false);
  const skipNextSearchRef = useRef(false);
  const centerRef = useRef(FALLBACK_CENTER);
  const [baseKey, setBaseKey] = useState(
    BASEMAPS[defaultBase] ? defaultBase : "map"
  );
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [flyNonce, setFlyNonce] = useState(0);
  const [targetZoom, setTargetZoom] = useState(DEFAULT_ZOOM);
  const [showCoordsEditor, setShowCoordsEditor] = useState(false);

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
  centerRef.current = [centerLat, centerLng];

  const icon = useMemo(() => pinIcon(accent), [accent]);

  const place = (la, lo, extra = {}) => {
    onChange?.({
      latitude: Number(Number(la).toFixed(7)),
      longitude: Number(Number(lo).toFixed(7)),
      ...extra,
    });
  };

  const placeAndResolve = async (la, lo, { fly = false } = {}) => {
    if (fly) {
      setTargetZoom(SEARCH_ZOOM);
      setFlyNonce((n) => n + 1);
    }
    place(la, lo);
    setResolvingAddress(true);
    const resolved = await reverseGeocode(la, lo);
    setResolvingAddress(false);
    if (resolved) {
      skipNextSearchRef.current = true;
      place(la, lo, { address: resolved });
    }
  };

  const goMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void placeAndResolve(pos.coords.latitude, pos.coords.longitude, { fly: true });
      },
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
      (pos) => {
        void placeAndResolve(pos.coords.latitude, pos.coords.longitude);
      },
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

  // Debounced place search (Uber-style): tries /api/map/search, falls back to Photon/Nominatim
  const searchedRef = useRef("");
  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      searchedRef.current = String(address || "").trim();
      return undefined;
    }
    const trimmed = String(address || "").trim();
    if (trimmed.length >= 2 && (!dropdownOpen || searchedRef.current === trimmed)) return undefined;
    searchedRef.current = "";
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);

      const parsePhoton = (json) =>
        (json?.features || [])
          .map((f, idx) => {
            const coords = f?.geometry?.coordinates;
            if (!Array.isArray(coords) || coords.length < 2) return null;
            const lngVal = Number(coords[0]);
            const latVal = Number(coords[1]);
            if (!Number.isFinite(latVal) || !Number.isFinite(lngVal)) return null;
            const p = f.properties || {};
            const primary =
              p.name || p.street || p.district || p.city || trimmed;
            const secondary = [p.district, p.city, p.county, p.state, p.country]
              .filter((v, i, arr) => v && v !== primary && arr.indexOf(v) === i)
              .slice(0, 3)
              .join(", ");
            return {
              id: String(p.osm_id || `${latVal},${lngVal},${idx}`),
              primary,
              secondary,
              label: secondary ? `${primary}, ${secondary}` : primary,
              latitude: Number(latVal.toFixed(7)),
              longitude: Number(lngVal.toFixed(7)),
            };
          })
          .filter(Boolean);

      try {
        let items = [];

        // 1) Try backend proxy first
        try {
          const res = await fetch(
            `/api/map/search?q=${encodeURIComponent(trimmed)}`,
            {
              signal: controller.signal,
              headers: sessionAuthHeaders({ json: false }),
            }
          );
          if (res.ok) {
            const data = await res.json().catch(() => ({}));
            if (data.success && Array.isArray(data.data)) {
              items = data.data;
            }
          }
        } catch (err) {
          if (err?.name === "AbortError") throw err;
        }

        // 2) Fallback to Photon (fast OSM autocomplete, Nairobi-biased, CORS-friendly)
        if (!items.length) {
          const [biasLat, biasLng] = centerRef.current;
          const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
            trimmed
          )}&limit=6&lat=${biasLat}&lon=${biasLng}&lang=en`;
          const pRes = await fetch(photonUrl, {
            signal: controller.signal,
            headers: { Accept: "application/json" },
          });
          if (pRes.ok) {
            const pJson = await pRes.json().catch(() => ({}));
            items = parsePhoton(pJson);
          }
        }

        // 3) Final fallback to Nominatim directly
        if (!items.length) {
          const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
            trimmed
          )}&format=json&addressdetails=1&limit=6&countrycodes=ke`;
          const nRes = await fetch(nomUrl, {
            signal: controller.signal,
            headers: { Accept: "application/json" },
          });
          if (nRes.ok) {
            const rows = await nRes.json().catch(() => []);
            if (Array.isArray(rows)) {
              items = rows
                .map((r) => {
                  const la = Number(r.lat);
                  const lo = Number(r.lon);
                  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
                  const parts = String(r.display_name || "")
                    .split(",")
                    .map((s) => s.trim());
                  const primary = parts[0] || r.name || trimmed;
                  const secondary = parts.slice(1, 4).join(", ");
                  return {
                    id: String(r.place_id || `${la},${lo}`),
                    primary,
                    secondary,
                    label: r.display_name || primary,
                    latitude: Number(la.toFixed(7)),
                    longitude: Number(lo.toFixed(7)),
                  };
                })
                .filter(Boolean);
            }
          }
        }

        searchedRef.current = trimmed;
        setResults(items);
      } catch (err) {
        if (err?.name !== "AbortError") setResults([]);
      } finally {
        setSearching(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [address, dropdownOpen]);

  const pickSearchResult = (item) => {
    if (!item) return;
    skipNextSearchRef.current = true;
    setDropdownOpen(false);
    setResults([]);
    setTargetZoom(Number(item.zoom) || SEARCH_ZOOM);
    setFlyNonce((n) => n + 1);
    place(item.latitude, item.longitude, {
      address: item.secondary ? `${item.primary}, ${item.secondary}` : item.label,
    });
  };

  const layerBtnSx = (active) => ({
    textTransform: "none",
    fontFamily: HOME.fontBody,
    fontWeight: 700,
    fontSize: "0.78rem",
    px: { xs: 0.9, sm: 1.25 },
    py: 0.55,
    minWidth: 0,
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
        overflow: "visible",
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
          borderTopLeftRadius: 8,
          borderTopRightRadius: 8,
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
            {hint || "Search a place, tap the map, or drag the pin"}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
          <ButtonGroup size="small" variant="outlined" aria-label={`${mapId} base layer`}>
            {BASE_OPTIONS.map(({ key, Icon }) => (
              <Button
                key={key}
                type="button"
                title={BASEMAPS[key].hint}
                startIcon={<Icon sx={{ fontSize: 16 }} />}
                onClick={() => setBaseKey(key)}
                sx={layerBtnSx(baseKey === key)}
              >
                {BASEMAPS[key].label}
              </Button>
            ))}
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

      {/* Single Uber-style address + search bar (zIndex > Leaflet's 1000 controls) */}
      <Box
        sx={{
          position: "relative",
          px: { xs: 1.5, sm: 2 },
          py: 1.25,
          bgcolor: "#fff",
          borderBottom: `1px solid ${HOME.border}`,
          zIndex: 1200,
        }}
      >
        <TextField
          size="small"
          fullWidth
          value={address}
          placeholder={searchPlaceholder}
          onChange={(e) => {
            onChange?.({ address: e.target.value });
            setDropdownOpen(true);
          }}
          onFocus={() => {
            if (String(address || "").trim().length >= 2) setDropdownOpen(true);
          }}
          onBlur={() => {
            setTimeout(() => setDropdownOpen(false), 160);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results.length) {
              e.preventDefault();
              pickSearchResult(results[0]);
            }
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                {searching || resolvingAddress ? (
                  <CircularProgress size={16} sx={{ color: accent }} />
                ) : (
                  <SearchRoundedIcon sx={{ fontSize: 19, color: accent }} />
                )}
              </InputAdornment>
            ),
            endAdornment: address ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  aria-label="Clear location"
                  onClick={() => {
                    skipNextSearchRef.current = true;
                    onChange?.({ address: "" });
                    setResults([]);
                    setDropdownOpen(false);
                  }}
                >
                  <CloseRoundedIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </InputAdornment>
            ) : null,
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              bgcolor: "#F7F9FC",
              borderRadius: 1.5,
              fontFamily: HOME.fontBody,
              fontSize: "0.92rem",
              "& fieldset": { borderColor: "rgba(11,31,58,0.14)" },
              "&:hover fieldset": { borderColor: accent },
              "&.Mui-focused fieldset": { borderColor: accent, borderWidth: 1.5 },
            },
          }}
        />

        {dropdownOpen &&
        (searching || results.length > 0 || String(address || "").trim().length >= 2) ? (
          <Box
            sx={{
              position: "absolute",
              left: { xs: 12, sm: 16 },
              right: { xs: 12, sm: 16 },
              top: "calc(100% - 4px)",
              zIndex: 1300,
              bgcolor: "#fff",
              border: `1px solid ${HOME.border}`,
              borderRadius: 1.5,
              boxShadow: HOME.shadowMd,
              maxHeight: 240,
              overflowY: "auto",
            }}
          >
            {searching && !results.length ? (
              <Box sx={{ px: 1.5, py: 1.25, fontSize: "0.85rem", color: HOME.inkMuted }}>
                Searching places…
              </Box>
            ) : !results.length ? (
              <Box sx={{ px: 1.5, py: 1.25, fontSize: "0.85rem", color: HOME.inkMuted }}>
                No places found for “{String(address || "").trim()}” — you can still tap the map
              </Box>
            ) : (
              results.map((item) => (
                <Box
                  key={item.id}
                  component="button"
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickSearchResult(item)}
                  sx={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 1.25,
                    width: "100%",
                    textAlign: "left",
                    appearance: "none",
                    border: 0,
                    borderBottom: `1px solid ${HOME.border}`,
                    bgcolor: "transparent",
                    px: 1.5,
                    py: 1.1,
                    cursor: "pointer",
                    fontFamily: HOME.fontBody,
                    "&:hover": { bgcolor: "rgba(241,90,34,0.06)" },
                    "&:last-child": { borderBottom: 0 },
                  }}
                >
                  <PlaceRoundedIcon
                    sx={{ fontSize: 18, color: accent, mt: 0.2, flexShrink: 0 }}
                  />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      sx={{
                        fontSize: "0.88rem",
                        fontWeight: 700,
                        color: HOME.navyDeep,
                        lineHeight: 1.25,
                      }}
                    >
                      {item.primary}
                    </Typography>
                    {item.secondary ? (
                      <Typography
                        sx={{
                          fontSize: "0.75rem",
                          color: HOME.inkMuted,
                          lineHeight: 1.3,
                          mt: 0.15,
                        }}
                      >
                        {item.secondary}
                      </Typography>
                    ) : null}
                  </Box>
                </Box>
              ))
            )}
          </Box>
        ) : null}
      </Box>

      <Box
        className="lodit-leaflet-host"
        sx={{
          width: "100%",
          height: MAP_HEIGHT,
          minHeight: MAP_HEIGHT,
          position: "relative",
          overflow: "hidden",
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
          zoom={targetZoom}
          minZoom={2}
          maxZoom={22}
          scrollWheelZoom
          style={{ width: "100%", height: MAP_HEIGHT }}
        >
          <BasemapLayer base={baseKey} maxZoom={22} />
          <FixSize />
          <Recenter
            lat={centerLat}
            lng={centerLng}
            zoom={targetZoom}
            flyNonce={flyNonce}
          />
          <MapClickPlace onPlace={(la, lo) => void placeAndResolve(la, lo)} />
          {hasPoint ? (
            <Marker
              position={[lat, lng]}
              icon={icon}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const p = e.target.getLatLng();
                  void placeAndResolve(p.lat, p.lng);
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
          borderBottomLeftRadius: 8,
          borderBottomRightRadius: 8,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          flexWrap: "wrap",
        }}
      >
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
          <Typography sx={{ fontSize: "0.76rem", color: HOME.inkMuted, fontFamily: HOME.fontBody }}>
            Pin:{" "}
            <Box component="span" sx={{ color: HOME.navyDeep, fontWeight: 700 }}>
              {hasPoint ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : "tap map to set"}
            </Box>
          </Typography>
          <Typography sx={{ fontSize: "0.76rem", color: HOME.inkSoft, fontFamily: HOME.fontBody }}>
            {baseKey === "satellite"
              ? "Satellite"
              : baseKey === "detailed"
                ? "Detailed map (OpenStreetMap)"
                : "Street map"}
          </Typography>
        </Box>
        <Button
          type="button"
          size="small"
          onClick={() => setShowCoordsEditor((v) => !v)}
          sx={{
            textTransform: "none",
            fontFamily: HOME.fontBody,
            fontSize: "0.74rem",
            fontWeight: 600,
            color: HOME.inkMuted,
            minWidth: 0,
            px: 1,
            py: 0.25,
          }}
        >
          {showCoordsEditor ? "Hide coordinates" : "Edit coordinates"}
        </Button>
      </Box>

      {showCoordsEditor ? (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.25}
          sx={{
            px: { xs: 1.5, sm: 2 },
            pb: 1.5,
            pt: 0.5,
            bgcolor: "#F7F9FC",
            borderBottomLeftRadius: 8,
            borderBottomRightRadius: 8,
          }}
        >
          <TextField
            size="small"
            label="Latitude"
            value={latitude ?? ""}
            onChange={(e) => onChange?.({ latitude: e.target.value })}
            sx={{ flex: 1, bgcolor: "#fff" }}
          />
          <TextField
            size="small"
            label="Longitude"
            value={longitude ?? ""}
            onChange={(e) => onChange?.({ longitude: e.target.value })}
            sx={{ flex: 1, bgcolor: "#fff" }}
          />
        </Stack>
      ) : null}
    </Box>
  );
}
