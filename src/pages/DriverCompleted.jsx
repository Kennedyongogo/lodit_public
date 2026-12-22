import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Chip,
  Rating,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import RateReviewRoundedIcon from "@mui/icons-material/RateReviewRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import FlagRoundedIcon from "@mui/icons-material/FlagRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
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

function SummaryTile({ icon, label, value, hint, accent = HOME.navyDeep, children }) {
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: "18px",
        bgcolor: "#fff",
        border: "1px solid rgba(11, 31, 58, 0.08)",
        minWidth: 0,
        height: "100%",
        boxShadow: "0 8px 22px rgba(11, 31, 58, 0.04)",
        position: "relative",
        overflow: "hidden",
        transition: "transform 0.2s ease, box-shadow 0.2s ease",
        "&:hover": {
          transform: "translateY(-2px)",
          boxShadow: "0 16px 32px rgba(11, 31, 58, 0.1)",
        },
        "&::before": {
          content: '""',
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          bgcolor: accent,
        },
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Typography
          sx={{
            fontSize: "0.68rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            color: HOME.inkSoft,
            textTransform: "uppercase",
          }}
        >
          {label}
        </Typography>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: "12px",
            display: "grid",
            placeItems: "center",
            bgcolor: `${accent}16`,
            color: accent,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
      </Stack>
      <Typography
        sx={{
          mt: 1.15,
          fontFamily: HOME.fontDisplay,
          fontWeight: 800,
          fontSize: { xs: "1.4rem", md: "1.55rem" },
          color: HOME.navyDeep,
          letterSpacing: "-0.03em",
          lineHeight: 1.1,
        }}
      >
        {value}
      </Typography>
      {children}
      {hint ? (
        <Typography sx={{ fontSize: "0.75rem", color: HOME.inkMuted, mt: 0.55, lineHeight: 1.4 }}>
          {hint}
        </Typography>
      ) : null}
    </Box>
  );
}

