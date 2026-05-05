import React, { useState, useEffect, useRef } from "react";
import { Archive, BellRing, Filter, LayoutDashboard, Menu, X } from "lucide-react";
import { motion as Motion, useScroll, useInView, AnimatePresence } from "framer-motion";
import './Home.css';
import regloLogo from '../assets/regloLogo.png'

// Tokens de couleurs
const C = {
  green: "#2da464",
  yellow: "#F2FF00",
  celadon: "#d4f5e2",
  light: "#ffffff",
  dark: "#001a0d",
  offWhite: "#f5fdf8",
  dark10: "rgba(0,26,13,0.10)",
  dark80: "rgba(0,26,13,0.80)",
  light10: "rgba(255,255,255,0.10)",
  light80: "rgba(255,255,255,0.80)",
};

// Animations
const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};
const stagger = (d = 0.1) => ({
  hidden: {},
  show: { transition: { staggerChildren: d } },
});

function useReveal(threshold = 0.15) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: threshold });
  return [ref, inView];
}

const NAV_LINKS = [
  { id: "home", label: "Accueil", href: "#home" },
  { id: "solution", label: "Solution", href: "#solution" },
  { id: "features", label: "Fonctionnalités", href: "#features" },
  { id: "pricing", label: "Tarification", href: "#pricing" },
];

// ─── COMPOSANTS ──────────────────────────────────────────────────────────────

function ScrollProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const nextProgress = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
      setProgress(Math.min(100, Math.max(0, nextProgress)));
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  return <div className="scroll-progress" style={{ width: `${progress}%` }} />;
}

function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("home");
  const { scrollY } = useScroll();

  useEffect(() => {
    const unsub = scrollY.on("change", (v) => setScrolled(v > 40));
    return unsub;
  }, [scrollY]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const updateActiveSection = () => {
      const marker = window.scrollY + 170;
      let current = "home";

      NAV_LINKS.forEach((link) => {
        const section = document.getElementById(link.id);
        if (section && marker >= section.offsetTop) current = link.id;
      });

      setActiveSection(current);
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, []);

  return (
    <Motion.header initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 200, display: "flex", justifyContent: "center", padding: "16px 16px 0", pointerEvents: "none" }}>
      <Motion.nav className="site-nav" animate={{ backgroundColor: scrolled || menuOpen ? "rgba(245,253,248,0.94)" : "transparent", backdropFilter: scrolled || menuOpen ? "blur(16px)" : "blur(0px)", boxShadow: scrolled || menuOpen ? `0 1px 0 ${C.dark10}, 0 8px 32px rgba(0,26,13,0.06)` : "none", borderRadius: scrolled || menuOpen ? "20px" : "26px", border: scrolled || menuOpen ? `1px solid ${C.dark10}` : "1px solid transparent" }} style={{ pointerEvents: "all", width: "100%", maxWidth: 1200, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 24px" }}>
        <a className="regloTitle" href="/" style={{ fontFamily: "'Host Grotesk', sans-serif", fontWeight: 500, fontSize: 18, color: C.dark }}>
          <div className="regloLogoConainer">
            <img src={regloLogo} alt="REGLO Logo" className="regloLogo" />
          </div>
          <p className="regloName">REGLO</p>
        </a>
        <ul className="nav-links" style={{ display: "flex", gap: 28, listStyle: "none" }}>
          {NAV_LINKS.map((l) => (
            <li key={l.label}><a href={l.href} className={`nav-link ${activeSection === l.id ? "active" : ""}`} style={{ fontSize: 14, fontWeight: 500, color: C.dark80 }}>{l.label}</a></li>
          ))}
        </ul>
        <Motion.a href="/login" className="pill-btn desktop-client" whileHover={{ scale: 1.05 }} style={{ backgroundColor: C.dark, color: C.light, borderRadius: 8, padding: "8px 24px", fontSize: 14, fontWeight: 600 }}>Espace client</Motion.a>
        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-home-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={22} strokeWidth={2.2} /> : <Menu size={22} strokeWidth={2.2} />}
        </button>
        <AnimatePresence>
          {menuOpen && (
            <Motion.div
              id="mobile-home-menu"
              className="mobile-menu-panel"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {NAV_LINKS.map((link) => (
                <a key={link.label} href={link.href} className={`mobile-menu-link ${activeSection === link.id ? "active" : ""}`} onClick={() => setMenuOpen(false)}>
                  {link.label}
                </a>
              ))}
              <a href="/login" className="mobile-menu-cta" onClick={() => setMenuOpen(false)}>
                Espace client
              </a>
            </Motion.div>
          )}
        </AnimatePresence>
      </Motion.nav>
    </Motion.header>
  );
}

