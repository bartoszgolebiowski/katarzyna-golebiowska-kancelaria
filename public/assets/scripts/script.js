const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.querySelector(".site-nav");
const backToTop = document.querySelector(".back-to-top");

if (menuToggle && siteNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    menuToggle.classList.toggle("is-open", !isOpen);
    siteNav.classList.toggle("is-open", !isOpen);
    document.body.classList.toggle("menu-open", !isOpen);
  });

  siteNav.addEventListener("click", (event) => {
    if (event.target instanceof HTMLAnchorElement) {
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.classList.remove("is-open");
      siteNav.classList.remove("is-open");
      document.body.classList.remove("menu-open");
    }
  });
}

document.querySelectorAll("[data-year]").forEach((node) => {
  node.textContent = String(new Date().getFullYear());
});

if (backToTop) {
  const updateBackToTop = () => {
    backToTop.classList.toggle("is-visible", window.scrollY > 520);
  };

  updateBackToTop();
  window.addEventListener("scroll", updateBackToTop, { passive: true });
  backToTop.addEventListener("click", () =>
    window.scrollTo({ top: 0, behavior: "auto" }),
  );
}

// Back-link: use history.back() to restore scroll position (instant, no smooth scroll)
const backLinkAnchors = document.querySelectorAll(".back-link a");
backLinkAnchors.forEach((link) => {
  link.addEventListener("click", (e) => {
    if (window.history.length > 1) {
      e.preventDefault();
      const html = document.documentElement;
      const originalBehavior = html.style.scrollBehavior;
      html.style.scrollBehavior = "auto";
      window.history.back();
      setTimeout(() => {
        html.style.scrollBehavior = originalBehavior;
      }, 0);
    }
  });
});

// Build mailto subject and body from contact form fields
const contactForm = document.querySelector(".contact-form");
// Handle document send request with template
const docSendLinks = document.querySelectorAll(".send-documents-link");
docSendLinks.forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();

    const to = "kancelaria@kieleckinotariusz.pl";
    const subject = "Przesłanie dokumentów do czynności notarialnej";

    const body = `Szanowna Pani/Panie,

Przesyłam dokumenty do czynności notarialnej:

--- PROSZĘ UZUPEŁNIĆ PONIŻSZE DANE ---

Rodzaj czynności (zaznacz wybraną):
☐ Umowa sprzedaży nieruchomości
☐ Umowa darowizny
☐ Testament
☐ Pełnomocnictwo
☐ Dział spadku
☐ Inne (opisz): ___________________________

Krótki opis sprawy:
___________________________________________________________________________

Twoje dane kontaktowe:
Imię i nazwisko: ________________________
Telefon: ________________________
Email: ________________________

--- ZAŁĄCZONE DOKUMENTY ---

Proszę zaznacz, które dokumenty załączasz:
☐ Dowód tożsamości
☐ Zaświadczenie z US
☐ Wypis z księgi wieczystej
☐ Umowa/dokumenty dotyczące sprawy
☐ Inne (wymień): ___________________________

Dziękuję!`;

    const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;
  });
});