function JobCard({ job, highlight }) {
  const rated = job.rating != null;

  return (
    <Box
      id={job.booking_id ? `booking-${job.booking_id}` : undefined}
      sx={{
        p: { xs: 1.75, sm: 2.1 },
        borderRadius: "18px",
        bgcolor: "#fff",
        border: highlight ? `1.5px solid ${HOME.gold}` : "1px solid rgba(11, 31, 58, 0.08)",
        boxShadow: highlight
          ? "0 12px 28px rgba(241,90,34,0.16)"
          : "0 10px 24px rgba(11, 31, 58, 0.04)",
        position: "relative",
        overflow: "hidden",
        transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
        "&:hover": {
          transform: "translateY(-1px)",
          borderColor: highlight ? HOME.gold : "rgba(241,90,34,0.28)",
          boxShadow: "0 16px 30px rgba(11, 31, 58, 0.08)",
        },
        "&::before": {
          content: '""',
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 4,
          bgcolor: rated ? HOME.gold : HOME.navy,
        },
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.25}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, fontSize: "0.98rem", color: HOME.navyDeep }}>
            {job.booking_number}
          </Typography>
          <Typography sx={{ fontSize: "0.76rem", color: HOME.inkMuted, mt: 0.25 }}>
            Delivered {formatWhen(job.delivered_at)}
          </Typography>
        </Box>
        <Box
          sx={{
            px: 1.2,
            py: 0.75,
            borderRadius: "12px",
            bgcolor: "#F4F7FB",
            border: `1px solid ${HOME.border}`,
            flexShrink: 0,
          }}
        >
          <Typography sx={{ fontSize: "0.62rem", fontWeight: 800, color: HOME.inkMuted, letterSpacing: "0.06em" }}>
            FARE
          </Typography>
          <Typography sx={{ fontWeight: 800, fontSize: "0.95rem", color: HOME.navyDeep }}>
            {kes(job.amount)}
          </Typography>
        </Box>
      </Stack>

      <Stack spacing={0.7} sx={{ mt: 1.35 }}>
        <Stack direction="row" spacing={0.9} alignItems="flex-start">
          <PlaceRoundedIcon sx={{ fontSize: 17, color: HOME.gold, mt: "1px", flexShrink: 0 }} />
          <Typography sx={{ fontSize: "0.84rem", color: HOME.navyDeep, fontWeight: 700, lineHeight: 1.4 }}>
            {job.pickup}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.9} alignItems="flex-start">
          <FlagRoundedIcon sx={{ fontSize: 17, color: HOME.navyDeep, mt: "1px", flexShrink: 0 }} />
          <Typography sx={{ fontSize: "0.84rem", color: HOME.inkMuted, lineHeight: 1.4 }}>
            {job.dropoff}
          </Typography>
        </Stack>
      </Stack>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        alignItems={{ xs: "stretch", sm: "center" }}
        justifyContent="space-between"
        sx={{ mt: 1.45 }}
      >
        <Chip
          size="small"
          label="Completed"
          sx={{
            alignSelf: "flex-start",
            height: 24,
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
          <Chip
            size="small"
            label="Awaiting customer rating"
            sx={{
              alignSelf: { xs: "flex-start", sm: "center" },
              height: 24,
              fontSize: "0.72rem",
              fontWeight: 800,
              bgcolor: "rgba(241,90,34,0.1)",
              color: HOME.navyDeep,
            }}
          />
        )}
      </Stack>

      {rated && job.rating_comment ? (
        <Box
          sx={{
            mt: 1.3,
            p: 1.3,
            borderRadius: "12px",
            bgcolor: "rgba(241,90,34,0.06)",
            border: "1px solid rgba(241,90,34,0.16)",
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

function CompletedSkeleton() {
  return (
    <Stack spacing={1.75}>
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
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} variant="rounded" animation="wave" sx={{ height: 128, borderRadius: "18px" }} />
        ))}
      </Box>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} variant="rounded" animation="wave" sx={{ height: 168, borderRadius: "18px" }} />
      ))}
    </Stack>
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

  const ratingAvg = Number(summary?.rating_avg || 0);
  const awaitingCount = jobs.filter((job) => job.rating == null).length;

  return (
    <Box
      sx={{
        width: "100%",
        minHeight: "calc(100dvh - 64px)",
        p: { xs: "14px", sm: "19px" },
        pb: { xs: 10, sm: 11 },
        boxSizing: "border-box",
        fontFamily: HOME.fontBody,
        background: `
          radial-gradient(ellipse 70% 42% at 100% 0%, rgba(241,90,34,0.1) 0%, transparent 55%),
          linear-gradient(180deg, #F7F9FC 0%, #EEF3F8 100%)
        `,
      }}
    >
      {error ? (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 3 }}>
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <CompletedSkeleton />
      ) : (
        <Stack spacing={1.85}>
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
              hint="Finished deliveries on your record"
              accent="#15803d"
            />
            <SummaryTile
              icon={<StarRoundedIcon fontSize="small" />}
              label="Average rating"
              value={ratingAvg > 0 ? ratingAvg.toFixed(1) : "—"}
              hint="Shown on your driver profile"
              accent={HOME.gold}
            >
              <Rating
                value={ratingAvg > 0 ? ratingAvg : 0}
                readOnly
                precision={0.1}
                size="small"
                sx={{ mt: 0.7, color: HOME.gold }}
              />
            </SummaryTile>
            <SummaryTile
              icon={<RateReviewRoundedIcon fontSize="small" />}
              label="Reviews"
              value={ratedCount}
              hint={
                awaitingCount > 0
                  ? `${awaitingCount} still waiting for a customer score`
                  : "Customer scores received"
              }
              accent="#2563EB"
            />
          </Box>

          {jobs.length === 0 ? (
            <Box
              sx={{
                p: { xs: 3, sm: 4 },
                borderRadius: "18px",
                bgcolor: "#fff",
                border: "1px solid rgba(11,31,58,0.08)",
                boxShadow: "0 10px 24px rgba(11, 31, 58, 0.04)",
                textAlign: "center",
              }}
            >
              <Box
                sx={{
                  width: 52,
                  height: 52,
                  borderRadius: "16px",
                  bgcolor: "rgba(11,31,58,0.06)",
                  color: HOME.navyDeep,
                  display: "grid",
                  placeItems: "center",
                  mx: "auto",
                  mb: 1.4,
                }}
              >
                <HistoryRoundedIcon />
              </Box>
              <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, mb: 0.5 }}>
                No completed jobs yet
              </Typography>
              <Typography sx={{ fontSize: "0.88rem", color: HOME.inkMuted }}>
                Finished deliveries will appear here with any customer ratings.
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.4}>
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
