import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Autocomplete,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import InsertDriveFileRoundedIcon from "@mui/icons-material/InsertDriveFileRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";
import BadgeRoundedIcon from "@mui/icons-material/BadgeRounded";
import BusinessCenterRoundedIcon from "@mui/icons-material/BusinessCenterRounded";
import DirectionsCarFilledRoundedIcon from "@mui/icons-material/DirectionsCarFilledRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import AccountBalanceRoundedIcon from "@mui/icons-material/AccountBalanceRounded";
import ImageRoundedIcon from "@mui/icons-material/ImageRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import AccountCircleRoundedIcon from "@mui/icons-material/AccountCircleRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CancelRoundedIcon from "@mui/icons-material/CancelRounded";
import HourglassTopRoundedIcon from "@mui/icons-material/HourglassTopRounded";
import RadioButtonUncheckedRoundedIcon from "@mui/icons-material/RadioButtonUncheckedRounded";
import Swal from "sweetalert2";
import { HOME } from "../components/Home/homeShared";
import useLiveLocation from "../hooks/useLiveLocation";
import {
  sessionAuthHeaders,
  getUser,
  hasSession,
  updateStoredUser,
} from "../auth/sessionAuth";
import { detectVehicleColorFromImage } from "../lib/detectVehicleColor";

const DOCUMENT_TYPES = [
  { value: "logbook", label: "Logbook" },
  { value: "insurance", label: "Insurance" },
  { value: "inspection", label: "Inspection" },
  { value: "road_license", label: "Road license" },
  { value: "other", label: "Other" },
];

function isPdfUrl(url = "") {
  return /\.pdf($|\?)/i.test(String(url));
}

function documentTypeLabel(type) {
  return DOCUMENT_TYPES.find((t) => t.value === type)?.label || type || "Document";
}

const CATALOG_OTHER = "__other__";

/** Session cache so setup paints from last bootstrap while network revalidates. */
function setupBootstrapCacheKey() {
  const u = getUser();
  return u?.id ? `lodit-setup-bootstrap:v1:${u.id}` : null;
}

function readSetupBootstrapCache() {
  const key = setupBootstrapCacheKey();
  if (!key) return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    /* Short TTL — admin verification must not stay stuck as "pending" for minutes. */
    if (!parsed?.data || Date.now() - (parsed.savedAt || 0) > 45 * 1000) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSetupBootstrapCache(payload) {
  const key = setupBootstrapCacheKey();
  if (!key || !payload?.success) return;
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({ savedAt: Date.now(), data: payload })
    );
  } catch {
    /* quota / private mode */
  }
}

function clearSetupBootstrapCache() {
  const key = setupBootstrapCacheKey();
  if (!key) return;
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** In-memory catalog trees by vehicle type code (session-lifetime). */
const catalogTreeMemory = new Map();
const catalogTreeInflight = new Map();

async function fetchCatalogTree(typeCode, headers) {
  const code = String(typeCode || "").trim();
  if (!code) return { type: null, makes: [] };
  if (catalogTreeMemory.has(code)) return catalogTreeMemory.get(code);
  if (catalogTreeInflight.has(code)) return catalogTreeInflight.get(code);

  const pending = (async () => {
    const params = new URLSearchParams({ type: code });
    const res = await fetch(`/api/vehicles/catalog/tree?${params}`, { headers });
    const data = await res.json().catch(() => ({}));
    const tree =
      res.ok && data.success
        ? data.data || { type: code, makes: [] }
        : { type: code, makes: [] };
    catalogTreeMemory.set(code, tree);
    return tree;
  })().finally(() => {
    catalogTreeInflight.delete(code);
  });

  catalogTreeInflight.set(code, pending);
  return pending;
}

function yearsFromSpecs(specs = []) {
  const yearSet = new Set();
  for (const s of specs) {
    const from = Number(s.year_from);
    const to = Number(s.year_to);
    if (!Number.isFinite(from) || !Number.isFinite(to)) continue;
    for (let y = from; y <= to; y += 1) yearSet.add(y);
  }
  return Array.from(yearSet).sort((a, b) => b - a);
}

const fieldSx = {
  width: "100%",
  minWidth: 0,
  overflow: "visible",
  fontFamily: HOME.fontBody,
  /* Keep shrunk labels from being cropped by the FormControl box */
  "& .MuiFormControl-root, &.MuiFormControl-root": {
    overflow: "visible",
  },
  "& .MuiInputLabel-root": {
    fontFamily: HOME.fontBody,
    fontWeight: 600,
    fontSize: "0.78rem",
    color: HOME.inkSoft,
    maxWidth: "calc(100% - 28px)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  "& .MuiInputLabel-root.MuiInputLabel-shrink": {
    maxWidth: "calc(133% - 24px)",
    overflow: "visible",
    textOverflow: "clip",
    whiteSpace: "nowrap",
    zIndex: 1,
  },
  "& .MuiInputLabel-root.Mui-focused": {
    color: HOME.navyMid,
    fontWeight: 700,
  },
  "& .MuiOutlinedInput-root": {
    fontFamily: HOME.fontBody,
    fontWeight: 600,
    fontSize: "0.88rem",
    color: HOME.navyDeep,
    bgcolor: "#fff",
    borderRadius: 1.75,
    minHeight: 44,
    overflow: "visible",
    transition: "box-shadow 0.16s ease, background-color 0.16s ease",
    boxShadow: "inset 0 0 0 1px transparent, 0 1px 2px rgba(11,31,58,0.04)",
    "& fieldset": {
      borderColor: "rgba(11,31,58,0.12)",
      borderWidth: "1px",
    },
    "&:hover": {
      bgcolor: "#fff",
      "& fieldset": { borderColor: "rgba(11,31,58,0.26)" },
    },
    "&.Mui-focused": {
      bgcolor: "#fff",
      boxShadow: "0 0 0 3px rgba(241,90,34,0.16)",
      "& fieldset": {
        borderColor: HOME.gold,
        borderWidth: "1.5px",
      },
    },
    "& input, & .MuiSelect-select": {
      py: 1,
      px: 1.35,
    },
    "& input::placeholder": {
      color: HOME.inkSoft,
      opacity: 0.85,
    },
  },
  "& .MuiOutlinedInput-notchedOutline legend": {
    maxWidth: "100%",
  },
  "& .MuiFormHelperText-root": {
    display: "none",
  },
};

/** Labels always float (shrunk) — never sit inside the empty field. */
const fieldLabelProps = { shrink: true };

function SetupField({ InputLabelProps, sx, size, ...props }) {
  return (
    <TextField
      {...props}
      size={size || "small"}
      InputLabelProps={{ ...fieldLabelProps, ...InputLabelProps }}
      sx={sx ? [fieldSx, ...(Array.isArray(sx) ? sx : [sx])] : fieldSx}
    />
  );
}

const catalogSelectMenuSx = {
  borderRadius: { xs: 2, sm: 2.5 },
  border: "1px solid rgba(11,31,58,0.08)",
  boxShadow: "0 18px 40px rgba(6,20,40,0.16)",
  mt: 0.5,
  overflow: "hidden",
  width: "100%",
  /* Keep menu inside the small-screen viewport above the keyboard */
  maxWidth: "min(100vw - 24px, 480px)",
  "& .MuiAutocomplete-listbox": {
    py: 0.5,
    maxHeight: { xs: "min(42dvh, 260px)", sm: "min(48vh, 320px)" },
    overscrollBehavior: "contain",
    WebkitOverflowScrolling: "touch",
    "& .MuiAutocomplete-option": {
      py: { xs: 1.15, sm: 1.05 },
      px: { xs: 1.25, sm: 1.5 },
      mx: { xs: 0.5, sm: 0.75 },
      my: 0.15,
      borderRadius: 1.75,
      minHeight: { xs: 52, sm: 48 },
      alignItems: "flex-start",
      "&.Mui-focused": {
        bgcolor: "rgba(241,90,34,0.08)",
      },
      '&[aria-selected="true"]': {
        bgcolor: "rgba(11,31,58,0.08)",
        "&.Mui-focused": {
          bgcolor: "rgba(241,90,34,0.12)",
        },
      },
    },
  },
};

function CatalogOption({ primary, secondary, badge }) {
  return (
    <Stack
      direction="row"
      spacing={1}
      alignItems="flex-start"
      justifyContent="space-between"
      sx={{ width: "100%", minWidth: 0 }}
    >
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography
          sx={{
            fontWeight: 800,
            fontSize: { xs: "0.88rem", sm: "0.9rem" },
            color: HOME.navyDeep,
            lineHeight: 1.25,
            wordBreak: "break-word",
          }}
        >
          {primary}
        </Typography>
        {secondary ? (
          <Typography
            sx={{
              mt: 0.2,
              fontSize: { xs: "0.7rem", sm: "0.74rem" },
              color: HOME.inkMuted,
              lineHeight: 1.35,
              wordBreak: "break-word",
            }}
          >
            {secondary}
          </Typography>
        ) : null}
      </Box>
      {badge ? (
        <Box
          component="span"
          sx={{
            flexShrink: 0,
            mt: 0.15,
            px: 0.75,
            py: 0.2,
            borderRadius: 999,
            fontSize: "0.62rem",
            fontWeight: 800,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            bgcolor: "rgba(11,31,58,0.06)",
            color: HOME.inkSoft,
            border: "1px solid rgba(11,31,58,0.08)",
            maxWidth: { xs: 88, sm: 120 },
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {badge}
        </Box>
      ) : null}
    </Stack>
  );
}

/** Searchable catalog dropdown matching SetupField styling. */
function CatalogSelect({
  label,
  value,
  options,
  onChange,
  getOptionLabel,
  isOptionEqualToValue,
  renderOptionContent,
  loading = false,
  disabled = false,
  placeholder = "Search…",
  helperText,
  required = false,
}) {
  return (
    <Autocomplete
      fullWidth
      size="small"
      value={value}
      options={options}
      loading={loading}
      disabled={disabled}
      autoHighlight
      clearOnEscape
      openOnFocus
      blurOnSelect
      selectOnFocus={false}
      handleHomeEndKeys
      getOptionLabel={getOptionLabel}
      isOptionEqualToValue={isOptionEqualToValue}
      onChange={(_e, next) => onChange(next)}
      noOptionsText="No matches in catalog"
      loadingText="Almost ready…"
      sx={{ width: "100%", minWidth: 0 }}
      slotProps={{
        paper: { sx: catalogSelectMenuSx },
        popper: {
          placement: "bottom-start",
          modifiers: [
            { name: "flip", enabled: true, options: { padding: 8 } },
            {
              name: "preventOverflow",
              enabled: true,
              options: { padding: 12, boundary: "viewport" },
            },
            {
              name: "offset",
              options: { offset: [0, 4] },
            },
          ],
          sx: {
            zIndex: 1400,
            width: "100%",
            maxWidth: "min(100vw - 24px, 480px)",
          },
        },
      }}
      ListboxProps={{
        sx: {
          scrollbarWidth: "thin",
          maxHeight: { xs: "min(42dvh, 260px)", sm: "min(48vh, 320px)" },
        },
      }}
      renderOption={(props, option) => {
        const { key, ...rest } = props;
        return (
          <Box component="li" key={key} {...rest}>
            {renderOptionContent(option)}
          </Box>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          fullWidth
          size="small"
          label={label}
          required={required}
          placeholder={disabled ? undefined : placeholder}
          helperText={helperText || undefined}
          InputLabelProps={{ ...fieldLabelProps, ...params.InputLabelProps }}
          inputProps={{
            ...params.inputProps,
            // Helps iOS/Android show a useful keyboard and avoid zoom jank
            enterKeyHint: "search",
            autoComplete: "off",
          }}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {loading ? (
                  <Box
                    aria-hidden
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.45,
                      mr: 0.75,
                      "@keyframes loditDotBlink": {
                        "0%, 80%, 100%": { opacity: 0.22, transform: "scale(0.85)" },
                        "40%": { opacity: 1, transform: "scale(1)" },
                      },
                      "& > span": {
                        width: 5,
                        height: 5,
                        borderRadius: "50%",
                        bgcolor: HOME.gold,
                        animation: "loditDotBlink 1.15s ease-in-out infinite",
                      },
                      "& > span:nth-of-type(2)": { animationDelay: "0.18s" },
                      "& > span:nth-of-type(3)": { animationDelay: "0.36s" },
                    }}
                  >
                    <Box component="span" />
                    <Box component="span" />
                    <Box component="span" />
                  </Box>
                ) : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
          FormHelperTextProps={
            helperText
              ? {
                  sx: {
                    mx: 0.25,
                    mt: 0.25,
                    mb: 0,
                    fontSize: "0.68rem",
                    lineHeight: 1.25,
                    color: HOME.inkSoft,
                  },
                }
              : undefined
          }
          sx={{
            ...fieldSx,
            width: "100%",
            minWidth: 0,
            position: "relative",
            "@keyframes loditFieldPulse": {
              "0%, 100%": { opacity: 1 },
              "50%": { opacity: 0.55 },
            },
            "& .MuiOutlinedInput-root": {
              ...fieldSx["& .MuiOutlinedInput-root"],
              minHeight: 44,
              ...(loading
                ? {
                    animation: "loditFieldPulse 1.4s ease-in-out infinite",
                    "& fieldset": {
                      borderColor: `${HOME.gold}99`,
                    },
                    "&.Mui-focused fieldset": {
                      borderColor: HOME.gold,
                    },
                  }
                : null),
              "& input, & .MuiSelect-select, & .MuiAutocomplete-input": {
                py: 1,
                px: 1.25,
              },
            },
            /* Keep helper text from adding a permanent row of height */
            "& .MuiFormHelperText-root": {
              display: "none",
            },
          }}
        />
      )}
    />
  );
}

/* Edge-to-edge on phones; keep side pad from md up (large layout unchanged). */
const formSidePad = { xs: 0, sm: 0, md: 1.25 };

const formGridSx = {
  width: "100%",
  maxWidth: "100%",
  boxSizing: "border-box",
  px: formSidePad,
  pt: { xs: 1.25, sm: 1.35, md: 2 },
  pb: { xs: 1.25, md: 1 },
  overflow: "visible",
  display: "grid",
  /* Small: one full-width field per row. Large: unchanged 2-col. */
  gridTemplateColumns: {
    xs: "1fr",
    sm: "1fr",
    md: "repeat(2, minmax(0, 1fr))",
  },
  columnGap: { xs: 0, sm: 0, md: 1.5 },
  /* Fixed minimum gap + even vertical distribution when card has spare height */
  rowGap: { xs: 1.35, sm: 1.4, md: 1.5 },
  alignContent: { xs: "start", md: "space-evenly" },
  alignSelf: "stretch",
  height: { xs: "auto", md: "100%" },
  maxHeight: { xs: "none", md: "100%" },
};

const formGrid3Sx = {
  ...formGridSx,
  gridTemplateColumns: {
    xs: "1fr",
    sm: "1fr",
    md: "repeat(3, minmax(0, 1fr))",
  },
};

/** Vehicle grid — same sizing/distribution as create & edit cost forms. */
const vehicleFormGridSx = {
  ...formGrid3Sx,
  pt: { xs: 1.25, sm: 1.35, md: 1.75 },
  pb: { xs: 1.25, md: 1 },
  px: formSidePad,
  rowGap: { xs: 1.35, sm: 1.4, md: 1.4 },
  columnGap: { xs: 0, sm: 0, md: 1.35 },
};

/** Common Kenya fleet exterior colors for quick pick on the photo step. */
const VEHICLE_COLORS = [
  { name: "White", hex: "#F5F5F5", border: "rgba(11,31,58,0.18)" },
  { name: "Silver", hex: "#C0C0C0", border: "rgba(11,31,58,0.16)" },
  { name: "Grey", hex: "#6B7280", border: "transparent" },
  { name: "Black", hex: "#1A1A1A", border: "transparent" },
  { name: "Blue", hex: "#1D4ED8", border: "transparent" },
  { name: "Red", hex: "#B91C1C", border: "transparent" },
  { name: "Green", hex: "#15803D", border: "transparent" },
  { name: "Yellow", hex: "#EAB308", border: "rgba(11,31,58,0.12)" },
  { name: "Orange", hex: "#EA580C", border: "transparent" },
  { name: "Brown", hex: "#7C4A2D", border: "transparent" },
  { name: "Maroon", hex: "#7F1D1D", border: "transparent" },
  { name: "Cream", hex: "#F5E6C8", border: "rgba(11,31,58,0.16)" },
];

const TOTAL_STEPS = 8;

const STEP_META = [
  { n: 1, label: "Photo", Icon: AccountCircleRoundedIcon },
  { n: 2, label: "License", Icon: BadgeRoundedIcon },
  { n: 3, label: "Business", Icon: BusinessCenterRoundedIcon },
  { n: 4, label: "Vehicle", Icon: DirectionsCarFilledRoundedIcon },
  { n: 5, label: "Costs", Icon: PaymentsRoundedIcon },
  { n: 6, label: "Colour", Icon: ImageRoundedIcon },
  { n: 7, label: "Docs", Icon: DescriptionRoundedIcon },
  { n: 8, label: "Payout", Icon: AccountBalanceRoundedIcon },
];

const HELP_UI = {
  en: {
    stepOf: (step, total) => `Step ${step} of ${total}`,
    required: "Required",
    optional: "Optional",
    gotIt: "Got it",
    english: "EN",
    kiswahili: "SW",
  },
  sw: {
    stepOf: (step, total) => `Hatua ${step} kati ya ${total}`,
    required: "Inahitajika",
    optional: "Si lazima",
    gotIt: "Nimeelewa",
    english: "EN",
    kiswahili: "SW",
  },
};

const STEP_HELP = {
  1: {
    en: {
      title: "Profile photo",
      required: [
        { label: "Profile photo", detail: "JPG, PNG or WEBP — needed to continue" },
      ],
      optional: [],
    },
    sw: {
      title: "Picha ya wasifu",
      required: [
        { label: "Picha ya wasifu", detail: "JPG, PNG au WEBP — inahitajika kuendelea" },
      ],
      optional: [],
    },
  },
  2: {
    en: {
      title: "License & identity",
      required: [
        { label: "License number", detail: "Exactly as on your driving license" },
      ],
      optional: [
        { label: "License class", detail: "e.g. B, C, CE" },
        { label: "License expiry", detail: "Date on your license card" },
        { label: "National ID", detail: "National ID or passport number" },
        { label: "Years experience", detail: "Years of commercial driving" },
        { label: "WhatsApp phone", detail: "Number for WhatsApp contact" },
        { label: "KRA PIN", detail: "Your personal KRA PIN" },
      ],
    },
    sw: {
      title: "Leseni na utambulisho",
      required: [
        { label: "Nambari ya leseni", detail: "Kama ilivyo kwenye leseni yako" },
      ],
      optional: [
        { label: "Aina ya leseni", detail: "mf. B, C, CE" },
        { label: "Mwisho wa leseni", detail: "Tarehe kwenye kadi ya leseni" },
        { label: "Kitambulisho cha taifa", detail: "Nambari ya ID au pasipoti" },
        { label: "Miaka ya uzoefu", detail: "Miaka ya kuendesha kibiashara" },
        { label: "Simu ya WhatsApp", detail: "Nambari ya kuwasiliana WhatsApp" },
        { label: "KRA PIN", detail: "PIN yako binafsi ya KRA" },
      ],
    },
  },
  3: {
    en: {
      title: "Contacts & business",
      required: [],
      optional: [
        { label: "Emergency contact name", detail: "Person to call in an emergency" },
        { label: "Emergency contact phone", detail: "Their phone number" },
        { label: "Transporter legal name", detail: "Registered business name" },
        { label: "Transporter display name", detail: "Public name for customers" },
        { label: "Business registration number", detail: "Official registration number" },
        { label: "Tax PIN", detail: "Business or transporter tax PIN" },
      ],
    },
    sw: {
      title: "Mawasiliano na biashara",
      required: [],
      optional: [
        { label: "Jina la dharura", detail: "Mtu wa kupigiwa simu dharura" },
        { label: "Simu ya dharura", detail: "Nambari yake ya simu" },
        { label: "Jina rasmi la transporter", detail: "Jina la biashara lililosajiliwa" },
        { label: "Jina la kuonyeshwa", detail: "Jina litakaloonwa na wateja" },
        { label: "Nambari ya usajili", detail: "Nambari rasmi ya usajili" },
        { label: "PIN ya kodi", detail: "PIN ya biashara au transporter" },
      ],
    },
  },
  4: {
    en: {
      title: "Your vehicle",
      required: [
        { label: "Vehicle type", detail: "Truck, van, pickup, etc." },
        { label: "Registration number", detail: "Vehicle number plate" },
      ],
      optional: [
        { label: "Make", detail: "e.g. Toyota, Isuzu" },
        { label: "Model", detail: "Vehicle model name" },
        { label: "Year", detail: "Year of manufacture" },
        { label: "Fuel", detail: "Defaults to diesel" },
        { label: "Payload (kg)", detail: "Max cargo weight" },
        { label: "Cargo volume (m³)", detail: "Cargo space volume" },
      ],
    },
    sw: {
      title: "Gari lako",
      required: [
        { label: "Aina ya gari", detail: "Lori, van, pickup, n.k." },
        { label: "Nambari ya usajili", detail: "Namba ya bamba ya gari" },
      ],
      optional: [
        { label: "Mtengenezaji", detail: "mf. Toyota, Isuzu" },
        { label: "Modeli", detail: "Jina la modeli ya gari" },
        { label: "Mwaka", detail: "Mwaka wa kutengenezwa" },
        { label: "Mafuta", detail: "Chaguo-msingi ni dizeli" },
        { label: "Mzigo (kg)", detail: "Uzito wa juu wa mizigo" },
        { label: "Kiasi cha mzigo (m³)", detail: "Nafasi ya mizigo" },
      ],
    },
  },
  5: {
    en: {
      title: "Cost calculation",
      required: [
        { label: "Your rate per km (KES)", detail: "Base price per km you charge — required to match and quote jobs" },
      ],
      optional: [
        { label: "Loading fee (KES)", detail: "Fixed charge for loading goods at pickup" },
        { label: "Offloading fee (KES)", detail: "Fixed charge for offloading goods at drop-off" },
        { label: "Fuel consumption (km / L)", detail: "Average km per litre (used for fuel-linked adjustments)" },
        { label: "Driver cost / trip (KES)", detail: "Driver pay per trip" },
        { label: "Maintenance / km (KES)", detail: "Maintenance cost per km" },
        { label: "Tyre cost / km (KES)", detail: "Tyre wear per km" },
        { label: "Depreciation / km (KES)", detail: "Value loss per km" },
        { label: "Target margin %", detail: "Profit margin on quotes" },
        { label: "Minimum trip charge (KES)", detail: "Lowest trip price you accept" },
      ],
    },
    sw: {
      title: "Hesabu ya gharama",
      required: [
        { label: "Bei yako kwa km (KES)", detail: "Bei ya msingi kwa kila km unayotoza — inahitajika kupata na kutoa bei za kazi" },
      ],
      optional: [
        { label: "Ada ya kupakia (KES)", detail: "Gharama ya kupakia mizigo mahali pa kuchukulia" },
        { label: "Ada ya kupakua (KES)", detail: "Gharama ya kupakua mizigo mahali pa kupelekea" },
        { label: "Matumizi ya mafuta (km / L)", detail: "Wastani wa km kwa lita (hutumika kurekebisha bei ya mafuta)" },
        { label: "Gharama ya dereva / safari (KES)", detail: "Malipo ya dereva kwa safari" },
        { label: "Matengenezo / km (KES)", detail: "Gharama ya matengenezo kwa km" },
        { label: "Gharama ya matairi / km (KES)", detail: "Uchakavu wa matairi kwa km" },
        { label: "Uchakavu / km (KES)", detail: "Kupungua kwa thamani kwa km" },
        { label: "Faida inayolengwa %", detail: "Asilimia ya faida kwenye bei" },
        { label: "Malipo ya chini ya safari (KES)", detail: "Bei ya chini unayokubali" },
      ],
    },
  },
  6: {
    en: {
      title: "Vehicle photo & color",
      required: [
        { label: "Vehicle photo", detail: "Clear JPG, PNG or WEBP (max 8MB)" },
        { label: "Color", detail: "Main exterior color of the vehicle" },
      ],
      optional: [],
    },
    sw: {
      title: "Picha na rangi ya gari",
      required: [
        { label: "Picha ya gari", detail: "JPG, PNG au WEBP wazi (max 8MB)" },
        { label: "Rangi", detail: "Rangi kuu ya nje ya gari" },
      ],
      optional: [],
    },
  },
  7: {
    en: {
      title: "Vehicle documents",
      required: [
        { label: "Document file", detail: "Upload at least one PDF or image" },
        { label: "Document type", detail: "Logbook, insurance, inspection, etc." },
      ],
      optional: [
        { label: "Document number", detail: "Policy or certificate number" },
        { label: "Expiry date", detail: "If the document expires" },
      ],
    },
    sw: {
      title: "Nyaraka za gari",
      required: [
        { label: "Faili la hati", detail: "Pakia angalau PDF au picha moja" },
        { label: "Aina ya hati", detail: "Logbook, bima, ukaguzi, n.k." },
      ],
      optional: [
        { label: "Nambari ya hati", detail: "Nambari ya polisi au cheti" },
        { label: "Tarehe ya mwisho", detail: "Ikiwa hati ina muda wa kuisha" },
      ],
    },
  },
  8: {
    en: {
      title: "Payout bank details",
      required: [
        { label: "Account type", detail: "Individual driver or registered business" },
        { label: "Legal / business name", detail: "Your full legal name, or company name" },
        { label: "Account holder name", detail: "Name as registered with the bank" },
        { label: "Bank", detail: "Kenyan bank for Paystack payouts" },
        { label: "Account number", detail: "Bank account number (not M-Pesa alone)" },
      ],
      optional: [
        { label: "Account email", detail: "Contact email for payout notices" },
        { label: "Phone", detail: "Phone linked to this payout account" },
      ],
    },
    sw: {
      title: "Maelezo ya malipo ya benki",
      required: [
        { label: "Aina ya akaunti", detail: "Dereva binafsi au biashara iliyosajiliwa" },
        { label: "Jina rasmi / la biashara", detail: "Jina lako kamili, au jina la kampuni" },
        { label: "Jina la mmiliki wa akaunti", detail: "Jina kama lilivyo kwenye benki" },
        { label: "Benki", detail: "Benki ya Kenya kwa malipo ya Paystack" },
        { label: "Nambari ya akaunti", detail: "Nambari ya akaunti ya benki (si M-Pesa pekee)" },
      ],
      optional: [
        { label: "Barua pepe", detail: "Barua pepe ya arifa za malipo" },
        { label: "Simu", detail: "Simu inayohusishwa na akaunti hii" },
      ],
    },
  },
};

function HelpFieldRow({ required, label, detail, requiredLabel, optionalLabel }) {
  return (
    <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ py: 0.55, minWidth: 0 }}>
      <Box
        sx={{
          mt: 0.1,
          width: 18,
          height: 18,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
          bgcolor: required ? "rgba(241,90,34,0.12)" : "rgba(11,31,58,0.06)",
          color: required ? HOME.gold : HOME.inkSoft,
        }}
      >
        {required ? (
          <CheckCircleRoundedIcon sx={{ fontSize: 13 }} />
        ) : (
          <RadioButtonUncheckedRoundedIcon sx={{ fontSize: 13 }} />
        )}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography
            sx={{
              fontWeight: 800,
              fontSize: "0.82rem",
              color: HOME.navyDeep,
              lineHeight: 1.25,
            }}
          >
            {label}
          </Typography>
          <Box
            component="span"
            sx={{
              px: 0.65,
              py: 0.1,
              borderRadius: 999,
              fontSize: "0.62rem",
              fontWeight: 800,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              bgcolor: required ? "rgba(241,90,34,0.12)" : "rgba(11,31,58,0.06)",
              color: required ? HOME.gold : HOME.inkSoft,
            }}
          >
            {required ? requiredLabel : optionalLabel}
          </Box>
        </Stack>
        <Typography
          sx={{
            mt: 0.15,
            color: HOME.inkMuted,
            fontSize: "0.75rem",
            lineHeight: 1.35,
          }}
        >
          {detail}
        </Typography>
      </Box>
    </Stack>
  );
}

function displayValue(value, fallback = "—") {
  if (value == null || String(value).trim() === "") return fallback;
  const raw = String(value).trim();
  if (/^-?\d+(\.\d+)?$/.test(raw)) {
    const num = Number(raw);
    if (Number.isFinite(num)) {
      return Number.isInteger(num) ? String(num) : String(parseFloat(num.toFixed(4)));
    }
  }
  return raw;
}

function verificationMeta(status) {
  if (status === "verified") {
    return {
      label: "Verified",
      detail: "Admin approved your account. You can appear on the customer map.",
      color: HOME.navyDeep,
      bg: "rgba(241,90,34,0.1)",
      border: "rgba(241,90,34,0.22)",
      accent: HOME.gold,
    };
  }
  if (status === "rejected") {
    return {
      label: "Rejected",
      detail: "Admin rejected this setup. Update your details and wait for another review.",
      color: "#B42318",
      bg: "rgba(180,35,24,0.08)",
      border: "rgba(180,35,24,0.2)",
      accent: "#D6453D",
    };
  }
  return {
    label: "Pending admin review",
    detail:
      "An admin must review your account before you can receive jobs. Edits after approval also need a fresh review.",
    color: HOME.gold,
    bg: "rgba(241,90,34,0.1)",
    border: "rgba(241,90,34,0.22)",
    accent: HOME.goldMuted,
  };
}

function SummaryItem({ label, value }) {
  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 2.5,
        bgcolor: "rgba(255,255,255,0.92)",
        border: "1px solid rgba(11,31,58,0.08)",
        minWidth: 0,
      }}
    >
      <Typography
        sx={{
          fontSize: "0.68rem",
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: HOME.inkSoft,
          mb: 0.45,
        }}
      >
        {label}
      </Typography>
      <Typography
        sx={{
          fontWeight: 700,
          fontSize: "0.95rem",
          color: HOME.navyDeep,
          wordBreak: "break-word",
        }}
      >
        {displayValue(value)}
      </Typography>
    </Box>
  );
}

