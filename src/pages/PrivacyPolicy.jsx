import React from "react";
import { Box, Typography } from "@mui/material";
import { HOME } from "../components/Home/homeShared";

const SECTIONS = [
  {
    title: "What we collect",
    body:
      "Your name, phone number and email; your business or driver details; vehicle and document details for drivers; pickup and drop-off addresses, landmarks and map coordinates; booking, payment and delivery records; and the proof of delivery (receiver name, photo, and confirmation code).",
  },
  {
    title: "Why we use it",
    body:
      "To match you with transport, show live tracking, take payments, issue invoices with VAT, send booking and delivery messages by SMS and in the app, handle insurance claims and disputes, and keep drivers and customers safe.",
  },
  {
    title: "Payments",
    body:
      "Payments are made through M-Pesa. We keep the M-Pesa receipt number and amount, not your PIN.",
  },
  {
    title: "Location",
    body:
      "Drivers share live GPS while they are on duty so customers can track deliveries. Customers share pickup and drop-off points for quotes and routes. Location is not used for advertising.",
  },
  {
    title: "Who we share with",
    body:
      "Your driver sees your name and the pickup and drop-off details for jobs they accept. Payment providers, SMS providers and the tax authority (for e-invoices) receive only what they need to do their part.",
  },
  {
    title: "Your rights",
    body:
      "You can download a copy of your data from My deliveries, record your consent, or request deletion. Deletion requests are reviewed by our team. Some records, such as invoices and payment history, must be kept for tax and audit reasons.",
  },
  {
    title: "Keeping your data safe",
    body:
      "Access is limited by role. Data is backed up regularly. Delivery confirmation codes are shown only to the customer and entered by the driver at drop-off.",
  },
  {
    title: "Contact",
    body:
      "Questions about your data? Use the Contact section on the LODIT website. We will respond within 30 days.",
  },
];

export default function PrivacyPolicy() {
  return (
    <Box sx={{ maxWidth: 760, mx: "auto", px: { xs: 2, md: 3 }, py: 4, fontFamily: HOME.fontBody }}>
      <Typography sx={{ fontFamily: HOME.fontDisplay, fontWeight: 800, color: HOME.navyDeep, fontSize: "1.6rem" }}>
        Privacy policy
      </Typography>
      <Typography sx={{ color: HOME.inkMuted, fontSize: "0.9rem", mb: 3 }}>
        This explains how LODIT collects and uses personal information, in line with Kenya's Data Protection Act, 2019.
      </Typography>
      {SECTIONS.map((section) => (
        <Box key={section.title} sx={{ mb: 2.5 }}>
          <Typography sx={{ fontWeight: 800, color: HOME.navyDeep, mb: 0.5 }}>{section.title}</Typography>
          <Typography sx={{ color: HOME.inkMuted, lineHeight: 1.65, fontSize: "0.95rem" }}>{section.body}</Typography>
        </Box>
      ))}
    </Box>
  );
}
