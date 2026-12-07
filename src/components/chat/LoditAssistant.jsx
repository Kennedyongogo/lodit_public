import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import ChatBubbleRoundedIcon from "@mui/icons-material/ChatBubbleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import SmartToyRoundedIcon from "@mui/icons-material/SmartToyRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";

const NAVY = "#0B1F3A";
const NAVY_DEEP = "#071426";
const GOLD = "#F15A22";
const GREEN = "#16A34A";
const MUTED = "rgba(11, 31, 58, 0.6)";
const BORDER = "rgba(11, 31, 58, 0.09)";

const STATUS_TEXT = {
  bot_active: "Instant answers · Ask me anything",
  waiting_for_human: "Connecting you to a support agent…",
  human_active: "Support agent is with you",
  resolved: "Chat resolved · Send a message to continue",
};

function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const GUEST_TOKEN_KEY = "lodit_guest_token";

/** A random browser token identifies a visitor before login. Only its hash is stored on the server. */
function getGuestToken() {
  let token = localStorage.getItem(GUEST_TOKEN_KEY);
  if (!token || token.length < 16) {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(GUEST_TOKEN_KEY, token);
  }
  return token;
}

async function chatFetch(path, options = {}, guest = false) {
  const headers = guest
    ? { Accept: "application/json", "Content-Type": "application/json", "X-Guest-Token": getGuestToken() }
    : authHeaders();
  const res = await fetch(path, { ...options, headers: { ...headers, ...(options.headers || {}) } });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(json.message || "Something went wrong. Please try again.");
  }
  return json.data;
}

const timeLabel = (iso) =>
  iso ? new Date(iso).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" }) : "";

function TypingDots() {
  return (
    <Stack direction="row" spacing={0.5} sx={{ px: 1.5, py: 1.25 }}>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
          style={{ width: 6, height: 6, borderRadius: "50%", background: MUTED, display: "inline-block" }}
        />
      ))}
    </Stack>
  );
}

