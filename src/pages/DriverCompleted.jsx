import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Rating,
  Stack,
  Typography,
} from "@mui/material";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import RateReviewRoundedIcon from "@mui/icons-material/RateReviewRounded";
import { HOME } from "../components/Home/homeShared";
import { sessionAuthHeaders, hasSession } from "../auth/sessionAuth";

const kes = (v) =>
  `KES ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

function formatWhen(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function SummaryTile({ icon, label, value, accent = HOME.navyDeep }) {
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 3,
        bgcolor: "#fff",
        border: `1px solid ${HOME.border}`,
        minWidth: 0,
        height: "100%",
        boxShadow: "0 8px 20px rgba(7,20,38,0.05)",
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="flex-start">
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: 2,
            display: "grid",
            placeItems: "center",
            bgcolor: `${accent}14`,
            color: accent,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontSize: "0.72rem",
              fontWeight: 700,
              color: HOME.inkMuted,
              textTransform: "uppercase",
            }}
          >
            {label}
          </Typography>
          <Typography
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 800,
              fontSize: "1.2rem",
              color: HOME.navyDeep,
              mt: 0.25,
            }}
          >
            {value}
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
}

function JobCard({ job, highlight }) {
  const rated = job.rating != null;

  return (
    <Box
      id={job.booking_id ? `booking-${job.booking_id}` : undefined}
      sx={{
        p: { xs: 1.75, sm: 2 },
        borderRadius: 3,
        bgcolor: "#fff",
        border: highlight
          ? `1.5px solid ${HOME.gold}`
          : "1px solid rgba(11, 31, 58, 0.08)",
        boxShadow: highlight
          ? "0 10px 28px rgba(241,90,34,0.14)"
          : "0 8px 20px rgba(7,20,38,0.04)",
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, fontSize: "0.92rem", color: HOME.navyDeep }}>
            {job.booking_number}
          </Typography>
          <Typography sx={{ fontSize: "0.76rem", color: HOME.inkMuted, mt: 0.25 }}>
            Delivered {formatWhen(job.delivered_at)}
          </Typography>
        </Box>
        <Typography
          sx={{
            fontWeight: 800,
            fontSize: "0.95rem",
            color: HOME.navyDeep,
            flexShrink: 0,
          }}
        >
          {kes(job.amount)}
        </Typography>
      </Stack>

      <Typography
        sx={{
          fontSize: "0.82rem",
          color: HOME.inkMuted,
          mt: 1.1,
          lineHeight: 1.45,
        }}
      >
        {job.pickup} → {job.dropoff}
      </Typography>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        alignItems={{ xs: "stretch", sm: "center" }}
        justifyContent="space-between"
        sx={{ mt: 1.35 }}
      >
        <Chip
          size="small"
          label="Completed"
          sx={{
            alignSelf: "flex-start",
            height: 22,
            fontSize: "0.7rem",
            fontWeight: 800,
            bgcolor: "rgba(21,128,61,0.12)",
            color: "#15803d",
          }}
        />

        {rated ? (
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Rating
              value={Number(job.rating)}
              readOnly
              size="small"
              precision={1}
              sx={{ color: HOME.gold }}
            />
            <Typography sx={{ fontWeight: 800, fontSize: "0.8rem", color: HOME.navyDeep }}>
              {Number(job.rating).toFixed(0)}/5
            </Typography>
          </Stack>
        ) : (
          <Typography sx={{ fontSize: "0.78rem", color: HOME.inkSoft, fontWeight: 600 }}>
            Awaiting customer rating
          </Typography>
        )}
      </Stack>

      {rated && job.rating_comment ? (
        <Box
          sx={{
            mt: 1.25,
            p: 1.25,
            borderRadius: 2,
            bgcolor: "#F4F7FB",
            border: "1px solid rgba(11,31,58,0.06)",
          }}
        >
          <Typography sx={{ fontSize: "0.8rem", color: HOME.navyDeep, lineHeight: 1.5 }}>
            “{job.rating_comment}”
          </Typography>
        </Box>
      ) : null}
    </Box>
  );
}

export default function DriverCompleted() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const focusBooking = searchParams.get("booking");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState(null);
  const [jobs, setJobs] = useState([]);

  const load = useCallback(async () => {
    if (!hasSession()) {
      navigate("/login", { replace: true });
      return;
    }
    setError("");
    try {
      const res = await fetch("/api/drivers/me/completed-jobs?limit=50", {
        headers: { ...sessionAuthHeaders() },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Could not load completed jobs");
      }
      setSummary(json.data?.summary || null);
      setJobs(json.data?.jobs || []);
    } catch (err) {
      setError(err.message || "Could not load completed jobs");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!focusBooking || loading) return undefined;
    const t = window.setTimeout(() => {
      const el = document.getElementById(`booking-${focusBooking}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    return () => window.clearTimeout(t);
  }, [focusBooking, loading, jobs]);

  const ratedCount = useMemo(
    () => summary?.rating_count ?? jobs.filter((j) => j.rating != null).length,
    [summary, jobs]
  );

  return (
    <Box
      sx={{
        width: "100%",
        minHeight: "calc(100dvh - 64px)",
        bgcolor: HOME.warmWhite,
        p: { xs: "14px", sm: "19px" },
        boxSizing: "border-box",
        fontFamily: HOME.fontBody,
      }}
    >
      <Box
        sx={{
          width: "100%",
          borderRadius: 3.5,
          p: { xs: 2.25, sm: 3 },
          mb: 2.25,
          color: "#fff",
          background: `linear-gradient(135deg, ${HOME.navyDeep} 0%, ${HOME.navy} 60%, #16355F 100%)`,
          boxShadow: "0 16px 36px rgba(7, 20, 38, 0.16)",
        }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 0.75 }}>
          <HistoryRoundedIcon sx={{ color: HOME.gold }} />
          <Typography
            sx={{
              fontFamily: HOME.fontDisplay,
              fontWeight: 800,
              fontSize: { xs: "1.35rem", sm: "1.6rem" },
              letterSpacing: "-0.02em",
            }}
          >
            Completed jobs
          </Typography>
        </Stack>
        <Typography sx={{ color: "rgba(255,255,255,0.78)", fontSize: "0.9rem", maxWidth: 560 }}>
          Your delivery history with customer ratings — builds the average shown on your profile.
        </Typography>
      </Box>

      {error ? (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 3 }}>
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <Box sx={{ display: "grid", placeItems: "center", py: 8 }}>
          <CircularProgress size={36} sx={{ color: HOME.navyDeep }} />
        </Box>
      ) : (
        <Stack spacing={2.25}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                md: "repeat(3, minmax(0, 1fr))",
              },
              gap: 1.5,
            }}
          >
            <SummaryTile
              icon={<LocalShippingRoundedIcon fontSize="small" />}
              label="Completed"
              value={summary?.completed_count ?? jobs.length}
              accent="#15803d"
            />
            <SummaryTile
              icon={<StarRoundedIcon fontSize="small" />}
              label="Average rating"
              value={
                Number(summary?.rating_avg || 0) > 0
                  ? Number(summary.rating_avg).toFixed(1)
                  : "—"
              }
              accent={HOME.gold}
            />
            <SummaryTile
              icon={<RateReviewRoundedIcon fontSize="small" />}
              label="Reviews"
              value={ratedCount}
              accent="#2563EB"
            />
          </Box>

          {jobs.length === 0 ? (
            <Box
              sx={{
                p: 3,
                borderRadius: 3.5,
                bgcolor: "#fff",
                border: "1px solid rgba(11,31,58,0.08)",
                textAlign: "center",
              }}
            >
              <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, mb: 0.5 }}>
                No completed jobs yet
              </Typography>
              <Typography sx={{ fontSize: "0.88rem", color: HOME.inkMuted }}>
                Finished deliveries will appear here with any customer ratings.
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.5}>
              {jobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  highlight={Boolean(focusBooking && focusBooking === String(job.booking_id))}
                />
              ))}
            </Stack>
          )}
        </Stack>
      )}
    </Box>
  );
}
