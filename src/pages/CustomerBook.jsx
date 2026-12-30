import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import Inventory2RoundedIcon from "@mui/icons-material/Inventory2Rounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import SensorsOffRoundedIcon from "@mui/icons-material/SensorsOffRounded";
import { HOME as BRAND_HOME } from "../components/Home/homeShared";
import LocationPickerMap from "../components/common/LocationPickerMap";
import { sessionAuthHeaders, getUser, hasSession } from "../auth/sessionAuth";

const HOME = {
  ...BRAND_HOME,
  fontDisplay: '"Inter", system-ui, -apple-system, sans-serif',
  fontBody: '"Inter", system-ui, -apple-system, sans-serif',
};

function formatLastSeen(iso) {
  if (!iso) return "Last location saved";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "Last location saved";
  const mins = Math.round(ms / 60000);
  if (mins < 1) return "Last seen just now";
  if (mins < 60) return `Last seen ${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `Last seen ${hours}h ago`;
  const days = Math.round(hours / 24);
  return `Last seen ${days}d ago`;
}

function isRodGoods(goodsOrName) {
  if (!goodsOrName) return false;
  if (typeof goodsOrName === "object") {
    return (
      String(goodsOrName.weight_method || "") === "dimensions" ||
      /rod|rebar/i.test(String(goodsOrName.name || ""))
    );
  }
  return /rod|rebar|round bar|metal bar/i.test(String(goodsOrName));
}

const BOOKING_ERROR = "We couldn't get quotes right now. Please try again in a moment.";

/** Keeps internal server details away from customers. */
function bookingError(res, data, fallback) {
  const message = String(data?.message || "");
  const internal =
    res.status >= 500 || /python|traceback|estimator|enoent|sequelize/i.test(message);
  return new Error(internal ? BOOKING_ERROR : message || fallback);
}

function SectionLabel({ step, title }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.25 }}>
      <Box
        sx={{
          width: 26,
          height: 26,
          flexShrink: 0,
          borderRadius: "8px",
          display: "grid",
          placeItems: "center",
          bgcolor: "rgba(241,90,34,0.1)",
          border: "1px solid rgba(241,90,34,0.28)",
        }}
      >
        <Typography
          component="span"
          sx={{
            fontFamily: HOME.fontDisplay,
            fontWeight: 800,
            fontSize: "0.68rem",
            letterSpacing: "0.04em",
            color: HOME.gold,
            lineHeight: 1,
          }}
        >
          {String(step).padStart(2, "0")}
        </Typography>
      </Box>
      <Typography
        component="h2"
        sx={{
          fontFamily: HOME.fontDisplay,
          fontWeight: 750,
          fontSize: { xs: "1.02rem", md: "1.12rem" },
          color: HOME.navyDeep,
          letterSpacing: "-0.02em",
          m: 0,
          lineHeight: 1.2,
        }}
      >
        {title}
      </Typography>
    </Stack>
  );
}

export default function CustomerBook() {
  const navigate = useNavigate();
  const user = useMemo(() => getUser(), []);
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [matches, setMatches] = useState([]);
  const [trip, setTrip] = useState(null);
  const [requirements, setRequirements] = useState(null);
  const [estimateInfo, setEstimateInfo] = useState(null);
  const [estimating, setEstimating] = useState(false);
  const [catalog, setCatalog] = useState([]);
  const [catalogQ, setCatalogQ] = useState("");
  const [selectedGoods, setSelectedGoods] = useState(null);
  const [weightLockedByUser, setWeightLockedByUser] = useState(false);
  const [landmarks, setLandmarks] = useState({ pickup: "", delivery: "" });
  const [insurance, setInsurance] = useState({ on: false, value: "" });
  const [form, setForm] = useState({
    item_name: "",
    cargo_description: "",
    quantity: "1",
    declared_weight_kg: "",
    diameter_mm: "",
    length_m: "",
    pickup_address_text: "",
    pickup_latitude: "",
    pickup_longitude: "",
    delivery_address_text: "",
    delivery_latitude: "",
    delivery_longitude: "",
  });

  // What the customer is moving: catalog type if picked, otherwise their own description.
  const cargoLabel = (form.item_name || form.cargo_description || "").trim().slice(0, 120);

  useEffect(() => {
    if (!hasSession() || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (user.role !== "customer" && user.role !== "admin") {
      navigate("/driver", { replace: true });
    }
  }, [navigate, user]);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          pickup_latitude: String(pos.coords.latitude.toFixed(7)),
          pickup_longitude: String(pos.coords.longitude.toFixed(7)),
        }));
      },
      () => {},
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/goods", { headers: sessionAuthHeaders({ json: false }) });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && data.success) {
          setCatalog(data.data?.items || []);
        }
      } catch {
        /* catalog optional until API up */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = catalogQ.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((g) => {
      const hay = [g.name, g.category, ...(g.aliases || [])].join(" ").toLowerCase();
      return q.split(/\s+/).every((t) => hay.includes(t));
    });
  }, [catalog, catalogQ]);

  const requestWeightPreview = async (fileList, nextForm, opts = {}) => {
    const files = (fileList || []).slice(0, 8);
    const body = new FormData();
    files.forEach((file) => body.append("images", file));
    const typed = (nextForm.item_name || nextForm.cargo_description || "").trim();
    body.append("item_name", typed || "cargo");
    body.append("quantity", String(nextForm.quantity || 1));
    if (nextForm.diameter_mm) body.append("diameter_mm", String(nextForm.diameter_mm));
    if (nextForm.length_m) body.append("length_m", String(nextForm.length_m));
    if (nextForm.declared_weight_kg && opts.sendDeclared) {
      body.append("declared_weight_kg", String(nextForm.declared_weight_kg));
    }
    setEstimating(true);
    try {
      const res = await fetch("/api/transport-requests/estimate-preview", {
        method: "POST",
        headers: sessionAuthHeaders({ json: false }),
        body,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) return null;
      const est = data.data || {};
      setEstimateInfo(est);
      if (!weightLockedByUser && est.estimated_weight_kg != null) {
        setForm((f) => ({ ...f, declared_weight_kg: String(est.estimated_weight_kg) }));
      }
      return est;
    } catch {
      return null;
    } finally {
      setEstimating(false);
    }
  };

  const selectGoods = (goods) => {
    if (!goods?.name) return;
    setSelectedGoods(goods);
    setCatalogQ("");
    const nextForm = {
      ...form,
      item_name: goods.name,
      // Keep a weight the customer already typed; only reset the auto-filled value.
      declared_weight_kg: weightLockedByUser ? form.declared_weight_kg : "",
      diameter_mm: isRodGoods(goods) ? form.diameter_mm : "",
      length_m: isRodGoods(goods) ? form.length_m : "",
    };
    setForm(nextForm);
    void requestWeightPreview(photos, nextForm);
  };

  const selectGoodsByName = (name) => {
    const hit =
      catalog.find((g) => g.name.toLowerCase() === String(name).toLowerCase()) || {
        name,
        weight_method: /rod|rebar/i.test(name) ? "dimensions" : "reference",
      };
    selectGoods(hit);
  };

  const onPhotos = (fileList, { replace = false } = {}) => {
    const incoming = Array.from(fileList || []).slice(0, 8);
    if (!incoming.length) return;
    setPhotos((prev) => {
      const next = (replace ? incoming : [...prev, ...incoming]).slice(0, 8);
      setPreviews(next.map((f) => URL.createObjectURL(f)));
      if (cargoLabel) {
        void requestWeightPreview(next, form);
      } else {
        void requestWeightPreview(next, { ...form, item_name: "" });
      }
      return next;
    });
  };

  const removePhoto = (index) => {
    setPhotos((prev) => {
      const next = prev.filter((_, i) => i !== index);
      setPreviews(next.map((f) => URL.createObjectURL(f)));
      if (cargoLabel) void requestWeightPreview(next, form);
      else if (!next.length) setEstimateInfo(null);
      else void requestWeightPreview(next, { ...form, item_name: "" });
      return next;
    });
  };

  const clearPhotos = () => {
    setPhotos([]);
    setPreviews([]);
    if (cargoLabel) void requestWeightPreview([], form);
    else setEstimateInfo(null);
  };

  const declaredKg = Number(form.declared_weight_kg);
  const weightReady =
    (Number.isFinite(declaredKg) && declaredKg > 0) ||
    estimateInfo?.estimated_weight_kg != null ||
    (isRodGoods(selectedGoods || form.item_name) &&
      form.diameter_mm &&
      form.length_m);

  const displayWeight =
    form.declared_weight_kg ||
    (estimateInfo?.estimated_weight_kg != null
      ? String(estimateInfo.estimated_weight_kg)
      : null);

  const runMatch = async () => {
    if (!cargoLabel) {
      Swal.fire({
        icon: "warning",
        title: "Describe your cargo",
        text: "Tell us what you are moving (or pick a catalog type) before matching.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    if (!weightReady) {
      Swal.fire({
        icon: "warning",
        title: "Weight needed",
        text: isRodGoods(selectedGoods || form.item_name)
          ? "Enter rod diameter (mm), length (m), and quantity."
          : "Enter the cargo weight in kg before matching.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    if (!form.pickup_address_text.trim() || !form.delivery_address_text.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Pickup and delivery needed",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    if (
      !form.pickup_latitude ||
      !form.pickup_longitude ||
      !form.delivery_latitude ||
      !form.delivery_longitude
    ) {
      Swal.fire({
        icon: "warning",
        title: "Coordinates required",
        text: "Enter pickup and delivery lat/lng.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }

    setBusy(true);
    setMatches([]);
    try {
      let weightToSend = form.declared_weight_kg
        ? Number(form.declared_weight_kg)
        : estimateInfo?.estimated_weight_kg != null
          ? Number(estimateInfo.estimated_weight_kg)
          : null;

      if (
        (weightToSend == null || !Number.isFinite(weightToSend)) &&
        isRodGoods(selectedGoods || form.item_name) &&
        form.diameter_mm &&
        form.length_m
      ) {
        const est = await requestWeightPreview(photos, form);
        if (est?.estimated_weight_kg != null) weightToSend = Number(est.estimated_weight_kg);
      }

      if (weightToSend == null || !Number.isFinite(weightToSend) || weightToSend <= 0) {
        throw new Error("Enter the cargo weight in kg first.");
      }

      const reqRes = await fetch("/api/transport-requests", {
        method: "POST",
        headers: sessionAuthHeaders(),
        body: JSON.stringify({
          pickup_address_text: form.pickup_address_text.trim(),
          pickup_latitude: Number(form.pickup_latitude),
          pickup_longitude: Number(form.pickup_longitude),
          delivery_address_text: form.delivery_address_text.trim(),
          delivery_latitude: Number(form.delivery_latitude),
          delivery_longitude: Number(form.delivery_longitude),
          pickup_landmark: landmarks.pickup.trim() || null,
          delivery_landmark: landmarks.delivery.trim() || null,
          requested_service: "household",
          status: "open",
          notes: cargoLabel,
        }),
      });
      const reqData = await reqRes.json().catch(() => ({}));
      if (!reqRes.ok || !reqData.success) {
        throw bookingError(reqRes, reqData, "Could not create transport request");
      }
      const requestId = reqData.data.id;

      const addCargo = async (autoEstimate) => {
        const res = await fetch(`/api/transport-requests/${requestId}/cargo-items`, {
          method: "POST",
          headers: sessionAuthHeaders(),
          body: JSON.stringify({
            item_name: cargoLabel,
            description: form.cargo_description.trim() || null,
            quantity: Number(form.quantity) || 1,
            declared_weight_kg: weightToSend,
            auto_estimate: autoEstimate,
          }),
        });
        const data = await res.json().catch(() => ({}));
        return { res, data, item: res.ok && data.success ? data.data : null };
      };

      let cargo = await addCargo(true);
      let cargoItem = cargo.item;
      if (!cargoItem && cargo.res.status >= 500) {
        // Quotes only need the declared weight, so carry on without an estimate.
        // Reuse the item if it was saved, or the weight would count twice.
        const savedRes = await fetch(`/api/transport-requests/${requestId}`, {
          headers: sessionAuthHeaders({ json: false }),
        });
        const saved = await savedRes.json().catch(() => ({}));
        const items = savedRes.ok ? saved.data?.cargo_items : null;
        if (Array.isArray(items)) {
          if (items.length) cargoItem = items[0];
          else cargoItem = (cargo = await addCargo(false)).item;
        }
      }
      if (!cargoItem) throw bookingError(cargo.res, cargo.data, "Could not add cargo");
      const cargoItemId = cargoItem.id;
      setEstimateInfo(cargoItem.estimates?.[0] || estimateInfo);

      if (photos.length) {
        const body = new FormData();
        photos.forEach((file) => body.append("images", file));
        await fetch(`/api/transport-requests/cargo-items/${cargoItemId}/images`, {
          method: "POST",
          headers: sessionAuthHeaders({ json: false }),
          body,
        }).catch(() => null); // Quotes don't depend on the photos.
      }

      const matchRes = await fetch(`/api/transport-requests/${requestId}/match`, {
        method: "POST",
        headers: sessionAuthHeaders(),
        body: JSON.stringify({ persist_quotes: true }),
      });
      const matchData = await matchRes.json().catch(() => ({}));
      if (!matchRes.ok || !matchData.success) {
        throw bookingError(matchRes, matchData, "No matching vehicles found");
      }

      setTrip(matchData.data.trip);
      setRequirements(matchData.data.requirements);
      setMatches(matchData.data.matches || []);

      if (!(matchData.data.matches || []).length) {
        Swal.fire({
          icon: "info",
          title: "No vehicles matched",
          text: "Try a lower weight or wait for more drivers online.",
          confirmButtonColor: HOME.gold,
        });
      } else {
        setTimeout(() => {
          document.getElementById("lodit-book-matches")?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }, 120);
      }
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Matching failed",
        text: error instanceof TypeError ? BOOKING_ERROR : error.message || "Try again",
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const bookQuote = async (match) => {
    if (!match.quote_id) {
      Swal.fire({
        icon: "info",
        title: "Quote missing",
        text: "Re-run matching to generate quotes.",
        confirmButtonColor: HOME.gold,
      });
      return;
    }
    setBusy(true);
    try {
      const acceptRes = await fetch(`/api/quotes/${match.quote_id}/accept`, {
        method: "PATCH",
        headers: sessionAuthHeaders(),
      });
      const acceptData = await acceptRes.json().catch(() => ({}));
      if (!acceptRes.ok || !acceptData.success) {
        throw new Error(acceptData.message || "Could not accept quote");
      }

      const bookRes = await fetch("/api/bookings", {
        method: "POST",
        headers: sessionAuthHeaders(),
        body: JSON.stringify({
          quote_id: match.quote_id,
          transporter_id: match.transporter_id,
          vehicle_id: match.vehicle_id,
          total_amount: match.total_amount_with_fees || match.total_amount,
          insurance_selected: insurance.on,
          insured_value: insurance.on ? Number(insurance.value) : null,
        }),
      });
      const bookData = await bookRes.json().catch(() => ({}));
      if (!bookRes.ok || !bookData.success) {
        throw new Error(bookData.message || "Could not create booking");
      }

      await Swal.fire({
        icon: "success",
        title: "Booked",
        text: `Booking ${bookData.data.booking_number} created.`,
        confirmButtonColor: HOME.gold,
      });
      navigate("/customer/map");
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Booking failed",
        text: error.message || "Try again",
        confirmButtonColor: HOME.gold,
      });
    } finally {
      setBusy(false);
    }
  };

  const fieldSx = {
    "& .MuiOutlinedInput-root": {
      bgcolor: "#fff",
      borderRadius: 2,
      fontFamily: HOME.fontBody,
      fontSize: "0.98rem",
      transition: "border-color 0.2s ease, box-shadow 0.2s ease",
      "& fieldset": { borderColor: "rgba(11,31,58,0.12)" },
      "&:hover fieldset": { borderColor: "rgba(241,90,34,0.4)" },
      "&.Mui-focused fieldset": { borderColor: HOME.gold, borderWidth: 1.5 },
      "&.Mui-focused": { boxShadow: "0 0 0 4px rgba(241,90,34,0.12)" },
    },
    "& .MuiInputLabel-root": {
      fontFamily: HOME.fontBody,
      fontWeight: 600,
      color: HOME.inkMuted,
      "&.Mui-focused": { color: HOME.gold },
    },
    "& .MuiFormHelperText-root": {
      fontFamily: HOME.fontBody,
      color: HOME.inkSoft,
      mx: 0.25,
    },
  };

  const aiSuggestions =
    estimateInfo?.ai_suggestions?.length
      ? estimateInfo.ai_suggestions
      : estimateInfo?.candidate_types || [];

  const commitCatalogSearch = () => {
    const q = catalogQ.trim();
    if (!q) return;
    const exact = catalog.find((g) => g.name.toLowerCase() === q.toLowerCase());
    const hit = exact || filteredCatalog[0];
    if (hit) {
      selectGoods(hit);
      setCatalogQ("");
    } else {
      selectGoodsByName(q);
      setCatalogQ("");
    }
  };

  const stepDone = {
    goods: Boolean(cargoLabel) && weightReady,
    route:
      Boolean(form.pickup_address_text.trim()) &&
      Boolean(form.delivery_address_text.trim()),
  };

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: "100%",
        minHeight: "100%",
        fontFamily: HOME.fontBody,
        color: HOME.navyDeep,
        bgcolor: HOME.sky,
        backgroundImage: `
          radial-gradient(ellipse 90% 60% at 100% 0%, rgba(241,90,34,0.09) 0%, transparent 55%),
          radial-gradient(ellipse 70% 50% at 0% 40%, rgba(11,31,58,0.06) 0%, transparent 50%),
          linear-gradient(180deg, #F0F4FA 0%, #FFFFFF 38%, #F7F9FC 100%)
        `,
        pb: { xs: 14, md: 12 },
        /* Opacity on page body — never transform ancestors of Leaflet maps */
        "@keyframes loditBookIn": {
          from: { opacity: 0 },
          to: { opacity: 1 },
        },
        "@keyframes loditCtaGlow": {
          "0%, 100%": { boxShadow: "0 12px 32px rgba(241,90,34,0.28)" },
          "50%": { boxShadow: "0 16px 40px rgba(241,90,34,0.42)" },
        },
        "@keyframes loditTruckDrive": {
          "0%": { left: "4%", opacity: 0 },
          "8%": { opacity: 1 },
          "50%": { left: "46%" },
          "92%": { opacity: 1 },
          "100%": { left: "88%", opacity: 0.35 },
        },
        "@keyframes loditDashFlow": {
          to: { strokeDashoffset: -48 },
        },
        "@keyframes loditPinPulse": {
          "0%, 100%": { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(241,90,34,0.45)" },
          "50%": { transform: "scale(1.12)", boxShadow: "0 0 0 12px rgba(241,90,34,0)" },
        },
        "@keyframes loditPackageBob": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "@keyframes loditHeaderFade": {
          from: { opacity: 0 },
          to: { opacity: 1 },
        },
      }}
    >
      {/* Full-bleed brand band + booking motion (transform OK here — maps are below) */}
      <Box
        sx={{
          width: "100%",
          position: "relative",
          overflow: "hidden",
          background: HOME.navyGradient,
          color: "#fff",
          px: { xs: 2.5, sm: 4, md: 6, lg: 8 },
          pt: { xs: 3.5, md: 4.5 },
          pb: { xs: 5.5, md: 7 },
          "&::before": {
            content: '""',
            position: "absolute",
            inset: 0,
            background: `
              radial-gradient(ellipse 55% 70% at 92% 20%, rgba(241,90,34,0.35) 0%, transparent 55%),
              radial-gradient(ellipse 40% 50% at 10% 90%, rgba(255,255,255,0.06) 0%, transparent 50%)
            `,
            pointerEvents: "none",
          },
          "&::after": {
            content: '""',
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 48,
            background: "linear-gradient(180deg, transparent, rgba(240,244,250,0.95))",
            pointerEvents: "none",
          },
        }}
      >
        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            width: "100%",
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "minmax(0,1.1fr) minmax(0,0.9fr)" },
            gap: { xs: 3, md: 4 },
            alignItems: "center",
          }}
        >
          <Box sx={{ animation: "loditHeaderFade 0.6s ease-out both" }}>
            <Typography
              sx={{
                fontFamily: HOME.fontDisplay,
                fontWeight: 800,
                fontSize: { xs: "2.4rem", sm: "3.1rem", md: "3.6rem" },
                letterSpacing: "-0.04em",
                lineHeight: 0.95,
                mb: 1,
              }}
            >
              LODIT
            </Typography>
            <Typography
              sx={{
                maxWidth: 480,
                color: "rgba(255,255,255,0.68)",
                fontSize: { xs: "0.92rem", md: "1rem" },
                lineHeight: 1.55,
                mt: 0.75,
              }}
            >
              Pick your cargo. Confirm weight. Get matched drivers — fast.
            </Typography>

            <Box
              sx={{
                mt: 2.75,
                width: { xs: "100%", md: "auto" },
                display: { xs: "grid", md: "inline-flex" },
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: { xs: 1, sm: 1.25 },
              }}
            >
              {[
                { n: "1", label: "Cargo", done: stepDone.goods },
                { n: "2", label: "Route", done: stepDone.route },
                { n: "3", label: "Quote", done: matches.length > 0 },
              ].map((s) => (
                <Box
                  key={s.n}
                  sx={{
                    display: "flex",
                    flexDirection: { xs: "column", sm: "row" },
                    alignItems: "center",
                    justifyContent: "center",
                    gap: { xs: 0.55, sm: 0.85 },
                    px: { xs: 1, sm: 1.75 },
                    py: { xs: 1.15, sm: 0.8 },
                    borderRadius: 2.5,
                    bgcolor: s.done ? "rgba(241,90,34,0.22)" : "rgba(255,255,255,0.09)",
                    border: `1px solid ${
                      s.done ? "rgba(241,90,34,0.6)" : "rgba(255,255,255,0.16)"
                    }`,
                    boxShadow: s.done ? "0 6px 18px rgba(241,90,34,0.18)" : "none",
                    transition: "background 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease",
                  }}
                >
                  <Box
                    sx={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      bgcolor: s.done ? HOME.gold : "rgba(255,255,255,0.14)",
                      color: "#fff",
                      fontSize: "0.72rem",
                      fontWeight: 800,
                      fontFamily: HOME.fontDisplay,
                      flexShrink: 0,
                    }}
                  >
                    {s.done ? "✓" : s.n}
                  </Box>
                  <Typography
                    sx={{
                      fontSize: { xs: "0.78rem", sm: "0.84rem" },
                      fontWeight: 700,
                      letterSpacing: "0.01em",
                      textAlign: "center",
                    }}
                  >
                    {s.label}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Box>

          {/* Booking route animation */}
          <Box
            aria-hidden
            sx={{
              position: "relative",
              height: { xs: 120, md: 148 },
              width: "100%",
              borderRadius: 2,
              bgcolor: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.12)",
              overflow: "hidden",
              animation: "loditHeaderFade 0.75s 0.12s ease-out both",
            }}
          >
            {/* Road */}
            <Box
              sx={{
                position: "absolute",
                left: "6%",
                right: "6%",
                top: "58%",
                height: 3,
                borderRadius: 2,
                bgcolor: "rgba(255,255,255,0.18)",
              }}
            />
            <Box
              component="svg"
              viewBox="0 0 320 80"
              preserveAspectRatio="none"
              sx={{
                position: "absolute",
                left: "4%",
                right: "4%",
                top: "42%",
                width: "92%",
                height: 40,
                overflow: "visible",
              }}
            >
              <path
                d="M8 48 C 70 48, 90 18, 160 28 S 250 58, 312 32"
                fill="none"
                stroke="rgba(241,90,34,0.85)"
                strokeWidth="2.5"
                strokeDasharray="8 6"
                strokeLinecap="round"
                style={{ animation: "loditDashFlow 1.1s linear infinite" }}
              />
            </Box>

            {/* Pickup pin */}
            <Box
              sx={{
                position: "absolute",
                left: "6%",
                top: "48%",
                width: 14,
                height: 14,
                borderRadius: "50%",
                bgcolor: HOME.gold,
                border: "2px solid #fff",
                animation: "loditPinPulse 2.2s ease-in-out infinite",
              }}
            />
            <Typography
              sx={{
                position: "absolute",
                left: "6%",
                top: "18%",
                fontSize: "0.68rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "rgba(255,255,255,0.7)",
              }}
            >
              Pickup
            </Typography>

            {/* Package */}
            <Box
              sx={{
                position: "absolute",
                left: "44%",
                top: "16%",
                animation: "loditPackageBob 2s ease-in-out infinite",
                color: "rgba(255,255,255,0.85)",
              }}
            >
              <Inventory2RoundedIcon sx={{ fontSize: 28 }} />
            </Box>

            {/* Truck */}
            <Box
              sx={{
                position: "absolute",
                top: "42%",
                transform: "translateY(-50%)",
                animation: "loditTruckDrive 5.5s ease-in-out infinite",
                color: "#fff",
                filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.35))",
              }}
            >
              <LocalShippingRoundedIcon sx={{ fontSize: { xs: 36, md: 42 } }} />
            </Box>

            {/* Delivery pin */}
            <Box
              sx={{
                position: "absolute",
                right: "6%",
                top: "36%",
                width: 14,
                height: 14,
                borderRadius: "50%",
                bgcolor: "#fff",
                border: `2px solid ${HOME.gold}`,
                animation: "loditPinPulse 2.2s 1.1s ease-in-out infinite",
              }}
            />
            <Typography
              sx={{
                position: "absolute",
                right: "6%",
                top: "14%",
                fontSize: "0.68rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "rgba(255,255,255,0.7)",
              }}
            >
              Deliver
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Content bands — side padding halved vs hero for wider form */}
      <Box
        sx={{
          width: "100%",
          px: { xs: 1.25, sm: 2, md: 3, lg: 4 },
          mt: { xs: -1.5, md: -2 },
          position: "relative",
          zIndex: 2,
          animation: "loditBookIn 0.65s 0.08s ease-out both",
        }}
      >
        {/* Cargo */}
        <Box
          sx={{
            width: "100%",
            py: { xs: 1.75, md: 2.25 },
            borderBottom: `1px solid ${HOME.border}`,
          }}
        >
          <SectionLabel step={1} title="What are you moving?" />

          <TextField
            label="Describe your cargo"
            placeholder="e.g. 3 bags of cement, a sofa set, household furniture…"
            value={form.cargo_description}
            onChange={(e) => setForm((f) => ({ ...f, cargo_description: e.target.value }))}
            multiline
            minRows={2}
            maxRows={4}
            size="small"
            inputProps={{ maxLength: 2000 }}
            fullWidth
            sx={{
              ...fieldSx,
              width: "100%",
              mb: cargoLabel ? 1.5 : 0,
              "& .MuiInputBase-root": {
                ...fieldSx["& .MuiInputBase-root"],
                fontSize: "0.9rem",
              },
              "& .MuiInputLabel-root": {
                ...fieldSx["& .MuiInputLabel-root"],
                fontSize: "0.88rem",
              },
            }}
          />

          {cargoLabel ? (
            <Box
              sx={{
                width: "100%",
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr)",
                gap: { xs: 1.5, md: 2 },
                alignItems: "end",
                pt: 1.5,
                borderTop: `1px solid ${HOME.border}`,
              }}
            >
              <Stack spacing={2}>
                <TextField
                  label="Weight (kg)"
                  type="number"
                  value={form.declared_weight_kg}
                  onChange={(e) => {
                    setWeightLockedByUser(true);
                    setForm((f) => ({ ...f, declared_weight_kg: e.target.value }));
                  }}
                  helperText="Enter the weight you know, in kg"
                  fullWidth
                  sx={{ ...fieldSx, width: "100%" }}
                />
                {isRodGoods(selectedGoods || form.item_name) ? (
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                    <TextField
                      label="Rod diameter (mm)"
                      type="number"
                      value={form.diameter_mm}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, diameter_mm: e.target.value }))
                      }
                      onBlur={() => {
                        if (form.diameter_mm && form.length_m) {
                          void requestWeightPreview(photos, form);
                        }
                      }}
                      helperText="e.g. 12 for Y12"
                      sx={{ ...fieldSx, flex: 1 }}
                    />
                    <TextField
                      label="Rod length (m)"
                      type="number"
                      value={form.length_m}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, length_m: e.target.value }))
                      }
                      onBlur={() => {
                        if (form.diameter_mm && form.length_m) {
                          void requestWeightPreview(photos, form);
                        }
                      }}
                      helperText="e.g. 6 m bar"
                      sx={{ ...fieldSx, flex: 1 }}
                    />
                  </Stack>
                ) : null}
              </Stack>
            </Box>
          ) : null}
        </Box>

        {/* Photos */}
        <Box
          sx={{
            width: "100%",
            py: { xs: 1.75, md: 2.25 },
            borderBottom: `1px solid ${HOME.border}`,
          }}
        >
          <SectionLabel step={2} title="Photos" />

          <Box
            component="label"
            sx={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "flex-start",
              gap: 1.5,
              width: "100%",
              minHeight: 72,
              px: 1.75,
              py: 1.25,
              border: "1.5px dashed rgba(11,31,58,0.18)",
              borderRadius: 2.5,
              bgcolor: "#fff",
              cursor: "pointer",
              transition: "border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease",
              boxShadow: "0 2px 10px rgba(11,31,58,0.03)",
              "&:hover": {
                borderColor: HOME.gold,
                bgcolor: "rgba(241,90,34,0.03)",
                boxShadow: "0 6px 16px rgba(241,90,34,0.08)",
              },
            }}
          >
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                flexShrink: 0,
                display: "grid",
                placeItems: "center",
                bgcolor: "rgba(241,90,34,0.1)",
                border: "1px solid rgba(241,90,34,0.22)",
              }}
            >
              {estimating ? (
                <CircularProgress size={18} sx={{ color: HOME.gold }} />
              ) : (
                <PhotoCameraRoundedIcon sx={{ color: HOME.gold, fontSize: 20 }} />
              )}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", color: HOME.navyDeep, lineHeight: 1.25 }}>
                {photos.length ? "Add more photos" : "Tap to add cargo photos"}
              </Typography>
              <Typography sx={{ fontSize: "0.75rem", color: HOME.inkSoft, mt: 0.2 }}>
                Up to 8 angles · optional
              </Typography>
            </Box>
            <input
              hidden
              type="file"
              accept="image/*"
              multiple
              capture="environment"
              onChange={(e) => {
                onPhotos(e.target.files, { replace: photos.length === 0 });
                e.target.value = "";
              }}
            />
          </Box>

          {previews.length ? (
            <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1, mt: 1.5 }}>
              {previews.map((src, index) => (
                <Box key={`${src}-${index}`} sx={{ position: "relative" }}>
                  <Box
                    component="img"
                    src={src}
                    alt={`Cargo ${index + 1}`}
                    sx={{
                      width: 72,
                      height: 72,
                      objectFit: "cover",
                      borderRadius: 1.5,
                      display: "block",
                    }}
                  />
                  <Box
                    component="button"
                    type="button"
                    onClick={() => removePhoto(index)}
                    sx={{
                      position: "absolute",
                      top: 4,
                      right: 4,
                      border: 0,
                      width: 22,
                      height: 22,
                      borderRadius: "50%",
                      bgcolor: "rgba(6,20,40,0.78)",
                      color: "#fff",
                      cursor: "pointer",
                      fontSize: "0.7rem",
                      lineHeight: 1,
                    }}
                  >
                    ✕
                  </Box>
                </Box>
              ))}
              <Button
                size="small"
                onClick={clearPhotos}
                sx={{
                  textTransform: "none",
                  color: HOME.inkMuted,
                  alignSelf: "center",
                  fontFamily: HOME.fontBody,
                }}
              >
                Clear
              </Button>
            </Stack>
          ) : null}

          {!form.item_name && aiSuggestions.length ? (
            <Box sx={{ mt: 2.5 }}>
              <Typography sx={{ fontSize: "0.82rem", color: HOME.inkMuted, mb: 1 }}>
                Soft suggestions — tap to select
              </Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                {aiSuggestions.map((name) => (
                  <Box
                    key={name}
                    component="button"
                    type="button"
                    onClick={() => selectGoodsByName(name)}
                    sx={{
                      appearance: "none",
                      border: `1px solid ${HOME.borderGold}`,
                      bgcolor: "transparent",
                      color: HOME.navyDeep,
                      fontFamily: HOME.fontBody,
                      fontWeight: 600,
                      fontSize: "0.85rem",
                      px: 1.5,
                      py: 0.85,
                      borderRadius: 1.25,
                      cursor: "pointer",
                      "&:hover": { bgcolor: "rgba(241,90,34,0.08)" },
                    }}
                  >
                    {name}
                  </Box>
                ))}
              </Box>
            </Box>
          ) : null}
        </Box>

        {/* Route */}
        <Box
          sx={{
            width: "100%",
            py: { xs: 3, md: 4 },
            borderBottom: `1px solid ${HOME.border}`,
          }}
        >
          <SectionLabel step={3} title="Pickup & delivery" />
          <Typography sx={{ color: HOME.inkMuted, mb: 2.5, maxWidth: 560 }}>
            Search a place or drop the pin on the map. Drag the pin anytime to fine-tune.
          </Typography>

          <Stack spacing={3} sx={{ width: "100%" }}>
            <LocationPickerMap
              mapId="pickup"
              title="Pickup location"
              hint="Search pickup, use My location, or drag the pin"
              searchPlaceholder="Where are we picking up? (e.g. Upper Hill, Westlands…)"
              showMyLocation
              accent={HOME.gold}
              address={form.pickup_address_text}
              latitude={form.pickup_latitude}
              longitude={form.pickup_longitude}
              onChange={({ latitude, longitude, address }) =>
                setForm((f) => ({
                  ...f,
                  ...(latitude !== undefined ? { pickup_latitude: String(latitude) } : {}),
                  ...(longitude !== undefined ? { pickup_longitude: String(longitude) } : {}),
                  ...(address !== undefined ? { pickup_address_text: address } : {}),
                }))
              }
            />

            <LocationPickerMap
              mapId="delivery"
              title="Delivery destination"
              hint="Search destination or tap the map to drop the pin"
              searchPlaceholder="Where is it going? (e.g. Kilimani, Kabiria, Syokimau…)"
              accent={HOME.navyDeep}
              address={form.delivery_address_text}
              latitude={form.delivery_latitude || ""}
              longitude={form.delivery_longitude || ""}
              onChange={({ latitude, longitude, address }) =>
                setForm((f) => ({
                  ...f,
                  ...(latitude !== undefined ? { delivery_latitude: String(latitude) } : {}),
                  ...(longitude !== undefined ? { delivery_longitude: String(longitude) } : {}),
                  ...(address !== undefined ? { delivery_address_text: address } : {}),
                }))
              }
            />

            <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
              <TextField
                label="Pickup landmark (optional)"
                placeholder="e.g. Opposite Naivas, blue gate"
                value={landmarks.pickup}
                onChange={(e) => setLandmarks((l) => ({ ...l, pickup: e.target.value.slice(0, 160) }))}
                fullWidth
                helperText="Helps the driver find the exact spot."
              />
              <TextField
                label="Drop-off landmark (optional)"
                placeholder="e.g. Next to the petrol station, 2nd floor"
                value={landmarks.delivery}
                onChange={(e) => setLandmarks((l) => ({ ...l, delivery: e.target.value.slice(0, 160) }))}
                fullWidth
                helperText="Helps the driver find the exact spot."
              />
            </Stack>

            <Box
              sx={{
                p: { xs: 2, sm: 2.5 },
                borderRadius: 3,
                border: insurance.on ? `1.5px solid ${HOME.navyDeep}` : `1px solid ${HOME.border}`,
                bgcolor: insurance.on ? "rgba(11, 31, 58, 0.025)" : "#fff",
                transition: "border-color 0.2s ease, background-color 0.2s ease",
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                spacing={1.5}
              >
                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                  <Box
                    sx={{
                      width: 38,
                      height: 38,
                      borderRadius: 2,
                      bgcolor: insurance.on ? HOME.navyDeep : "rgba(11,31,58,0.07)",
                      color: insurance.on ? "#fff" : HOME.navyDeep,
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                    }}
                  >
                    <VerifiedUserRoundedIcon fontSize="small" />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, fontSize: "0.98rem", lineHeight: 1.2 }}>
                      Cargo insurance (optional)
                    </Typography>
                    <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mt: 0.2 }}>
                      Cover your goods against accidental damage or loss in transit.
                    </Typography>
                  </Box>
                </Stack>
                <FormControlLabel
                  sx={{ m: 0, flexShrink: 0 }}
                  control={
                    <Switch
                      checked={insurance.on}
                      onChange={(e) => setInsurance((i) => ({ ...i, on: e.target.checked }))}
                    />
                  }
                  label={insurance.on ? "On" : "Off"}
                  labelPlacement="start"
                />
              </Stack>

              {/* Plain-language explanation */}
              <Box
                sx={{
                  mt: 2,
                  p: 1.75,
                  borderRadius: 2,
                  bgcolor: "rgba(11, 31, 58, 0.04)",
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
                  gap: 1.5,
                }}
              >
                <Box>
                  <Typography sx={{ fontSize: "0.74rem", fontWeight: 800, color: HOME.navyDeep, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    1. How it is calculated
                  </Typography>
                  <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mt: 0.35, lineHeight: 1.45 }}>
                    <strong>1.5%</strong> of your declared goods value, with a <strong>KES 500</strong> minimum and <strong>KES 2,000,000</strong> max cover.
                  </Typography>
                </Box>
                <Box>
                  <Typography sx={{ fontSize: "0.74rem", fontWeight: 800, color: HOME.navyDeep, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    2. What is covered
                  </Typography>
                  <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mt: 0.35, lineHeight: 1.45 }}>
                    Accidental <strong>damage</strong> or <strong>loss</strong> during transit. Added to your booking total so you pay once via M-Pesa.
                  </Typography>
                </Box>
                <Box>
                  <Typography sx={{ fontSize: "0.74rem", fontWeight: 800, color: HOME.navyDeep, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    3. How claims work
                  </Typography>
                  <Typography sx={{ fontSize: "0.8rem", color: HOME.inkMuted, mt: 0.35, lineHeight: 1.45 }}>
                    Open <strong>My deliveries → Report a problem</strong>. After admin review, approved claims are capped at your insured value.
                  </Typography>
                </Box>
              </Box>

              {insurance.on ? (
                <Box sx={{ mt: 2 }}>
                  <TextField
                    label="Declared value of your goods (KES)"
                    placeholder="e.g. 100000"
                    value={insurance.value}
                    onChange={(e) =>
                      setInsurance((i) => ({ ...i, value: e.target.value.replace(/\D/g, "").slice(0, 9) }))
                    }
                    inputProps={{ inputMode: "numeric" }}
                    fullWidth
                  />

                  {(() => {
                    const val = Number(insurance.value || 0);
                    if (!val) {
                      return (
                        <Box sx={{ mt: 1.25, p: 1.5, borderRadius: 2, border: `1px dashed ${HOME.border}`, bgcolor: "#fff" }}>
                          <Typography sx={{ fontSize: "0.76rem", fontWeight: 700, color: HOME.navyDeep, mb: 0.5 }}>
                            Quick examples:
                          </Typography>
                          <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 0.5, sm: 2 }}>
                            <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>
                              KES 20,000 → <strong>KES 500</strong> (min)
                            </Typography>
                            <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>
                              KES 100,000 → <strong>KES 1,500</strong>
                            </Typography>
                            <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>
                              KES 500,000 → <strong>KES 7,500</strong>
                            </Typography>
                          </Stack>
                        </Box>
                      );
                    }
                    if (val > 2000000) {
                      return (
                        <Typography sx={{ mt: 1, fontSize: "0.82rem", fontWeight: 700, color: "#c62828" }}>
                          Maximum insured value is KES 2,000,000. Enter a lower value to continue.
                        </Typography>
                      );
                    }
                    const rawPct = Math.round(val * 0.015 * 100) / 100;
                    const minApplied = rawPct < 500;
                    const premium = minApplied ? 500 : rawPct;
                    return (
                      <Box
                        sx={{
                          mt: 1.5,
                          p: 1.75,
                          borderRadius: 2,
                          bgcolor: "#fff",
                          border: `1px solid ${HOME.border}`,
                        }}
                      >
                        <Typography sx={{ fontSize: "0.76rem", fontWeight: 800, color: HOME.navyDeep, mb: 0.75, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                          Live premium calculation
                        </Typography>
                        <Stack spacing={0.5}>
                          <Stack direction="row" justifyContent="space-between">
                            <Typography sx={{ fontSize: "0.82rem", color: HOME.inkMuted }}>
                              1.5% × KES {val.toLocaleString()}
                            </Typography>
                            <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: HOME.navyDeep }}>
                              KES {rawPct.toLocaleString()}
                            </Typography>
                          </Stack>
                          {minApplied ? (
                            <Stack direction="row" justifyContent="space-between">
                              <Typography sx={{ fontSize: "0.82rem", color: HOME.inkMuted }}>
                                Minimum premium rule
                              </Typography>
                              <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: HOME.gold }}>
                                KES 500 applied
                              </Typography>
                            </Stack>
                          ) : null}
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            sx={{ pt: 0.75, mt: 0.5, borderTop: `1px solid ${HOME.border}` }}
                          >
                            <Typography sx={{ fontSize: "0.86rem", fontWeight: 800, color: HOME.navyDeep }}>
                              Premium added to booking
                            </Typography>
                            <Typography sx={{ fontSize: "0.92rem", fontWeight: 900, color: HOME.navyDeep }}>
                              KES {premium.toLocaleString()}
                            </Typography>
                          </Stack>
                          <Stack direction="row" justifyContent="space-between">
                            <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>
                              Maximum claim payout
                            </Typography>
                            <Typography sx={{ fontSize: "0.8rem", fontWeight: 700, color: "#2e7d32" }}>
                              Up to KES {val.toLocaleString()}
                            </Typography>
                          </Stack>
                        </Stack>
                      </Box>
                    );
                  })()}
                </Box>
              ) : null}
            </Box>
          </Stack>
        </Box>

        {/* Trip strip */}
        {trip ? (
          <Box
            sx={{
              width: "100%",
              py: 2.5,
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              flexWrap: "wrap",
              borderBottom: `1px solid ${HOME.border}`,
              animation: "loditBookIn 0.4s ease-out both",
            }}
          >
            <PlaceRoundedIcon sx={{ color: HOME.gold }} />
            <Typography sx={{ fontWeight: 700, fontFamily: HOME.fontDisplay }}>
              {trip.distance_km} km
            </Typography>
            <Typography sx={{ color: HOME.inkMuted }}>·</Typography>
            <Typography sx={{ color: HOME.inkMuted }}>
              ~{Math.round(Number(trip.duration_minutes))} min via {trip.provider}
            </Typography>
            {requirements ? (
              <>
                <Typography sx={{ color: HOME.inkMuted }}>·</Typography>
                <Typography sx={{ color: HOME.inkMuted }}>
                  {requirements.weight_kg} kg
                  {requirements.volume_m3 != null
                    ? ` / ${requirements.volume_m3} m³`
                    : ""}
                </Typography>
              </>
            ) : null}
          </Box>
        ) : null}

        {/* Matches */}
        <Box id="lodit-book-matches" sx={{ width: "100%", py: { xs: 3, md: 4 } }}>
          {matches.length ? (
            <>
              <SectionLabel step={4} title="Your matches" />
              <Typography sx={{ color: HOME.inkMuted, mb: 2.5 }}>
                Pick a vehicle and book in one tap.
              </Typography>
              <Stack spacing={0}>
                {matches.map((m, idx) => (
                  <Box
                    key={m.vehicle_id}
                    sx={{
                      width: "100%",
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "1fr",
                        sm: "100px minmax(0,1fr) auto",
                      },
                      gap: { xs: 1.5, sm: 2.5 },
                      alignItems: "center",
                      py: 2.25,
                      borderTop: idx === 0 ? `1px solid ${HOME.border}` : undefined,
                      borderBottom: `1px solid ${HOME.border}`,
                      transition: "background 0.2s ease",
                      "&:hover": { bgcolor: "rgba(241,90,34,0.04)" },
                      animation: "loditBookIn 0.45s ease-out both",
                      animationDelay: `${idx * 0.05}s`,
                    }}
                  >
                    <Box
                      sx={{
                        width: { xs: "100%", sm: 100 },
                        height: { xs: 120, sm: 72 },
                        borderRadius: 1.5,
                        overflow: "hidden",
                        bgcolor: HOME.navyDeep,
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      {m.image_url ? (
                        <Box
                          component="img"
                          src={m.image_url}
                          alt=""
                          sx={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        <LocalShippingRoundedIcon sx={{ color: "#fff", fontSize: 36 }} />
                      )}
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography
                          sx={{
                            fontFamily: HOME.fontDisplay,
                            fontWeight: 800,
                            fontSize: "1.15rem",
                            letterSpacing: "-0.02em",
                          }}
                        >
                          {m.make || m.vehicle_type?.name || "Vehicle"} {m.model || ""}
                        </Typography>
                        <Chip
                          size="small"
                          icon={
                            m.is_online ? (
                              <SensorsRoundedIcon sx={{ fontSize: "14px !important" }} />
                            ) : (
                              <SensorsOffRoundedIcon sx={{ fontSize: "14px !important" }} />
                            )
                          }
                          label={m.is_online ? "Online" : "Offline"}
                          sx={{
                            height: 22,
                            fontWeight: 800,
                            fontSize: "0.7rem",
                            bgcolor: m.is_online ? "rgba(22,163,74,0.12)" : "rgba(100,116,139,0.14)",
                            color: m.is_online ? "#15803d" : "#475569",
                            "& .MuiChip-icon": {
                              color: m.is_online ? "#15803d" : "#475569",
                            },
                          }}
                        />
                        {m.distance_to_pickup_km != null ? (
                          <Chip
                            size="small"
                            icon={<PlaceRoundedIcon sx={{ fontSize: "14px !important" }} />}
                            label={
                              m.is_online
                                ? `${Number(m.distance_to_pickup_km).toFixed(1)} km away`
                                : `Last known ${Number(m.distance_to_pickup_km).toFixed(1)} km away`
                            }
                            sx={{
                              height: 22,
                              fontWeight: 700,
                              fontSize: "0.7rem",
                              bgcolor: m.is_online ? "rgba(37,99,235,0.1)" : "rgba(11,31,58,0.06)",
                              color: m.is_online ? "#1d4ed8" : HOME.inkMuted,
                              "& .MuiChip-icon": {
                                color: m.is_online ? "#1d4ed8" : HOME.inkMuted,
                              },
                            }}
                          />
                        ) : null}
                      </Stack>
                      <Typography sx={{ color: HOME.inkMuted, fontSize: "0.88rem", mt: 0.35 }}>
                        {m.registration_number} · payload {m.payload_kg ?? "—"} kg ·{" "}
                        {Number(m.rate_per_km).toFixed(2)} KES/km
                        {m.available_now ? " · Available now" : ""}
                      </Typography>
                      {!m.is_online ? (
                        <Typography sx={{ color: HOME.inkSoft, fontSize: "0.78rem", mt: 0.35 }}>
                          {formatLastSeen(m.last_location_at || m.driver?.last_location_at)}
                          {m.distance_to_pickup_km != null
                            ? " · distance uses the driver's last GPS before going offline"
                            : " · no recent GPS saved yet"}
                        </Typography>
                      ) : null}
                      {(() => {
                        const b = m.pricing_breakdown || {};
                        const baseTotal = Number(m.total_amount_with_fees ?? m.total_amount ?? 0);
                        const rawQuote = Number(m.total_amount ?? baseTotal);
                        const platformFee = Math.max(0, Math.round((baseTotal - rawQuote) * 100) / 100);
                        const insVal = insurance.on ? Number(insurance.value || 0) : 0;
                        const insPremium =
                          insVal > 0 && insVal <= 2000000
                            ? Math.round(Math.max(insVal * 0.015, 500) * 100) / 100
                            : 0;
                        const grandTotal = Math.round((baseTotal + insPremium) * 100) / 100;

                        const rows = [];
                        if (b.distance_km != null && b.distance_charge != null) {
                          rows.push({
                            label: `Distance (${Number(b.distance_km).toFixed(1)} km × KES ${Number(b.rate_per_km ?? m.rate_per_km).toFixed(2)}/km)`,
                            amount: Number(b.distance_charge),
                          });
                        }
                        if (Number(b.fuel_surcharge_per_km) > 0) {
                          rows.push({
                            label: `Includes fuel adjustment (KES ${Number(b.fuel_surcharge_per_km).toFixed(2)}/km)`,
                            note: true,
                          });
                        }
                        if (Number(b.loading_fee) > 0) {
                          rows.push({ label: "Loading fee", amount: Number(b.loading_fee) });
                        }
                        if (Number(b.offloading_fee) > 0) {
                          rows.push({ label: "Offloading fee", amount: Number(b.offloading_fee) });
                        }
                        if (Number(b.driver_cost_per_trip) > 0) {
                          rows.push({ label: "Driver trip fee", amount: Number(b.driver_cost_per_trip) });
                        }
                        if (Number(b.tolls) > 0) {
                          rows.push({ label: "Tolls", amount: Number(b.tolls) });
                        }
                        const otherExtras =
                          Math.round(
                            (Number(b.extras || 0) - Number(b.driver_cost_per_trip || 0)) * 100
                          ) / 100;
                        if (otherExtras > 0) {
                          rows.push({ label: "Other fees", amount: otherExtras });
                        }
                        if (
                          Number(b.min_trip_charge) > 0 &&
                          Number(b.total) === Number(b.min_trip_charge) &&
                          Number(b.distance_charge || 0) < Number(b.min_trip_charge)
                        ) {
                          rows.push({
                            label: `Minimum trip charge applied (KES ${Number(b.min_trip_charge).toLocaleString()})`,
                            note: true,
                          });
                        }
                        if (platformFee > 0) {
                          rows.push({ label: "Service & platform fee", amount: platformFee });
                        }
                        if (insPremium > 0) {
                          rows.push({
                            label: `Cargo insurance (1.5% on KES ${insVal.toLocaleString()})`,
                            amount: insPremium,
                          });
                        }

                        return (
                          <>
                            <Typography
                              sx={{
                                mt: 1,
                                fontFamily: HOME.fontDisplay,
                                fontWeight: 800,
                                fontSize: "1.45rem",
                                color: HOME.gold,
                                letterSpacing: "-0.02em",
                              }}
                            >
                              KES {grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              {insPremium > 0 ? (
                                <Box
                                  component="span"
                                  sx={{ ml: 1, fontSize: "0.75rem", fontWeight: 700, color: "#2e7d32" }}
                                >
                                  incl. insurance
                                </Box>
                              ) : null}
                            </Typography>

                            {rows.length > 0 ? (
                              <Box
                                sx={{
                                  mt: 1.25,
                                  p: 1.25,
                                  borderRadius: 2,
                                  bgcolor: "rgba(11,31,58,0.035)",
                                  border: `1px solid ${HOME.border}`,
                                  maxWidth: 460,
                                }}
                              >
                                <Typography
                                  sx={{
                                    fontSize: "0.68rem",
                                    fontWeight: 800,
                                    textTransform: "uppercase",
                                    letterSpacing: "0.05em",
                                    color: HOME.inkSoft,
                                    mb: 0.6,
                                  }}
                                >
                                  Price breakdown (VAT included)
                                </Typography>
                                <Stack spacing={0.35}>
                                  {rows.map((row, rIdx) => (
                                    <Stack
                                      key={`${row.label}-${rIdx}`}
                                      direction="row"
                                      justifyContent="space-between"
                                      spacing={1.5}
                                    >
                                      <Typography
                                        sx={{
                                          fontSize: row.note ? "0.73rem" : "0.78rem",
                                          fontStyle: row.note ? "italic" : "normal",
                                          color: row.note ? HOME.inkSoft : HOME.inkMuted,
                                        }}
                                      >
                                        {row.label}
                                      </Typography>
                                      {row.amount != null ? (
                                        <Typography
                                          sx={{
                                            fontSize: "0.78rem",
                                            fontWeight: 700,
                                            color: HOME.navyDeep,
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          KES{" "}
                                          {row.amount.toLocaleString(undefined, {
                                            minimumFractionDigits: 2,
                                            maximumFractionDigits: 2,
                                          })}
                                        </Typography>
                                      ) : null}
                                    </Stack>
                                  ))}
                                </Stack>
                              </Box>
                            ) : null}
                          </>
                        );
                      })()}
                    </Box>
                    <Button
                      variant="contained"
                      disabled={busy}
                      onClick={() => bookQuote(m)}
                      sx={{
                        bgcolor: HOME.navyDeep,
                        color: "#fff",
                        textTransform: "none",
                        fontFamily: HOME.fontDisplay,
                        fontWeight: 700,
                        borderRadius: 1.5,
                        px: 3,
                        py: 1.25,
                        justifySelf: { xs: "stretch", sm: "end" },
                        "&:hover": { bgcolor: HOME.navyMid },
                      }}
                    >
                      Book now
                    </Button>
                  </Box>
                ))}
              </Stack>
            </>
          ) : (
            <Typography sx={{ color: HOME.inkSoft, fontSize: "0.92rem" }}>
              Complete cargo + route, then match to see drivers and prices here.
            </Typography>
          )}
        </Box>
      </Box>

      {/* Sticky full-bleed CTA */}
      <Box
        sx={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 40,
          px: { xs: 1.25, sm: 2, md: 3, lg: 4 },
          py: 1.5,
          bgcolor: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(14px)",
          borderTop: `1px solid ${HOME.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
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
            {cargoLabel
              ? `${cargoLabel}${displayWeight ? ` · ${displayWeight} kg` : ""}`
              : "Describe your cargo to begin"}
          </Typography>
          <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>
            {weightReady && stepDone.route
              ? "Ready — find vehicles near you"
              : !cargoLabel
                ? "Step 1: describe what you are moving"
                : !weightReady
                  ? "Confirm weight to unlock quotes"
                  : "Add pickup & delivery"}
          </Typography>
        </Box>
        <Button
          variant="contained"
          size="large"
          disabled={busy || !weightReady || !cargoLabel}
          onClick={runMatch}
          startIcon={
            busy ? (
              <CircularProgress size={18} color="inherit" />
            ) : (
              <RouteRoundedIcon />
            )
          }
          sx={{
            bgcolor: HOME.gold,
            color: "#fff",
            fontFamily: HOME.fontDisplay,
            fontWeight: 800,
            textTransform: "none",
            px: 3.5,
            py: 1.35,
            borderRadius: 1.5,
            minWidth: { xs: "100%", sm: 220 },
            animation:
              weightReady && stepDone.route && !busy
                ? "loditCtaGlow 2.4s ease-in-out infinite"
                : "none",
            "&:hover": { bgcolor: HOME.goldMuted },
            "&.Mui-disabled": {
              bgcolor: "rgba(11,31,58,0.18)",
              color: "rgba(11,31,58,0.45)",
            },
          }}
        >
          {busy
            ? "Matching…"
              : !cargoLabel
              ? "Describe cargo"
              : !weightReady
                ? "Price pending"
                : "Match & quote"}
        </Button>
      </Box>
    </Box>
  );
}
