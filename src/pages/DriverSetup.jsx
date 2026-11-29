import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import Swal from "sweetalert2";
import { HOME } from "../components/Home/homeShared";
import useLiveLocation from "../hooks/useLiveLocation";

function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const fieldSx = {
  width: "100%",
  "& .MuiOutlinedInput-root": {
    bgcolor: "rgba(255,255,255,0.95)",
    borderRadius: 2.5,
    minHeight: { md: 52 },
    "& fieldset": { borderColor: "rgba(11,31,58,0.1)" },
    "&:hover fieldset": { borderColor: "rgba(11,31,58,0.22)" },
    "&.Mui-focused fieldset": { borderColor: HOME.gold },
  },
  "& .MuiInputLabel-root.Mui-focused": { color: HOME.navyMid },
};

const formGridSx = {
  width: "100%",
  maxWidth: 1100,
  mx: "auto",
  display: "grid",
  gridTemplateColumns: {
    xs: "1fr",
    md: "repeat(2, minmax(0, 1fr))",
    lg: "repeat(3, minmax(0, 1fr))",
  },
  gap: { xs: 1.5, md: 2, lg: 2.25 },
  alignContent: "center",
};

const STEP_META = [
  { n: 1, label: "Profile" },
  { n: 2, label: "Vehicle" },
  { n: 3, label: "Costs" },
];

