/**
 * TRAIN REAL email sender (Google Apps Script web app).
 *
 * The app posts the user's address, the workout text and a PNG of the plan here,
 * and this script emails it from the Google account that deployed it.
 *
 * Setup: script.google.com > New project > paste this file > Deploy > New deployment >
 * type "Web app", Execute as "Me", Who has access "Anyone" > Deploy > allow access >
 * copy the Web app URL (ends in /exec) into SEND_URL in index.html.
 *
 * Limits: Google caps how many people a personal Gmail account can email per day
 * (about 100). Each address can get at most 5 emails an hour from this script.
 */
const APP_NAME = "TRAIN REAL";
const MAX_PER_ADDRESS_PER_HOUR = 5;
const MAX_IMAGE_CHARS = 6000000;   // about 4.5 MB of picture

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const to = String(d.to || "").trim();
    if (to.length > 254 || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to)) return reply({ ok: false, error: "bad-address" });

    const cache = CacheService.getScriptCache();
    const key = "n:" + to.toLowerCase();
    const sent = Number(cache.get(key) || 0);
    if (sent >= MAX_PER_ADDRESS_PER_HOUR) return reply({ ok: false, error: "too-many" });
    if (MailApp.getRemainingDailyQuota() < 1) return reply({ ok: false, error: "daily-limit" });

    const title = String(d.title || "Your workout").slice(0, 80);
    const text = String(d.text || "").slice(0, 10000);
    const options = { name: APP_NAME };

    if (d.image && String(d.image).length < MAX_IMAGE_CHARS) {
      const fileName = String(d.fileName || "TRAIN-REAL-workout.png").replace(/[^\w.-]/g, "-");
      const picture = Utilities.newBlob(Utilities.base64Decode(String(d.image)), "image/png", fileName);
      options.attachments = [picture];
      options.inlineImages = { plan: picture };
      options.htmlBody =
        '<div style="font-family:Arial,sans-serif;font-size:15px;color:#161a19">' +
        "<p>Here is your TRAIN REAL workout. The full plan is in the picture below and attached.</p>" +
        '<img src="cid:plan" alt="Your TRAIN REAL workout plan" style="width:100%;max-width:540px;border-radius:12px">' +
        '<pre style="font-family:Arial,sans-serif;white-space:pre-wrap">' + escapeHtml(text) + "</pre></div>";
    }

    MailApp.sendEmail(to, APP_NAME + ": " + title, text, options);
    cache.put(key, String(sent + 1), 3600);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: "server" });
  }
}

function doGet() {
  return reply({ ok: true, service: "TRAIN REAL email sender" });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
