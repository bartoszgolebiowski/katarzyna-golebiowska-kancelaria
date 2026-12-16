/**
 * Vercel Serverless Function: POST /api/contact
 * Wysyła zapytanie z formularza kontaktowego przez Resend API (region EU).
 * Wymagana zmienna środowiskowa w Vercel: RESEND_API_KEY
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /https?:\/\/\S+/gi;

function isValidPolishPhone(raw) {
  if (!/^[+\d\s()-]+$/.test(raw)) return false;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 9) return true;
  if (digits.length === 11 && digits.startsWith("48")) return true;
  if (digits.length === 13 && digits.startsWith("0048")) return true;
  return false;
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const MIN_FILL_TIME_MS = 1500;
const ipHits = new Map();

function isAllowedOrigin(req) {
  const origin = req.headers.origin || req.headers.referer || "";
  if (!origin) return false;
  try {
    const { hostname } = new URL(origin);
    return (
      hostname === "kieleckinotariusz.pl" ||
      hostname === "www.kieleckinotariusz.pl" ||
      hostname.endsWith(".vercel.app") ||
      hostname === "localhost" ||
      hostname === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function isRateLimited(ip) {
  const now = Date.now();
  const timestamps = (ipHits.get(ip) || []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  ipHits.set(ip, timestamps);
  // Proste czyszczenie mapy przy dużym ruchu
  if (ipHits.size > 1000) {
    for (const [key, list] of ipHits.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        ipHits.delete(key);
      }
    }
  }
  return false;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanStr(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Metoda niedozwolona." });
  }

  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ error: "Niedozwolone źródło żądania." });
  }

  if (isRateLimited(getClientIp(req))) {
    return res.status(429).json({
      error:
        "Zbyt wiele prób wysyłki. Odczekaj kilka minut lub zadzwoń do kancelarii.",
    });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Nieprawidłowy format danych." });
    }
  }
  if (!body || typeof body !== "object") {
    return res.status(400).json({ error: "Brak danych formularza." });
  }

  // Cichy honeypot antyspamowy — boty wypełniają ukryte pole
  if (cleanStr(body.website, 200)) {
    return res.status(200).json({ ok: true });
  }

  // Cicha ochrona przed automatami wysyłającymi formularz w ułamku sekundy
  const startedAt = Number(body.startedAt);
  if (!Number.isFinite(startedAt) || Date.now() - startedAt < MIN_FILL_TIME_MS) {
    return res.status(200).json({ ok: true });
  }

  const matter = cleanStr(body.matter, 120);
  const phone = cleanStr(body.phone, 40);
  const email = cleanStr(body.email, 160);
  const message = cleanStr(body.message, 4000);

  if (!matter) {
    return res.status(400).json({ error: "Wybierz rodzaj sprawy." });
  }

  if (!phone && !email) {
    return res.status(400).json({
      error: "Podaj numer telefonu lub adres e-mail, abyśmy mogli odpowiedzieć.",
    });
  }

  if (phone && !isValidPolishPhone(phone)) {
    return res.status(400).json({
      error: "Podaj poprawny, 9-cyfrowy numer telefonu (np. 600 123 456).",
    });
  }

  if (email && !EMAIL_RE.test(email)) {
    return res.status(400).json({
      error: "Podany adres e-mail wygląda na nieprawidłowy.",
    });
  }

  const urlMatches = message.match(URL_RE);
  if (urlMatches && urlMatches.length > 3) {
    return res.status(400).json({
      error: "Wiadomość zawiera zbyt wiele linków.",
    });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("Missing RESEND_API_KEY environment variable");
    return res.status(500).json({
      error:
        "Formularz chwilowo niedostępny. Prosimy o kontakt telefoniczny lub e-mailowy.",
    });
  }

  const fromEmail =
    process.env.CONTACT_FROM_EMAIL ||
    "Formularz Kancelarii <formularz@kieleckinotariusz.pl>";
  const toEmail =
    process.env.CONTACT_TO_EMAIL || "kancelaria@kieleckinotariusz.pl";

  const subject = `Zapytanie ze strony – ${matter}`;
  const lines = [
    `Rodzaj sprawy: ${matter}`,
    phone ? `Telefon: ${phone}` : null,
    email ? `E-mail: ${email}` : null,
    "",
    message ? `Opis sprawy:\n${message}` : "Opis sprawy: (klient nie dodał opisu – prosi o kontakt)",
  ].filter((line) => line !== null);

  const textBody = lines.join("\n");
  const htmlBody = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #222;">
      <h2 style="margin: 0 0 12px; color: #4d2c26;">Nowe zapytanie ze strony</h2>
      <p style="margin: 4px 0;"><strong>Rodzaj sprawy:</strong> ${escapeHtml(matter)}</p>
      ${phone ? `<p style="margin: 4px 0;"><strong>Telefon:</strong> <a href="tel:${escapeHtml(phone.replace(/\s+/g, ""))}">${escapeHtml(phone)}</a></p>` : ""}
      ${email ? `<p style="margin: 4px 0;"><strong>E-mail:</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>` : ""}
      <hr style="margin: 16px 0; border: none; border-top: 1px solid #e2dad0;" />
      <p style="margin: 0 0 6px;"><strong>Opis sprawy:</strong></p>
      <p style="margin: 0; white-space: pre-wrap;">${message ? escapeHtml(message) : "<em>Klient nie dodał opisu – prosi o kontakt zwrotny.</em>"}</p>
    </div>
  `;

  const payload = {
    from: fromEmail,
    to: [toEmail],
    subject,
    text: textBody,
    html: htmlBody,
  };

  if (email) {
    payload.reply_to = email;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("Resend API error:", response.status, errText);
      return res.status(502).json({
        error:
          "Nie udało się wysłać wiadomości. Prosimy o kontakt telefoniczny lub bezpośrednio na e-mail.",
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Resend request failed:", err);
    return res.status(500).json({
      error:
        "Wystąpił błąd połączenia. Prosimy o kontakt telefoniczny lub bezpośrednio na e-mail.",
    });
  }
}