if (contactForm) {
  const formLoadedAt = Date.now();
  const matterEl = contactForm.querySelector("#matter");
  const phoneEl = contactForm.querySelector("#phone");
  const emailEl = contactForm.querySelector("#email");
  const messageEl = contactForm.querySelector("#message");
  const websiteEl = contactForm.querySelector("#website");
  const submitBtn = contactForm.querySelector("#contact-submit-btn");
  const feedback = document.getElementById("contact-form-feedback");
  const chips = Array.from(contactForm.querySelectorAll(".matter-chip"));

  const syncChips = (selectedValue) => {
    chips.forEach((chip) => {
      const isMatch = chip.dataset.matter === selectedValue;
      chip.classList.toggle("is-active", isMatch);
      chip.setAttribute("aria-pressed", isMatch ? "true" : "false");
    });
  };

  const clearCustomValidity = () => {
    matterEl?.setCustomValidity("");
    phoneEl?.setCustomValidity("");
    emailEl?.setCustomValidity("");
  };

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const val = chip.dataset.matter || "";
      if (matterEl) {
        matterEl.value = val;
        clearCustomValidity();
        syncChips(val);
      }
    });
  });

  if (matterEl) {
    matterEl.addEventListener("change", () => {
      clearCustomValidity();
      syncChips(matterEl.value);
    });
  }

  phoneEl?.addEventListener("input", clearCustomValidity);
  emailEl?.addEventListener("input", clearCustomValidity);

  const isValidPolishPhone = (raw) => {
    if (!/^[+\d\s()-]+$/.test(raw)) return false;
    const digits = raw.replace(/\D/g, "");
    if (digits.length === 9) return true;
    if (digits.length === 11 && digits.startsWith("48")) return true;
    if (digits.length === 13 && digits.startsWith("0048")) return true;
    return false;
  };

  const showFeedback = (type, text) => {
    if (!feedback) return;
    feedback.hidden = false;
    feedback.className = `form-feedback form-feedback--${type}`;
    feedback.textContent = text;
  };

  const failField = (el, msg) => {
    showFeedback("error", msg);
    if (el) {
      el.setCustomValidity(msg);
      el.reportValidity();
    }
  };

  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearCustomValidity();

    const matter = (matterEl?.value || "").trim();
    const phone = (phoneEl?.value || "").trim();
    const email = (emailEl?.value || "").trim();
    const message = (messageEl?.value || "").trim();
    const website = (websiteEl?.value || "").trim();

    if (!matter) {
      failField(matterEl, "Wybierz rodzaj sprawy z listy lub kliknij jeden z kafelków powyżej.");
      return;
    }

    if (!phone && !email) {
      failField(phoneEl, "Podaj numer telefonu lub adres e-mail, abyśmy mogli się z Tobą skontaktować.");
      return;
    }

    if (phone && !isValidPolishPhone(phone)) {
      failField(phoneEl, "Podaj poprawny, 9-cyfrowy numer telefonu (np. 600 123 456).");
      return;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      failField(emailEl, "Podany adres e-mail wygląda na nieprawidłowy.");
      return;
    }

    const defaultBtnText = submitBtn ? submitBtn.textContent : "Wyślij wiadomość";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Wysyłanie wiadomości…";
    }
    if (feedback) {
      feedback.hidden = true;
    }

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matter,
          phone,
          email,
          message,
          website,
          startedAt: formLoadedAt,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(
          "error",
          data.error ||
            "Nie udało się wysłać wiadomości. Zadzwoń pod (41) 361 36 00 lub +48 789 741 377 albo napisz na kancelaria@kieleckinotariusz.pl."
        );
        return;
      }

      showFeedback(
        "success",
        "Dziękujemy! Wiadomość została wysłana. Odezwiemy się najszybciej jak to możliwe w godzinach pracy kancelarii."
      );
      contactForm.reset();
      syncChips("");
    } catch {
      showFeedback(
        "error",
        "Błąd połączenia z serwerem. Prosimy o kontakt telefoniczny lub bezpośrednio na adres kancelaria@kieleckinotariusz.pl."
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = defaultBtnText;
      }
    }
  });
}

// Dokumenty: rozwijanie i podświetlenie akordeonu na podstawie fragmentu (#id)
// Np. dokumenty.html#07-testament otwiera accordion z data-key="07-testament"
(function () {
  const openFromHash = () => {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    if (!hash) return;

    const el = document.querySelector(`details[data-key="${hash}"]`);
    if (!el) return;

    el.open = true;
    el.classList.add("accordion-highlight");

    setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  openFromHash();
  window.addEventListener("hashchange", openFromHash);
})();

// Sticky header: chowanie sekcji kontaktowej (topline) przy przewijaniu w dół, pokazywanie przy przewijaniu w górę
(function () {
  const header = document.querySelector(".site-header");
  const topline = header?.querySelector(".topline");
  if (!header || !topline) return;

  // Funkcja aktualizująca wysokość topline (ustawia zmienną CSS)
  const updateToplineHeight = () => {
    const height = topline.offsetHeight;
    header.style.setProperty("--translate-y", `-${height}px`);
  };

  // Uruchomienie na start i na zmianę rozmiaru okna
  updateToplineHeight();
  window.addEventListener("resize", updateToplineHeight, { passive: true });

  let lastScrollY = window.scrollY;
  const threshold = 10; // minimalna różnica w pikselach, aby wywołać akcję

  window.addEventListener("scroll", () => {
    const currentScrollY = window.scrollY;

    // Jeśli menu mobilne jest otwarte, nie chowaj topline
    if (document.body.classList.contains("menu-open")) {
      lastScrollY = currentScrollY;
      return;
    }

    // Zawsze pokazuj topline na samej górze strony
    if (currentScrollY <= 50) {
      header.classList.remove("topline-hidden");
      lastScrollY = currentScrollY;
      return;
    }

    // Sprawdzenie kierunku przewijania z uwzględnieniem progu (threshold)
    if (Math.abs(currentScrollY - lastScrollY) > threshold) {
      if (currentScrollY > lastScrollY) {
        // Przewijanie w dół - ukryj topline
        header.classList.add("topline-hidden");
      } else {
        // Przewijanie w górę - pokaż topline
        header.classList.remove("topline-hidden");
      }
      lastScrollY = currentScrollY;
    }
  }, { passive: true });

  // Pokaż topline, jeśli użytkownik używa tabulacji do nawigacji (dostępność)
  header.addEventListener("focusin", () => {
    header.classList.remove("topline-hidden");
  });
})();
