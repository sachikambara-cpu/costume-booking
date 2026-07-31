const ADMIN_EMAIL = "sachi.kambara@theheartofriverdale.com";
const APP_NAME = "Costume Dept Booking";
const FROM_EMAIL = "noreply@theheartofriverdale.com";

function purposeLabel(id) {
  return { rental: "Costume Rental", fitting: "Costume Fitting", consulting: "Consulting" }[id] || id;
}

async function sendEmail(to, subject, body) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: `${APP_NAME} <${FROM_EMAIL}>`,
      to: [to],
      subject,
      text: body
    })
  });
  return res.ok;
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  try {
    const d = JSON.parse(event.body);
    const BASE_URL = `https://${event.headers.host}/.netlify/functions/send-email`;

    if (d.action === "approve") {
      await sendEmail(
        d.email,
        `${APP_NAME} – Your booking is confirmed!`,
        `Hi ${d.name},\n\nGreat news! Your booking has been confirmed.\n\nSlot: ${d.slot}\n\nWe look forward to seeing you!\n\nCostume Department`
      );
      return { statusCode: 200, body: JSON.stringify({ success: true, message: "approved" }) };
    }

    if (d.action === "decline") {
      await sendEmail(
        d.email,
        `${APP_NAME} – Regarding your booking request`,
        `Hi ${d.name},\n\nThank you for your booking request. Unfortunately we are unable to confirm the requested slot.\n\nPlease visit the booking app to choose another time:\nhttps://cff-booking-form.netlify.app\n\nWe apologize for the inconvenience.\n\nCostume Department`
      );
      return { statusCode: 200, body: JSON.stringify({ success: true, message: "declined" }) };
    }

    // New booking submission
    const guestBody = `Hi ${d.name},

Thank you for your booking request! Here is a copy of your submission:

──────────────────────────
Purpose:     ${purposeLabel(d.purpose)}
Requested:   ${d.slotDate} at ${d.slotTime}
${d.purpose === "consulting" ? `Topic:       ${d.consultTopic} (${d.duration} min)\n` : ""}${d.purpose === "fitting" ? `After school care: ${d.afterSchoolCare}\n` : ""}${d.purpose === "rental" ? `Event:       ${d.eventName} (${d.eventDate})\nItems:       ${d.numItems} – ${d.sizeGroup}\nPickup:      ${d.pickupDate} ${d.pickupTime}\nDrop-off:    ${d.dropoffDate} ${d.dropoffTime}\n` : ""}${d.notes ? `Notes:       ${d.notes}\n` : ""}──────────────────────────

Your request is currently pending review. You will receive a confirmation email once approved.

Please do not visit the Costume Department until your booking is confirmed.

Thank you,
Costume Department`;

    const params = `id=${d.id}&email=${encodeURIComponent(d.email)}&name=${encodeURIComponent(d.name)}&slot=${encodeURIComponent(d.slotDate + " at " + d.slotTime)}`;
    const approveUrl = `${BASE_URL}?action=approve&${params}`;
    const declineUrl = `${BASE_URL}?action=decline&${params}`;

    const adminBody = `A new booking request has been submitted.

──────────────────────────
Name:        ${d.name}
Email:       ${d.email}
${d.phone ? `Phone:       ${d.phone}\n` : ""}Status:      ${d.status_type}${d.className ? ` (${d.className})` : ""}
Purpose:     ${purposeLabel(d.purpose)}
Requested:   ${d.slotDate} at ${d.slotTime}
${d.purpose === "consulting" ? `Topic:       ${d.consultTopic} (${d.duration} min)\n` : ""}${d.purpose === "fitting" ? `After school care: ${d.afterSchoolCare}\n` : ""}${d.purpose === "rental" ? `Event:       ${d.eventName} (${d.eventDate})\nItems:       ${d.numItems} – ${d.sizeGroup}\nPickup:      ${d.pickupDate} ${d.pickupTime}\nDrop-off:    ${d.dropoffDate} ${d.dropoffTime}\n` : ""}${d.notes ? `Notes:       ${d.notes}\n` : ""}──────────────────────────

✅ APPROVE: ${approveUrl}

❌ DECLINE: ${declineUrl}`;

    await sendEmail(d.email, `${APP_NAME} – Booking Request Received`, guestBody);
    await sendEmail(ADMIN_EMAIL, `[New Booking] ${purposeLabel(d.purpose)} – ${d.name}`, adminBody);

    return { statusCode: 200, body: JSON.stringify({ success: true }) };

  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ success: false, error: err.message }) };
  }
};