function HeroSection() {
  const stats = [
    { metric: "100%", label: "Conformité JORA", sub: "Textes officiels indexés" },
    { metric: "24/7", label: "Veille Active", sub: "Surveillance automatisée" },
    { metric: "-70%", label: "Temps de recherche", sub: "Moins de recherche manuelle" },
  ];

  return (
    <section id="home" className="container-wide" style={{ padding: "164px 36px 144px", display: "flex", flexDirection: "column", alignItems: "center", gap: 72, scrollMarginTop: 120 }}>
      <Motion.div variants={stagger(0.12)} initial="hidden" animate="show" style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
        <Motion.div variants={stagger(0.08)}>
          <Motion.h1 variants={fadeUp} style={{ fontSize: "clamp(36px,5vw,60px)", fontWeight: 500, color: C.dark }}>Le futur de la</Motion.h1>
          <Motion.h1 variants={fadeUp} style={{ fontSize: "clamp(36px,5vw,60px)", fontWeight: 400, fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif", color: C.dark }}>Veille Réglementaire</Motion.h1>
        </Motion.div>
        <Motion.p variants={fadeUp} style={{ fontSize: 16, color: C.dark80, maxWidth: 450 }}>
          REGLO simplifie la gestion juridique en Algérie. Automatisez votre monitoring légal et réduisez vos risques de non-conformité.
        </Motion.p>
        <Motion.a href="/login" variants={fadeUp} className="pill-btn" style={{ backgroundColor: C.dark, color: C.light, borderRadius: 8, padding: "12px 32px", fontSize: 15, fontWeight: 600 }}>Découvrir la plateforme</Motion.a>
      </Motion.div>
      <Motion.div className="hero-cards" variants={stagger(0.1)} initial="hidden" animate="show" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24, width: "100%" }}>
        {stats.map((s) => (
          <Motion.div key={s.label} variants={fadeUp} className="card-lift hero-stat-card">
            <div className="stat-metric">{s.metric}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-sub">{s.sub}</div>
          </Motion.div>
        ))}
      </Motion.div>
    </section>
  );
}

function SolutionSection() {
  const [ref, inView] = useReveal();
  const steps = [
    { title: "Centraliser la veille", desc: "Tous vos textes, secteurs et favoris au même endroit." },
    { title: "Qualifier l'impact", desc: "Repérez rapidement les changements à traiter en priorité." },
    { title: "Suivre la conformité", desc: "Gardez une trace claire des décisions et obligations." },
  ];

  return (
    <section id="solution" className="section-padding" style={{ backgroundColor: C.offWhite, scrollMarginTop: 120 }}>
      <Motion.div ref={ref} className="container-wide" variants={stagger(0.1)} initial="hidden" animate={inView ? "show" : "hidden"} style={{ display: "flex", flexDirection: "column", gap: 80 }}>
        <Motion.div variants={fadeUp} style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>Solution <span style={{ fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif" }}>REGLO</span></h2>
          <p style={{ color: C.dark80 }}>Une méthode simple pour passer de la veille à l'action.</p>
          <a href="#pricing" className="pill-btn solution-cta">Voir les plans</a>
        </Motion.div>
        <Motion.div variants={stagger(0.08)} className="solution-steps-grid">
          {steps.map((step, index) => (
            <Motion.div key={step.title} variants={fadeUp} className="card-lift solution-step-card">
              <div className="solution-step-number">{index + 1}</div>
              <div>
                <h3 className="solution-step-title">{step.title}</h3>
                <p className="solution-step-desc">{step.desc}</p>
              </div>
            </Motion.div>
          ))}
        </Motion.div>
      </Motion.div>
    </section>
  );
}

function MarketingSection() {
  const [ref, inView] = useReveal();
  const features = [
    { title: "Filtrage intelligent", desc: "Ne recevez que les décrets et lois qui impactent directement votre secteur.", icon: Filter },
    { title: "Archive Numérique", desc: "Retrouvez n'importe quel texte historique en quelques secondes avec notre moteur.", icon: Archive },
    { title: "Tableaux de Bord", desc: "Suivez votre état de conformité en temps réel grâce à nos indicateurs visuels.", icon: LayoutDashboard },
    { title: "Alertes Collaboratives", desc: "Partagez les mises à jour avec votre équipe juridique instantanément.", icon: BellRing },
  ];

  return (
    <section id="features" className="section-padding" style={{ scrollMarginTop: 120 }}>
      <Motion.div ref={ref} className="container-wide" variants={stagger(0.1)} initial="hidden" animate={inView ? "show" : "hidden"} style={{ display: "flex", flexDirection: "column", gap: 80 }}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>Fonctionnalités <span style={{ fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif" }}>Clés</span></h2>
          <p style={{ color: C.dark80 }}>Une boîte à outils complète pour votre département juridique.</p>
        </div>
        <div className="features-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <Motion.div key={f.title} variants={fadeUp} className="card-lift" style={{ background: C.light, border: `1px solid ${C.dark10}`, padding: 32, borderRadius: 20 }}>
                <div className="feature-icon"><Icon size={21} strokeWidth={2.2} /></div>
                <h3 style={{ marginBottom: 8 }}>{f.title}</h3>
                <p style={{ color: C.dark80, fontSize: 14 }}>{f.desc}</p>
              </Motion.div>
            );
          })}
        </div>
      </Motion.div>
    </section>
  );
}

