/**
 * Shared UI interactions:
 * - Scroll progress indicator
 * - Adaptive sticky header (scrolled / auto-hide)
 * - IntersectionObserver scroll-reveal (GPU-friendly transform & opacity)
 * - Ambient cosmic cursor aura & gentle magnetic buttons (desktop only)
 * - Mobile dock haptic feedback
 */
(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const header = document.querySelector(".header");
    const progress = document.querySelector(".scroll-progress");

    // ── Scroll progress & header state ──────────
    let ticking = false;
    let lastScrollY = window.scrollY;

    const updateOnScroll = () => {
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;

        if (progress) {
            const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
            progress.style.transform = `scaleX(${ratio})`;
        }

        if (header) {
            header.classList.toggle("is-scrolled", y > 24);
            header.classList.toggle("is-hidden", y > lastScrollY && y > 240);
        }

        lastScrollY = y;
        ticking = false;
    };

    window.addEventListener(
        "scroll",
        () => {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(updateOnScroll);
            }
        },
        { passive: true }
    );

    if (header) {
        header.addEventListener("focusin", () => header.classList.remove("is-hidden"));
    }

    updateOnScroll();

    // ── Scroll reveal with stagger ──────────────
    const revealSelectors = [
        "[data-reveal]",
        ".section-heading",
        ".about-grid",
        ".skills span",
        ".const-link",
        ".contact-main",
        ".contact-actions",
        "footer",
        ".const-head",
        ".c-info",
        ".c-legend",
        ".c-list"
    ].join(", ");

    const revealTargets = document.querySelectorAll(revealSelectors);

    if (revealTargets.length > 0 && "IntersectionObserver" in window && !reduceMotion) {
        const revealObserver = new IntersectionObserver(
            entries => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        revealObserver.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.1, rootMargin: "0px 0px -5% 0px" }
        );

        revealTargets.forEach(el => {
            el.classList.add("reveal");
            if (el.matches(".skills span")) {
                const idx = [...el.parentElement.children].indexOf(el);
                el.style.setProperty("--d", `${(idx % 4) * 65}ms`);
            }
            revealObserver.observe(el);
        });
    }

    // ── Ambient cosmic cursor aura & subtle magnetic pull ──
    if (canHover && !reduceMotion) {
        const aura = document.createElement("div");
        aura.className = "cursor-aura";
        aura.setAttribute("aria-hidden", "true");
        document.body.prepend(aura);

        let targetX = -999;
        let targetY = -999;
        let currentX = -999;
        let currentY = -999;
        let auraRaf = null;

        const animateAura = () => {
            currentX += (targetX - currentX) * 0.14;
            currentY += (targetY - currentY) * 0.14;
            aura.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;

            if (Math.abs(targetX - currentX) > 0.3 || Math.abs(targetY - currentY) > 0.3) {
                auraRaf = requestAnimationFrame(animateAura);
            } else {
                auraRaf = null;
            }
        };

        window.addEventListener(
            "pointermove",
            event => {
                targetX = event.clientX;
                targetY = event.clientY;
                if (currentX < -500) {
                    currentX = targetX;
                    currentY = targetY;
                }
                if (!auraRaf) {
                    auraRaf = requestAnimationFrame(animateAura);
                }
            },
            { passive: true }
        );

        document.querySelectorAll(".round-link, .contact-main > a, .blackhole-trigger-btn").forEach(el => {
            el.addEventListener("pointermove", event => {
                const rect = el.getBoundingClientRect();
                const mx = ((event.clientX - rect.left) / rect.width - 0.5) * 10;
                const my = ((event.clientY - rect.top) / rect.height - 0.5) * 10;
                el.style.setProperty("--mx", `${mx.toFixed(1)}px`);
                el.style.setProperty("--my", `${my.toFixed(1)}px`);
            });
            el.addEventListener("pointerleave", () => {
                el.style.setProperty("--mx", "0px");
                el.style.setProperty("--my", "0px");
            });
        });
    }

    // ── Mobile dock tap feedback ────────────────
    document.querySelectorAll(".dock-item").forEach(item => {
        item.addEventListener("click", () => {
            if (navigator.vibrate) navigator.vibrate(8);
        });
    });
})();
