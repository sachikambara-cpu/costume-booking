const APP_NAME = "Costume Dept Booking";
const FROM_EMAIL = "noreply@theheartofriverdale.com";
const FROM_NAME = "Costume Department";

function purposeLabel(id) {
  return { rental: "Costume Rental", fitting: "Costume Fitting", consulting: "Consulting" }[id] || id;
}

async function sendEmail(to, subject, body) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      sender: { name: FROM_NAME, email: FROM_EMAIL },
      to: Array.isArray(to) ? to.map(e => ({ email: e })) : [{ email: to }],
      subject,
      textContent: body
    })
  });
  return res.ok;
}

exports.handler = async (event) => {
  if (event.httpMethod === "GET") {
    const { action, email, name, slot } = event.queryStringParameters || {};
    if (action === "approve") {
      await sendEmail(
        email,
        `${APP_NAME} – Your booking is confirmed!`,
        `Hi ${name},\n\nGreat news! Your booking has been confirmed.\n\nSlot: ${slot}\n\nWe look forward to seeing you!\n\nCostume Department`
      );
      return {
        statusCode: 200,
        headers: { "Content-Type": "text/html" },
        body: `<h2 style="font-family:sans-serif;color:#3b6d11">✅ Booking approved!</h2><p style="font-family:sans-serif">A confirmation email has been sent to <b>${email}</b>.</p>`
      };
    }
    if (action === "decline") {
      await sendEmail(
        email,
        `${APP_NAME} – Regarding your booking request`,
        `Hi ${name},\n\nThank you for your booking request. Unfortunately we are unable to confirm the requested slot.\n\nPlease visit the booking app to choose another time:\nhttps://cff-booking-form.netlify.app\n\nWe apologize for the inconvenience.\n\nCostume Department`
      );
      return {
        statusCode: 200,
        headers: { "Content-Type": "text/html" },
        body: `<h2 style="font-family:sans-serif;color:#a32d2d">❌ Booking declined.</h2><p style="font-family:sans-serif">A notification email has been sent to <b>${email}</b>.</p>`
      };
    }
    return { statusCode: 400, body: "Invalid request." };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  try {
    const d = JSON.parse(event.body);

    // Get notify emails from request, fallback to defaults
    const notifyEmails = (d.notifyEmails && d.notifyEmails.length > 0)
      ? d.notifyEmails
      : ["sachi.kambara@theheartofriverdale.com", "ktn.24t@gmail.com"];

    const BASE_URL = `https://cff-booking-form.netlify.app/.netlify/functions/send-email`;
    const params = `email=${encodeURIComponent(d.email)}&name=${encodeURIComponent(d.name)}&slot=${encodeURIComponent(d.slotDate + " at " + d.slotTime)}`;
    const approveUrl = `${BASE_URL}?action=approve&${params}`;
    const declineUrl = `${BASE_URL}?action=decline&${params}`;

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

    // Send to guest
    await sendEmail(d.email, `${APP_NAME} – Booking Request Received`, guestBody);
    // Send to all admin/notify emails
    await sendEmail(notifyEmails, `[New Booking] ${purposeLabel(d.purpose)} – ${d.name}`, adminBody);

    return { statusCode: 200, body: JSON.stringify({ success: true }) };

  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ success: false, error: err.message }) };
  }
};