export default function DriverSetup() {
  const navigate = useNavigate();
  const location = useLocation();
  const showBackButton = location.state?.from === "home";
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [vehicleTypes, setVehicleTypes] = useState([]);
  const [vehicleId, setVehicleId] = useState("");

  const [profile, setProfile] = useState({
    license_number: "",
    license_class: "B",
    id_number: "",
    years_experience: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
  });

  const [vehicle, setVehicle] = useState({
    vehicle_type_id: "",
    registration_number: "",
    make: "",
    model: "",
    year: "",
    fuel_type: "diesel",
    payload_kg: "",
  });

  const [cost, setCost] = useState({
    fuel_consumption_km_per_liter: "",
    driver_cost_per_trip: "",
    maintenance_cost_per_km: "",
    tyre_cost_per_km: "",
    depreciation_cost_per_km: "",
    target_margin_pct: "15",
    min_trip_charge: "",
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
        const res = await fetch("/api/vehicles/types", { headers: authHeaders() });
        const data = await res.json();
        if (!cancelled && res.ok && data.success) {
          setVehicleTypes(data.data || []);
          if (data.data?.[0]?.id) {
            setVehicle((prev) => ({
              ...prev,
              vehicle_type_id: prev.vehicle_type_id || data.data[0].id,
            }));
          }
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const stepTitle = useMemo(() => {
    if (step === 1) return "Driver profile";
    if (step === 2) return "Your vehicle";
    return "Cost calculation";
  }, [step]);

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
    setBusy(true);
    try {
      const res = await fetch("/api/drivers/onboard", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          license_number: profile.license_number.trim(),
          license_class: profile.license_class || null,
          id_number: profile.id_number || null,
          years_experience: profile.years_experience
            ? Number(profile.years_experience)
            : null,
          emergency_contact_name: profile.emergency_contact_name || null,
          emergency_contact_phone: profile.emergency_contact_phone || null,
          create_individual_transporter: true,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && String(data.message || "").includes("already exists")) {
        setStep(2);
        return;
      }
      if (!res.ok || !data.success) throw new Error(data.message || "Could not save profile");

      const nextUser = {
        ...user,
        role: "driver",
        has_driver_profile: true,
        driver_onboarding_complete: true,
      };
      setUser(nextUser);
      localStorage.setItem("user", JSON.stringify(nextUser));
      setStep(2);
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
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          vehicle_type_id: vehicle.vehicle_type_id,
          registration_number: vehicle.registration_number.trim(),
          make: vehicle.make || null,
          model: vehicle.model || null,
          year: vehicle.year ? Number(vehicle.year) : null,
          fuel_type: vehicle.fuel_type || "diesel",
          payload_kg: vehicle.payload_kg ? Number(vehicle.payload_kg) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not save vehicle");
      setVehicleId(data.data.id);
      setStep(3);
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

  const saveCost = async () => {
    if (!vehicleId) {
      await Swal.fire({
        icon: "warning",
        title: "Add a vehicle first",
        text: "Complete step 2 before setting costs.",
        confirmButtonColor: HOME.gold,
      });
      setStep(2);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}/cost-profile`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          fuel_consumption_km_per_liter: cost.fuel_consumption_km_per_liter
            ? Number(cost.fuel_consumption_km_per_liter)
            : null,
          driver_cost_per_trip: cost.driver_cost_per_trip
            ? Number(cost.driver_cost_per_trip)
            : null,
          maintenance_cost_per_km: cost.maintenance_cost_per_km
            ? Number(cost.maintenance_cost_per_km)
            : null,
          tyre_cost_per_km: cost.tyre_cost_per_km ? Number(cost.tyre_cost_per_km) : null,
          depreciation_cost_per_km: cost.depreciation_cost_per_km
            ? Number(cost.depreciation_cost_per_km)
            : null,
          target_margin_pct: cost.target_margin_pct ? Number(cost.target_margin_pct) : null,
          min_trip_charge: cost.min_trip_charge ? Number(cost.min_trip_charge) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not save costs");

      await Swal.fire({
        icon: "success",
        title: "Setup complete",
        text: "Your driver profile, vehicle and costs are ready.",
        confirmButtonColor: HOME.gold,
        timer: 1800,
        showConfirmButton: false,
      });
      navigate("/driver", { replace: true });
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

  const primaryAction =
    step === 1 ? saveProfile : step === 2 ? saveVehicle : saveCost;
  const primaryLabel =
    step === 3 ? "Finish setup" : "Save & continue";

  return (
    <Box
      sx={{
        width: "100%",
        boxSizing: "border-box",
        p: "19px",
        display: "flex",
        flexDirection: "column",
        fontFamily: HOME.fontBody,
        color: HOME.navyDeep,
        minHeight: { xs: "calc(100dvh - 64px)", sm: "calc(100dvh - 72px)" },
        height: { md: "calc(100dvh - 72px)" },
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
          p: { xs: 2.25, sm: 2.75, md: 3, lg: 3.5 },
          borderRadius: 4,
          bgcolor: "rgba(255,255,255,0.82)",
          border: "1px solid rgba(11,31,58,0.07)",
          display: "grid",
          gridTemplateRows: { xs: "auto auto auto", md: "auto 1fr auto" },
          gap: { xs: 2, md: 2.5, lg: 3 },
          overflow: "auto",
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
            {showBackButton ? (
              <Button
                startIcon={<ArrowBackRoundedIcon />}
                onClick={() => navigate("/driver")}
                size="small"
                sx={{
                  textTransform: "none",
                  fontWeight: 700,
                  color: HOME.navyDeep,
                  minWidth: 0,
                  px: 0.5,
                  mb: 0.35,
                }}
              >
                Back to workspace
              </Button>
            ) : null}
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
              Step {step} of 3
            </Typography>
            <Typography
              sx={{
                fontFamily: HOME.fontDisplay,
                fontWeight: 800,
                fontSize: { xs: "1.35rem", sm: "1.55rem", md: "1.7rem" },
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
              }}
            >
              {stepTitle}
            </Typography>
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
          </Box>

          <Stack
            direction="row"
            spacing={1}
            sx={{ width: { xs: "100%", md: "auto" }, flexShrink: 0 }}
            useFlexGap
            flexWrap="wrap"
          >
            {STEP_META.map((item) => {
              const active = step === item.n;
              const done = step > item.n;
              return (
                <Box
                  key={item.n}
                  sx={{
                    flex: { xs: "1 1 auto", md: "0 0 auto" },
                    px: { xs: 1, sm: 1.35 },
                    py: 0.7,
                    borderRadius: 999,
                    textAlign: "center",
                    fontSize: "0.75rem",
                    fontWeight: 800,
                    bgcolor: active
                      ? HOME.navyDeep
                      : done
                        ? "rgba(241,90,34,0.12)"
                        : "rgba(255,255,255,0.7)",
                    color: active ? "#fff" : done ? HOME.gold : HOME.inkMuted,
                    border: active
                      ? "1px solid transparent"
                      : "1px solid rgba(11,31,58,0.08)",
                  }}
                >
                  {item.n}. {item.label}
                </Box>
              );
            })}
          </Stack>
        </Stack>

        <Box
          sx={{
            width: "100%",
            minHeight: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            py: { xs: 0.5, md: 1 },
          }}
        >
          {step === 1 && (
            <Box sx={formGridSx}>
              <TextField
                label="License number"
                value={profile.license_number}
                onChange={(e) => setProfile((p) => ({ ...p, license_number: e.target.value }))}
                required
                sx={fieldSx}
              />
              <TextField
                label="License class"
                value={profile.license_class}
                onChange={(e) => setProfile((p) => ({ ...p, license_class: e.target.value }))}
                sx={fieldSx}
              />
              <TextField
                label="National ID"
                value={profile.id_number}
                onChange={(e) => setProfile((p) => ({ ...p, id_number: e.target.value }))}
                sx={fieldSx}
              />
              <TextField
                label="Years experience"
                type="number"
                value={profile.years_experience}
                onChange={(e) => setProfile((p) => ({ ...p, years_experience: e.target.value }))}
                sx={fieldSx}
              />
              <TextField
                label="Emergency contact name"
                value={profile.emergency_contact_name}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, emergency_contact_name: e.target.value }))
                }
                sx={fieldSx}
              />
              <TextField
                label="Emergency contact phone"
                value={profile.emergency_contact_phone}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, emergency_contact_phone: e.target.value }))
                }
                sx={fieldSx}
              />
            </Box>
          )}

          {step === 2 && (
            <Box sx={formGridSx}>
              <TextField
                select
                label="Vehicle type"
                value={vehicle.vehicle_type_id}
                onChange={(e) => setVehicle((v) => ({ ...v, vehicle_type_id: e.target.value }))}
                sx={fieldSx}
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
              </TextField>
              <TextField
                label="Registration number"
                value={vehicle.registration_number}
                onChange={(e) =>
                  setVehicle((v) => ({
                    ...v,
                    registration_number: e.target.value.toUpperCase(),
                  }))
                }
                required
                sx={fieldSx}
              />
              <TextField
                label="Make"
                value={vehicle.make}
                onChange={(e) => setVehicle((v) => ({ ...v, make: e.target.value }))}
                sx={fieldSx}
              />
              <TextField
                label="Model"
                value={vehicle.model}
                onChange={(e) => setVehicle((v) => ({ ...v, model: e.target.value }))}
                sx={fieldSx}
              />
              <TextField
                label="Year"
                type="number"
                value={vehicle.year}
                onChange={(e) => setVehicle((v) => ({ ...v, year: e.target.value }))}
                sx={fieldSx}
              />
              <TextField
                select
                label="Fuel"
                value={vehicle.fuel_type}
                onChange={(e) => setVehicle((v) => ({ ...v, fuel_type: e.target.value }))}
                sx={fieldSx}
              >
                <MenuItem value="diesel">Diesel</MenuItem>
                <MenuItem value="petrol">Petrol</MenuItem>
                <MenuItem value="hybrid">Hybrid</MenuItem>
                <MenuItem value="electric">Electric</MenuItem>
              </TextField>
              <TextField
                label="Payload (kg)"
                type="number"
                value={vehicle.payload_kg}
                onChange={(e) => setVehicle((v) => ({ ...v, payload_kg: e.target.value }))}
                sx={fieldSx}
              />
            </Box>
          )}

          {step === 3 && (
            <Box sx={formGridSx}>
              <TextField
                label="Fuel consumption (km / L)"
                type="number"
                value={cost.fuel_consumption_km_per_liter}
                onChange={(e) =>
                  setCost((c) => ({ ...c, fuel_consumption_km_per_liter: e.target.value }))
                }
                sx={fieldSx}
              />
              <TextField
                label="Driver cost / trip (KES)"
                type="number"
                value={cost.driver_cost_per_trip}
                onChange={(e) => setCost((c) => ({ ...c, driver_cost_per_trip: e.target.value }))}
                sx={fieldSx}
              />
              <TextField
                label="Maintenance / km (KES)"
                type="number"
                value={cost.maintenance_cost_per_km}
                onChange={(e) =>
                  setCost((c) => ({ ...c, maintenance_cost_per_km: e.target.value }))
                }
                sx={fieldSx}
              />
              <TextField
                label="Tyre cost / km (KES)"
                type="number"
                value={cost.tyre_cost_per_km}
                onChange={(e) => setCost((c) => ({ ...c, tyre_cost_per_km: e.target.value }))}
                sx={fieldSx}
              />
              <TextField
                label="Depreciation / km (KES)"
                type="number"
                value={cost.depreciation_cost_per_km}
                onChange={(e) =>
                  setCost((c) => ({ ...c, depreciation_cost_per_km: e.target.value }))
                }
                sx={fieldSx}
              />
              <TextField
                label="Target margin %"
                type="number"
                value={cost.target_margin_pct}
                onChange={(e) => setCost((c) => ({ ...c, target_margin_pct: e.target.value }))}
                sx={fieldSx}
              />
              <TextField
                label="Minimum trip charge (KES)"
                type="number"
                value={cost.min_trip_charge}
                onChange={(e) => setCost((c) => ({ ...c, min_trip_charge: e.target.value }))}
                sx={fieldSx}
              />
            </Box>
          )}
        </Box>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.25}
          sx={{ width: "100%" }}
        >
          {step > 1 ? (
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
            {busy ? <CircularProgress size={22} color="inherit" /> : primaryLabel}
          </Button>
        </Stack>
      </Box>
    </Box>
  );
}