function MessageBubble({ message }) {
  const { sender_type: sender, content, created_at: createdAt, metadata = {} } = message;

  if (sender === "system") {
    return (
      <Box sx={{ textAlign: "center", my: 1 }}>
        <Chip
          size="small"
          label={content}
          sx={{ fontSize: "0.7rem", fontWeight: 700, bgcolor: "rgba(11,31,58,0.06)", color: MUTED }}
        />
      </Box>
    );
  }

  const mine = sender === "user";
  const isAgent = sender === "agent";
  const label = isAgent ? `${metadata.agent_name || "Support agent"}` : sender === "bot" ? "LODIT Assistant" : "";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      style={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start" }}
    >
      <Box sx={{ maxWidth: "82%", minWidth: 0 }}>
        {label ? (
          <Typography sx={{ fontSize: "0.68rem", fontWeight: 800, color: isAgent ? GOLD : MUTED, mb: 0.4, ml: 0.5 }}>
            {label}
          </Typography>
        ) : null}
        <Box
          sx={{
            px: 1.6,
            py: 1.1,
            borderRadius: mine ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
            bgcolor: mine ? NAVY : isAgent ? "#FFF4EE" : "#fff",
            color: mine ? "#fff" : NAVY,
            border: mine ? "none" : `1px solid ${isAgent ? "rgba(241,90,34,0.25)" : BORDER}`,
            boxShadow: mine ? "0 6px 16px rgba(11,31,58,0.18)" : "0 4px 12px rgba(11,31,58,0.05)",
            fontSize: "0.9rem",
            lineHeight: 1.5,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {content}
        </Box>
        <Typography sx={{ fontSize: "0.64rem", color: MUTED, mt: 0.4, textAlign: mine ? "right" : "left", mx: 0.5 }}>
          {timeLabel(createdAt)}
        </Typography>
      </Box>
    </motion.div>
  );
}

export default function LoditAssistant({ guest = false }) {
  const navigate = useNavigate();
  const base = guest ? "/api/chat/guest" : "/api/chat";
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  // Optimistic handoff: flips the header to the support agent as soon as
  // "Speak to Lewis" is clicked, before the server confirms the status change.
  const [handoffRequested, setHandoffRequested] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unread, setUnread] = useState(0);
  const listRef = useRef(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const openRef = useRef(open);
  openRef.current = open;

  const lastStamp = useMemo(() => {
    const last = messages[messages.length - 1];
    return last?.created_at || null;
  }, [messages]);

  const mergeMessages = useCallback((incoming) => {
    const seen = new Set(messagesRef.current.map((m) => m.id));
    const fresh = (incoming || []).filter((m) => !seen.has(m.id));
    if (fresh.length) setMessages((prev) => [...prev, ...fresh]);
    return fresh.filter((m) => m.sender_type !== "user").length;
  }, []);

  const loadConversation = useCallback(async () => {
    setLoading(true);
    try {
      const data = await chatFetch(`${base}/conversation`, {}, guest);
      setConversation(data.conversation);
      setMessages(data.messages || []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [base, guest]);

  // Load the thread on mount so agent replies can reach the badge while closed.
  useEffect(() => {
    loadConversation();
  }, [loadConversation]);

  // Opening the panel clears the unread badge.
  useEffect(() => {
    if (open) setUnread(0);
  }, [open]);

  // Light polling keeps agent replies and bot status up to date.
  useEffect(() => {
    if (!conversation) return undefined;
    let cancelled = false;
    const tick = async () => {
      try {
        const data = await chatFetch(
          `${base}/conversation/updates?after=${encodeURIComponent(lastStamp || new Date(0).toISOString())}`,
          {},
          guest
        );
        if (cancelled) return;
        if (data.conversation) setConversation((prev) => ({ ...(prev || {}), ...data.conversation }));
        const added = mergeMessages(data.messages);
        if (added && !openRef.current) setUnread((n) => n + added);
      } catch (_err) {
        /* keep polling quietly */
      }
    };
    const id = setInterval(tick, open ? 5000 : 15000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [conversation, lastStamp, open, mergeMessages, base, guest]);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open, sending]);

  const lastBot = [...messages].reverse().find((m) => m.sender_type === "bot");
  const quickReplies =
    conversation?.status === "bot_active" || conversation?.status === "resolved"
      ? lastBot?.metadata?.quick_replies || []
      : [];

  const send = async (text) => {
    const content = String(text ?? draft).trim();
    if (!content || sending) return;
    setDraft("");
    setSending(true);
    setError("");
    try {
      const data = await chatFetch(
        `${base}/conversation/messages`,
        { method: "POST", body: JSON.stringify({ content }) },
        guest
      );
      setConversation(data.conversation);
      mergeMessages(data.messages);
    } catch (err) {
      setError(err.message);
      setDraft(content);
      if (content === "Speak to Lewis") setHandoffRequested(false);
    } finally {
      setSending(false);
    }
  };

  const status = conversation?.status || "bot_active";
  const serverHandoff = status === "human_active" || status === "waiting_for_human";
  const humanTakingOver = handoffRequested || serverHandoff;
  const displayStatus = serverHandoff
    ? status
    : handoffRequested
      ? "waiting_for_human"
      : status;

  const requestSpeakToLewis = () => {
    setHandoffRequested(true);
    send("Speak to Lewis");
  };

  return (
    <>
      {/* Launcher */}
      <Box sx={{ position: "fixed", right: { xs: 14, sm: 22 }, bottom: { xs: 14, sm: 22 }, zIndex: 1300 }}>
        <Tooltip title={open ? "" : "LODIT Assistant"} placement="left">
          <motion.button
            type="button"
            aria-label="Open LODIT Assistant"
            onClick={() => setOpen((v) => !v)}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            style={{
              width: 58,
              height: 58,
              borderRadius: "50%",
              border: "none",
              cursor: "pointer",
              background: `linear-gradient(135deg, ${NAVY_DEEP} 0%, ${NAVY} 60%, #16355F 100%)`,
              color: "#fff",
              display: "grid",
              placeItems: "center",
              boxShadow: "0 14px 30px rgba(7,20,38,0.35)",
              position: "relative",
            }}
          >
            {open ? <CloseRoundedIcon /> : <ChatBubbleRoundedIcon />}
            {!open && unread > 0 ? (
              <Box
                sx={{
                  position: "absolute",
                  top: -2,
                  right: -2,
                  minWidth: 20,
                  height: 20,
                  px: 0.6,
                  borderRadius: 999,
                  bgcolor: GOLD,
                  color: "#fff",
                  fontSize: "0.7rem",
                  fontWeight: 800,
                  display: "grid",
                  placeItems: "center",
                  border: "2px solid #fff",
                }}
              >
                {unread}
              </Box>
            ) : null}
          </motion.button>
        </Tooltip>
      </Box>

      {/* Panel */}
      <AnimatePresence>
        {open ? (
          <motion.div
            key="lodit-assistant-panel"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            style={{ position: "fixed", zIndex: 1300, transformOrigin: "bottom right" }}
          >
            <Box
              sx={{
                position: "fixed",
                right: { xs: 14, sm: 22 },
                bottom: { xs: 84, sm: 92 },
                left: "auto",
                top: "auto",
                width: { xs: "min(360px, calc(100vw - 28px))", sm: 390 },
                height: {
                  xs: "min(520px, calc(100dvh - 110px))",
                  sm: "min(640px, calc(100dvh - 120px))",
                },
                maxHeight: { xs: "calc(100svh - 110px)", sm: "calc(100dvh - 120px)" },
                display: "flex",
                flexDirection: "column",
                bgcolor: "#F4F7FB",
                borderRadius: 4,
                border: `1px solid ${BORDER}`,
                boxShadow: "0 24px 60px rgba(7,20,38,0.28)",
                overflow: "hidden",
              }}
            >
              {/* Header */}
              <Box
                sx={{
                  px: 2,
                  py: 1.6,
                  color: "#fff",
                  background: `linear-gradient(135deg, ${NAVY_DEEP} 0%, ${NAVY} 60%, #16355F 100%)`,
                  flexShrink: 0,
                }}
              >
                <Stack direction="row" alignItems="center" spacing={1.25}>
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      bgcolor: serverHandoff ? GOLD : "rgba(255,255,255,0.14)",
                      flexShrink: 0,
                    }}
                  >
                    {serverHandoff ? <SupportAgentRoundedIcon /> : <SmartToyRoundedIcon />}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: "0.98rem", lineHeight: 1.2 }}>
                      LODIT Assistant
                    </Typography>
                    <Stack direction="row" alignItems="center" spacing={0.6}>
                      <Box
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                              bgcolor: displayStatus === "waiting_for_human" ? "#fbbf24" : GREEN,
                        }}
                      />
                      <Typography sx={{ fontSize: "0.72rem", color: "rgba(255,255,255,0.78)" }} noWrap>
                        {handoffRequested && !serverHandoff
                          ? "Type your inquiry for Lewis…"
                          : STATUS_TEXT[displayStatus] || STATUS_TEXT.bot_active}
                      </Typography>
                    </Stack>
                  </Box>
                  <IconButton size="small" onClick={() => setOpen(false)} sx={{ color: "#fff" }} aria-label="Close">
                    <CloseRoundedIcon fontSize="small" />
                  </IconButton>
                </Stack>
              </Box>

              {/* Messages */}
              <Box
                ref={listRef}
                sx={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: "auto",
                  px: 1.75,
                  py: 2,
                  display: "flex",
                  flexDirection: "column",
                  gap: 1.25,
                  background:
                    "radial-gradient(circle at 10% 0%, rgba(22,53,95,0.05), transparent 45%), #F4F7FB",
                }}
              >
                {loading && messages.length === 0 ? (
                  <Typography sx={{ textAlign: "center", color: MUTED, fontSize: "0.85rem", mt: 4 }}>
                    Loading conversation…
                  </Typography>
                ) : null}
                {messages.map((m) => (
                  <MessageBubble key={m.id} message={m} />
                ))}
                {sending ? (
                  <Box sx={{ alignSelf: "flex-start", bgcolor: "#fff", borderRadius: "16px 16px 16px 4px", border: `1px solid ${BORDER}` }}>
                    <TypingDots />
                  </Box>
                ) : null}
              </Box>

              {/* Quick replies */}
              {quickReplies.length > 0 ? (
                <Stack
                  direction="row"
                  spacing={0.75}
                  useFlexGap
                  flexWrap="wrap"
                  sx={{ px: 1.75, pb: 1.25, flexShrink: 0 }}
                >
                  {quickReplies.map((q) => (
                    <Chip
                      key={q}
                      label={q}
                      size="small"
                      onClick={() => (q.startsWith("Sign in") ? navigate("/login") : send(q))}
                      disabled={sending}
                      sx={{
                        fontWeight: 700,
                        fontSize: "0.74rem",
                        bgcolor: "#fff",
                        border: `1px solid ${BORDER}`,
                        color: NAVY,
                        cursor: "pointer",
                        "&:hover": { bgcolor: "rgba(11,31,58,0.05)" },
                      }}
                    />
                  ))}
                </Stack>
              ) : null}

              {error ? (
                <Typography sx={{ px: 2, pb: 0.5, fontSize: "0.76rem", color: "#b91c1c" }}>{error}</Typography>
              ) : null}

              {/* Composer */}
              <Box sx={{ p: 1.25, borderTop: `1px solid ${BORDER}`, bgcolor: "#fff", flexShrink: 0 }}>
                <Stack direction="row" spacing={1} alignItems="flex-end">
                  <TextField
                    fullWidth
                    multiline
                    maxRows={4}
                    size="small"
                    placeholder={
                      serverHandoff
                        ? "Type a message for our support team…"
                        : handoffRequested
                          ? "Type your inquiry for Lewis…"
                        : "Type your question…"
                    }
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        send();
                      }
                    }}
                    inputProps={{ maxLength: 1000 }}
                    sx={{
                      "& .MuiOutlinedInput-root": { borderRadius: 3, bgcolor: "#F7F9FC" },
                    }}
                  />
                  <IconButton
                    onClick={() => send()}
                    disabled={!draft.trim() || sending}
                    aria-label="Send"
                    sx={{
                      width: 42,
                      height: 42,
                      bgcolor: NAVY,
                      color: "#fff",
                      "&:hover": { bgcolor: "#16355F" },
                      "&.Mui-disabled": { bgcolor: "rgba(11,31,58,0.18)", color: "#fff" },
                    }}
                  >
                    <SendRoundedIcon fontSize="small" />
                  </IconButton>
                </Stack>
                {!serverHandoff ? (
                  <Stack direction="row" justifyContent="center" sx={{ mt: 0.75 }}>
                    <Button
                      size="small"
                      startIcon={<PersonRoundedIcon fontSize="small" />}
                      onClick={handoffRequested ? () => setHandoffRequested(false) : requestSpeakToLewis}
                      disabled={sending}
                      sx={{ textTransform: "none", fontWeight: 700, color: GOLD, fontSize: "0.76rem" }}
                    >
                      {handoffRequested ? "Speak to LODIT Assistant" : "Speak to Lewis"}
                    </Button>
                  </Stack>
                ) : null}
              </Box>
            </Box>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
