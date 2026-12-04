/**
 * Orbit Deck: Realistic 3D Orbital Arc Carousel for karya.html
 */
(() => {
    const workEl = document.getElementById("work");
    const deckEl = document.getElementById("orbitDeck");
    const cards = [...document.querySelectorAll(".orbit-card")];
    const dots = [...document.querySelectorAll(".orbit-dot")];
    const indexEl = document.getElementById("orbitIndex");

    if (!workEl || !deckEl || cards.length === 0) return;

    const total = cards.length;
    let current = 0;

    // Hide broken/empty project images gracefully so fallback placeholder shows
    cards.forEach(card => {
        const img = card.querySelector(".orbit-card__media img");
        if (!img) return;
        const hideImg = () => {
            img.style.display = "none";
        };
        img.addEventListener("error", hideImg);
        if (!img.getAttribute("src")) hideImg();
    });

    const updateCarousel = () => {
        cards.forEach((card, i) => {
            const rel = (i - current + total) % total;
            const normalized = rel > total / 2 ? rel - total : rel;
            card.setAttribute("data-rel", String(normalized));
            card.classList.toggle("is-active", normalized === 0);

            if (normalized !== 0) {
                card.style.setProperty("--tilt-x", "0deg");
                card.style.setProperty("--tilt-y", "0deg");
            }
        });

        dots.forEach((dot, i) => {
            const active = i === current;
            dot.classList.toggle("is-active", active);
            dot.setAttribute("aria-selected", String(active));
        });

        if (indexEl) {
            indexEl.textContent = `${String(current + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
        }
    };

    const goTo = nextIndex => {
        const normalized = ((nextIndex % total) + total) % total;
        if (normalized === current) return;
        current = normalized;
        updateCarousel();
    };

    const next = () => goTo(current + 1);
    const prev = () => goTo(current - 1);

    document.getElementById("orbitNext")?.addEventListener("click", next);
    document.getElementById("orbitPrev")?.addEventListener("click", prev);

    // Clicking a peeking side card swings it into focus
    cards.forEach((card, i) => {
        card.addEventListener("click", event => {
            if (card.classList.contains("is-active")) return;
            event.preventDefault();
            goTo(i);
        });
    });

    // Quick-jump pills on initial Karya stage
    document.querySelectorAll("[data-orbit-jump]").forEach(btn => {
        btn.addEventListener("click", () => {
            const targetIdx = Number(btn.dataset.orbitJump);
            if (!workEl.classList.contains("is-closeup")) {
                document.getElementById("enterOrbitBtn")?.click();
            }
            if (Number.isFinite(targetIdx)) {
                setTimeout(() => goTo(targetIdx), 100);
            }
        });
    });

    dots.forEach((dot, i) => {
        dot.addEventListener("click", () => goTo(i));
    });

    document.addEventListener("keydown", event => {
        if (!workEl.classList.contains("is-closeup")) return;
        switch (event.key) {
            case "ArrowRight":
            case "ArrowDown":
                event.preventDefault();
                next();
                break;
            case "ArrowLeft":
            case "ArrowUp":
                event.preventDefault();
                prev();
                break;
            case "Escape":
                window.dispatchEvent(new CustomEvent("blackhole:escape"));
                break;
        }
    });

    let touchStartX = 0;
    deckEl.addEventListener(
        "touchstart",
        event => {
            touchStartX = event.touches[0].clientX;
        },
        { passive: true }
    );

    deckEl.addEventListener("touchend", event => {
        const dx = event.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 40) {
            dx < 0 ? next() : prev();
        }
    });

    let wheelCooldown;
    deckEl.addEventListener(
        "wheel",
        event => {
            if (wheelCooldown) return;
            event.preventDefault();
            event.deltaY > 0 ? next() : prev();
            wheelCooldown = setTimeout(() => {
                wheelCooldown = null;
            }, 420);
        },
        { passive: false }
    );

    updateCarousel();

    const observer = new MutationObserver(() => {
        if (!workEl.classList.contains("is-closeup")) {
            setTimeout(() => {
                current = 0;
                updateCarousel();
            }, 500);
        }
    });
    observer.observe(workEl, { attributes: true, attributeFilter: ["class"] });

    // ── Interactive 3D Pointer Tilt & Specular Glare (Desktop) ──
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (canHover && !reduceMotion) {
        cards.forEach(card => {
            let rafId = null;
            card.addEventListener(
                "pointermove",
                event => {
                    if (!card.classList.contains("is-active") || rafId) return;
                    rafId = requestAnimationFrame(() => {
                        const rect = card.getBoundingClientRect();
                        const nx = (event.clientX - rect.left) / rect.width - 0.5;
                        const ny = (event.clientY - rect.top) / rect.height - 0.5;
                        card.style.setProperty("--tilt-x", `${(-ny * 5.5).toFixed(2)}deg`);
                        card.style.setProperty("--tilt-y", `${(nx * 6.5).toFixed(2)}deg`);
                        card.style.setProperty("--glare-x", `${((nx + 0.5) * 100).toFixed(1)}%`);
                        card.style.setProperty("--glare-y", `${((ny + 0.5) * 100).toFixed(1)}%`);
                        rafId = null;
                    });
                },
                { passive: true }
            );

            card.addEventListener("pointerleave", () => {
                card.style.setProperty("--tilt-x", "0deg");
                card.style.setProperty("--tilt-y", "0deg");
            });
        });
    }
})();
