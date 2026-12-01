import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import {
  Box,
  Button,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import Inventory2RoundedIcon from "@mui/icons-material/Inventory2Rounded";
import { HOME as BRAND_HOME } from "../components/Home/homeShared";
import LocationPickerMap from "../components/common/LocationPickerMap";

const HOME = {
  ...BRAND_HOME,
  fontDisplay: '"Inter", system-ui, -apple-system, sans-serif',
  fontBody: '"Inter", system-ui, -apple-system, sans-serif',
};

function authHeaders(json = true) {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };
  if (json) headers["Content-Type"] = "application/json";
  headers.Accept = "application/json";
  return headers;
}

function readUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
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

function SectionLabel({ step, title }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="baseline" sx={{ mb: 2 }}>
      <Typography
        component="span"
        sx={{
          fontFamily: HOME.fontDisplay,
          fontWeight: 800,
          fontSize: "0.75rem",
          letterSpacing: "0.14em",
          color: HOME.gold,
          textTransform: "uppercase",
        }}
      >
        {String(step).padStart(2, "0")}
      </Typography>
      <Typography
        sx={{
          fontFamily: HOME.fontDisplay,
          fontWeight: 700,
          fontSize: { xs: "1.35rem", md: "1.55rem" },
          color: HOME.navyDeep,
          letterSpacing: "-0.02em",
        }}
      >
        {title}
      </Typography>
    </Stack>
  );
}

