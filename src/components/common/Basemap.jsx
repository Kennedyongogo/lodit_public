import React, { useRef, useState } from "react";
import { TileLayer } from "react-leaflet";
import { Box, ButtonBase, Tooltip } from "@mui/material";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import TerrainRoundedIcon from "@mui/icons-material/TerrainRounded";
import { BASEMAPS } from "./basemaps";

/** Leaflet tile layer for a LODIT basemap. TomTom falls back to OpenStreetMap on errors. */
export default function BasemapLayer({ base = "map", ...props }) {
  const [failed, setFailed] = useState(false);
  const errors = useRef(0);
  const loaded = useRef(0);
  const key = base === "map" && failed ? "detailed" : base;
  const tile = BASEMAPS[key] || BASEMAPS.map;
  return (
    <TileLayer
      key={key}
      url={tile.url}
      attribution={tile.attribution}
      maxNativeZoom={19}
      eventHandlers={
        key === "map"
          ? {
              tileload: () => {
                loaded.current += 1;
                errors.current = 0;
              },
              tileerror: () => {
                errors.current += 1;
                if (errors.current >= (loaded.current ? 6 : 3)) setFailed(true);
              },
            }
          : undefined
      }
      {...props}
    />
  );
}

/** Floating switch between the standard and the detailed street map. */
export function BasemapSwitch({ value, onChange, sx }) {
  const options = [
    { key: "map", Icon: MapRoundedIcon },
    { key: "detailed", Icon: TerrainRoundedIcon },
  ];
  return (
    <Box
      role="group"
      aria-label="Map style"
      sx={{
        position: "absolute",
        zIndex: 500,
        display: "flex",
        gap: 0.5,
        p: 0.5,
        bgcolor: "rgba(255,255,255,0.95)",
        border: "1px solid rgba(11,31,58,0.12)",
        borderRadius: 999,
        boxShadow: "0 6px 16px rgba(11,31,58,0.14)",
        ...sx,
      }}
    >
      {options.map(({ key, Icon }) => {
        const active = value === key;
        return (
          <Tooltip key={key} title={BASEMAPS[key].hint}>
            <ButtonBase
              aria-label={BASEMAPS[key].label}
              aria-pressed={active}
              onClick={() => onChange(key)}
              sx={{
                gap: 0.5,
                px: { xs: 0.9, sm: 1.25 },
                height: 28,
                borderRadius: 999,
                fontSize: "0.74rem",
                fontWeight: 700,
                color: active ? "#fff" : "#0B1F3A",
                bgcolor: active ? "#0B1F3A" : "transparent",
              }}
            >
              <Icon sx={{ fontSize: 16 }} />
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                {BASEMAPS[key].label}
              </Box>
            </ButtonBase>
          </Tooltip>
        );
      })}
    </Box>
  );
}