function SummarySection({ title, statusLabel, onEdit, children }) {
  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        p: { xs: 2, md: 2.5 },
        borderRadius: { xs: 0, sm: 3 },
        bgcolor: "rgba(11,31,58,0.03)",
        border: {
          xs: "1px solid rgba(11,31,58,0.06)",
          sm: "1px solid rgba(11,31,58,0.07)",
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        sx={{ mb: 1.5 }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 800,
              fontSize: "1.05rem",
            }}
          >
            {title}
          </Typography>
          <Typography sx={{ color: HOME.inkMuted, fontSize: "0.8rem", mt: 0.2 }}>
            {statusLabel}
          </Typography>
        </Box>
        <Button
          size="small"
          onClick={onEdit}
          sx={{
            textTransform: "none",
            fontWeight: 700,
            color: HOME.gold,
            flexShrink: 0,
          }}
        >
          Edit
        </Button>
      </Stack>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(3, minmax(0, 1fr))",
          },
          gap: 1.25,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

export default function DriverSetup() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const requestedSetupStep = useMemo(() => {
    const fromQuery = Number(searchParams.get("step"));
    const fromState = Number(location.state?.step);
    const n = Number.isFinite(fromQuery) && fromQuery > 0 ? fromQuery : fromState;
    return n >= 1 && n <= TOTAL_STEPS ? n : null;
  }, [location.state?.step, searchParams]);
  const [user, setUser] = useState(() => getUser());
  const [step, setStep] = useState(1);
  const [maxReachedStep, setMaxReachedStep] = useState(1);
  /* Stay on boot until resume step/view is known — avoids photo-step flash then overview */
  const [view, setView] = useState("boot");
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpLang, setHelpLang] = useState(() => {
    try {
      const saved = localStorage.getItem("lodit-help-lang");
      return saved === "sw" ? "sw" : "en";
    } catch {
      return "en";
    }
  });
  const [busy, setBusy] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);
  const bootstrapLoaded = useRef(false);
  const [hasExistingProfile, setHasExistingProfile] = useState(false);
  const [setupComplete, setSetupComplete] = useState(() => {
    const u = getUser();
    return Boolean(u?.driver_verified || u?.driver_onboarding_complete);
  });
  const [verificationStatus, setVerificationStatus] = useState(() => {
    const u = getUser();
    return (
      u?.verification_status ||
      (u?.driver_verified ? "verified" : "pending")
    );
  });
  const [vehicleTypes, setVehicleTypes] = useState([]);
  const [catalogTree, setCatalogTree] = useState(null);
  const [selectedMakeId, setSelectedMakeId] = useState("");
  const [selectedModelId, setSelectedModelId] = useState("");
  const [catalogTreeLoading, setCatalogTreeLoading] = useState(false);
  const [vehicleId, setVehicleId] = useState("");
  const [vehicleImageUrl, setVehicleImageUrl] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [colorDetecting, setColorDetecting] = useState(false);
  const [detectedColor, setDetectedColor] = useState(null);
  const colorDetectSeq = useRef(0);
  const [documents, setDocuments] = useState([]);
  const [docType, setDocType] = useState("logbook");
  const [docNumber, setDocNumber] = useState("");
  const [docExpiresAt, setDocExpiresAt] = useState("");
  const [docFile, setDocFile] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState("");

  const [profile, setProfile] = useState({
    whatsapp_phone: "",
    kra_pin: "",
    license_number: "",
    license_class: "B",
    license_expiry_date: "",
    id_number: "",
    years_experience: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    transporter_legal_name: "",
    transporter_display_name: "",
    transporter_registration_number: "",
    transporter_tax_pin: "",
  });

  const [vehicle, setVehicle] = useState({
    vehicle_type_id: "",
    registration_number: "",
    make: "",
    model: "",
    year: "",
    color: "",
    fuel_type: "diesel",
    payload_kg: "",
    cargo_volume_m3: "",
  });

  const [cost, setCost] = useState({
    rate_per_km: "",
    fuel_consumption_km_per_liter: "",
    driver_cost_per_trip: "",
    maintenance_cost_per_km: "",
    tyre_cost_per_km: "",
    depreciation_cost_per_km: "",
    target_margin_pct: "15",
    min_trip_charge: "",
    loading_fee: "",
    offloading_fee: "",
  });

  const [paymentBanks, setPaymentBanks] = useState([]);
  const [paymentAccount, setPaymentAccount] = useState({
    account_type: "individual",
    business_name: "",
    account_name: "",
    bank_code: "",
    account_number: "",
    account_email: "",
    account_phone: "",
    verification_status: "",
    account_number_masked: "",
  });
  const [hasPaymentAccount, setHasPaymentAccount] = useState(false);

  const selectedTypeCode = useMemo(
    () => vehicleTypes.find((t) => t.id === vehicle.vehicle_type_id)?.code || "",
    [vehicleTypes, vehicle.vehicle_type_id]
  );
  const makeIsOther = selectedMakeId === CATALOG_OTHER;
  const modelIsOther = selectedModelId === CATALOG_OTHER;
  const useCatalogSpecs = Boolean(
    selectedModelId && selectedModelId !== CATALOG_OTHER && !modelIsOther && !makeIsOther
  );

  const catalogMakes = useMemo(
    () =>
      (catalogTree?.makes || []).map((m) => ({
        id: m.id,
        name: m.name,
        country: m.country || null,
      })),
    [catalogTree]
  );

  const catalogModels = useMemo(() => {
    if (!selectedMakeId || selectedMakeId === CATALOG_OTHER || !catalogTree) return [];
    const make = catalogTree.makes.find((m) => m.id === selectedMakeId);
    return (make?.models || []).map((m) => ({
      id: m.id,
      name: m.name,
      body_style: m.body_style,
      vehicle_type_code: m.vehicle_type_code,
    }));
  }, [catalogTree, selectedMakeId]);

  const catalogSpecs = useMemo(() => {
    if (!selectedModelId || selectedModelId === CATALOG_OTHER || !catalogTree) return [];
    for (const make of catalogTree.makes || []) {
      const model = (make.models || []).find((m) => m.id === selectedModelId);
      if (model) return model.specs || [];
    }
    return [];
  }, [catalogTree, selectedModelId]);

  const catalogYears = useMemo(() => yearsFromSpecs(catalogSpecs), [catalogSpecs]);

  const specsForSelectedYear = useMemo(() => {
    const y = Number(vehicle.year);
    if (!Number.isFinite(y) || !catalogSpecs.length) return [];
    return catalogSpecs.filter((s) => {
      const from = Number(s.year_from);
      const to = Number(s.year_to);
      return y >= from && y <= to;
    });
  }, [catalogSpecs, vehicle.year]);

  const payloadOptions = useMemo(() => {
    const seen = new Set();
    const rows = [];
    for (const s of specsForSelectedYear) {
      if (s.payload_kg == null) continue;
      const key = String(s.payload_kg);
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({
        id: key,
        label: `${Number(s.payload_kg).toLocaleString()} kg`,
        value: String(s.payload_kg),
        cargo_volume_m3: s.cargo_volume_m3,
        fuel_type: s.fuel_type,
        fuel_consumption_km_per_liter: s.fuel_consumption_km_per_liter,
      });
    }
    return rows;
  }, [specsForSelectedYear]);

  const cargoOptions = useMemo(() => {
    const seen = new Set();
    const rows = [];
    for (const s of specsForSelectedYear) {
      if (s.cargo_volume_m3 == null) continue;
      const key = String(s.cargo_volume_m3);
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({
        id: key,
        label: `${Number(s.cargo_volume_m3)} m³`,
        value: String(s.cargo_volume_m3),
        payload_kg: s.payload_kg,
        fuel_type: s.fuel_type,
        fuel_consumption_km_per_liter: s.fuel_consumption_km_per_liter,
      });
    }
    return rows;
  }, [specsForSelectedYear]);

  const applySpecFields = (spec, { keepYear = true, overwriteFuel = true } = {}) => {
    if (!spec) return;
    setVehicle((prev) => ({
      ...prev,
      ...(keepYear ? null : { year: "" }),
      fuel_type: spec.fuel_type || prev.fuel_type,
      payload_kg: spec.payload_kg != null ? String(spec.payload_kg) : prev.payload_kg,
      cargo_volume_m3:
        spec.cargo_volume_m3 != null ? String(spec.cargo_volume_m3) : prev.cargo_volume_m3,
    }));
    if (spec.fuel_consumption_km_per_liter != null) {
      setCost((prev) => {
        if (
          !overwriteFuel &&
          String(prev.fuel_consumption_km_per_liter || "").trim()
        ) {
          return prev;
        }
        return {
          ...prev,
          fuel_consumption_km_per_liter: String(spec.fuel_consumption_km_per_liter),
        };
      });
    }
  };

  useLiveLocation({
    enabled: Boolean(user && hasSession()),
  });

  useEffect(() => {
    if (!hasSession() || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (user.role !== "driver" && user.role !== "admin") {
      navigate("/customer/map", { replace: true });
    }
  }, [navigate, user]);

  useEffect(() => {
    let cancelled = false;

    const applyPaymentAccount = (payData) => {
      const banks = payData?.banks || [];
      if (banks.length) setPaymentBanks(banks);
      const account = payData?.account || null;
      if (!account) {
        setHasPaymentAccount(false);
        setPaymentAccount((prev) => ({
          ...prev,
          business_name: prev.business_name || getUser()?.full_name || "",
          account_name: prev.account_name || getUser()?.full_name || "",
          account_email: prev.account_email || getUser()?.email || "",
          account_phone: prev.account_phone || getUser()?.phone || "",
        }));
        return false;
      }
      setHasPaymentAccount(true);
      setPaymentAccount({
        account_type: account.account_type || "individual",
        business_name: account.business_name || "",
        account_name: account.account_name || "",
        bank_code: account.bank_code || "",
        account_number: account.account_number || "",
        account_email: account.account_email || "",
        account_phone: account.account_phone || "",
        verification_status: account.verification_status || "",
        account_number_masked: account.account_number_masked || "",
      });
      return true;
    };

    const hydrateFromBootData = (bootData, payData = null) => {
      const types = bootData.data?.vehicle_types || [];
      setVehicleTypes(types);
      bootstrapLoaded.current = true;
      const paymentReady = payData
        ? applyPaymentAccount(payData)
        : Boolean(bootData.data?.setup?.has_payment_account);

      if (bootData.data?.onboarding_required || !bootData.data?.driver) {
        // Do not auto-pick a type — driver chooses from DB types first.
        if (requestedSetupStep) {
          setStep(requestedSetupStep);
          setMaxReachedStep((prev) => Math.max(prev, requestedSetupStep));
        } else {
          setStep(1);
        }
        setView("wizard");
        return;
      }

      const bundle = bootData.data.driver;
      const existingProfile = bundle?.driver_profile;
      const vehicles =
        bundle?.owned_transporters?.flatMap((t) => t.vehicles || []) || [];
      const existingVehicle = vehicles[0] || null;
      const existingCost = existingVehicle?.cost_profile || null;
      const transporter =
        existingProfile?.transporter ||
        bundle?.owned_transporters?.[0] ||
        null;
      const hasBusinessDetails = Boolean(
        existingProfile?.emergency_contact_name ||
          existingProfile?.emergency_contact_phone ||
          transporter?.legal_name ||
          transporter?.display_name ||
          transporter?.registration_number ||
          transporter?.tax_pin
      );

      const existingAvatar = bundle?.profile_image_url || "";
      if (existingAvatar) {
        setProfileImageUrl(existingAvatar);
        setProfileImagePreview(existingAvatar);
      }

      if (existingProfile) {
        setHasExistingProfile(true);
        setProfile({
          whatsapp_phone: bundle?.whatsapp_phone || "",
          kra_pin: bundle?.kra_pin || "",
          license_number: existingProfile.license_number || "",
          license_class: existingProfile.license_class || "B",
          license_expiry_date: existingProfile.license_expiry_date || "",
          id_number:
            existingProfile.id_number || bundle?.national_id_number || "",
          years_experience:
            existingProfile.years_experience != null
              ? String(existingProfile.years_experience)
              : "",
          emergency_contact_name: existingProfile.emergency_contact_name || "",
          emergency_contact_phone: existingProfile.emergency_contact_phone || "",
          transporter_legal_name: transporter?.legal_name || "",
          transporter_display_name: transporter?.display_name || "",
          transporter_registration_number: transporter?.registration_number || "",
          transporter_tax_pin: transporter?.tax_pin || "",
        });
      } else {
        setProfile((prev) => ({
          ...prev,
          whatsapp_phone: bundle?.whatsapp_phone || prev.whatsapp_phone,
          kra_pin: bundle?.kra_pin || prev.kra_pin,
          id_number: bundle?.national_id_number || prev.id_number,
          transporter_legal_name: bundle?.full_name || prev.transporter_legal_name,
          transporter_display_name: bundle?.full_name || prev.transporter_display_name,
        }));
      }

      if (existingVehicle) {
        setVehicleId(existingVehicle.id);
        const makeName = existingVehicle.make || "";
        const modelName = existingVehicle.model || "";
        // Leave IDs empty until the type catalog loads, then resolve to the same
        // CatalogSelect options used during create (avoid forcing "Other").
        setSelectedMakeId("");
        setSelectedModelId("");
        setVehicle({
          vehicle_type_id: existingVehicle.vehicle_type_id || "",
          registration_number: existingVehicle.registration_number || "",
          make: makeName,
          model: modelName,
          year: existingVehicle.year != null ? String(existingVehicle.year) : "",
          color: existingVehicle.color || "",
          fuel_type: existingVehicle.fuel_type || "diesel",
          payload_kg:
            existingVehicle.payload_kg != null ? String(existingVehicle.payload_kg) : "",
          cargo_volume_m3:
            existingVehicle.cargo_volume_m3 != null
              ? String(existingVehicle.cargo_volume_m3)
              : "",
        });
      }

      if (existingCost) {
        setCost({
          rate_per_km:
            existingCost.rate_per_km != null ? String(existingCost.rate_per_km) : "",
          fuel_consumption_km_per_liter:
            existingCost.fuel_consumption_km_per_liter != null
              ? String(existingCost.fuel_consumption_km_per_liter)
              : "",
          driver_cost_per_trip:
            existingCost.driver_cost_per_trip != null
              ? String(existingCost.driver_cost_per_trip)
              : "",
          maintenance_cost_per_km:
            existingCost.maintenance_cost_per_km != null
              ? String(existingCost.maintenance_cost_per_km)
              : "",
          tyre_cost_per_km:
            existingCost.tyre_cost_per_km != null
              ? String(existingCost.tyre_cost_per_km)
              : "",
          depreciation_cost_per_km:
            existingCost.depreciation_cost_per_km != null
              ? String(existingCost.depreciation_cost_per_km)
              : "",
          target_margin_pct:
            existingCost.target_margin_pct != null
              ? String(existingCost.target_margin_pct)
              : "15",
          min_trip_charge:
            existingCost.min_trip_charge != null
              ? String(existingCost.min_trip_charge)
              : "",
          loading_fee:
            existingCost.loading_fee != null ? String(existingCost.loading_fee) : "",
          offloading_fee:
            existingCost.offloading_fee != null ? String(existingCost.offloading_fee) : "",
        });
      }

      const existingImage = existingVehicle?.image_url || "";
      const existingDocs = existingVehicle?.documents || [];
      if (existingImage) {
        setVehicleImageUrl(existingImage);
        setImagePreview(existingImage);
      }
      setDocuments(existingDocs);

      const complete = Boolean(
        existingProfile?.license_number &&
          existingAvatar &&
          existingVehicle &&
          existingCost?.rate_per_km != null &&
          existingImage &&
          existingDocs.length > 0 &&
          paymentReady
      );
      const status = existingProfile?.verification_status || "pending";
      setSetupComplete(complete);
      setVerificationStatus(status);
      setHasPaymentAccount(paymentReady);

      let resumeStep = 1;
      if (requestedSetupStep) {
        resumeStep = requestedSetupStep;
        setView("wizard");
      } else if (!existingAvatar) {
        resumeStep = 1;
        setView("wizard");
      } else if (!existingProfile?.license_number) {
        resumeStep = 2;
        setView("wizard");
      } else if (!hasBusinessDetails) {
        resumeStep = 3;
        setView("wizard");
      } else if (!existingVehicle) {
        resumeStep = 4;
        setView("wizard");
      } else if (!existingCost) {
        resumeStep = 5;
        setView("wizard");
      } else if (!existingImage) {
        resumeStep = 6;
        setView("wizard");
      } else if (!existingDocs.length) {
        resumeStep = 7;
        setView("wizard");
      } else if (!paymentReady) {
        resumeStep = 8;
        setView("wizard");
      } else {
        setView("summary");
        resumeStep = TOTAL_STEPS;
      }
      setStep(resumeStep);
      const reached = complete
        ? TOTAL_STEPS
        : Math.max(
            resumeStep,
            paymentReady
              ? 8
              : existingDocs.length
                ? 7
                : existingImage
                  ? 6
                  : existingCost
                    ? 5
                    : existingVehicle
                      ? 4
                      : hasBusinessDetails
                        ? 4
                        : existingProfile?.license_number
                          ? 3
                          : existingAvatar
                            ? 2
                            : 1
          );
      setMaxReachedStep(reached);

      setUser((prev) => {
        const nextUser = {
          ...prev,
          role: bundle.role || prev?.role,
          profile_image_url: existingAvatar || prev?.profile_image_url || null,
          has_driver_profile: Boolean(existingProfile),
          driver_onboarding_complete: Boolean(existingProfile?.license_number),
          verification_status: status,
          driver_verified: status === "verified",
        };
        updateStoredUser(nextUser);
        window.dispatchEvent(new Event("lodit-auth-user"));
        return nextUser;
      });
    };

    (async () => {
      // Step deep-links only change the visible step — do not re-hit bootstrap.
      if (bootstrapLoaded.current) {
        if (requestedSetupStep) {
          setStep(requestedSetupStep);
          setMaxReachedStep((prev) => Math.max(prev, requestedSetupStep));
          setView("wizard");
        }
        return;
      }

      const cached = readSetupBootstrapCache();
      if (cached?.success && cached?.data) {
        hydrateFromBootData(cached);
        if (!cancelled) setBootstrapping(false);
      } else {
        setBootstrapping(true);
      }

      try {
        const [bootRes, payRes] = await Promise.all([
          fetch("/api/drivers/setup-bootstrap", {
            headers: sessionAuthHeaders(),
          }),
          fetch("/api/drivers/me/payment-account", {
            headers: sessionAuthHeaders(),
          }),
        ]);
        const bootData = await bootRes.json().catch(() => ({}));
        const payJson = await payRes.json().catch(() => ({}));
        if (cancelled) return;

        if (!bootRes.ok || !bootData.success) {
          if (!bootstrapLoaded.current) {
            setView((prev) => (prev === "boot" ? "wizard" : prev));
          }
          return;
        }

        const payData = payRes.ok && payJson.success ? payJson.data : null;
        writeSetupBootstrapCache(bootData);
        hydrateFromBootData(bootData, payData);
      } catch {
        /* On failure still enter wizard so the driver is not stuck on boot */
        if (!cancelled && !bootstrapLoaded.current) {
          setView((prev) => (prev === "boot" ? "wizard" : prev));
        }
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedSetupStep]);

  useEffect(() => {
    if (!requestedSetupStep || !bootstrapLoaded.current) return;
    setStep(requestedSetupStep);
    setMaxReachedStep((prev) => Math.max(prev, requestedSetupStep));
    setView("wizard");
  }, [requestedSetupStep]);

  // While awaiting admin review, poll so verification flips live without refresh.
  useEffect(() => {
    if (!setupComplete) return undefined;
    if (verificationStatus === "verified") return undefined;
    if (!hasSession()) return undefined;

    let cancelled = false;
    let inFlight = false;

    let lastStatus = verificationStatus;
    const applyStatus = (status) => {
      if (!status || cancelled || status === lastStatus) return;
      lastStatus = status;

      setVerificationStatus(status);
      setUser((userPrev) => {
        const nextUser = {
          ...userPrev,
          verification_status: status,
          driver_verified: status === "verified",
        };
        updateStoredUser(nextUser);
        window.dispatchEvent(new Event("lodit-auth-user"));
        return nextUser;
      });
      clearSetupBootstrapCache();

      if (status === "verified") {
        Swal.fire({
          icon: "success",
          title: "Account verified",
          text: "An admin approved your account. You can now receive jobs.",
          confirmButtonColor: HOME.gold,
          timer: 2400,
          showConfirmButton: false,
        });
      }
    };

    const tick = async () => {
      if (cancelled || inFlight) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      inFlight = true;
      try {
        const res = await fetch("/api/drivers/me/stats", { headers: sessionAuthHeaders() });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) return;
        const status =
          data.data?.readiness?.verification_status ||
          data.data?.kpis?.verification_status ||
          null;
        applyStatus(status);
      } catch {
        /* next tick retries */
      } finally {
        inFlight = false;
      }
    };

    void tick();
    const id = window.setInterval(tick, 8000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [setupComplete, verificationStatus]);

  // One fetch per vehicle type — cascade after that is local/instant.
  useEffect(() => {
    let cancelled = false;
    if (!selectedTypeCode) {
      setCatalogTree(null);
      setCatalogTreeLoading(false);
      return undefined;
    }

    const resolveMakeModel = (tree) => {
      const makeName = String(vehicle.make || "").trim();
      const modelName = String(vehicle.model || "").trim();
      if (!makeName) {
        setSelectedMakeId("");
        setSelectedModelId("");
        return;
      }
      const match = (tree.makes || []).find(
        (m) => m.name.toLowerCase() === makeName.toLowerCase()
      );
      if (!match) {
        setSelectedMakeId(CATALOG_OTHER);
        setSelectedModelId(modelName ? CATALOG_OTHER : "");
        return;
      }
      setSelectedMakeId(match.id);
      if (!modelName) {
        setSelectedModelId("");
        return;
      }
      const modelMatch = (match.models || []).find(
        (m) => m.name.toLowerCase() === modelName.toLowerCase()
      );
      setSelectedModelId(modelMatch ? modelMatch.id : CATALOG_OTHER);
    };

    const cached = catalogTreeMemory.get(selectedTypeCode);
    if (cached) {
      setCatalogTree(cached);
      setCatalogTreeLoading(false);
      resolveMakeModel(cached);
      return undefined;
    }

    (async () => {
      setCatalogTreeLoading(true);
      try {
        const tree = await fetchCatalogTree(selectedTypeCode, sessionAuthHeaders());
        if (cancelled) return;
        setCatalogTree(tree);
        resolveMakeModel(tree);
      } catch {
        if (!cancelled) setCatalogTree({ type: selectedTypeCode, makes: [] });
      } finally {
        if (!cancelled) setCatalogTreeLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTypeCode]);

  // When model/year already set (reload), fill empty payload/cargo from catalog.
  useEffect(() => {
    if (!useCatalogSpecs || !catalogSpecs.length) return;
    const y = Number(vehicle.year);
    if (!Number.isFinite(y)) return;
    if (String(vehicle.payload_kg || "").trim()) return;
    const match = catalogSpecs.find(
      (s) => y >= Number(s.year_from) && y <= Number(s.year_to)
    );
    if (match) applySpecFields(match);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedModelId, catalogSpecs]);

  const stepTitle = useMemo(() => {
    if (step === 1) return "Profile photo";
    if (step === 2) return "License & identity";
    if (step === 3) return "Contacts & business";
    if (step === 4) return "Your vehicle";
    if (step === 5) return "Cost calculation";
    if (step === 6) return "Vehicle photo & color";
    if (step === 7) return "Vehicle documents";
    return "Payout bank details";
  }, [step]);

  const helpUi = HELP_UI[helpLang] || HELP_UI.en;
  const stepHelp =
    (STEP_HELP[step] || STEP_HELP[1])[helpLang] ||
    (STEP_HELP[step] || STEP_HELP[1]).en;

  const setHelpLanguage = (lang) => {
    const next = lang === "sw" ? "sw" : "en";
    setHelpLang(next);
    try {
      localStorage.setItem("lodit-help-lang", next);
    } catch {
      /* ignore */
    }
  };

  const syncProfilePhotoToUser = (url) => {
    setUser((prev) => {
      const nextUser = {
        ...prev,
        profile_image_url: url || null,
      };
      updateStoredUser(nextUser);
      window.dispatchEvent(new Event("lodit-auth-user"));
      return nextUser;
    });
  };

  const clearProfilePhotoLocal = () => {
    setProfileImageFile(null);
    setProfileImagePreview("");
    setProfileImageUrl("");
  };

  const deleteProfilePhoto = async () => {
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Remove profile photo?",
      text: "This photo is used in the app header.",
      showCancelButton: true,
      confirmButtonText: "Remove",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#B42318",
      cancelButtonColor: HOME.navyDeep,
    });
    if (!confirm.isConfirmed) return;

    if (!profileImageUrl) {
      clearProfilePhotoLocal();
      syncProfilePhotoToUser(null);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/users/me/avatar", {
        method: "DELETE",
        headers: sessionAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "Could not remove photo");
      clearProfilePhotoLocal();
      syncProfilePhotoToUser(null);
      if (setupComplete) setSetupComplete(false);
      await Swal.fire({
        icon: "success",
        title: "Photo removed",
        confirmButtonColor: HOME.gold,
        timer: 1200,
        showConfirmButton: false,
      });
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Remove failed",
        text: err.message,
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const markLocalPendingReview = (apiFlagged) => {
    const wasApprovedOrRejected =
      verificationStatus === "verified" || verificationStatus === "rejected";
    if (!apiFlagged && !(setupComplete && wasApprovedOrRejected)) {
      clearSetupBootstrapCache();
      return false;
    }
    setVerificationStatus("pending");
    setUser((prev) => {
      const next = {
        ...prev,
        verification_status: "pending",
        driver_verified: false,
      };
      updateStoredUser(next);
      window.dispatchEvent(new Event("lodit-auth-user"));
      return next;
    });
    clearSetupBootstrapCache();
    return true;
  };

  const continuePhotoStep = async () => {
    if (!profileImageFile && !profileImageUrl) {
      await Swal.fire({
        icon: "warning",
        title: "Profile photo required",
        text: "Add a profile picture for your account header.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    if (setupComplete) {
      await saveProfile();
      return;
    }
    setStep(2);
  };

  const continueLicenseStep = async () => {
    if (!profile.license_number.trim()) {
      await Swal.fire({
        icon: "warning",
        title: "License required",
        text: "Enter your driving license number.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    if (setupComplete) {
      await saveProfile();
      return;
    }
    setStep(3);
  };

  const saveProfile = async () => {
    if (!profile.license_number.trim()) {
      await Swal.fire({
        icon: "warning",
        title: "License required",
        text: "Enter your driving license number.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    if (!profileImageFile && !profileImageUrl) {
      await Swal.fire({
        icon: "warning",
        title: "Profile photo required",
        text: "Add a profile picture for your account header.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    setBusy(true);
    try {
      const payload = {
        license_number: profile.license_number.trim(),
        license_class: profile.license_class || null,
        license_expiry_date: profile.license_expiry_date || null,
        id_number: profile.id_number || null,
        national_id_number: profile.id_number || null,
        years_experience: profile.years_experience
          ? Number(profile.years_experience)
          : null,
        emergency_contact_name: profile.emergency_contact_name || null,
        emergency_contact_phone: profile.emergency_contact_phone || null,
        whatsapp_phone: profile.whatsapp_phone || null,
        kra_pin: profile.kra_pin || null,
        transporter_legal_name: profile.transporter_legal_name || null,
        transporter_display_name: profile.transporter_display_name || null,
        transporter_registration_number: profile.transporter_registration_number || null,
        transporter_tax_pin: profile.transporter_tax_pin || null,
      };

      const res = await fetch(
        hasExistingProfile ? "/api/drivers/me" : "/api/drivers/onboard",
        {
          method: hasExistingProfile ? "PATCH" : "POST",
          headers: sessionAuthHeaders(),
          body: JSON.stringify(
            hasExistingProfile
              ? payload
              : { ...payload, create_individual_transporter: true }
          ),
        }
      );
      const data = await res.json();
      if (res.status === 409 && String(data.message || "").includes("already exists")) {
        setHasExistingProfile(true);
      } else if (!res.ok || !data.success) {
        throw new Error(data.message || "Could not save profile");
      }

      let nextAvatarUrl = profileImageUrl;
      if (profileImageFile) {
        const form = new FormData();
        form.append("avatar", profileImageFile);
        const avatarRes = await fetch("/api/users/me/avatar", {
          method: "POST",
          headers: sessionAuthHeaders({ json: false }),
          body: form,
        });
        const avatarData = await avatarRes.json().catch(() => ({}));
        if (!avatarRes.ok || !avatarData.success) {
          throw new Error(avatarData.message || "Could not upload profile photo");
        }
        nextAvatarUrl = avatarData.data?.profile_image_url || "";
        setProfileImageUrl(nextAvatarUrl);
        setProfileImagePreview(nextAvatarUrl);
        setProfileImageFile(null);
      }

      const nextUser = {
        ...user,
        role: "driver",
        has_driver_profile: true,
        driver_onboarding_complete: true,
        profile_image_url: nextAvatarUrl || null,
      };
      setUser(nextUser);
      updateStoredUser(nextUser);
      window.dispatchEvent(new Event("lodit-auth-user"));
      setHasExistingProfile(true);
      const needsReview = markLocalPendingReview(Boolean(data.review_required));
      if (setupComplete) {
        await Swal.fire({
          icon: "success",
          title: needsReview ? "Saved — pending review" : "Profile updated",
          text: needsReview
            ? "Your changes were saved. An admin must verify your account again before you can receive jobs."
            : "Your driver profile and photo were saved.",
          confirmButtonColor: HOME.gold,
          timer: needsReview ? 2200 : 1600,
          showConfirmButton: false,
        });
        setView("summary");
      } else {
        setStep(4);
      }
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Profile failed",
        text: err.message,
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const saveVehicle = async () => {
    if (!vehicle.vehicle_type_id || !vehicle.registration_number.trim()) {
      await Swal.fire({
        icon: "warning",
        title: "Vehicle details needed",
        text: "Select a vehicle type and enter the registration number.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    setBusy(true);
    try {
      const payload = {
        vehicle_type_id: vehicle.vehicle_type_id,
        registration_number: vehicle.registration_number.trim(),
        make: vehicle.make || null,
        model: vehicle.model || null,
        year: vehicle.year ? Number(vehicle.year) : null,
        color: vehicle.color || null,
        fuel_type: vehicle.fuel_type || "diesel",
        payload_kg: vehicle.payload_kg ? Number(vehicle.payload_kg) : null,
        cargo_volume_m3: vehicle.cargo_volume_m3 ? Number(vehicle.cargo_volume_m3) : null,
      };

      const res = await fetch(vehicleId ? `/api/vehicles/${vehicleId}` : "/api/vehicles", {
        method: vehicleId ? "PATCH" : "POST",
        headers: sessionAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not save vehicle");
      if (!vehicleId && data.data?.id) setVehicleId(data.data.id);
      const needsReview = markLocalPendingReview(Boolean(data.review_required));
      if (setupComplete) {
        await Swal.fire({
          icon: "success",
          title: needsReview ? "Saved — pending review" : "Vehicle updated",
          text: needsReview
            ? "Vehicle changes saved. An admin must verify your account again before you can receive jobs."
            : "Your vehicle details were saved.",
          confirmButtonColor: HOME.gold,
          timer: needsReview ? 2200 : 1600,
          showConfirmButton: false,
        });
        setView("summary");
      } else {
        setStep(5);
      }
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Vehicle failed",
        text: err.message,
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const toNullableNumber = (value) => {
    if (value == null || String(value).trim() === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };

  const saveCost = async () => {
    if (!vehicleId) {
      await Swal.fire({
        icon: "warning",
        title: "Add a vehicle first",
        text: "Complete the vehicle step before setting costs.",
        confirmButtonColor: HOME.gold,
      });
      setStep(4);
      return;
    }
    const rate = toNullableNumber(cost.rate_per_km);
    if (rate == null || rate <= 0) {
      await Swal.fire({
        icon: "warning",
        title: "Rate per km needed",
        text: "Enter your rate per km (KES) before saving. Loading and offloading fees are optional.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}/cost-profile`, {
        method: "PUT",
        headers: sessionAuthHeaders(),
        body: JSON.stringify({
          rate_per_km: toNullableNumber(cost.rate_per_km),
          fuel_consumption_km_per_liter: toNullableNumber(cost.fuel_consumption_km_per_liter),
          driver_cost_per_trip: toNullableNumber(cost.driver_cost_per_trip),
          maintenance_cost_per_km: toNullableNumber(cost.maintenance_cost_per_km),
          tyre_cost_per_km: toNullableNumber(cost.tyre_cost_per_km),
          depreciation_cost_per_km: toNullableNumber(cost.depreciation_cost_per_km),
          target_margin_pct: toNullableNumber(cost.target_margin_pct),
          min_trip_charge: toNullableNumber(cost.min_trip_charge),
          loading_fee: toNullableNumber(cost.loading_fee),
          offloading_fee: toNullableNumber(cost.offloading_fee),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not save costs");

      const saved = data.data || {};
      setCost({
        rate_per_km:
          saved.rate_per_km != null ? String(saved.rate_per_km) : cost.rate_per_km,
        fuel_consumption_km_per_liter:
          saved.fuel_consumption_km_per_liter != null
            ? String(saved.fuel_consumption_km_per_liter)
            : cost.fuel_consumption_km_per_liter,
        driver_cost_per_trip:
          saved.driver_cost_per_trip != null
            ? String(saved.driver_cost_per_trip)
            : cost.driver_cost_per_trip,
        maintenance_cost_per_km:
          saved.maintenance_cost_per_km != null
            ? String(saved.maintenance_cost_per_km)
            : cost.maintenance_cost_per_km,
        tyre_cost_per_km:
          saved.tyre_cost_per_km != null ? String(saved.tyre_cost_per_km) : cost.tyre_cost_per_km,
        depreciation_cost_per_km:
          saved.depreciation_cost_per_km != null
            ? String(saved.depreciation_cost_per_km)
            : cost.depreciation_cost_per_km,
        target_margin_pct:
          saved.target_margin_pct != null
            ? String(saved.target_margin_pct)
            : cost.target_margin_pct,
        min_trip_charge:
          saved.min_trip_charge != null ? String(saved.min_trip_charge) : cost.min_trip_charge,
        loading_fee:
          saved.loading_fee != null ? String(saved.loading_fee) : cost.loading_fee,
        offloading_fee:
          saved.offloading_fee != null ? String(saved.offloading_fee) : cost.offloading_fee,
      });

      const needsReview = markLocalPendingReview(Boolean(data.review_required));
      if (setupComplete) {
        await Swal.fire({
          icon: "success",
          title: needsReview ? "Saved — pending review" : "Costs updated",
          text: needsReview
            ? "Cost changes saved. An admin must verify your account again before you can receive jobs."
            : "Your cost calculation changes were saved.",
          confirmButtonColor: HOME.gold,
          timer: needsReview ? 2200 : 1600,
          showConfirmButton: false,
        });
        setView("summary");
      } else {
        setStep(6);
      }
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Cost profile failed",
        text: err.message,
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const clearLocalImage = () => {
    setImageFile(null);
    setImagePreview("");
    setVehicleImageUrl("");
    setDetectedColor(null);
    setColorDetecting(false);
    colorDetectSeq.current += 1;
  };

  const analyzeVehicleColor = async (previewUrl, { autoApply = true, force = false } = {}) => {
    if (!previewUrl) return;
    const seq = ++colorDetectSeq.current;
    setColorDetecting(true);
    try {
      const result = await detectVehicleColorFromImage(previewUrl, VEHICLE_COLORS);
      if (seq !== colorDetectSeq.current) return;
      if (!result?.name) {
        setDetectedColor(null);
        return;
      }
      setDetectedColor(result);
      if (autoApply) {
        const confident = result.confidence >= 0.42;
        setVehicle((v) => {
          if (!force && String(v.color || "").trim()) return v;
          if (!confident && !force) return v;
          return { ...v, color: result.name };
        });
      }
    } catch {
      if (seq === colorDetectSeq.current) setDetectedColor(null);
    } finally {
      if (seq === colorDetectSeq.current) setColorDetecting(false);
    }
  };

  const onVehicleImagePicked = (file) => {
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setImageFile(file);
    setImagePreview(previewUrl);
    // Fresh photo: clear prior colour so analysis can suggest the new one
    setVehicle((v) => ({ ...v, color: "" }));
    setDetectedColor(null);
    analyzeVehicleColor(previewUrl, { autoApply: true, force: true });
  };

  const deleteImage = async () => {
    const hasSavedImage = Boolean(vehicleImageUrl);
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Delete vehicle photo?",
      text: "You can upload a new one afterwards.",
      showCancelButton: true,
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#B42318",
      cancelButtonColor: HOME.navyDeep,
    });
    if (!confirm.isConfirmed) return;

    if (!hasSavedImage || !vehicleId) {
      clearLocalImage();
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}/image`, {
        method: "DELETE",
        headers: sessionAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "Could not delete image");

      clearLocalImage();
      if (setupComplete) setSetupComplete(false);
      markLocalPendingReview(Boolean(data.review_required));

      await Swal.fire({
        icon: "success",
        title: "Photo deleted",
        text: "Upload a new vehicle photo to continue.",
        confirmButtonColor: HOME.gold,
        timer: 1400,
        showConfirmButton: false,
      });
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Delete failed",
        text: err.message,
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const saveImage = async () => {
    if (!vehicleId) {
      await Swal.fire({
        icon: "warning",
        title: "Add a vehicle first",
        text: "Complete the vehicle step before uploading an image.",
        confirmButtonColor: HOME.gold,
      });
      setStep(4);
      return;
    }
    const colorName = String(vehicle.color || "").trim();
    if (!colorName) {
      await Swal.fire({
        icon: "warning",
        title: "Color required",
        text: "Pick the main exterior color of your vehicle.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    if (!imageFile && !vehicleImageUrl) {
      await Swal.fire({
        icon: "warning",
        title: "Image required",
        text: "Upload a clear photo of your vehicle.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }

    setBusy(true);
    try {
      const colorRes = await fetch(`/api/vehicles/${vehicleId}`, {
        method: "PATCH",
        headers: sessionAuthHeaders(),
        body: JSON.stringify({ color: colorName }),
      });
      const colorData = await colorRes.json();
      if (!colorRes.ok || !colorData.success) {
        throw new Error(colorData.message || "Could not save vehicle color");
      }

      let imageReviewRequired = false;
      if (imageFile) {
        const form = new FormData();
        form.append("image", imageFile);
        const res = await fetch(`/api/vehicles/${vehicleId}/image`, {
          method: "POST",
          headers: sessionAuthHeaders({ json: false }),
          body: form,
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Could not upload image");

        const url = data.data?.image_url || "";
        setVehicleImageUrl(url);
        setImagePreview(url);
        setImageFile(null);
        imageReviewRequired = Boolean(data.review_required);
      }

      const needsReview = markLocalPendingReview(
        Boolean(colorData.review_required) || imageReviewRequired
      );
      if (setupComplete) {
        await Swal.fire({
          icon: "success",
          title: needsReview ? "Saved — pending review" : "Photo & color saved",
          text: needsReview
            ? "Photo and color saved. An admin must verify your account again before you can receive jobs."
            : "Your vehicle photo and color were updated.",
          confirmButtonColor: HOME.gold,
          timer: needsReview ? 2200 : 1600,
          showConfirmButton: false,
        });
        setView("summary");
      } else {
        setStep(7);
      }
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Could not save photo",
        text: err.message,
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const uploadDocument = async () => {
    if (!vehicleId) {
      await Swal.fire({
        icon: "warning",
        title: "Add a vehicle first",
        text: "Complete the vehicle step before uploading documents.",
        confirmButtonColor: HOME.gold,
      });
      setStep(4);
      return;
    }
    if (!docFile) {
      await Swal.fire({
        icon: "warning",
        title: "Document required",
        text: "Choose a document file to upload.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }

    setBusy(true);
    try {
      const form = new FormData();
      form.append("document", docFile);
      form.append("document_type", docType);
      if (docNumber.trim()) form.append("document_number", docNumber.trim());
      if (docExpiresAt) form.append("expires_at", docExpiresAt);

      const res = await fetch(`/api/vehicles/${vehicleId}/documents`, {
        method: "POST",
        headers: sessionAuthHeaders({ json: false }),
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not upload document");

      setDocuments((prev) => [...prev, data.data]);
      setDocFile(null);
      setDocNumber("");
      setDocExpiresAt("");
      const needsReview = markLocalPendingReview(Boolean(data.review_required));

      await Swal.fire({
        icon: "success",
        title: needsReview ? "Uploaded — pending review" : "Document uploaded",
        text: needsReview
          ? "Document added. An admin must verify your account again before you can receive jobs."
          : "Document added to your vehicle setup.",
        confirmButtonColor: HOME.gold,
        timer: needsReview ? 2200 : 1400,
        showConfirmButton: false,
      });
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Document upload failed",
        text: err.message,
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const finishDocuments = async () => {
    if (!documents.length) {
      await Swal.fire({
        icon: "warning",
        title: "Add at least one document",
        text: "Upload logbook, insurance or another vehicle document.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }

    clearSetupBootstrapCache();
    setStep(8);
    await Swal.fire({
      icon: "success",
      title: "Documents saved",
      text: "Next, add the bank account where LODIT will send your earnings.",
      confirmButtonColor: HOME.gold,
      timer: 1500,
      showConfirmButton: false,
    });
  };

  const savePaymentAccount = async () => {
    const businessName = String(paymentAccount.business_name || "").trim();
    const accountName = String(paymentAccount.account_name || "").trim();
    const bankCode = String(paymentAccount.bank_code || "").trim();
    const accountNumber = String(paymentAccount.account_number || "").replace(/[\s-]/g, "");

    if (!businessName || !accountName || !bankCode || !/^\d{5,20}$/.test(accountNumber)) {
      await Swal.fire({
        icon: "warning",
        title: "Payout details incomplete",
        text: "Enter your legal/business name, account holder name, bank, and a valid account number.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/drivers/me/payment-account", {
        method: "PUT",
        headers: sessionAuthHeaders(),
        body: JSON.stringify({
          account_type: paymentAccount.account_type || "individual",
          business_name: businessName,
          account_name: accountName,
          bank_code: bankCode,
          account_number: accountNumber,
          account_email: String(paymentAccount.account_email || "").trim() || null,
          account_phone: String(paymentAccount.account_phone || "").trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Could not save payout details");
      }

      const saved = data.data?.account;
      setHasPaymentAccount(true);
      if (saved) {
        setPaymentAccount((prev) => ({
          ...prev,
          ...saved,
          account_number: saved.account_number || prev.account_number,
          account_number_masked: saved.account_number_masked || prev.account_number_masked,
          verification_status: saved.verification_status || "pending",
        }));
      }

      const firstCompletion = !setupComplete;
      setSetupComplete(true);
      setVerificationStatus((prev) => prev || "pending");
      setView("summary");
      clearSetupBootstrapCache();

      await Swal.fire({
        icon: "success",
        title: firstCompletion ? "Setup complete" : "Payout details saved",
        text: firstCompletion
          ? "Review your details below. An admin will verify your account next."
          : "Your bank payout details are up to date.",
        confirmButtonColor: HOME.gold,
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Could not save payout details",
        text: err.message,
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const primaryAction =
    step === 1
      ? continuePhotoStep
      : step === 2
        ? continueLicenseStep
        : step === 3
          ? saveProfile
          : step === 4
            ? saveVehicle
            : step === 5
              ? saveCost
              : step === 6
                ? saveImage
                : step === 7
                  ? finishDocuments
                  : savePaymentAccount;
  const primaryLabel =
    step === 8
      ? "Finish setup"
      : step === 7
        ? "Save & continue"
        : step === 6
          ? "Save photo & continue"
          : step === 1 || step === 2
            ? "Continue"
            : "Save & continue";

  const vehicleTypeName =
    vehicleTypes.find((t) => t.id === vehicle.vehicle_type_id)?.name || "—";
  const statusInfo = verificationMeta(verificationStatus);

  useEffect(() => {
    setMaxReachedStep((prev) => Math.max(prev, step));
    setHelpOpen(false);
  }, [step]);

  // If they already have a saved photo but no color yet, suggest from that image.
  useEffect(() => {
    if (step !== 6) return;
    if (String(vehicle.color || "").trim()) return;
    const src = imagePreview || vehicleImageUrl;
    if (!src || detectedColor || colorDetecting) return;
    analyzeVehicleColor(src, { autoApply: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, imagePreview, vehicleImageUrl]);

  useEffect(() => {
    if (step !== 8) return;
    if (paymentBanks.length) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/drivers/payment-banks", {
          headers: sessionAuthHeaders(),
        });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && data.success) {
          setPaymentBanks(data.data?.banks || []);
        }
      } catch {
        /* ignore — bank list optional until save */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [step, paymentBanks.length]);

  const goToStep = (n) => {
    const next = Math.min(TOTAL_STEPS, Math.max(1, Number(n) || 1));
    setStep(next);
    setView("wizard");
  };

  const openStep = (n) => {
    goToStep(n);
  };

  const isSummary = view === "summary";
  const isBoot = view === "boot" || bootstrapping;

  if (isBoot) {
    const sk = { bgcolor: "rgba(11,31,58,0.06)" };
    return (
      <Box
        sx={{
          width: "100%",
          maxWidth: "100%",
          boxSizing: "border-box",
          px: { xs: 1, sm: 1.5, md: 2 },
          pt: 0.25,
          pb: { xs: 1, sm: 1.5, md: 2 },
          display: "flex",
          flexDirection: "column",
          fontFamily: HOME.fontBody,
          color: HOME.navyDeep,
          minHeight: { xs: "calc(100dvh - 64px)", sm: "calc(100dvh - 72px)" },
          height: { xs: "calc(100dvh - 64px)", sm: "calc(100dvh - 72px)" },
          overflow: "hidden",
          background: `
            radial-gradient(ellipse 70% 45% at 100% 0%, rgba(241,90,34,0.12) 0%, transparent 55%),
            radial-gradient(ellipse 55% 40% at 0% 100%, rgba(22,50,90,0.1) 0%, transparent 50%),
            linear-gradient(180deg, #F4F7FB 0%, #EEF2F7 100%)
          `,
        }}
      >
        <Box
          sx={{
            width: "100%",
            flex: 1,
            minHeight: 0,
            boxSizing: "border-box",
            px: { xs: 1.15, sm: 1.5, md: 1.75, lg: 2 },
            pt: { xs: 0.75, sm: 0.85, md: 1 },
            pb: { xs: 1.15, sm: 1.5, md: 1.75, lg: 2 },
            borderRadius: { xs: 2.5, sm: 3.5 },
            bgcolor: "rgba(255,255,255,0.82)",
            border: "1px solid rgba(11,31,58,0.07)",
            display: "grid",
            gridTemplateRows: "auto minmax(0, 1fr) auto",
            gap: { xs: 0.75, md: 1 },
            overflow: "hidden",
          }}
        >
          {/* Header — matches real step title + step chips row */}
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={{ xs: 1, md: 1.5 }}
            alignItems={{ md: "center" }}
            justifyContent="space-between"
            sx={{ width: "100%", flexShrink: 0 }}
          >
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Skeleton variant="text" animation="wave" width={92} height={12} sx={sk} />
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.35 }}>
                <Skeleton
                  variant="rounded"
                  animation="wave"
                  sx={{ width: { xs: 180, sm: 260 }, height: { xs: 24, sm: 28 }, borderRadius: 1.5, ...sk }}
                />
                <Skeleton
                  variant="circular"
                  animation="wave"
                  width={28}
                  height={28}
                  sx={sk}
                />
              </Stack>
            </Box>
            <Stack
              direction="row"
              spacing={{ xs: 0.75, sm: 1 }}
              sx={{ width: { xs: "100%", md: "auto" }, justifyContent: { xs: "space-between", sm: "flex-start" } }}
              useFlexGap
              flexWrap="nowrap"
            >
              {STEP_META.map((item) => (
                <Skeleton
                  key={item.n}
                  variant="rounded"
                  animation="wave"
                  sx={{
                    width: { xs: 34, sm: 72 },
                    height: { xs: 34, sm: 30 },
                    borderRadius: 999,
                    flexShrink: 0,
                    ...sk,
                  }}
                />
              ))}
            </Stack>
          </Stack>

          {/* Body — full-height form grid like the live setup card */}
          <Box
            sx={{
              width: "100%",
              minWidth: 0,
              minHeight: 0,
              height: "100%",
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                sm: "repeat(2, minmax(0, 1fr))",
                md: "repeat(3, minmax(0, 1fr))",
              },
              columnGap: { xs: 0.9, sm: 1.15, md: 1.35 },
              rowGap: { xs: 1.15, sm: 1.3, md: 1.4 },
              alignContent: { xs: "start", md: "space-evenly" },
              px: { xs: 0.5, sm: 1, md: 1.25 },
              pt: { xs: 1.35, sm: 1.5, md: 1.75 },
              pb: { xs: 0.75, md: 1 },
            }}
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <Box key={i} sx={{ minWidth: 0 }}>
                <Skeleton
                  variant="text"
                  animation="wave"
                  width="42%"
                  height={12}
                  sx={{ mb: 0.55, ...sk }}
                />
                <Skeleton
                  variant="rounded"
                  animation="wave"
                  sx={{
                    height: 44,
                    width: "100%",
                    borderRadius: 1.75,
                    ...sk,
                  }}
                />
              </Box>
            ))}
          </Box>

          {/* Footer — Previous + primary CTA */}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.25}
            sx={{
              width: "100%",
              flexShrink: 0,
              pt: { xs: 0.5, md: 0.35 },
              borderTop: "1px solid rgba(11,31,58,0.06)",
            }}
          >
            <Skeleton
              variant="rounded"
              animation="wave"
              sx={{
                width: { xs: "100%", sm: 120 },
                height: 40,
                borderRadius: 2.25,
                ...sk,
              }}
            />
            <Skeleton
              variant="rounded"
              animation="wave"
              sx={{
                width: { xs: "100%", sm: 168 },
                height: 40,
                borderRadius: 2.25,
                ml: { sm: "auto" },
                bgcolor: "rgba(241,90,34,0.16)",
              }}
            />
          </Stack>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
        /* Tight gap under the fixed navbar */
        px: { xs: 1, sm: 1.5, md: 2 },
        pt: 0.25,
        pb: isSummary ? 3 : { xs: 1, sm: 1.5, md: 2 },
        display: "flex",
        flexDirection: "column",
        fontFamily: HOME.fontBody,
        color: HOME.navyDeep,
        /* Lock wizard to the viewport — no page/card scroll; content is densified to fit */
        minHeight: { xs: "calc(100dvh - 64px)", sm: "calc(100dvh - 72px)" },
        height: isSummary ? "auto" : { xs: "calc(100dvh - 64px)", sm: "calc(100dvh - 72px)" },
        overflow: isSummary ? "visible" : "hidden",
        background: `
          radial-gradient(ellipse 70% 45% at 100% 0%, rgba(241,90,34,0.12) 0%, transparent 55%),
          radial-gradient(ellipse 55% 40% at 0% 100%, rgba(22,50,90,0.1) 0%, transparent 50%),
          linear-gradient(180deg, #F4F7FB 0%, #EEF2F7 100%)
        `,
      }}
    >
      <Box
        sx={{
          width: "100%",
          flex: isSummary ? "none" : 1,
          minHeight: isSummary ? "auto" : 0,
          minWidth: 0,
          boxSizing: "border-box",
          px: isSummary
            ? { xs: 1.5, sm: 2, md: 2.5 }
            : { xs: 0.75, sm: 1, md: 1.75, lg: 2 },
          pt: isSummary ? { xs: 1, sm: 1.15, md: 1.25 } : { xs: 0.75, sm: 0.85, md: 1 },
          pb: isSummary ? { xs: 1.5, sm: 2, md: 2.5 } : { xs: 1.15, sm: 1.5, md: 1.75, lg: 2 },
          borderRadius: isSummary ? { xs: 0, sm: 4 } : { xs: 2.5, sm: 3.5 },
          bgcolor: "rgba(255,255,255,0.82)",
          border: "1px solid rgba(11,31,58,0.07)",
          display: "grid",
          /* Wizard: fit viewport. Summary: grow with content so the page can scroll on phones. */
          gridTemplateRows: isSummary ? "auto auto auto" : "auto minmax(0, 1fr) auto",
          gap: { xs: 0.75, md: 1 },
          overflow: isSummary ? "visible" : "hidden",
        }}
      >
        <Stack
          spacing={{ xs: 1, md: 1.25 }}
          sx={{ width: "100%", flexShrink: 0, minWidth: 0 }}
        >
          <Box sx={{ width: "100%", minWidth: 0 }}>
            {!isSummary ? (
              <>
                <Typography
                  sx={{
                    fontSize: "0.62rem",
                    fontWeight: 700,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: HOME.inkSoft,
                    mb: 0.15,
                  }}
                >
                  {bootstrapping
                    ? "Loading your setup…"
                    : `Step ${step} of ${TOTAL_STEPS}`}
                </Typography>
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={0.75}
                  sx={{ minWidth: 0 }}
                >
                  <Typography
                    sx={{
                      fontFamily: HOME.fontDisplay,
                      fontWeight: 800,
                      fontSize: { xs: "1.1rem", sm: "1.25rem", md: "1.35rem" },
                      lineHeight: 1.15,
                      letterSpacing: "-0.02em",
                      minWidth: 0,
                    }}
                    noWrap
                  >
                    {stepTitle}
                  </Typography>
                  <Tooltip title="What to fill on this step">
                    <IconButton
                      size="small"
                      onClick={() => setHelpOpen(true)}
                      aria-label="Step information"
                      sx={{
                        color: HOME.gold,
                        bgcolor: "rgba(241,90,34,0.1)",
                        border: "1px solid rgba(241,90,34,0.18)",
                        width: 28,
                        height: 28,
                        flexShrink: 0,
                        "&:hover": {
                          bgcolor: "rgba(241,90,34,0.18)",
                          color: HOME.navyDeep,
                        },
                      }}
                    >
                      <InfoOutlinedIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </>
              ) : null}
          </Box>

          {!isSummary ? (
            <Stack
              direction="row"
              spacing={{ xs: 0.75, sm: 1 }}
              alignItems="center"
              sx={{
                width: "100%",
                flexShrink: 0,
                justifyContent: { xs: "space-between", sm: "flex-start" },
                flexWrap: { xs: "nowrap", sm: "wrap" },
              }}
              useFlexGap
            >
              {STEP_META.map((item) => {
                const active = step === item.n;
                const reached = item.n <= maxReachedStep || setupComplete;
                const done = reached && item.n !== step;
                const StepIcon = item.Icon;
                return (
                  <Tooltip key={item.n} title={`${item.n}. ${item.label}`} enterDelay={400}>
                    <Box
                      component="button"
                      type="button"
                      aria-label={`Step ${item.n}: ${item.label}`}
                      aria-current={active ? "step" : undefined}
                      onClick={() => openStep(item.n)}
                      sx={{
                        all: "unset",
                        boxSizing: "border-box",
                        cursor: "pointer",
                        flex: { xs: "0 0 auto", sm: "0 0 auto" },
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 0.55,
                        px: { xs: 0, sm: 0.9 },
                        py: { xs: 0, sm: 0.45 },
                        width: { xs: 34, sm: "auto" },
                        height: { xs: 34, sm: "auto" },
                        borderRadius: 999,
                        textAlign: "center",
                        fontSize: { sm: "0.7rem" },
                        fontWeight: 800,
                        bgcolor: active
                          ? HOME.navyDeep
                          : done
                            ? "rgba(241,90,34,0.12)"
                            : "rgba(255,255,255,0.85)",
                        color: active ? "#fff" : done ? HOME.gold : HOME.inkMuted,
                        border: active
                          ? "1px solid transparent"
                          : "1px solid rgba(11,31,58,0.08)",
                        boxShadow: active
                          ? "0 8px 18px rgba(11,31,58,0.22)"
                          : "0 2px 8px rgba(11,31,58,0.04)",
                        transition: "background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease",
                        "&:hover": {
                          bgcolor: active ? HOME.navyDeep : "rgba(241,90,34,0.18)",
                          color: active ? "#fff" : HOME.navyDeep,
                        },
                        "&:focus-visible": {
                          outline: `2px solid ${HOME.gold}`,
                          outlineOffset: 2,
                        },
                      }}
                    >
                      <StepIcon
                        sx={{
                          display: { xs: "block", sm: "none" },
                          fontSize: 20,
                        }}
                      />
                      <Box
                        component="span"
                        sx={{ display: { xs: "none", sm: "inline" } }}
                      >
                        {item.n}. {item.label}
                      </Box>
                    </Box>
                  </Tooltip>
                );
              })}
            </Stack>
          ) : null}
        </Stack>

        <Box
          sx={{
            width: "100%",
            minWidth: 0,
            minHeight: isSummary ? "auto" : 0,
            height: isSummary ? "auto" : "100%",
            display: "flex",
            alignItems: "stretch",
            justifyContent: "center",
            /* Wizard small: scroll fields inside the card. Summary: let the page scroll. */
            overflowX: "hidden",
            overflowY: isSummary ? "visible" : { xs: "auto", md: "hidden" },
            WebkitOverflowScrolling: "touch",
            overscrollBehavior: isSummary ? "auto" : "contain",
            py: isSummary ? 0 : { xs: 0.5, md: 0.75 },
            px: isSummary ? 0.25 : { xs: 0, md: 0.25 },
            "& > *": {
              width: "100%",
              maxWidth: "100%",
              minHeight: isSummary ? "auto" : 0,
              ...(isSummary ? null : { height: { xs: "auto", md: "100%" } }),
            },
          }}
        >
          {isSummary ? (
            <Stack spacing={{ xs: 1.25, md: 1.5 }} sx={{ width: "100%", minWidth: 0 }}>
              <Box
                sx={{
                  position: "relative",
                  width: "100%",
                  boxSizing: "border-box",
                  p: { xs: 1.75, md: 2 },
                  borderRadius: { xs: 0, sm: 3 },
                  overflow: "hidden",
                  background: HOME.navyGradient,
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.08)",
                  boxShadow: "0 16px 40px rgba(6,20,40,0.22)",
                  "&::before": {
                    content: '""',
                    position: "absolute",
                    inset: 0,
                    background: `
                      radial-gradient(ellipse 70% 80% at 100% 0%, rgba(241,90,34,0.22) 0%, transparent 55%),
                      radial-gradient(ellipse 50% 60% at 0% 100%, rgba(255,255,255,0.08) 0%, transparent 50%)
                    `,
                    pointerEvents: "none",
                  },
                }}
              >
                <Stack
                  direction="row"
                  spacing={1.5}
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{ position: "relative", zIndex: 1, width: "100%" }}
                >
                  <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="flex-start"
                    sx={{ minWidth: 0, flex: 1 }}
                  >
                    <Box
                      sx={{
                        width: 42,
                        height: 42,
                        borderRadius: "14px",
                        flexShrink: 0,
                        display: "grid",
                        placeItems: "center",
                        bgcolor: "rgba(255,255,255,0.12)",
                        border: "1px solid rgba(255,255,255,0.16)",
                        color: statusInfo.accent,
                      }}
                    >
                      {verificationStatus === "verified" ? (
                        <CheckCircleRoundedIcon sx={{ fontSize: 22 }} />
                      ) : verificationStatus === "rejected" ? (
                        <CancelRoundedIcon sx={{ fontSize: 22 }} />
                      ) : (
                        <HourglassTopRoundedIcon sx={{ fontSize: 22 }} />
                      )}
                    </Box>

                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography
                        sx={{
                          fontSize: "0.65rem",
                          fontWeight: 800,
                          letterSpacing: "0.14em",
                          textTransform: "uppercase",
                          color: "rgba(255,255,255,0.55)",
                          mb: 0.45,
                        }}
                      >
                        Account status
                      </Typography>
                      <Typography
                        sx={{
                          fontFamily: HOME.fontDisplay,
                          fontWeight: 800,
                          fontSize: { xs: "1.05rem", md: "1.15rem" },
                          letterSpacing: "-0.02em",
                          lineHeight: 1.2,
                          color: "#fff",
                        }}
                      >
                        {verificationStatus === "verified"
                          ? "Live ready"
                          : verificationStatus === "rejected"
                            ? "Action needed"
                            : "In review"}
                      </Typography>
                    </Box>
                  </Stack>

                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.85,
                      borderRadius: 999,
                      bgcolor: "rgba(255,255,255,0.14)",
                      border: "1px solid rgba(255,255,255,0.22)",
                      color: "#fff",
                      fontWeight: 800,
                      fontSize: "0.78rem",
                      whiteSpace: "nowrap",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.6,
                      flexShrink: 0,
                      alignSelf: { xs: "flex-start", sm: "center" },
                    }}
                  >
                    {verificationStatus === "verified" ? (
                      <CheckCircleRoundedIcon sx={{ fontSize: 16, color: HOME.gold }} />
                    ) : verificationStatus === "rejected" ? (
                      <CancelRoundedIcon sx={{ fontSize: 16 }} />
                    ) : (
                      <HourglassTopRoundedIcon sx={{ fontSize: 16 }} />
                    )}
                    {statusInfo.label}
                  </Box>
                </Stack>
              </Box>

              <SummarySection
                title="Driver profile"
                statusLabel={
                  profileImageUrl && profile.license_number
                    ? "Steps 1–3 complete"
                    : "Profile still incomplete"
                }
                onEdit={() => openStep(1)}
              >
                <Box
                  sx={{
                    gridColumn: "1 / -1",
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    mb: 0.5,
                  }}
                >
                  <Box
                    sx={{
                      p: "2px",
                      borderRadius: "50%",
                      background: `linear-gradient(135deg, ${HOME.gold} 0%, ${HOME.goldMuted} 100%)`,
                    }}
                  >
                    <Avatar
                      src={profileImageUrl || undefined}
                      alt="Profile"
                      sx={{
                        width: 64,
                        height: 64,
                        bgcolor: HOME.navyDeep,
                        border: "2px solid #fff",
                      }}
                    >
                      {(user?.full_name || "D").trim().charAt(0).toUpperCase()}
                    </Avatar>
                  </Box>
                  <Box>
                    <Typography sx={{ fontWeight: 800 }}>Profile photo</Typography>
                    <Typography sx={{ color: HOME.inkMuted, fontSize: "0.82rem" }}>
                      {profileImageUrl ? "Used in the app header" : "Not uploaded"}
                    </Typography>
                  </Box>
                </Box>
                <SummaryItem label="WhatsApp" value={profile.whatsapp_phone} />
                <SummaryItem label="KRA PIN" value={profile.kra_pin} />
                <SummaryItem label="License number" value={profile.license_number} />
                <SummaryItem label="License class" value={profile.license_class} />
                <SummaryItem label="License expiry" value={profile.license_expiry_date} />
                <SummaryItem label="National ID" value={profile.id_number} />
                <SummaryItem label="Years experience" value={profile.years_experience} />
                <SummaryItem
                  label="Emergency contact"
                  value={profile.emergency_contact_name}
                />
                <SummaryItem
                  label="Emergency phone"
                  value={profile.emergency_contact_phone}
                />
                <SummaryItem label="Transporter legal name" value={profile.transporter_legal_name} />
                <SummaryItem label="Transporter display name" value={profile.transporter_display_name} />
                <SummaryItem
                  label="Business registration"
                  value={profile.transporter_registration_number}
                />
                <SummaryItem label="Tax PIN" value={profile.transporter_tax_pin} />
              </SummarySection>

              <SummarySection
                title="Vehicle"
                statusLabel="Step 4 complete"
                onEdit={() => openStep(4)}
              >
                <SummaryItem label="Vehicle type" value={vehicleTypeName} />
                <SummaryItem label="Registration" value={vehicle.registration_number} />
                <SummaryItem label="Make" value={vehicle.make} />
                <SummaryItem label="Model" value={vehicle.model} />
                <SummaryItem label="Year" value={vehicle.year} />
                <SummaryItem label="Fuel" value={vehicle.fuel_type} />
                <SummaryItem label="Payload (kg)" value={vehicle.payload_kg} />
                <SummaryItem label="Cargo volume (m³)" value={vehicle.cargo_volume_m3} />
              </SummarySection>

              <SummarySection
                title="Cost calculation"
                statusLabel={
                  toNullableNumber(cost.rate_per_km) != null ? "Step 5 complete" : "Step 5 incomplete"
                }
                onEdit={() => openStep(5)}
              >
                <SummaryItem
                  label="Rate per km (KES)"
                  value={cost.rate_per_km || "Not set (required)"}
                />
                <SummaryItem
                  label="Loading fee (KES)"
                  value={cost.loading_fee || "Not set (optional)"}
                />
                <SummaryItem
                  label="Offloading fee (KES)"
                  value={cost.offloading_fee || "Not set (optional)"}
                />
                <SummaryItem
                  label="Fuel consumption (km / L)"
                  value={cost.fuel_consumption_km_per_liter}
                />
                <SummaryItem
                  label="Driver cost / trip (KES)"
                  value={cost.driver_cost_per_trip}
                />
                <SummaryItem
                  label="Maintenance / km (KES)"
                  value={cost.maintenance_cost_per_km}
                />
                <SummaryItem label="Tyre cost / km (KES)" value={cost.tyre_cost_per_km} />
                <SummaryItem
                  label="Depreciation / km (KES)"
                  value={cost.depreciation_cost_per_km}
                />
                <SummaryItem label="Target margin %" value={cost.target_margin_pct} />
                <SummaryItem
                  label="Minimum trip charge (KES)"
                  value={cost.min_trip_charge}
                />
              </SummarySection>

              <SummarySection
                title="Vehicle photo & color"
                statusLabel={
                  vehicleImageUrl && vehicle.color
                    ? "Step 6 complete"
                    : "Step 6 pending"
                }
                onEdit={() => openStep(6)}
              >
                <SummaryItem label="Color" value={vehicle.color || "Not set"} />
                <Box
                  sx={{
                    gridColumn: "1 / -1",
                    display: "flex",
                    gap: 1.5,
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  {vehicleImageUrl ? (
                    <Box
                      component="img"
                      src={vehicleImageUrl}
                      alt="Vehicle"
                      sx={{
                        width: { xs: "100%", sm: 220 },
                        height: 140,
                        objectFit: "cover",
                        borderRadius: 2.5,
                        border: "1px solid rgba(11,31,58,0.08)",
                      }}
                    />
                  ) : (
                    <SummaryItem label="Photo" value="Not uploaded" />
                  )}
                </Box>
              </SummarySection>

              <SummarySection
                title="Vehicle documents"
                statusLabel={
                  documents.length
                    ? `${documents.length} document${documents.length > 1 ? "s" : ""} uploaded`
                    : "Step 7 pending"
                }
                onEdit={() => openStep(7)}
              >
                {documents.length ? (
                  documents.map((doc) => (
                    <Box
                      key={doc.id}
                      sx={{
                        p: 1.5,
                        borderRadius: 2.5,
                        bgcolor: "rgba(255,255,255,0.92)",
                        border: "1px solid rgba(11,31,58,0.08)",
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        minWidth: 0,
                      }}
                    >
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography
                          sx={{
                            fontSize: "0.68rem",
                            fontWeight: 700,
                            letterSpacing: "0.08em",
                            textTransform: "uppercase",
                            color: HOME.inkSoft,
                            mb: 0.35,
                          }}
                        >
                          {documentTypeLabel(doc.document_type)}
                        </Typography>
                        <Typography sx={{ fontWeight: 700, fontSize: "0.92rem" }}>
                          {doc.document_number || "Uploaded"}
                        </Typography>
                      </Box>
                      <Tooltip title="View document">
                        <IconButton
                          size="small"
                          onClick={() => setPreviewDoc(doc)}
                          sx={{
                            color: HOME.gold,
                            bgcolor: "rgba(241,90,34,0.1)",
                            "&:hover": { bgcolor: "rgba(241,90,34,0.18)" },
                          }}
                        >
                          <VisibilityRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  ))
                ) : (
                  <SummaryItem label="Documents" value="None uploaded" />
                )}
              </SummarySection>

              <SummarySection
                title="Payout bank details"
                statusLabel={
                  hasPaymentAccount
                    ? `Step 8 · ${paymentAccount.verification_status || "pending"}`
                    : "Step 8 pending"
                }
                onEdit={() => openStep(8)}
              >
                <SummaryItem
                  label="Account type"
                  value={
                    paymentAccount.account_type === "business" ? "Business" : "Individual"
                  }
                />
                <SummaryItem label="Legal / business name" value={paymentAccount.business_name} />
                <SummaryItem label="Account holder" value={paymentAccount.account_name} />
                <SummaryItem
                  label="Bank"
                  value={
                    paymentBanks.find((b) => b.code === paymentAccount.bank_code)?.name ||
                    paymentAccount.bank_code ||
                    "—"
                  }
                />
                <SummaryItem
                  label="Account number"
                  value={
                    paymentAccount.account_number_masked ||
                    paymentAccount.account_number ||
                    "—"
                  }
                />
                <SummaryItem label="Email" value={paymentAccount.account_email || "—"} />
                <SummaryItem label="Phone" value={paymentAccount.account_phone || "—"} />
              </SummarySection>
            </Stack>
          ) : null}

          {view === "wizard" && step === 1 && (
            <Stack
              spacing={2.25}
              sx={{ width: "100%", maxWidth: "100%", boxSizing: "border-box", px: formSidePad, minWidth: 0 }}
            >
              <Box
                sx={{
                  width: "100%",
                  boxSizing: "border-box",
                  p: { xs: 1.75, md: 2.25 },
                  borderRadius: { xs: 0, sm: 3 },
                  border: "1px solid rgba(11,31,58,0.08)",
                  bgcolor: "rgba(255,255,255,0.92)",
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  alignItems: "center",
                  gap: 2,
                }}
              >
                <Box sx={{ position: "relative", flexShrink: 0 }}>
                  <Box
                    sx={{
                      p: "3px",
                      borderRadius: "50%",
                      background: `linear-gradient(135deg, ${HOME.gold} 0%, ${HOME.goldMuted} 100%)`,
                    }}
                  >
                    <Avatar
                      src={profileImagePreview || profileImageUrl || undefined}
                      alt="Profile"
                      sx={{
                        width: { xs: 96, sm: 108 },
                        height: { xs: 96, sm: 108 },
                        bgcolor: HOME.navyDeep,
                        fontSize: "1.6rem",
                        fontWeight: 800,
                        border: "3px solid #fff",
                      }}
                    >
                      {(user?.full_name || "D").trim().charAt(0).toUpperCase()}
                    </Avatar>
                  </Box>
                  <Stack
                    direction="row"
                    spacing={0.75}
                    sx={{
                      position: "absolute",
                      right: -6,
                      bottom: -6,
                    }}
                  >
                    <Tooltip title="Change photo">
                      <IconButton
                        component="label"
                        disabled={busy}
                        size="small"
                        sx={{
                          bgcolor: "#fff",
                          color: HOME.navyDeep,
                          boxShadow: "0 6px 16px rgba(6,20,40,0.18)",
                          "&:hover": { bgcolor: "#fff", color: HOME.gold },
                        }}
                      >
                        <PhotoCameraRoundedIcon fontSize="small" />
                        <input
                          hidden
                          accept="image/jpeg,image/png,image/webp"
                          type="file"
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            setProfileImageFile(file);
                            if (file) setProfileImagePreview(URL.createObjectURL(file));
                          }}
                        />
                      </IconButton>
                    </Tooltip>
                    {(profileImagePreview || profileImageUrl) && (
                      <Tooltip title="Remove photo">
                        <IconButton
                          disabled={busy}
                          size="small"
                          onClick={deleteProfilePhoto}
                          sx={{
                            bgcolor: "#fff",
                            color: "#B42318",
                            boxShadow: "0 6px 16px rgba(6,20,40,0.18)",
                            "&:hover": { bgcolor: "#fff", color: "#8F1D14" },
                          }}
                        >
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Stack>
                </Box>
                <Box sx={{ minWidth: 0, textAlign: { xs: "center", sm: "left" } }}>
                  <Typography sx={{ fontWeight: 800, fontSize: "1.05rem" }}>
                    Profile photo
                  </Typography>
                  <Typography sx={{ color: HOME.inkMuted, fontSize: "0.88rem", mt: 0.4 }}>
                    This picture appears in the app header beside your name.
                  </Typography>
                  {profileImageFile ? (
                    <Typography sx={{ color: HOME.inkSoft, fontSize: "0.8rem", mt: 0.75 }}>
                      Selected: {profileImageFile.name}
                    </Typography>
                  ) : null}
                </Box>
              </Box>
            </Stack>
          )}

          {view === "wizard" && step === 2 && (
            <Box sx={formGrid3Sx}>
              <SetupField
                label="License number"
                value={profile.license_number}
                onChange={(e) => setProfile((p) => ({ ...p, license_number: e.target.value }))}
                required
              />
              <SetupField
                label="License class"
                value={profile.license_class}
                onChange={(e) => setProfile((p) => ({ ...p, license_class: e.target.value }))}
              />
              <SetupField
                label="License expiry"
                type="date"
                value={profile.license_expiry_date}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, license_expiry_date: e.target.value }))
                }
              />
              <SetupField
                label="National ID"
                value={profile.id_number}
                onChange={(e) => setProfile((p) => ({ ...p, id_number: e.target.value }))}
              />
              <SetupField
                label="Years experience"
                type="number"
                value={profile.years_experience}
                onChange={(e) => setProfile((p) => ({ ...p, years_experience: e.target.value }))}
              />
              <SetupField
                label="WhatsApp phone"
                value={profile.whatsapp_phone}
                onChange={(e) => setProfile((p) => ({ ...p, whatsapp_phone: e.target.value }))}
              />
              <SetupField
                label="KRA PIN"
                value={profile.kra_pin}
                onChange={(e) => setProfile((p) => ({ ...p, kra_pin: e.target.value }))}
              />
            </Box>
          )}

          {view === "wizard" && step === 3 && (
            <Box sx={formGrid3Sx}>
              <SetupField
                label="Emergency contact name"
                value={profile.emergency_contact_name}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, emergency_contact_name: e.target.value }))
                }
              />
              <SetupField
                label="Emergency contact phone"
                value={profile.emergency_contact_phone}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, emergency_contact_phone: e.target.value }))
                }
              />
              <SetupField
                label="Transporter legal name"
                value={profile.transporter_legal_name}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, transporter_legal_name: e.target.value }))
                }
              />
              <SetupField
                label="Transporter display name"
                value={profile.transporter_display_name}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, transporter_display_name: e.target.value }))
                }
              />
              <SetupField
                label="Business registration number"
                value={profile.transporter_registration_number}
                onChange={(e) =>
                  setProfile((p) => ({
                    ...p,
                    transporter_registration_number: e.target.value,
                  }))
                }
              />
              <SetupField
                label="Tax PIN"
                value={profile.transporter_tax_pin}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, transporter_tax_pin: e.target.value }))
                }
              />
            </Box>
          )}

          {view === "wizard" && step === 4 && (
            <Box sx={vehicleFormGridSx}>
              <CatalogSelect
                label="Vehicle type"
                required
                placeholder="Search vehicle type…"
                options={vehicleTypes}
                value={vehicleTypes.find((t) => t.id === vehicle.vehicle_type_id) || null}
                loading={bootstrapping && !vehicleTypes.length}
                getOptionLabel={(o) => o?.name || ""}
                isOptionEqualToValue={(a, b) => a?.id === b?.id}
                renderOptionContent={(o) => (
                  <CatalogOption
                    primary={o.name}
                    secondary={
                      o.min_payload_kg != null || o.max_payload_kg != null
                        ? `Typical payload ${o.min_payload_kg ?? "—"}–${o.max_payload_kg ?? "—"} kg`
                        : o.code
                    }
                    badge={o.code}
                  />
                )}
                onChange={(next) => {
                  const nextTypeId = next?.id || "";
                  // Changing type restarts the cascade: makes → models → year.
                  setSelectedMakeId("");
                  setSelectedModelId("");
                  setCatalogTree(
                    next?.code && catalogTreeMemory.has(next.code)
                      ? catalogTreeMemory.get(next.code)
                      : null
                  );
                  setVehicle((v) => ({
                    ...v,
                    vehicle_type_id: nextTypeId,
                    make: "",
                    model: "",
                    year: "",
                    payload_kg: "",
                    cargo_volume_m3: "",
                  }));
                }}
              />
              <SetupField
                label="Registration number"
                value={vehicle.registration_number}
                onChange={(e) =>
                  setVehicle((v) => ({
                    ...v,
                    registration_number: e.target.value.toUpperCase(),
                  }))
                }
                required
                sx={{
                  ...fieldSx,
                  "& .MuiOutlinedInput-root": {
                    ...fieldSx["& .MuiOutlinedInput-root"],
                    minHeight: 44,
                  },
                }}
              />
              <CatalogSelect
                label="Make"
                required
                placeholder={
                  !selectedTypeCode
                    ? "Select vehicle type first"
                    : catalogTreeLoading
                      ? "Preparing makes…"
                      : "Search make for this type…"
                }
                disabled={!selectedTypeCode || catalogTreeLoading}
                loading={catalogTreeLoading}
                options={
                  selectedTypeCode
                    ? [
                        ...catalogMakes,
                        {
                          id: CATALOG_OTHER,
                          name: "Other / custom",
                          country: null,
                          __other: true,
                        },
                      ]
                    : []
                }
                value={
                  selectedMakeId === CATALOG_OTHER
                    ? { id: CATALOG_OTHER, name: "Other / custom", country: null, __other: true }
                    : catalogMakes.find((m) => m.id === selectedMakeId) || null
                }
                getOptionLabel={(o) => o?.name || ""}
                isOptionEqualToValue={(a, b) => a?.id === b?.id}
                renderOptionContent={(o) =>
                  o.__other ? (
                    <CatalogOption
                      primary="Other / custom"
                      secondary="Enter a make that is not in the catalog"
                      badge="Custom"
                    />
                  ) : (
                    <CatalogOption
                      primary={o.name}
                      secondary={
                        o.country
                          ? `Origin · ${o.country}`
                          : `Makes for ${selectedTypeCode.replace(/_/g, " ")}`
                      }
                      badge={selectedTypeCode}
                    />
                  )
                }
                onChange={(next) => {
                  const nextId = next?.id || "";
                  setSelectedMakeId(nextId);
                  setSelectedModelId("");
                  if (!nextId || nextId === CATALOG_OTHER) {
                    setVehicle((v) => ({
                      ...v,
                      make: "",
                      model: "",
                      year: "",
                      payload_kg: "",
                      cargo_volume_m3: "",
                    }));
                  } else {
                    setVehicle((v) => ({
                      ...v,
                      make: next.name || "",
                      model: "",
                      year: "",
                      payload_kg: "",
                      cargo_volume_m3: "",
                    }));
                  }
                }}
                helperText={
                  selectedTypeCode && !catalogTreeLoading && !catalogMakes.length
                    ? "No catalog makes — use Other / custom"
                    : undefined
                }
              />
              {makeIsOther ? (
                <SetupField
                  label="Custom make"
                  value={vehicle.make}
                  onChange={(e) => setVehicle((v) => ({ ...v, make: e.target.value }))}
                  required
                  sx={{
                    ...fieldSx,
                    "& .MuiOutlinedInput-root": {
                      ...fieldSx["& .MuiOutlinedInput-root"],
                      minHeight: 44,
                    },
                  }}
                />
              ) : null}
              <CatalogSelect
                label="Model"
                required
                placeholder={
                  !selectedTypeCode
                    ? "Select vehicle type first"
                    : catalogTreeLoading
                      ? "Preparing models…"
                      : selectedMakeId
                        ? "Search model…"
                        : "Select make first"
                }
                disabled={!selectedMakeId || catalogTreeLoading}
                options={
                  selectedMakeId
                    ? [
                        ...catalogModels,
                        {
                          id: CATALOG_OTHER,
                          name: "Other / custom",
                          body_style: null,
                          vehicle_type_code: null,
                          __other: true,
                        },
                      ]
                    : []
                }
                value={
                  selectedModelId === CATALOG_OTHER
                    ? {
                        id: CATALOG_OTHER,
                        name: "Other / custom",
                        body_style: null,
                        vehicle_type_code: null,
                        __other: true,
                      }
                    : catalogModels.find((m) => m.id === selectedModelId) || null
                }
                getOptionLabel={(o) => o?.name || ""}
                isOptionEqualToValue={(a, b) => a?.id === b?.id}
                renderOptionContent={(o) =>
                  o.__other ? (
                    <CatalogOption
                      primary="Other / custom"
                      secondary="Enter a model that is not listed"
                      badge="Custom"
                    />
                  ) : (
                    <CatalogOption
                      primary={o.name}
                      secondary={[o.body_style, o.vehicle_type_code?.replace(/_/g, " ")]
                        .filter(Boolean)
                        .join(" · ")}
                      badge={o.vehicle_type_code}
                    />
                  )
                }
                onChange={(next) => {
                  const nextId = next?.id || "";
                  setSelectedModelId(nextId);
                  if (!nextId || nextId === CATALOG_OTHER) {
                    setVehicle((v) => ({
                      ...v,
                      model: "",
                      year: "",
                      payload_kg: "",
                      cargo_volume_m3: "",
                    }));
                  } else {
                    setVehicle((v) => ({
                      ...v,
                      model: next.name || "",
                      year: "",
                      payload_kg: "",
                      cargo_volume_m3: "",
                    }));
                  }
                }}
              />
              {modelIsOther ? (
                <SetupField
                  label="Custom model"
                  value={vehicle.model}
                  onChange={(e) => setVehicle((v) => ({ ...v, model: e.target.value }))}
                  required
                  sx={{
                    ...fieldSx,
                    "& .MuiOutlinedInput-root": {
                      ...fieldSx["& .MuiOutlinedInput-root"],
                      minHeight: 44,
                    },
                  }}
                />
              ) : null}
              {useCatalogSpecs ? (
                <CatalogSelect
                  label="Year"
                  placeholder={
                    selectedModelId ? "Select year from catalog…" : "Select model first"
                  }
                  disabled={!selectedModelId}
                  options={catalogYears.map((y) => ({
                    id: String(y),
                    label: String(y),
                    year: y,
                  }))}
                  value={
                    vehicle.year
                      ? {
                          id: String(vehicle.year),
                          label: String(vehicle.year),
                          year: Number(vehicle.year),
                        }
                      : null
                  }
                  getOptionLabel={(o) => o?.label || ""}
                  isOptionEqualToValue={(a, b) => a?.id === b?.id}
                  renderOptionContent={(o) => {
                    const match = catalogSpecs.find(
                      (s) => o.year >= Number(s.year_from) && o.year <= Number(s.year_to)
                    );
                    return (
                      <CatalogOption
                        primary={o.label}
                        secondary={
                          match
                            ? `${match.payload_kg ?? "—"} kg · ${match.cargo_volume_m3 ?? "—"} m³`
                            : "Catalog year"
                        }
                      />
                    );
                  }}
                  onChange={(next) => {
                    const year = next?.id || "";
                    setVehicle((v) => ({
                      ...v,
                      year,
                      payload_kg: "",
                      cargo_volume_m3: "",
                    }));
                    if (!year) return;
                    const y = Number(year);
                    const match = catalogSpecs.find(
                      (s) => y >= Number(s.year_from) && y <= Number(s.year_to)
                    );
                    if (match) applySpecFields(match);
                  }}
                  helperText={
                    selectedModelId && !catalogYears.length
                      ? "No catalog years for this model"
                      : undefined
                  }
                />
              ) : (
                <SetupField
                  label="Year"
                  type="number"
                  value={vehicle.year}
                  onChange={(e) => setVehicle((v) => ({ ...v, year: e.target.value }))}
                  sx={{
                    ...fieldSx,
                    "& .MuiOutlinedInput-root": {
                      ...fieldSx["& .MuiOutlinedInput-root"],
                      minHeight: 44,
                    },
                  }}
                />
              )}
              <CatalogSelect
                label="Fuel"
                placeholder="Select fuel…"
                options={[
                  { id: "diesel", name: "Diesel", detail: "Most commercial fleet" },
                  { id: "petrol", name: "Petrol", detail: "Light commercial / boda" },
                  { id: "hybrid", name: "Hybrid", detail: "Mixed powertrain" },
                  { id: "electric", name: "Electric", detail: "EV / battery" },
                ]}
                value={
                  vehicle.fuel_type
                    ? {
                        id: vehicle.fuel_type,
                        name:
                          vehicle.fuel_type.charAt(0).toUpperCase() +
                          vehicle.fuel_type.slice(1),
                        detail: "",
                      }
                    : null
                }
                getOptionLabel={(o) => o?.name || ""}
                isOptionEqualToValue={(a, b) => a?.id === b?.id}
                renderOptionContent={(o) => (
                  <CatalogOption primary={o.name} secondary={o.detail} />
                )}
                onChange={(next) =>
                  setVehicle((v) => ({ ...v, fuel_type: next?.id || "diesel" }))
                }
              />
              {useCatalogSpecs ? (
                <CatalogSelect
                  label="Payload (kg)"
                  placeholder={
                    vehicle.year ? "Select payload from catalog…" : "Select year first"
                  }
                  disabled={!vehicle.year}
                  options={payloadOptions}
                  value={
                    payloadOptions.find((o) => o.value === String(vehicle.payload_kg)) || null
                  }
                  getOptionLabel={(o) => o?.label || ""}
                  isOptionEqualToValue={(a, b) => a?.id === b?.id}
                  renderOptionContent={(o) => (
                    <CatalogOption
                      primary={o.label}
                      secondary={
                        o.cargo_volume_m3 != null
                          ? `Cargo ${o.cargo_volume_m3} m³ · ${o.fuel_type || "—"}`
                          : "From vehicle catalog"
                      }
                    />
                  )}
                  onChange={(next) => {
                    if (!next) {
                      setVehicle((v) => ({ ...v, payload_kg: "" }));
                      return;
                    }
                    setVehicle((v) => ({
                      ...v,
                      payload_kg: next.value,
                      cargo_volume_m3:
                        next.cargo_volume_m3 != null
                          ? String(next.cargo_volume_m3)
                          : v.cargo_volume_m3,
                      fuel_type: next.fuel_type || v.fuel_type,
                    }));
                    if (next.fuel_consumption_km_per_liter != null) {
                      setCost((c) => ({
                        ...c,
                        fuel_consumption_km_per_liter: String(
                          next.fuel_consumption_km_per_liter
                        ),
                      }));
                    }
                  }}
                  helperText={
                    vehicle.year && !payloadOptions.length
                      ? "No payload in catalog for this year"
                      : undefined
                  }
                />
              ) : (
                <SetupField
                  label="Payload (kg)"
                  type="number"
                  value={vehicle.payload_kg}
                  onChange={(e) => setVehicle((v) => ({ ...v, payload_kg: e.target.value }))}
                  sx={{
                    ...fieldSx,
                    "& .MuiOutlinedInput-root": {
                      ...fieldSx["& .MuiOutlinedInput-root"],
                      minHeight: 44,
                    },
                  }}
                />
              )}
              {useCatalogSpecs ? (
                <CatalogSelect
                  label="Cargo volume (m³)"
                  placeholder={
                    vehicle.year ? "Select cargo volume from catalog…" : "Select year first"
                  }
                  disabled={!vehicle.year}
                  options={cargoOptions}
                  value={
                    cargoOptions.find((o) => o.value === String(vehicle.cargo_volume_m3)) ||
                    null
                  }
                  getOptionLabel={(o) => o?.label || ""}
                  isOptionEqualToValue={(a, b) => a?.id === b?.id}
                  renderOptionContent={(o) => (
                    <CatalogOption
                      primary={o.label}
                      secondary={
                        o.payload_kg != null
                          ? `Payload ${Number(o.payload_kg).toLocaleString()} kg · ${o.fuel_type || "—"}`
                          : "From vehicle catalog"
                      }
                    />
                  )}
                  onChange={(next) => {
                    if (!next) {
                      setVehicle((v) => ({ ...v, cargo_volume_m3: "" }));
                      return;
                    }
                    setVehicle((v) => ({
                      ...v,
                      cargo_volume_m3: next.value,
                      payload_kg:
                        next.payload_kg != null ? String(next.payload_kg) : v.payload_kg,
                      fuel_type: next.fuel_type || v.fuel_type,
                    }));
                    if (next.fuel_consumption_km_per_liter != null) {
                      setCost((c) => ({
                        ...c,
                        fuel_consumption_km_per_liter: String(
                          next.fuel_consumption_km_per_liter
                        ),
                      }));
                    }
                  }}
                  helperText={
                    vehicle.year && !cargoOptions.length
                      ? "No cargo volume in catalog for this year"
                      : undefined
                  }
                />
              ) : (
                <SetupField
                  label="Cargo volume (m³)"
                  type="number"
                  value={vehicle.cargo_volume_m3}
                  onChange={(e) =>
                    setVehicle((v) => ({ ...v, cargo_volume_m3: e.target.value }))
                  }
                  sx={{
                    ...fieldSx,
                    "& .MuiOutlinedInput-root": {
                      ...fieldSx["& .MuiOutlinedInput-root"],
                      minHeight: 44,
                    },
                  }}
                />
              )}
            </Box>
          )}

          {view === "wizard" && step === 5 && (
            <Box sx={formGrid3Sx}>
              <SetupField
                label="Your rate per km (KES) *"
                type="number"
                value={cost.rate_per_km}
                onChange={(e) => setCost((c) => ({ ...c, rate_per_km: e.target.value }))}
              />
              <SetupField
                label="Loading fee (KES)"
                type="number"
                value={cost.loading_fee}
                onChange={(e) => setCost((c) => ({ ...c, loading_fee: e.target.value }))}
              />
              <SetupField
                label="Offloading fee (KES)"
                type="number"
                value={cost.offloading_fee}
                onChange={(e) => setCost((c) => ({ ...c, offloading_fee: e.target.value }))}
              />
              <SetupField
                label="Fuel consumption (km / L)"
                type="number"
                value={cost.fuel_consumption_km_per_liter}
                onChange={(e) =>
                  setCost((c) => ({
                    ...c,
                    fuel_consumption_km_per_liter: e.target.value,
                  }))
                }
              />
              <SetupField
                label="Driver cost / trip (KES)"
                type="number"
                value={cost.driver_cost_per_trip}
                onChange={(e) => setCost((c) => ({ ...c, driver_cost_per_trip: e.target.value }))}
              />
              <SetupField
                label="Maintenance / km (KES)"
                type="number"
                value={cost.maintenance_cost_per_km}
                onChange={(e) =>
                  setCost((c) => ({ ...c, maintenance_cost_per_km: e.target.value }))
                }
              />
              <SetupField
                label="Tyre cost / km (KES)"
                type="number"
                value={cost.tyre_cost_per_km}
                onChange={(e) => setCost((c) => ({ ...c, tyre_cost_per_km: e.target.value }))}
              />
              <SetupField
                label="Depreciation / km (KES)"
                type="number"
                value={cost.depreciation_cost_per_km}
                onChange={(e) =>
                  setCost((c) => ({ ...c, depreciation_cost_per_km: e.target.value }))
                }
              />
              <SetupField
                label="Target margin %"
                type="number"
                value={cost.target_margin_pct}
                onChange={(e) => setCost((c) => ({ ...c, target_margin_pct: e.target.value }))}
              />
              <SetupField
                label="Minimum trip charge (KES)"
                type="number"
                value={cost.min_trip_charge}
                onChange={(e) => setCost((c) => ({ ...c, min_trip_charge: e.target.value }))}
              />
            </Box>
          )}

          {view === "wizard" && step === 6 && (
            <Box
              sx={{
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                px: formSidePad,
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1.05fr) minmax(0, 1fr)" },
                gap: { xs: 1.25, md: 1.75 },
                alignItems: "stretch",
                alignContent: "stretch",
                alignSelf: "stretch",
                height: { md: "100%" },
                maxHeight: "100%",
                minHeight: 0,
              }}
            >
              <Stack
                spacing={0.65}
                sx={{
                  minWidth: 0,
                  minHeight: 0,
                  height: { md: "100%" },
                  alignSelf: "stretch",
                }}
              >
                <Typography sx={{ color: HOME.inkMuted, fontSize: "0.78rem", lineHeight: 1.3, flexShrink: 0 }}>
                  Clear photo · JPG, PNG or WEBP · max 8MB
                </Typography>
                {imagePreview || vehicleImageUrl ? (
                  <Box
                    sx={{
                      position: "relative",
                      width: "100%",
                      flex: { xs: "0 0 auto", md: 1 },
                      minHeight: { xs: 120, md: 0 },
                      height: { xs: 140, md: "auto" },
                      borderRadius: 2.5,
                      overflow: "hidden",
                      border: "1px solid rgba(11,31,58,0.1)",
                      bgcolor: "rgba(11,31,58,0.04)",
                    }}
                  >
                    <Box
                      component="img"
                      src={imagePreview || vehicleImageUrl}
                      alt="Vehicle"
                      sx={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        objectPosition: "center",
                        display: "block",
                      }}
                    />
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{
                        position: "absolute",
                        top: 10,
                        right: 10,
                        zIndex: 2,
                      }}
                    >
                      <Tooltip title="Change photo">
                        <IconButton
                          component="label"
                          disabled={busy}
                          size="small"
                          sx={{
                            bgcolor: "rgba(255,255,255,0.94)",
                            color: HOME.navyDeep,
                            boxShadow: "0 8px 20px rgba(6,20,40,0.2)",
                            "&:hover": { bgcolor: "#fff", color: HOME.gold },
                          }}
                        >
                          <PhotoCameraRoundedIcon fontSize="small" />
                          <input
                            hidden
                            accept="image/jpeg,image/png,image/webp"
                            type="file"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              if (file) onVehicleImagePicked(file);
                            }}
                          />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete photo">
                        <IconButton
                          disabled={busy}
                          onClick={deleteImage}
                          size="small"
                          sx={{
                            bgcolor: "rgba(255,255,255,0.94)",
                            color: "#B42318",
                            boxShadow: "0 8px 20px rgba(6,20,40,0.2)",
                            "&:hover": { bgcolor: "#fff", color: "#8F1D14" },
                          }}
                        >
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Box>
                ) : (
                  <Button
                    variant="outlined"
                    component="label"
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      borderRadius: 2.5,
                      flex: { xs: "0 0 auto", md: 1 },
                      minHeight: { xs: 110, md: 0 },
                      height: { md: "100%" },
                      borderColor: "rgba(11,31,58,0.16)",
                      color: HOME.navyDeep,
                      borderStyle: "dashed",
                    }}
                  >
                    Choose vehicle photo
                    <input
                      hidden
                      accept="image/jpeg,image/png,image/webp"
                      type="file"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        if (file) onVehicleImagePicked(file);
                      }}
                    />
                  </Button>
                )}
                {imageFile ? (
                  <Typography sx={{ fontSize: "0.75rem", color: HOME.inkSoft, flexShrink: 0 }}>
                    Selected: {imageFile.name}
                  </Typography>
                ) : null}
              </Stack>

              <Stack spacing={0.7} sx={{ minWidth: 0, height: { md: "100%" }, justifyContent: "flex-start" }}>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                >
                  <Typography
                    sx={{
                      fontWeight: 800,
                      fontSize: "0.82rem",
                      color: HOME.navyDeep,
                    }}
                  >
                    Exterior color
                  </Typography>
                  {vehicle.color ? (
                    <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, fontWeight: 700 }}>
                      {vehicle.color}
                    </Typography>
                  ) : null}
                </Stack>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                  sx={{ minHeight: 22 }}
                >
                  <Typography
                    sx={{
                      fontSize: "0.76rem",
                      color: HOME.inkSoft,
                      fontWeight: 650,
                      lineHeight: 1.35,
                    }}
                  >
                    {colorDetecting
                      ? "Reading colour from photo…"
                      : detectedColor
                        ? `Suggested: ${detectedColor.name}${
                            detectedColor.confidence < 0.45 ? " — please confirm" : ""
                          }`
                        : imagePreview || vehicleImageUrl
                          ? "Pick a colour or re-scan the photo"
                          : "Upload a photo to suggest colour"}
                  </Typography>
                  {(imagePreview || vehicleImageUrl) && (
                    <Button
                      size="small"
                      disabled={busy || colorDetecting}
                      onClick={() =>
                        analyzeVehicleColor(imagePreview || vehicleImageUrl, {
                          autoApply: true,
                          force: true,
                        })
                      }
                      sx={{
                        textTransform: "none",
                        fontWeight: 800,
                        fontSize: "0.72rem",
                        minWidth: 0,
                        px: 1,
                        color: HOME.gold,
                      }}
                    >
                      {colorDetecting ? "Scanning…" : "Re-scan"}
                    </Button>
                  )}
                </Stack>
                {detectedColor?.alternatives?.length > 1 && (
                  <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
                    {detectedColor.alternatives.map((alt) => {
                      const selected =
                        String(vehicle.color || "").toLowerCase() === alt.name.toLowerCase();
                      return (
                        <Box
                          key={`alt-${alt.name}`}
                          component="button"
                          type="button"
                          disabled={busy}
                          onClick={() => setVehicle((v) => ({ ...v, color: alt.name }))}
                          sx={{
                            all: "unset",
                            boxSizing: "border-box",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 0.6,
                            px: 0.9,
                            py: 0.45,
                            borderRadius: 999,
                            border: selected
                              ? `1.5px solid ${HOME.gold}`
                              : "1.5px solid rgba(11,31,58,0.12)",
                            bgcolor: selected ? "rgba(241,90,34,0.1)" : "#fff",
                            fontSize: "0.72rem",
                            fontWeight: 800,
                            color: HOME.navyDeep,
                          }}
                        >
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              borderRadius: "50%",
                              bgcolor: alt.hex,
                              border: "1px solid rgba(11,31,58,0.18)",
                            }}
                          />
                          {alt.name}
                        </Box>
                      );
                    })}
                  </Stack>
                )}
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "repeat(4, minmax(0, 1fr))",
                      sm: "repeat(4, minmax(0, 1fr))",
                      md: "repeat(4, minmax(0, 1fr))",
                    },
                    gap: { xs: 0.65, md: 0.75 },
                  }}
                >
                  {VEHICLE_COLORS.map((swatch) => {
                    const selected =
                      String(vehicle.color || "").toLowerCase() === swatch.name.toLowerCase();
                    return (
                      <Box
                        key={swatch.name}
                        component="button"
                        type="button"
                        disabled={busy}
                        aria-label={swatch.name}
                        aria-pressed={selected}
                        onClick={() => setVehicle((v) => ({ ...v, color: swatch.name }))}
                        sx={{
                          all: "unset",
                          boxSizing: "border-box",
                          cursor: busy ? "default" : "pointer",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 0.4,
                          p: 0.5,
                          borderRadius: 1.75,
                          border: selected
                            ? `2px solid ${HOME.gold}`
                            : "2px solid transparent",
                          bgcolor: selected ? "rgba(241,90,34,0.08)" : "transparent",
                          transition: "background-color 0.14s ease, border-color 0.14s ease",
                          "&:hover": {
                            bgcolor: selected
                              ? "rgba(241,90,34,0.12)"
                              : "rgba(11,31,58,0.04)",
                          },
                          "&:focus-visible": {
                            outline: `2px solid ${HOME.gold}`,
                            outlineOffset: 2,
                          },
                        }}
                      >
                        <Box
                          sx={{
                            width: { xs: 22, md: 24 },
                            height: { xs: 22, md: 24 },
                            borderRadius: "50%",
                            bgcolor: swatch.hex,
                            border: `1.5px solid ${swatch.border}`,
                            boxShadow: selected
                              ? "0 0 0 2px #fff, 0 4px 10px rgba(6,20,40,0.16)"
                              : "0 1px 4px rgba(6,20,40,0.1)",
                          }}
                        />
                        <Typography
                          sx={{
                            fontSize: "0.64rem",
                            fontWeight: selected ? 800 : 650,
                            color: selected ? HOME.navyDeep : HOME.inkMuted,
                            textAlign: "center",
                            lineHeight: 1.1,
                          }}
                        >
                          {swatch.name}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
                <SetupField
                  label="Or type a color"
                  value={
                    VEHICLE_COLORS.some(
                      (c) => c.name.toLowerCase() === String(vehicle.color || "").toLowerCase()
                    )
                      ? ""
                      : vehicle.color
                  }
                  onChange={(e) => setVehicle((v) => ({ ...v, color: e.target.value }))}
                  placeholder="e.g. Navy blue"
                  sx={{
                    ...fieldSx,
                    mt: 0.15,
                    "& .MuiOutlinedInput-root": {
                      ...fieldSx["& .MuiOutlinedInput-root"],
                      minHeight: 44,
                    },
                  }}
                />
              </Stack>
            </Box>
          )}

          {view === "wizard" && step === 7 && (
            <Stack
              spacing={2}
              sx={{ width: "100%", maxWidth: "100%", boxSizing: "border-box", px: formSidePad, minWidth: 0 }}
            >
              <Box
                sx={{
                  width: "100%",
                  boxSizing: "border-box",
                  p: { xs: 1.75, md: 2.25 },
                  borderRadius: { xs: 0, sm: 3 },
                  border: "1px solid rgba(11,31,58,0.08)",
                  bgcolor: "rgba(255,255,255,0.9)",
                  boxShadow: "0 10px 28px rgba(11,31,58,0.05)",
                }}
              >
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1.25}
                  alignItems={{ sm: "center" }}
                  sx={{ mb: 2 }}
                >
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: "14px",
                      display: "grid",
                      placeItems: "center",
                      bgcolor: "rgba(241,90,34,0.12)",
                      color: HOME.gold,
                      flexShrink: 0,
                    }}
                  >
                    <UploadFileRoundedIcon />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: "1rem" }}>
                      Upload vehicle documents
                    </Typography>
                    <Typography sx={{ color: HOME.inkMuted, fontSize: "0.86rem", mt: 0.25 }}>
                      PDF or image · add logbook, insurance, inspection or road license
                    </Typography>
                  </Box>
                </Stack>

                <Box
                  sx={{
                    width: "100%",
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "1fr",
                      md: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto auto",
                    },
                    gap: 1.25,
                    alignItems: "stretch",
                  }}
                >
                  <SetupField
                    select
                    label="Document type"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                  >
                    {DOCUMENT_TYPES.map((t) => (
                      <MenuItem key={t.value} value={t.value}>
                        {t.label}
                      </MenuItem>
                    ))}
                  </SetupField>
                  <SetupField
                    label="Document number (optional)"
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                  />
                  <SetupField
                    label="Expiry date"
                    type="date"
                    value={docExpiresAt}
                    onChange={(e) => setDocExpiresAt(e.target.value)}
                  />
                  <Button
                    variant="outlined"
                    component="label"
                    startIcon={<InsertDriveFileRoundedIcon />}
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      borderRadius: 2.5,
                      px: 2,
                      height: { xs: 48, md: 52 },
                      borderColor: "rgba(11,31,58,0.16)",
                      color: HOME.navyDeep,
                      whiteSpace: "nowrap",
                      width: { xs: "100%", md: "auto" },
                    }}
                  >
                    {docFile ? "Change file" : "Choose file"}
                    <input
                      hidden
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      type="file"
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    />
                  </Button>
                  <Button
                    variant="contained"
                    disabled={busy || !docFile}
                    onClick={uploadDocument}
                    sx={{
                      textTransform: "none",
                      fontWeight: 800,
                      bgcolor: HOME.gold,
                      borderRadius: 2.5,
                      px: 2.25,
                      height: { xs: 48, md: 52 },
                      width: { xs: "100%", md: "auto" },
                      whiteSpace: "nowrap",
                      boxShadow: "0 8px 18px rgba(241,90,34,0.28)",
                      "&:hover": { bgcolor: HOME.goldMuted },
                    }}
                  >
                    Upload
                  </Button>
                </Box>

                {docFile ? (
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    sx={{
                      mt: 1.5,
                      px: 1.25,
                      py: 1,
                      borderRadius: 2,
                      bgcolor: "rgba(11,31,58,0.04)",
                    }}
                  >
                    {/\.pdf$/i.test(docFile.name) ? (
                      <PictureAsPdfRoundedIcon sx={{ color: "#B42318", fontSize: 20 }} />
                    ) : (
                      <InsertDriveFileRoundedIcon sx={{ color: HOME.navyMid, fontSize: 20 }} />
                    )}
                    <Typography
                      sx={{
                        fontSize: "0.84rem",
                        color: HOME.inkMuted,
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {docFile.name}
                    </Typography>
                  </Stack>
                ) : null}
              </Box>

              {documents.length ? (
                <Box
                  sx={{
                    display: "grid",
                    gap: 1.25,
                    gridTemplateColumns: {
                      xs: "1fr",
                      sm: "repeat(2, minmax(0, 1fr))",
                      lg: "repeat(3, minmax(0, 1fr))",
                    },
                  }}
                >
                  {documents.map((doc) => (
                    <Box
                      key={doc.id}
                      sx={{
                        p: 1.5,
                        borderRadius: 3,
                        border: "1px solid rgba(11,31,58,0.08)",
                        bgcolor: "rgba(255,255,255,0.95)",
                        display: "flex",
                        alignItems: "center",
                        gap: 1.25,
                        minWidth: 0,
                      }}
                    >
                      <Box
                        sx={{
                          width: 42,
                          height: 42,
                          borderRadius: "12px",
                          display: "grid",
                          placeItems: "center",
                          flexShrink: 0,
                          bgcolor: isPdfUrl(doc.document_url)
                            ? "rgba(180,35,24,0.1)"
                            : "rgba(22,50,90,0.08)",
                          color: isPdfUrl(doc.document_url) ? "#B42318" : HOME.navyMid,
                        }}
                      >
                        {isPdfUrl(doc.document_url) ? (
                          <PictureAsPdfRoundedIcon fontSize="small" />
                        ) : (
                          <InsertDriveFileRoundedIcon fontSize="small" />
                        )}
                      </Box>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography
                          sx={{
                            fontWeight: 800,
                            fontSize: "0.9rem",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {documentTypeLabel(doc.document_type)}
                        </Typography>
                        <Typography
                          sx={{
                            color: HOME.inkMuted,
                            fontSize: "0.78rem",
                            mt: 0.2,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {doc.document_number || "No document number"}
                          {doc.expires_at ? ` · Expires ${doc.expires_at}` : ""}
                        </Typography>
                      </Box>
                      <Tooltip title="View document">
                        <IconButton
                          onClick={() => setPreviewDoc(doc)}
                          sx={{
                            color: HOME.gold,
                            bgcolor: "rgba(241,90,34,0.1)",
                            "&:hover": {
                              bgcolor: "rgba(241,90,34,0.18)",
                              color: HOME.goldMuted,
                            },
                          }}
                        >
                          <VisibilityRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box
                  sx={{
                    py: 3,
                    px: 2,
                    borderRadius: 3,
                    border: "1px dashed rgba(11,31,58,0.14)",
                    textAlign: "center",
                    bgcolor: "rgba(11,31,58,0.02)",
                  }}
                >
                  <InsertDriveFileRoundedIcon sx={{ color: HOME.inkSoft, mb: 0.75 }} />
                  <Typography sx={{ color: HOME.inkSoft, fontSize: "0.88rem", fontWeight: 600 }}>
                    No documents uploaded yet
                  </Typography>
                </Box>
              )}
            </Stack>
          )}

          {view === "wizard" && step === 8 && (
            <Stack
              spacing={2}
              sx={{ width: "100%", maxWidth: "100%", boxSizing: "border-box", px: formSidePad, minWidth: 0 }}
            >
              <Box
                sx={{
                  width: "100%",
                  boxSizing: "border-box",
                  p: { xs: 1.75, md: 2.25 },
                  borderRadius: { xs: 0, sm: 3 },
                  border: "1px solid rgba(11,31,58,0.08)",
                  bgcolor: "rgba(255,255,255,0.9)",
                  boxShadow: "0 10px 28px rgba(11,31,58,0.05)",
                }}
              >
                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.75 }}>
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: "14px",
                      display: "grid",
                      placeItems: "center",
                      bgcolor: "rgba(22,163,74,0.12)",
                      color: "#15803d",
                      flexShrink: 0,
                    }}
                  >
                    <AccountBalanceRoundedIcon />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: "1rem" }}>
                      Where should LODIT pay you?
                    </Typography>
                    <Typography sx={{ color: HOME.inkMuted, fontSize: "0.86rem", mt: 0.25 }}>
                      Use a Kenyan bank account. Paystack payouts need a bank account — not M-Pesa alone.
                    </Typography>
                  </Box>
                </Stack>

                <Box sx={formGrid3Sx}>
                  <SetupField
                    select
                    label="Account type *"
                    value={paymentAccount.account_type || "individual"}
                    onChange={(e) =>
                      setPaymentAccount((p) => ({ ...p, account_type: e.target.value }))
                    }
                  >
                    <MenuItem value="individual">Individual driver</MenuItem>
                    <MenuItem value="business">Registered business</MenuItem>
                  </SetupField>
                  <SetupField
                    label={
                      paymentAccount.account_type === "business"
                        ? "Registered business name *"
                        : "Full legal name *"
                    }
                    value={paymentAccount.business_name}
                    onChange={(e) =>
                      setPaymentAccount((p) => ({ ...p, business_name: e.target.value }))
                    }
                  />
                  <SetupField
                    label="Account holder name *"
                    value={paymentAccount.account_name}
                    onChange={(e) =>
                      setPaymentAccount((p) => ({ ...p, account_name: e.target.value }))
                    }
                  />
                  <SetupField
                    select
                    label="Bank *"
                    value={paymentAccount.bank_code}
                    onChange={(e) =>
                      setPaymentAccount((p) => ({ ...p, bank_code: e.target.value }))
                    }
                  >
                    <MenuItem value="">Select bank</MenuItem>
                    {paymentBanks.map((bank) => (
                      <MenuItem key={bank.code} value={bank.code}>
                        {bank.name}
                      </MenuItem>
                    ))}
                  </SetupField>
                  <SetupField
                    label="Bank account number *"
                    value={paymentAccount.account_number}
                    onChange={(e) =>
                      setPaymentAccount((p) => ({
                        ...p,
                        account_number: e.target.value.replace(/[^\d\s-]/g, ""),
                      }))
                    }
                    inputProps={{ inputMode: "numeric", autoComplete: "off" }}
                  />
                  <SetupField
                    label="Account email"
                    type="email"
                    value={paymentAccount.account_email}
                    onChange={(e) =>
                      setPaymentAccount((p) => ({ ...p, account_email: e.target.value }))
                    }
                  />
                  <SetupField
                    label="Phone"
                    value={paymentAccount.account_phone}
                    onChange={(e) =>
                      setPaymentAccount((p) => ({ ...p, account_phone: e.target.value }))
                    }
                  />
                </Box>

                {paymentAccount.verification_status ? (
                  <Typography sx={{ mt: 1.5, fontSize: "0.8rem", color: HOME.inkMuted, fontWeight: 600 }}>
                    Status: {paymentAccount.verification_status}
                    {paymentAccount.account_number_masked
                      ? ` · saved as ${paymentAccount.account_number_masked}`
                      : ""}
                  </Typography>
                ) : null}
              </Box>
            </Stack>
          )}
        </Box>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.25}
          sx={{
            width: "100%",
            flexShrink: 0,
            pt: { xs: 0.5, md: 0.35 },
            borderTop: isSummary ? "none" : "1px solid rgba(11,31,58,0.06)",
            bgcolor: "rgba(255,255,255,0.92)",
            position: "relative",
            zIndex: 2,
          }}
        >
          {isSummary ? (
            <Button
              variant="contained"
              onClick={() => openStep(1)}
              sx={{
                textTransform: "none",
                fontWeight: 800,
                bgcolor: HOME.gold,
                borderRadius: 2.5,
                py: 1.25,
                px: 3,
                boxShadow: "0 10px 24px rgba(241,90,34,0.28)",
                "&:hover": { bgcolor: HOME.goldMuted },
                width: { xs: "100%", sm: "auto" },
                ml: { sm: "auto" },
                mb: { xs: 2.5, sm: 0 },
              }}
            >
              Edit setup
            </Button>
          ) : (
            <>
              {setupComplete ? (
                <Button
                  variant="outlined"
                  disabled={busy}
                  onClick={() => setView("summary")}
                  sx={{
                    textTransform: "none",
                    fontWeight: 700,
                    borderColor: "rgba(11,31,58,0.16)",
                    color: HOME.navyDeep,
                    borderRadius: 2.5,
                    py: 1.2,
                    px: 2.5,
                    width: { xs: "100%", sm: "auto" },
                  }}
                >
                  Back to summary
                </Button>
              ) : step > 1 ? (
                <Button
                  variant="outlined"
                  disabled={busy}
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  sx={{
                    textTransform: "none",
                    fontWeight: 700,
                    borderColor: "rgba(11,31,58,0.16)",
                    color: HOME.navyDeep,
                    borderRadius: 2.25,
                    py: 0.9,
                    px: 2.25,
                    width: { xs: "100%", sm: "auto" },
                  }}
                >
                  Previous
                </Button>
              ) : null}
              <Button
                variant="contained"
                disabled={busy}
                onClick={primaryAction}
                sx={{
                  textTransform: "none",
                  fontWeight: 800,
                  bgcolor: HOME.gold,
                  borderRadius: 2.25,
                  py: 0.95,
                  px: 2.5,
                  boxShadow: "0 8px 18px rgba(241,90,34,0.24)",
                  "&:hover": { bgcolor: HOME.goldMuted },
                  width: { xs: "100%", sm: "auto" },
                  ml: { sm: "auto" },
                }}
              >
                {busy ? (
                  <CircularProgress size={20} color="inherit" />
                ) : setupComplete ? (
                  "Save changes"
                ) : (
                  primaryLabel
                )}
              </Button>
            </>
          )}
        </Stack>
      </Box>

      <Dialog
        open={helpOpen && !isSummary}
        onClose={() => setHelpOpen(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            borderRadius: 3,
            overflow: "hidden",
            bgcolor: "#fff",
            boxShadow: "0 24px 56px rgba(6,20,40,0.26)",
            m: { xs: 1.5, sm: 2 },
            width: { xs: "calc(100% - 24px)", sm: "100%" },
            maxHeight: { xs: "calc(100dvh - 24px)", sm: "calc(100dvh - 48px)" },
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        <Box
          sx={{
            background: HOME.navyGradient,
            color: "#fff",
            px: { xs: 1.75, sm: 2.25 },
            py: 1.5,
            position: "relative",
            flexShrink: 0,
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ position: "absolute", top: 8, right: 8 }}
          >
            <Box
              sx={{
                display: "inline-flex",
                p: 0.3,
                borderRadius: 999,
                bgcolor: "rgba(255,255,255,0.1)",
                border: "1px solid rgba(255,255,255,0.14)",
              }}
            >
              {[
                { code: "en", label: helpUi.english },
                { code: "sw", label: helpUi.kiswahili },
              ].map((opt) => {
                const active = helpLang === opt.code;
                return (
                  <Box
                    key={opt.code}
                    component="button"
                    type="button"
                    onClick={() => setHelpLanguage(opt.code)}
                    aria-pressed={active}
                    sx={{
                      all: "unset",
                      cursor: "pointer",
                      px: 1.1,
                      py: 0.35,
                      borderRadius: 999,
                      fontSize: "0.68rem",
                      fontWeight: 800,
                      letterSpacing: "0.04em",
                      bgcolor: active ? HOME.gold : "transparent",
                      color: active ? "#fff" : "rgba(255,255,255,0.75)",
                      transition: "background-color 0.15s ease, color 0.15s ease",
                    }}
                  >
                    {opt.label}
                  </Box>
                );
              })}
            </Box>
            <IconButton
              onClick={() => setHelpOpen(false)}
              aria-label="Close help"
              size="small"
              sx={{
                color: "rgba(255,255,255,0.85)",
                bgcolor: "rgba(255,255,255,0.08)",
                "&:hover": { bgcolor: "rgba(255,255,255,0.16)" },
              }}
            >
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </Stack>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ pr: 12 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: "12px",
                display: "grid",
                placeItems: "center",
                bgcolor: "rgba(241,90,34,0.22)",
                color: HOME.goldMuted,
                flexShrink: 0,
              }}
            >
              <InfoOutlinedIcon sx={{ fontSize: 18 }} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                sx={{
                  fontSize: "0.66rem",
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: "rgba(255,255,255,0.62)",
                }}
              >
                {helpUi.stepOf(step, TOTAL_STEPS)}
              </Typography>
              <Typography
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 800,
                  fontSize: { xs: "1.05rem", sm: "1.15rem" },
                  lineHeight: 1.2,
                }}
              >
                {stepHelp.title}
              </Typography>
            </Box>
          </Stack>
        </Box>

        <DialogContent
          sx={{
            px: { xs: 1.75, sm: 2.25 },
            py: 1.5,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            gap: 1.25,
          }}
        >
          {stepHelp.required.length ? (
            <Box>
              <Typography
                sx={{
                  fontSize: "0.66rem",
                  fontWeight: 800,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: HOME.gold,
                  mb: 0.35,
                }}
              >
                {helpUi.required}
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    sm: stepHelp.required.length > 1 ? "repeat(2, minmax(0, 1fr))" : "1fr",
                  },
                  columnGap: 1.5,
                  rowGap: 0.25,
                }}
              >
                {stepHelp.required.map((item) => (
                  <HelpFieldRow
                    key={item.label}
                    required
                    label={item.label}
                    detail={item.detail}
                    requiredLabel={helpUi.required}
                    optionalLabel={helpUi.optional}
                  />
                ))}
              </Box>
            </Box>
          ) : null}

          {stepHelp.optional.length ? (
            <Box>
              <Typography
                sx={{
                  fontSize: "0.66rem",
                  fontWeight: 800,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: HOME.inkSoft,
                  mb: 0.35,
                }}
              >
                {helpUi.optional}
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    sm: "repeat(2, minmax(0, 1fr))",
                  },
                  columnGap: 1.5,
                  rowGap: 0.25,
                }}
              >
                {stepHelp.optional.map((item) => (
                  <HelpFieldRow
                    key={item.label}
                    required={false}
                    label={item.label}
                    detail={item.detail}
                    requiredLabel={helpUi.required}
                    optionalLabel={helpUi.optional}
                  />
                ))}
              </Box>
            </Box>
          ) : null}

          <Button
            fullWidth
            variant="contained"
            onClick={() => setHelpOpen(false)}
            sx={{
              mt: 0.25,
              textTransform: "none",
              fontWeight: 800,
              bgcolor: HOME.gold,
              borderRadius: 2.25,
              py: 1,
              flexShrink: 0,
              boxShadow: "0 8px 20px rgba(241,90,34,0.26)",
              "&:hover": { bgcolor: HOME.goldMuted },
            }}
          >
            {helpUi.gotIt}
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        fullWidth
        maxWidth="md"
        PaperProps={{
          sx: {
            borderRadius: 3,
            overflow: "hidden",
            bgcolor: "#fff",
          },
        }}
      >
        <DialogTitle
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
            pr: 1.5,
            fontFamily: HOME.fontDisplay,
            fontWeight: 800,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, fontSize: "1.05rem" }}>
              {documentTypeLabel(previewDoc?.document_type)}
            </Typography>
            <Typography sx={{ color: HOME.inkMuted, fontSize: "0.82rem" }}>
              {previewDoc?.document_number || "No document number"}
              {previewDoc?.expires_at ? ` · Expires ${previewDoc.expires_at}` : ""}
            </Typography>
          </Box>
          <IconButton onClick={() => setPreviewDoc(null)} aria-label="Close preview">
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 0, bgcolor: "rgba(11,31,58,0.04)" }}>
          {previewDoc?.document_url ? (
            isPdfUrl(previewDoc.document_url) ? (
              <Box
                component="iframe"
                title="Document preview"
                src={previewDoc.document_url}
                sx={{
                  width: "100%",
                  height: { xs: "70vh", md: "75vh" },
                  border: 0,
                  display: "block",
                  bgcolor: "#fff",
                }}
              />
            ) : (
              <Box
                sx={{
                  width: "100%",
                  minHeight: { xs: 280, md: 420 },
                  display: "grid",
                  placeItems: "center",
                  p: 2,
                }}
              >
                <Box
                  component="img"
                  src={previewDoc.document_url}
                  alt={documentTypeLabel(previewDoc.document_type)}
                  sx={{
                    maxWidth: "100%",
                    maxHeight: { xs: "65vh", md: "70vh" },
                    objectFit: "contain",
                    borderRadius: 2,
                    boxShadow: "0 12px 28px rgba(11,31,58,0.12)",
                  }}
                />
              </Box>
            )
          ) : null}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