function InfoModal({ title, children, onClose }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="info-modal" role="dialog" aria-modal="true" aria-labelledby="info-modal-title" onClick={(event) => event.stopPropagation()}>
        <div className="info-modal-header">
          <h2 id="info-modal-title" className="info-modal-title">{title}</h2>
          <button type="button" className="info-modal-close" aria-label="Fermer" onClick={onClose}>×</button>
        </div>
        <div className="info-modal-body">{children}</div>
      </div>
    </div>
  );
}

function PricingSection() {
  const plans = [
    { name: "Starter", price: "Gratuit", desc: "Pour découvrir REGLO à petite échelle.", features: ["Recherche simple JORA", "3 alertes mots-clés", "Accès Web"], popupIntro: "Starter vous permet de tester les bases de REGLO sans engagement.", popupBestFor: "Idéal pour un utilisateur seul qui veut explorer les textes officiels et créer quelques alertes.", popupNextStep: "Connectez-vous pour commencer avec un accès de démonstration." },
    { name: "Pro", price: "0 DZD", desc: "Pour une équipe qui veut structurer sa veille.", features: ["Alertes illimitées", "Analyse d'impact", "Support prioritaire", "Accès à l'application mobile"], popupIntro: "Accompagnement REGLO pour adapter les alertes à votre activité.", popupBestFor: "Idéal pour une PME, un service juridique ou une équipe conformité qui veut gagner du temps sans configuration lourde.", popupNextStep: "Contactez-nous avec votre secteur d'activité et le nombre d'utilisateurs souhaité. Nous vous guidons vers la bonne configuration.", popular: true },
    { name: "Entreprise", price: "0 DZD", desc: "Pour les organisations avec plusieurs équipes.", features: ["Multi-utilisateurs", "Connexion avec outils internes", "Audit de conformité", "Conseiller dédié"], popupIntro: "Une solution sur mesure adaptées à votre organisation et vos équipes.", popupBestFor: "Idéal pour les groupes, directions multi-sites ou structures qui ont besoin d'un accompagnement dédié.", popupNextStep: "Planifiez un échange pour définir le périmètre, les accès, les responsabilités et le niveau d'accompagnement attendu." },
  ];
  const [selectedPlan, setSelectedPlan] = useState(null);

  return (
    <section id="pricing" className="section-padding container-wide" style={{ scrollMarginTop: 120 }}>
      <div style={{ textAlign: "center", marginBottom: 60 }}>
        <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>Tarification <span style={{ fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif" }}>adaptée</span></h2>
        <p style={{ color: C.dark80, marginTop: 12 }}>Les paiements ne sont pas encore activés dans ce prototype.</p>
      </div>
      <div className="pricing-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 }}>
        {plans.map((p) => (
          <Motion.div key={p.name} whileHover={{ y: -5 }} style={{ background: p.popular ? C.dark : C.light, color: p.popular ? C.light : C.dark, border: `1px solid ${C.dark10}`, padding: 32, borderRadius: 20, display: "flex", flexDirection: "column", gap: 20 }}>
            <p style={{ fontWeight: 600, color: C.green }}>{p.name}</p>
            <div style={{ fontSize: 32, fontWeight: 700 }}>{p.price}</div>
            <p style={{ fontSize: 14, opacity: 0.8 }}>{p.desc}</p>
            <button type="button" onClick={() => setSelectedPlan(p)} style={{ background: C.green, color: C.light, padding: "12px", borderRadius: 8, fontWeight: 600 }}>Choisir ce plan</button>
            <ul style={{ listStyle: "none", fontSize: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              {p.features.map(f => <li key={f}>✓ {f}</li>)}
            </ul>
          </Motion.div>
        ))}
      </div>
      {selectedPlan && (
        <InfoModal title={`Plan ${selectedPlan.name}`} onClose={() => setSelectedPlan(null)}>
          <p>{selectedPlan.popupIntro}</p>
          <div>
            <h3 style={{ color: C.dark, fontSize: 16, marginBottom: 8 }}>Ce que vous obtenez</h3>
            <ul style={{ paddingLeft: 18 }}>
              {selectedPlan.features.map((feature) => <li key={feature}>{feature}</li>)}
            </ul>
          </div>
          <div>
            <h3 style={{ color: C.dark, fontSize: 16, marginBottom: 8 }}>Pour qui ?</h3>
            <p>{selectedPlan.popupBestFor}</p>
          </div>
          <div>
            <h3 style={{ color: C.dark, fontSize: 16, marginBottom: 8 }}>Prochaine étape</h3>
            <p>{selectedPlan.popupNextStep}</p>
          </div>
          <div className="modal-actions">
            <a href="/login" className="pill-btn modal-primary-action">Accéder à la plateforme</a>
            <button type="button" className="modal-secondary-action" onClick={() => setSelectedPlan(null)}>Fermer</button>
          </div>
        </InfoModal>
      )}
    </section>
  );
}

function FaqSection() {
  const [open, setOpen] = useState(null);
  const faqs = [
    { q: "Quelles sources sont surveillées ?", a: "Nous surveillons en priorité le Journal Officiel (JORA), ainsi que les sites des ministères et autorités de régulation algériennes." },
    { q: "Comment fonctionnent les alertes ?", a: "Vous définissez des mots-clés ou des thématiques. Dès qu'un texte correspondant est publié, vous recevez un email et une notification push." },
    { q: "Puis-je exporter mes rapports ?", a: "Oui, tous vos suivis de conformité peuvent être exportés en PDF ou Excel pour vos audits internes." },
  ];

  return (
    <section className="section-padding container-wide">
      <h2 style={{ textAlign: "center", marginBottom: 48 }}>Questions Fréquentes</h2>
      <div style={{ maxWidth: 700, margin: "0 auto" }}>
        {faqs.map((f, i) => (
          <div key={i} style={{ borderBottom: `1px solid ${C.dark10}`, padding: "16px 0", cursor: "pointer" }} onClick={() => setOpen(open === i ? null : i)}>
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 500 }}>{f.q} <span>{open === i ? "−" : "+"}</span></div>
            <AnimatePresence>
              {open === i && (
                <Motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden", color: C.dark80, marginTop: 10, fontSize: 15 }}>{f.a}</Motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  const [modal, setModal] = useState(null);
  const currentYear = new Date().getFullYear();

  return (
    <>
      <footer style={{ backgroundColor: C.dark, padding: "60px 24px", color: C.light80, textAlign: "center" }}>
        <div className="container-wide" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 20 }}>
          <span style={{ fontWeight: 600, color: C.light }}>REGLO©</span>
          <p>© {currentYear} Projet de Graduation - Université d'Oran 1.</p>
          <div style={{ display: "flex", gap: 20 }}>
            <button type="button" onClick={() => setModal("privacy")} style={{ background: "transparent", color: "inherit", padding: 0, fontSize: 14 }}>Confidentialité</button>
            <button type="button" onClick={() => setModal("legal")} style={{ background: "transparent", color: "inherit", padding: 0, fontSize: 14 }}>Mentions légales</button>
          </div>
        </div>
      </footer>
      {modal === "privacy" && (
        <InfoModal title="Confidentialité" onClose={() => setModal(null)}>
          <p>REGLO utilise les informations fournies dans ce prototype uniquement pour permettre la connexion, présenter les fonctionnalités et répondre aux demandes liées à la démonstration.</p>
          <p>Aucun paiement n'est traité sur cette page. Les données de contact ne sont pas vendues ni partagées avec des tiers commerciaux.</p>
          <p>Vous pouvez demander la modification ou la suppression des informations de test en contactant l'équipe projet REGLO.</p>
        </InfoModal>
      )}
      {modal === "legal" && (
        <InfoModal title="Mentions légales" onClose={() => setModal(null)}>
          <p>REGLO est une plateforme prototype de veille réglementaire réalisée dans un cadre académique.</p>
          <p>Les informations affichées servent à illustrer le fonctionnement du service. Elles ne remplacent pas une analyse professionnelle ni un avis juridique.</p>
          <p>Les textes officiels, marques et sources citées restent la propriété de leurs détenteurs respectifs.</p>
        </InfoModal>
      )}
    </>
  );
}

export default function Home() {
  return (
    <>
      <ScrollProgress />
      <Navbar />
      <main style={{ paddingTop: 40 }}>
        <HeroSection />
        <SolutionSection />
        <MarketingSection />
        <PricingSection />
        <FaqSection />
      </main>
      <Footer />
    </>
  );
}