export default function CustomerBook() {
  const navigate = useNavigate();
  const user = useMemo(() => readUser(), []);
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
  const [form, setForm] = useState({
    item_name: "",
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

  useEffect(() => {
    if (!localStorage.getItem("token") || !user) {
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
        const res = await fetch("/api/goods", { headers: authHeaders(false) });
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
    const typed = (nextForm.item_name || "").trim();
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
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
          Accept: "application/json",
        },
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
    setWeightLockedByUser(false);
    setCatalogQ("");
    const nextForm = {
      ...form,
      item_name: goods.name,
      declared_weight_kg: "",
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
      if (form.item_name.trim()) {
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
      if (form.item_name.trim()) void requestWeightPreview(next, form);
      else if (!next.length) setEstimateInfo(null);
      else void requestWeightPreview(next, { ...form, item_name: "" });
      return next;
    });
  };

  const clearPhotos = () => {
    setPhotos([]);
    setPreviews([]);
    if (form.item_name.trim()) void requestWeightPreview([], form);
    else setEstimateInfo(null);
  };

  const weightReady =
    Boolean(form.declared_weight_kg) ||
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
    if (!form.item_name.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Select goods type",
        text: "Pick what you are moving from the catalog before matching.",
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
          : "Confirm catalog weight or enter declared kg before matching.",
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
        throw new Error("Weight unavailable. Select goods and confirm weight first.");
      }

      const reqRes = await fetch("/api/transport-requests", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          pickup_address_text: form.pickup_address_text.trim(),
          pickup_latitude: Number(form.pickup_latitude),
          pickup_longitude: Number(form.pickup_longitude),
          delivery_address_text: form.delivery_address_text.trim(),
          delivery_latitude: Number(form.delivery_latitude),
          delivery_longitude: Number(form.delivery_longitude),
          requested_service: "household",
          status: "open",
          notes: form.item_name,
        }),
      });
      const reqData = await reqRes.json().catch(() => ({}));
      if (!reqRes.ok || !reqData.success) {
        throw new Error(reqData.message || "Could not create transport request");
      }
      const requestId = reqData.data.id;

      const cargoRes = await fetch(`/api/transport-requests/${requestId}/cargo-items`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          item_name: form.item_name.trim(),
          quantity: Number(form.quantity) || 1,
          declared_weight_kg: weightToSend,
          auto_estimate: true,
        }),
      });
      const cargoData = await cargoRes.json().catch(() => ({}));
      if (!cargoRes.ok || !cargoData.success) {
        throw new Error(cargoData.message || "Could not add cargo");
      }
      const cargoItemId = cargoData.data.id;
      setEstimateInfo(cargoData.data.estimates?.[0] || estimateInfo);

      if (photos.length) {
        const body = new FormData();
        photos.forEach((file) => body.append("images", file));
        await fetch(`/api/transport-requests/cargo-items/${cargoItemId}/images`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
            Accept: "application/json",
          },
          body,
        });
      }

      const matchRes = await fetch(`/api/transport-requests/${requestId}/match`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ persist_quotes: true }),
      });
      const matchData = await matchRes.json().catch(() => ({}));
      if (!matchRes.ok || !matchData.success) {
        throw new Error(matchData.message || "No matching vehicles found");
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
        text: error.message || "Try again",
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
        headers: authHeaders(),
      });
      const acceptData = await acceptRes.json().catch(() => ({}));
      if (!acceptRes.ok || !acceptData.success) {
        throw new Error(acceptData.message || "Could not accept quote");
      }

      const bookRes = await fetch("/api/bookings", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          quote_id: match.quote_id,
          transporter_id: match.transporter_id,
          vehicle_id: match.vehicle_id,
          total_amount: match.total_amount_with_fees || match.total_amount,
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
      bgcolor: "rgba(255,255,255,0.92)",
      borderRadius: 1.5,
      fontFamily: HOME.fontBody,
      transition: "border-color 0.2s ease, box-shadow 0.2s ease",
      "& fieldset": { borderColor: "rgba(11,31,58,0.12)" },
      "&:hover fieldset": { borderColor: "rgba(241,90,34,0.45)" },
      "&.Mui-focused fieldset": { borderColor: HOME.gold, borderWidth: 1.5 },
    },
    "& .MuiInputLabel-root": { fontFamily: HOME.fontBody },
    "& .MuiFormHelperText-root": { fontFamily: HOME.fontBody },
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
    goods: Boolean(form.item_name.trim()) && weightReady,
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

            <Stack
              direction="row"
              spacing={1}
              sx={{ mt: 2.75, flexWrap: "wrap", gap: 1 }}
            >
              {[
                { n: "1", label: "Cargo", done: stepDone.goods },
                { n: "2", label: "Route", done: stepDone.route },
                { n: "3", label: "Quote", done: matches.length > 0 },
              ].map((s) => (
                <Box
                  key={s.n}
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.75,
                    px: 1.5,
                    py: 0.65,
                    borderRadius: 1,
                    bgcolor: s.done ? "rgba(241,90,34,0.22)" : "rgba(255,255,255,0.08)",
                    border: `1px solid ${
                      s.done ? "rgba(241,90,34,0.55)" : "rgba(255,255,255,0.14)"
                    }`,
                    transition: "background 0.25s ease, border-color 0.25s ease",
                  }}
                >
                  <Box
                    sx={{
                      width: 22,
                      height: 22,
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      bgcolor: s.done ? HOME.gold : "rgba(255,255,255,0.12)",
                      fontSize: "0.7rem",
                      fontWeight: 800,
                      fontFamily: HOME.fontDisplay,
                    }}
                  >
                    {s.done ? "✓" : s.n}
                  </Box>
                  <Typography sx={{ fontSize: "0.82rem", fontWeight: 600 }}>
                    {s.label}
                  </Typography>
                </Box>
              ))}
            </Stack>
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
            py: { xs: 3, md: 4 },
            borderBottom: `1px solid ${HOME.border}`,
          }}
        >
          <SectionLabel step={1} title="What are you moving?" />
          <Typography sx={{ color: HOME.inkMuted, mb: 2.5, maxWidth: 560, lineHeight: 1.5 }}>
            Choose from the catalog. Weight comes from reference values, rod dimensions, or
            your declared kg.
          </Typography>

          <Box sx={{ position: "relative", mb: 3, width: "100%" }}>
            <TextField
              label="Search catalog"
              placeholder="Type to see logistics catalog matches…"
              value={catalogQ}
              onChange={(e) => setCatalogQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitCatalogSearch();
                }
              }}
              helperText="Matches come from your goods database only"
              fullWidth
              sx={{ ...fieldSx, width: "100%" }}
            />
            {catalogQ.trim() && filteredCatalog.length ? (
              <Box
                sx={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: "100%",
                  mt: 0.5,
                  zIndex: 20,
                  maxHeight: 240,
                  overflowY: "auto",
                  bgcolor: "#fff",
                  border: `1px solid ${HOME.border}`,
                  borderRadius: 1.5,
                  boxShadow: HOME.shadowMd,
                }}
              >
                {filteredCatalog.slice(0, 8).map((g) => (
                  <Box
                    key={g.name}
                    component="button"
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      selectGoods(g);
                      setCatalogQ("");
                    }}
                    sx={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      appearance: "none",
                      border: 0,
                      borderBottom: `1px solid ${HOME.border}`,
                      bgcolor: "transparent",
                      px: 1.75,
                      py: 1.15,
                      cursor: "pointer",
                      fontFamily: HOME.fontBody,
                      fontSize: "0.92rem",
                      fontWeight: 600,
                      color: HOME.navyDeep,
                      "&:hover": { bgcolor: "rgba(241,90,34,0.06)" },
                      "&:last-child": { borderBottom: 0 },
                    }}
                  >
                    {g.name}
                    <Box
                      component="span"
                      sx={{
                        display: "block",
                        fontSize: "0.72rem",
                        fontWeight: 500,
                        color: HOME.inkMuted,
                        mt: 0.15,
                      }}
                    >
                      {g.category}
                      {g.typical_weight_kg != null ? ` · ~${g.typical_weight_kg} kg` : ""}
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : null}
          </Box>

          {form.item_name ? (
            <Box
              sx={{
                width: "100%",
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  md: "minmax(0,1.4fr) minmax(0,1fr)",
                },
                gap: { xs: 2.5, md: 4 },
                alignItems: "end",
                py: 2.5,
                px: { xs: 0, md: 0 },
                borderTop: `1px solid ${HOME.border}`,
              }}
            >
              <Box>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                  <Inventory2RoundedIcon sx={{ color: HOME.gold, fontSize: 22 }} />
                  <Typography
                    sx={{
                      fontFamily: HOME.fontDisplay,
                      fontWeight: 800,
                      fontSize: { xs: "1.4rem", md: "1.75rem" },
                      letterSpacing: "-0.03em",
                      textTransform: "capitalize",
                    }}
                  >
                    {form.item_name}
                  </Typography>
                </Stack>
                <Typography sx={{ color: HOME.inkSoft, fontSize: "0.88rem", mb: 2 }}>
                  {estimating
                    ? "Updating weight…"
                    : weightReady
                      ? "Ready to quote"
                      : isRodGoods(selectedGoods || form.item_name)
                        ? "Enter diameter & length"
                        : "Confirm weight below"}
                </Typography>

                <Stack
                  direction="row"
                  spacing={{ xs: 3, md: 5 }}
                  sx={{ flexWrap: "wrap", rowGap: 2 }}
                >
                  <Box>
                    <Typography
                      sx={{
                        fontSize: "0.7rem",
                        letterSpacing: "0.12em",
                        textTransform: "uppercase",
                        color: HOME.inkSoft,
                        fontWeight: 700,
                        mb: 0.35,
                      }}
                    >
                      Weight
                    </Typography>
                    <Typography
                      sx={{
                        fontFamily: HOME.fontDisplay,
                        fontWeight: 800,
                        fontSize: { xs: "2.4rem", md: "3rem" },
                        letterSpacing: "-0.04em",
                        lineHeight: 1,
                        color: HOME.navyDeep,
                      }}
                    >
                      {estimating ? "…" : displayWeight || "—"}
                      <Box
                        component="span"
                        sx={{
                          fontSize: "0.9rem",
                          fontWeight: 600,
                          ml: 0.75,
                          color: HOME.inkMuted,
                          letterSpacing: 0,
                        }}
                      >
                        KG
                      </Box>
                    </Typography>
                  </Box>
                  <Box>
                    <Typography
                      sx={{
                        fontSize: "0.7rem",
                        letterSpacing: "0.12em",
                        textTransform: "uppercase",
                        color: HOME.inkSoft,
                        fontWeight: 700,
                        mb: 0.35,
                      }}
                    >
                      Volume
                    </Typography>
                    <Typography
                      sx={{
                        fontFamily: HOME.fontDisplay,
                        fontWeight: 700,
                        fontSize: "1.35rem",
                        color: HOME.navyMid,
                      }}
                    >
                      {estimateInfo?.estimated_volume_m3 == null
                        ? "—"
                        : `${estimateInfo.estimated_volume_m3} m³`}
                    </Typography>
                  </Box>
                </Stack>
              </Box>

              <Stack spacing={2}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                  <TextField
                    label="Quantity"
                    type="number"
                    value={form.quantity}
                    onChange={(e) => {
                      const next = { ...form, quantity: e.target.value };
                      setForm(next);
                      if (form.item_name.trim()) void requestWeightPreview(photos, next);
                    }}
                    sx={{ ...fieldSx, flex: 1 }}
                  />
                  <TextField
                    label="Weight (kg)"
                    type="number"
                    value={form.declared_weight_kg}
                    onChange={(e) => {
                      setWeightLockedByUser(true);
                      setForm((f) => ({ ...f, declared_weight_kg: e.target.value }));
                    }}
                    helperText="Override if you know the exact weight"
                    sx={{ ...fieldSx, flex: 1.2 }}
                  />
                </Stack>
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
          ) : (
            <Typography sx={{ color: HOME.inkSoft, fontSize: "0.92rem" }}>
              Select a goods type to unlock weight and quoting.
            </Typography>
          )}
        </Box>

        {/* Photos */}
        <Box
          sx={{
            width: "100%",
            py: { xs: 3, md: 4 },
            borderBottom: `1px solid ${HOME.border}`,
          }}
        >
          <SectionLabel step={2} title="Photos" />
          <Typography sx={{ color: HOME.inkMuted, mb: 2, maxWidth: 520 }}>
            Optional evidence for the driver. Vision may suggest a type — it never sets the
            price.
          </Typography>

          <Box
            component="label"
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              width: "100%",
              minHeight: 140,
              border: "1.5px dashed rgba(11,31,58,0.22)",
              borderRadius: 2,
              bgcolor: "rgba(255,255,255,0.55)",
              cursor: "pointer",
              transition: "border-color 0.2s ease, background 0.2s ease",
              "&:hover": {
                borderColor: HOME.gold,
                bgcolor: "rgba(241,90,34,0.04)",
              },
            }}
          >
            {estimating ? (
              <CircularProgress size={28} sx={{ color: HOME.gold }} />
            ) : (
              <PhotoCameraRoundedIcon sx={{ color: HOME.gold, fontSize: 32 }} />
            )}
            <Typography sx={{ fontWeight: 700, color: HOME.navyDeep }}>
              {photos.length ? "Add more photos" : "Tap to add cargo photos"}
            </Typography>
            <Typography sx={{ fontSize: "0.8rem", color: HOME.inkSoft }}>
              Up to 8 angles
            </Typography>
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
            <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1, mt: 2 }}>
              {previews.map((src, index) => (
                <Box key={`${src}-${index}`} sx={{ position: "relative" }}>
                  <Box
                    component="img"
                    src={src}
                    alt={`Cargo ${index + 1}`}
                    sx={{
                      width: 88,
                      height: 88,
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
            Type the address, then place the pin on the map. Drag or tap to fine-tune.
          </Typography>

          <Stack spacing={3} sx={{ width: "100%" }}>
            <Box sx={{ width: "100%" }}>
              <Typography
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 700,
                  fontSize: "1.05rem",
                  mb: 1.25,
                  color: HOME.navyDeep,
                }}
              >
                Pickup
              </Typography>
              <TextField
                label="Pickup address"
                value={form.pickup_address_text}
                onChange={(e) =>
                  setForm((f) => ({ ...f, pickup_address_text: e.target.value }))
                }
                fullWidth
                sx={{ ...fieldSx, mb: 1.5, width: "100%" }}
              />
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ width: "100%", mb: 1.5 }}
              >
                <TextField
                  label="Pickup latitude"
                  value={form.pickup_latitude}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, pickup_latitude: e.target.value }))
                  }
                  sx={{ ...fieldSx, flex: 1, width: "100%" }}
                />
                <TextField
                  label="Pickup longitude"
                  value={form.pickup_longitude}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, pickup_longitude: e.target.value }))
                  }
                  sx={{ ...fieldSx, flex: 1, width: "100%" }}
                />
              </Stack>
              <LocationPickerMap
                mapId="pickup"
                title="Pickup on map"
                hint="Centered on your location — drag or tap to move"
                showMyLocation
                accent={HOME.gold}
                latitude={form.pickup_latitude}
                longitude={form.pickup_longitude}
                onChange={({ latitude, longitude }) =>
                  setForm((f) => ({
                    ...f,
                    pickup_latitude: String(latitude),
                    pickup_longitude: String(longitude),
                  }))
                }
              />
            </Box>

            <Box sx={{ width: "100%" }}>
              <Typography
                sx={{
                  fontFamily: HOME.fontDisplay,
                  fontWeight: 700,
                  fontSize: "1.05rem",
                  mb: 1.25,
                  color: HOME.navyDeep,
                }}
              >
                Delivery
              </Typography>
              <TextField
                label="Delivery address"
                value={form.delivery_address_text}
                onChange={(e) =>
                  setForm((f) => ({ ...f, delivery_address_text: e.target.value }))
                }
                fullWidth
                sx={{ ...fieldSx, mb: 1.5, width: "100%" }}
              />
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ width: "100%", mb: 1.5 }}
              >
                <TextField
                  label="Delivery latitude"
                  value={form.delivery_latitude}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, delivery_latitude: e.target.value }))
                  }
                  sx={{ ...fieldSx, flex: 1, width: "100%" }}
                />
                <TextField
                  label="Delivery longitude"
                  value={form.delivery_longitude}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, delivery_longitude: e.target.value }))
                  }
                  sx={{ ...fieldSx, flex: 1, width: "100%" }}
                />
              </Stack>
              <LocationPickerMap
                mapId="delivery"
                title="Delivery on map"
                hint="Starts in Nairobi — tap the map to drop the delivery pin"
                accent={HOME.navyDeep}
                latitude={form.delivery_latitude || ""}
                longitude={form.delivery_longitude || ""}
                onChange={({ latitude, longitude }) =>
                  setForm((f) => ({
                    ...f,
                    delivery_latitude: String(latitude),
                    delivery_longitude: String(longitude),
                  }))
                }
              />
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
                      <Typography sx={{ color: HOME.inkMuted, fontSize: "0.88rem", mt: 0.25 }}>
                        {m.registration_number} · payload {m.payload_kg ?? "—"} kg ·{" "}
                        {Number(m.rate_per_km).toFixed(2)} KES/km
                        {m.available_now ? " · Available now" : ""}
                      </Typography>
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
                        KES{" "}
                        {Number(
                          m.total_amount_with_fees ?? m.total_amount
                        ).toLocaleString()}
                      </Typography>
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
            {form.item_name
              ? `${form.item_name}${displayWeight ? ` · ${displayWeight} kg` : ""}`
              : "Select cargo to begin"}
          </Typography>
          <Typography sx={{ fontSize: "0.78rem", color: HOME.inkMuted }}>
            {weightReady && stepDone.route
              ? "Ready — find vehicles near you"
              : !form.item_name
                ? "Step 1: choose what you are moving"
                : !weightReady
                  ? "Confirm weight to unlock quotes"
                  : "Add pickup & delivery"}
          </Typography>
        </Box>
        <Button
          variant="contained"
          size="large"
          disabled={busy || !weightReady || !form.item_name.trim()}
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
            : !form.item_name.trim()
              ? "Select goods"
              : !weightReady
                ? "Price pending"
                : "Match & quote"}
        </Button>
      </Box>
    </Box>
  );
}
