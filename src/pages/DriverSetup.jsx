import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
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
import ImageRoundedIcon from "@mui/icons-material/ImageRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import AccountCircleRoundedIcon from "@mui/icons-material/AccountCircleRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import RadioButtonUncheckedRoundedIcon from "@mui/icons-material/RadioButtonUncheckedRounded";
import Swal from "sweetalert2";
import { HOME } from "../components/Home/homeShared";
import useLiveLocation from "../hooks/useLiveLocation";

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

function authHeaders(isForm = false) {
  const token = localStorage.getItem("token");
  return {
    Accept: "application/json",
    ...(isForm ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const fieldSx = {
  width: "100%",
  minWidth: 0,
  overflow: "visible",
  fontFamily: HOME.fontBody,
  "& .MuiInputLabel-root": {
    fontFamily: HOME.fontBody,
    fontWeight: 600,
    fontSize: "0.875rem",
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
  },
  "& .MuiInputLabel-root.Mui-focused": {
    color: HOME.navyMid,
    fontWeight: 700,
  },
  "& .MuiOutlinedInput-root": {
    fontFamily: HOME.fontBody,
    fontWeight: 600,
    fontSize: "0.95rem",
    color: HOME.navyDeep,
    bgcolor: "#fff",
    borderRadius: 2,
    minHeight: 48,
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
      py: 1.35,
      px: 1.5,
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
    fontFamily: HOME.fontBody,
    mx: 0.25,
  },
};

/** Labels always float (shrunk) — never sit inside the empty field. */
const fieldLabelProps = { shrink: true };

function SetupField({ InputLabelProps, sx, ...props }) {
  return (
    <TextField
      {...props}
      InputLabelProps={{ ...fieldLabelProps, ...InputLabelProps }}
      sx={sx ? [fieldSx, ...(Array.isArray(sx) ? sx : [sx])] : fieldSx}
    />
  );
}

const formSidePad = { xs: 0.75, sm: 1.25, md: 1.5 };

const formGridSx = {
  width: "100%",
  maxWidth: "100%",
  boxSizing: "border-box",
  px: formSidePad,
  /* Leave room so floating labels on the first row are not clipped */
  pt: { xs: 1.25, sm: 1.35, md: 1.5 },
  overflow: "visible",
  display: "grid",
  gridTemplateColumns: {
    xs: "1fr",
    sm: "repeat(2, minmax(0, 1fr))",
  },
  columnGap: { xs: 1.25, sm: 1.5, md: 1.75 },
  rowGap: { xs: 1.75, sm: 1.85, md: 2 },
  alignContent: "start",
  alignSelf: "stretch",
};

const formGrid3Sx = {
  ...formGridSx,
  gridTemplateColumns: {
    xs: "1fr",
    sm: "repeat(2, minmax(0, 1fr))",
    md: "repeat(3, minmax(0, 1fr))",
  },
  alignContent: { xs: "start", md: "center" },
};

const TOTAL_STEPS = 7;

const STEP_META = [
  { n: 1, label: "Photo", Icon: AccountCircleRoundedIcon },
  { n: 2, label: "License", Icon: BadgeRoundedIcon },
  { n: 3, label: "Business", Icon: BusinessCenterRoundedIcon },
  { n: 4, label: "Vehicle", Icon: DirectionsCarFilledRoundedIcon },
  { n: 5, label: "Costs", Icon: PaymentsRoundedIcon },
  { n: 6, label: "Image", Icon: ImageRoundedIcon },
  { n: 7, label: "Docs", Icon: DescriptionRoundedIcon },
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
        { label: "Color", detail: "Main exterior color" },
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
        { label: "Rangi", detail: "Rangi kuu ya nje" },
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
      title: "Vehicle image",
      required: [
        { label: "Vehicle photo", detail: "Clear JPG, PNG or WEBP (max 8MB)" },
      ],
      optional: [],
    },
    sw: {
      title: "Picha ya gari",
      required: [
        { label: "Picha ya gari", detail: "JPG, PNG au WEBP wazi (max 8MB)" },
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
      color: "#1B7A4E",
      bg: "rgba(27,122,78,0.1)",
      border: "rgba(27,122,78,0.22)",
    };
  }
  if (status === "rejected") {
    return {
      label: "Rejected",
      detail: "Admin rejected this setup. Update your details and wait for another review.",
      color: "#B42318",
      bg: "rgba(180,35,24,0.08)",
      border: "rgba(180,35,24,0.2)",
    };
  }
  return {
    label: "Pending admin review",
    detail: "Your setup is complete. An admin must verify your account before you go live.",
    color: HOME.gold,
    bg: "rgba(241,90,34,0.1)",
    border: "rgba(241,90,34,0.22)",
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
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const [step, setStep] = useState(1);
  const [maxReachedStep, setMaxReachedStep] = useState(1);
  const [view, setView] = useState("wizard");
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
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [hasExistingProfile, setHasExistingProfile] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState("pending");
  const [vehicleTypes, setVehicleTypes] = useState([]);
  const [vehicleId, setVehicleId] = useState("");
  const [vehicleImageUrl, setVehicleImageUrl] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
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

  useLiveLocation({
    enabled: Boolean(user && localStorage.getItem("token")),
  });

  useEffect(() => {
    if (!localStorage.getItem("token") || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (user.role !== "driver" && user.role !== "admin") {
      navigate("/customer/map", { replace: true });
    }
  }, [navigate, user]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [typesRes, meRes] = await Promise.all([
          fetch("/api/vehicles/types", { headers: authHeaders() }),
          fetch("/api/drivers/me", { headers: authHeaders() }),
        ]);

        const typesData = await typesRes.json().catch(() => ({}));
        const types = typesRes.ok && typesData.success ? typesData.data || [] : [];
        if (!cancelled) setVehicleTypes(types);

        const meData = await meRes.json().catch(() => ({}));
        if (cancelled) return;

        if (meRes.status === 404 || meData.code === "DRIVER_ONBOARDING_REQUIRED") {
          if (types[0]?.id) {
            setVehicle((prev) => ({
              ...prev,
              vehicle_type_id: prev.vehicle_type_id || types[0].id,
            }));
          }
          if (requestedSetupStep) {
            setStep(requestedSetupStep);
            setMaxReachedStep((prev) => Math.max(prev, requestedSetupStep));
            setView("wizard");
          }
          return;
        }

        if (!meRes.ok || !meData.success) return;

        const bundle = meData.data;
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
          setVehicle({
            vehicle_type_id: existingVehicle.vehicle_type_id || types[0]?.id || "",
            registration_number: existingVehicle.registration_number || "",
            make: existingVehicle.make || "",
            model: existingVehicle.model || "",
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
        } else if (types[0]?.id) {
          setVehicle((prev) => ({
            ...prev,
            vehicle_type_id: prev.vehicle_type_id || types[0].id,
          }));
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
            existingDocs.length > 0
        );
        const status = existingProfile?.verification_status || "pending";
        setSetupComplete(complete);
        setVerificationStatus(status);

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
        } else {
          setView("summary");
          resumeStep = TOTAL_STEPS;
        }
        setStep(resumeStep);
        const reached = complete
          ? TOTAL_STEPS
          : Math.max(
              resumeStep,
              existingDocs.length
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
          localStorage.setItem("user", JSON.stringify(nextUser));
          window.dispatchEvent(new Event("lodit-auth-user"));
          return nextUser;
        });
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoadingExisting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Hydrate when a specific step is requested from home cards / chips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedSetupStep]);

  useEffect(() => {
    if (!requestedSetupStep) return;
    setStep(requestedSetupStep);
    setMaxReachedStep((prev) => Math.max(prev, requestedSetupStep));
    setView("wizard");
  }, [requestedSetupStep]);

  const stepTitle = useMemo(() => {
    if (step === 1) return "Profile photo";
    if (step === 2) return "License & identity";
    if (step === 3) return "Contacts & business";
    if (step === 4) return "Your vehicle";
    if (step === 5) return "Cost calculation";
    if (step === 6) return "Vehicle image";
    return "Vehicle documents";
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
      localStorage.setItem("user", JSON.stringify(nextUser));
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
        headers: authHeaders(),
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
          headers: authHeaders(),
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
          headers: authHeaders(true),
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
      localStorage.setItem("user", JSON.stringify(nextUser));
      window.dispatchEvent(new Event("lodit-auth-user"));
      setHasExistingProfile(true);
      if (setupComplete) {
        await Swal.fire({
          icon: "success",
          title: "Profile updated",
          text: "Your driver profile and photo were saved.",
          confirmButtonColor: HOME.gold,
          timer: 1600,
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
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not save vehicle");
      if (!vehicleId && data.data?.id) setVehicleId(data.data.id);
      if (setupComplete) {
        await Swal.fire({
          icon: "success",
          title: "Vehicle updated",
          text: "Your vehicle details were saved.",
          confirmButtonColor: HOME.gold,
          timer: 1600,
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
        headers: authHeaders(),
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

      if (setupComplete) {
        await Swal.fire({
          icon: "success",
          title: "Costs updated",
          text: "Your cost calculation changes were saved.",
          confirmButtonColor: HOME.gold,
          timer: 1600,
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
        headers: authHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.message || "Could not delete image");

      clearLocalImage();
      if (setupComplete) setSetupComplete(false);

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
    if (!imageFile && !vehicleImageUrl) {
      await Swal.fire({
        icon: "warning",
        title: "Image required",
        text: "Upload a clear photo of your vehicle.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    if (!imageFile && vehicleImageUrl) {
      if (setupComplete) {
        await Swal.fire({
          icon: "success",
          title: "Image saved",
          text: "Your vehicle image is already on file.",
          confirmButtonColor: HOME.gold,
          timer: 1400,
          showConfirmButton: false,
        });
        setView("summary");
      } else {
        setStep(7);
      }
      return;
    }

    setBusy(true);
    try {
      const form = new FormData();
      form.append("image", imageFile);
      const res = await fetch(`/api/vehicles/${vehicleId}/image`, {
        method: "POST",
        headers: authHeaders(true),
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not upload image");

      const url = data.data?.image_url || "";
      setVehicleImageUrl(url);
      setImagePreview(url);
      setImageFile(null);

      if (setupComplete) {
        await Swal.fire({
          icon: "success",
          title: "Image updated",
          text: "Your vehicle photo was saved.",
          confirmButtonColor: HOME.gold,
          timer: 1600,
          showConfirmButton: false,
        });
        setView("summary");
      } else {
        setStep(7);
      }
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Image upload failed",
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
        headers: authHeaders(true),
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not upload document");

      setDocuments((prev) => [...prev, data.data]);
      setDocFile(null);
      setDocNumber("");
      setDocExpiresAt("");

      await Swal.fire({
        icon: "success",
        title: "Document uploaded",
        text: "Document added to your vehicle setup.",
        confirmButtonColor: HOME.gold,
        timer: 1400,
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

    const firstCompletion = !setupComplete;
    setSetupComplete(true);
    setVerificationStatus((prev) => prev || "pending");
    setView("summary");

    await Swal.fire({
      icon: "success",
      title: firstCompletion ? "Setup complete" : "Documents saved",
      text: firstCompletion
        ? "Review your details below. An admin will verify your account next."
        : "Your vehicle documents are up to date.",
      confirmButtonColor: HOME.gold,
      timer: 1600,
      showConfirmButton: false,
    });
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
                : finishDocuments;
  const primaryLabel =
    step === 7
      ? "Finish setup"
      : step === 6
        ? "Save image & continue"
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

  const goToStep = (n) => {
    const next = Math.min(TOTAL_STEPS, Math.max(1, Number(n) || 1));
    setStep(next);
    setView("wizard");
  };

  const openStep = (n) => {
    goToStep(n);
  };

  if (loadingExisting) {
    return (
      <Box
        sx={{
          width: "100%",
          minHeight: { xs: "calc(100dvh - 64px)", sm: "calc(100dvh - 72px)" },
          display: "grid",
          placeItems: "center",
          bgcolor: "#F4F7FB",
        }}
      >
        <CircularProgress sx={{ color: HOME.gold }} />
      </Box>
    );
  }

  const isSummary = view === "summary";

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
        p: isSummary ? { xs: 0, sm: 1.5, md: 2 } : "19px",
        display: "flex",
        flexDirection: "column",
        fontFamily: HOME.fontBody,
        color: HOME.navyDeep,
        minHeight: { xs: "calc(100dvh - 64px)", sm: "calc(100dvh - 72px)" },
        height: isSummary ? "auto" : { md: "calc(100dvh - 72px)" },
        overflowX: "hidden",
        overflowY: isSummary ? "visible" : "hidden",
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
          minWidth: 0,
          boxSizing: "border-box",
          p: isSummary
            ? { xs: 1.5, sm: 2, md: 2.5 }
            : { xs: 2.25, sm: 2.75, md: 3, lg: 3.5 },
          borderRadius: isSummary ? { xs: 0, sm: 4 } : 4,
          bgcolor: "rgba(255,255,255,0.82)",
          border: "1px solid rgba(11,31,58,0.07)",
          display: "grid",
          gridTemplateRows: isSummary
            ? "auto 1fr auto"
            : { xs: "auto auto auto", md: "auto 1fr auto" },
          gap: { xs: 1.5, md: 2 },
          overflow: isSummary ? "visible" : { xs: "auto", md: "hidden" },
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={{ xs: 1.25, md: 2 }}
          alignItems={{ md: "center" }}
          justifyContent="space-between"
          sx={{ width: "100%" }}
        >
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              sx={{
                fontSize: "0.7rem",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: HOME.inkSoft,
                mb: 0.35,
              }}
            >
              {isSummary ? "Setup overview" : `Step ${step} of ${TOTAL_STEPS}`}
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
                  fontSize: { xs: "1.35rem", sm: "1.55rem", md: "1.7rem" },
                  lineHeight: 1.15,
                  letterSpacing: "-0.02em",
                  minWidth: 0,
                }}
              >
                {isSummary ? "Your driver setup" : stepTitle}
              </Typography>
              {!isSummary ? (
                <Tooltip title="What to fill on this step">
                  <IconButton
                    size="small"
                    onClick={() => setHelpOpen(true)}
                    aria-label="Step information"
                    sx={{
                      color: HOME.gold,
                      bgcolor: "rgba(241,90,34,0.1)",
                      border: "1px solid rgba(241,90,34,0.18)",
                      width: 34,
                      height: 34,
                      flexShrink: 0,
                      "&:hover": {
                        bgcolor: "rgba(241,90,34,0.18)",
                        color: HOME.navyDeep,
                      },
                    }}
                  >
                    <InfoOutlinedIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </Tooltip>
              ) : null}
            </Stack>
            {!isSummary ? (
              <Typography
                sx={{
                  mt: 0.6,
                  color: HOME.inkMuted,
                  fontSize: { xs: "0.9rem", md: "0.95rem" },
                  lineHeight: 1.5,
                }}
              >
                GPS keeps updating in the background while you finish this step.
              </Typography>
            ) : null}
          </Box>

          {!isSummary ? (
            <Stack
              direction="row"
              spacing={{ xs: 0.75, sm: 1 }}
              sx={{
                width: { xs: "100%", md: "auto" },
                flexShrink: 0,
                justifyContent: { xs: "space-between", sm: "flex-start" },
              }}
              useFlexGap
              flexWrap={{ xs: "nowrap", sm: "wrap" }}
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
                        px: { xs: 0, sm: 1.1 },
                        py: { xs: 0, sm: 0.65 },
                        width: { xs: 42, sm: "auto" },
                        height: { xs: 42, sm: "auto" },
                        borderRadius: 999,
                        textAlign: "center",
                        fontSize: { sm: "0.75rem" },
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
          ) : (
            <Box
              sx={{
                px: 1.5,
                py: 1,
                borderRadius: 999,
                bgcolor: statusInfo.bg,
                border: `1px solid ${statusInfo.border}`,
                color: statusInfo.color,
                fontWeight: 800,
                fontSize: "0.82rem",
                whiteSpace: "nowrap",
                alignSelf: { xs: "flex-start", md: "center" },
              }}
            >
              {statusInfo.label}
            </Box>
          )}
        </Stack>

        <Box
          sx={{
            width: "100%",
            minWidth: 0,
            minHeight: 0,
            display: "flex",
            alignItems: isSummary ? "stretch" : { xs: "flex-start", md: "center" },
            justifyContent: "center",
            overflowY: isSummary ? "visible" : { xs: "auto", md: "auto" },
            overflowX: "hidden",
            scrollbarWidth: "none",
            "&::-webkit-scrollbar": { display: "none" },
            py: isSummary ? 0 : { xs: 0.75, md: 1 },
          }}
        >
          {isSummary ? (
            <Stack spacing={{ xs: 1.25, md: 1.5 }} sx={{ width: "100%", minWidth: 0 }}>
              <Box
                sx={{
                  width: "100%",
                  boxSizing: "border-box",
                  p: { xs: 2, md: 2.5 },
                  borderRadius: { xs: 0, sm: 3 },
                  background: HOME.navyGradient,
                  color: "#fff",
                }}
              >
                <Typography
                  sx={{
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: "rgba(255,255,255,0.6)",
                    mb: 0.75,
                  }}
                >
                  Account status
                </Typography>
                <Typography
                  sx={{
                    fontFamily: HOME.fontDisplay,
                    fontWeight: 800,
                    fontSize: { xs: "1.25rem", md: "1.45rem" },
                    mb: 0.75,
                  }}
                >
                  {statusInfo.label}
                </Typography>
                <Typography sx={{ color: "rgba(255,255,255,0.78)", lineHeight: 1.55 }}>
                  {statusInfo.detail}
                </Typography>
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
                <SummaryItem label="Color" value={vehicle.color} />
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
                title="Vehicle image"
                statusLabel={vehicleImageUrl ? "Step 6 complete" : "Step 6 pending"}
                onEdit={() => openStep(6)}
              >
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
            <Box sx={formGrid3Sx}>
              <SetupField
                select
                label="Vehicle type"
                value={vehicle.vehicle_type_id}
                onChange={(e) => setVehicle((v) => ({ ...v, vehicle_type_id: e.target.value }))}
              >
                {vehicleTypes.length === 0 ? (
                  <MenuItem value="" disabled>
                    Loading types…
                  </MenuItem>
                ) : (
                  vehicleTypes.map((t) => (
                    <MenuItem key={t.id} value={t.id}>
                      {t.name}
                    </MenuItem>
                  ))
                )}
              </SetupField>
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
              />
              <SetupField
                label="Make"
                value={vehicle.make}
                onChange={(e) => setVehicle((v) => ({ ...v, make: e.target.value }))}
              />
              <SetupField
                label="Model"
                value={vehicle.model}
                onChange={(e) => setVehicle((v) => ({ ...v, model: e.target.value }))}
              />
              <SetupField
                label="Year"
                type="number"
                value={vehicle.year}
                onChange={(e) => setVehicle((v) => ({ ...v, year: e.target.value }))}
              />
              <SetupField
                label="Color"
                value={vehicle.color}
                onChange={(e) => setVehicle((v) => ({ ...v, color: e.target.value }))}
              />
              <SetupField
                select
                label="Fuel"
                value={vehicle.fuel_type}
                onChange={(e) => setVehicle((v) => ({ ...v, fuel_type: e.target.value }))}
              >
                <MenuItem value="diesel">Diesel</MenuItem>
                <MenuItem value="petrol">Petrol</MenuItem>
                <MenuItem value="hybrid">Hybrid</MenuItem>
                <MenuItem value="electric">Electric</MenuItem>
              </SetupField>
              <SetupField
                label="Payload (kg)"
                type="number"
                value={vehicle.payload_kg}
                onChange={(e) => setVehicle((v) => ({ ...v, payload_kg: e.target.value }))}
              />
              <SetupField
                label="Cargo volume (m³)"
                type="number"
                value={vehicle.cargo_volume_m3}
                onChange={(e) => setVehicle((v) => ({ ...v, cargo_volume_m3: e.target.value }))}
              />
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
                  setCost((c) => ({ ...c, fuel_consumption_km_per_liter: e.target.value }))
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
            <Stack
              spacing={2}
              sx={{ width: "100%", maxWidth: "100%", boxSizing: "border-box", px: formSidePad }}
            >
              <Typography sx={{ color: HOME.inkMuted, fontSize: "0.92rem" }}>
                Upload a clear photo of your vehicle (JPG, PNG or WEBP, max 8MB).
              </Typography>
              {imagePreview || vehicleImageUrl ? (
                <Box
                  sx={{
                    position: "relative",
                    width: "100%",
                    borderRadius: 3,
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
                      maxHeight: 320,
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{
                      position: "absolute",
                      top: 12,
                      right: 12,
                      zIndex: 2,
                    }}
                  >
                    <Tooltip title="Change photo">
                      <IconButton
                        component="label"
                        disabled={busy}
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
                            setImageFile(file);
                            if (file) setImagePreview(URL.createObjectURL(file));
                          }}
                        />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete photo">
                      <IconButton
                        disabled={busy}
                        onClick={deleteImage}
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
                    py: 1.4,
                    borderColor: "rgba(11,31,58,0.16)",
                    color: HOME.navyDeep,
                  }}
                >
                  Choose vehicle photo
                  <input
                    hidden
                    accept="image/jpeg,image/png,image/webp"
                    type="file"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setImageFile(file);
                      if (file) setImagePreview(URL.createObjectURL(file));
                    }}
                  />
                </Button>
              )}
              {imageFile ? (
                <Typography sx={{ fontSize: "0.85rem", color: HOME.inkSoft }}>
                  Selected: {imageFile.name}
                </Typography>
              ) : null}
            </Stack>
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
        </Box>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.25}
          sx={{ width: "100%", flexShrink: 0, pt: { xs: 0.5, md: 0 } }}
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
                    borderRadius: 2.5,
                    py: 1.2,
                    px: 2.5,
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
                  borderRadius: 2.5,
                  py: 1.25,
                  px: 3,
                  boxShadow: "0 10px 24px rgba(241,90,34,0.28)",
                  "&:hover": { bgcolor: HOME.goldMuted },
                  width: { xs: "100%", sm: "auto" },
                  ml: { sm: "auto" },
                }}
              >
                {busy ? (
                  <CircularProgress size={22} color="inherit" />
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
