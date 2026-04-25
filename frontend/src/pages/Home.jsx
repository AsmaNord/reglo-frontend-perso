import React, { useState, useEffect, useRef } from "react";
import { motion, useScroll, useInView, useSpring, AnimatePresence } from "framer-motion";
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
const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.5 } },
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

// ─── COMPOSANTS ──────────────────────────────────────────────────────────────

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30 });
  return <motion.div style={{ scaleX, position: "fixed", top: 0, left: 0, right: 0, height: 3, backgroundColor: C.green, transformOrigin: "0%", zIndex: 999 }} />;
}

function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const { scrollY } = useScroll();

  useEffect(() => {
    const unsub = scrollY.onChange((v) => setScrolled(v > 40));
    return unsub;
  }, [scrollY]);

  const links = [
    { label: "Accueil", href: "#" },
    { label: "Fonctionnalités", href: "#features" },
    { label: "Solution", href: "#about" },
    { label: "Tarification", href: "#pricing" },
  ];

  return (
    <motion.header initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 200, display: "flex", justifyContent: "center", padding: "16px 16px 0", pointerEvents: "none" }}>
      <motion.nav animate={{ backgroundColor: scrolled ? "rgba(245,253,248,0.9)" : "transparent", backdropFilter: scrolled ? "blur(16px)" : "blur(0px)", boxShadow: scrolled ? `0 1px 0 ${C.dark10}, 0 8px 32px rgba(0,26,13,0.06)` : "none", borderRadius: scrolled ? "20px" : "26px", border: scrolled ? `1px solid ${C.dark10}` : "1px solid transparent" }} style={{ pointerEvents: "all", width: "100%", maxWidth: 1200, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 24px" }}>
        <a className="regloTitle" href="/" style={{ fontFamily: "'Host Grotesk', sans-serif", fontWeight: 500, fontSize: 18, color: C.dark }}>
          <div className="regloLogoConainer">
            <img src={regloLogo} alt="REGLO Logo" className="regloLogo" />
          </div>
          <p className="regloName">REGLO</p>
        </a>
        <ul className="nav-links" style={{ display: "flex", gap: 28, listStyle: "none" }}>
          {links.map((l) => (
            <li key={l.label}><a href={l.href} className="nav-link" style={{ fontSize: 14, fontWeight: 500, color: C.dark80 }}>{l.label}</a></li>
          ))}
        </ul>
        <motion.a href="/login" className="pill-btn" whileHover={{ scale: 1.05 }} style={{ backgroundColor: C.dark, color: C.light, borderRadius: 8, padding: "8px 24px", fontSize: 14, fontWeight: 600 }}>Essai Gratuit</motion.a>
      </motion.nav>
    </motion.header>
  );
}

function HeroSection() {
  const stats = [
    { metric: "100%", label: "Conformité JORA", sub: "Textes officiels indexés" },
    { metric: "24/7", label: "Veille Active", sub: "Surveillance automatisée" },
    { metric: "0ms", label: "Alerte Critique", sub: "Notifications immédiates" },
  ];

  return (
    <section className="container-wide" style={{ padding: "164px 36px 144px", display: "flex", flexDirection: "column", alignItems: "center", gap: 72 }}>
      <motion.div variants={stagger(0.12)} initial="hidden" animate="show" style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
        <motion.div variants={stagger(0.08)}>
          <motion.h1 variants={fadeUp} style={{ fontSize: "clamp(36px,5vw,60px)", fontWeight: 500, color: C.dark }}>Le futur de la</motion.h1>
          <motion.h1 variants={fadeUp} style={{ fontSize: "clamp(36px,5vw,60px)", fontWeight: 400, fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif", color: C.dark }}>Veille Réglementaire</motion.h1>
        </motion.div>
        <motion.p variants={fadeUp} style={{ fontSize: 16, color: C.dark80, maxWidth: 450 }}>
          REGLO simplifie la gestion juridique en Algérie. Automatisez votre monitoring légal et réduisez vos risques de non-conformité.
        </motion.p>
        <motion.button variants={fadeUp} className="pill-btn" style={{ backgroundColor: C.dark, color: C.light, borderRadius: 8, padding: "12px 32px", fontSize: 15, fontWeight: 600 }}>Découvrir la plateforme</motion.button>
      </motion.div>
      <motion.div className="hero-cards" variants={stagger(0.1)} initial="hidden" animate="show" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24, width: "100%" }}>
        {stats.map((s) => (
          <motion.div key={s.label} variants={fadeUp} className="card-lift" style={{ background: C.light, borderRadius: 16, padding: "28px 24px", border: `1px solid ${C.dark10}` }}>
            <div style={{ fontSize: 36, fontWeight: 700, color: C.dark }}>{s.metric}</div>
            <div style={{ fontSize: 15, color: C.dark80, fontWeight: 600 }}>{s.label}</div>
            <div style={{ fontSize: 12, color: "rgba(0,26,13,0.4)" }}>{s.sub}</div>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}

function GrowthSection() {
  const [ref, inView] = useReveal();
  return (
    <section style={{ backgroundColor: C.dark, padding: "144px 24px", color: C.light }}>
      <motion.div ref={ref} className="container-wide" variants={stagger(0.12)} initial="hidden" animate={inView ? "show" : "hidden"} style={{ display: "flex", flexDirection: "column", gap: 60 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 32 }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>Résultats prouvés</h2>
            <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif" }}>en conformité</h2>
          </div>
          <p style={{ flex: "0 0 35%", fontSize: 16, color: C.light80 }}>Reglo aide les entreprises à anticiper les changements législatifs pour éviter les sanctions et optimiser leur stratégie.</p>
        </div>
        <div className="bento-top" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          <motion.div variants={fadeUp} style={{ background: "rgba(255,255,255,0.06)", border: `1px solid ${C.light10}`, borderRadius: 20, padding: 32 }}>
            <div style={{ fontSize: 48, fontWeight: 700, color: C.green }}>+40%</div>
            <div style={{ fontSize: 18, marginTop: 8 }}>Gain de productivité juridique</div>
          </motion.div>
          <motion.div variants={fadeUp} style={{ background: C.green, borderRadius: 20, padding: 32, color: C.light }}>
            <div style={{ fontSize: 24, fontWeight: 500 }}>Zéro oubli. Zéro risque.</div>
            <p style={{ marginTop: 12, opacity: 0.9 }}>Une couverture totale de tous les secteurs d'activité régis par le JORA.</p>
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}

function MarketingSection() {
  const [ref, inView] = useReveal();
  const features = [
    { title: "Filtrage intelligent", desc: "Ne recevez que les décrets et lois qui impactent directement votre secteur." },
    { title: "Archive Numérique", desc: "Retrouvez n'importe quel texte historique en quelques secondes avec notre moteur." },
    { title: "Tableaux de Bord", desc: "Suivez votre état de conformité en temps réel grâce à nos indicateurs visuels." },
    { title: "Alertes Collaboratives", desc: "Partagez les mises à jour avec votre équipe juridique instantanément." },
  ];

  return (
    <section id="features" className="section-padding">
      <motion.div ref={ref} className="container-wide" variants={stagger(0.1)} initial="hidden" animate={inView ? "show" : "hidden"} style={{ display: "flex", flexDirection: "column", gap: 80 }}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>Fonctionnalités <span style={{ fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif" }}>Clés</span></h2>
          <p style={{ color: C.dark80 }}>Une boîte à outils complète pour votre département juridique.</p>
        </div>
        <div className="features-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          {features.map((f) => (
            <motion.div key={f.title} variants={fadeUp} className="card-lift" style={{ background: C.light, border: `1px solid ${C.dark10}`, padding: 32, borderRadius: 20 }}>
              <div style={{ width: 40, height: 40, background: C.celadon, borderRadius: 8, marginBottom: 16 }} />
              <h3 style={{ marginBottom: 8 }}>{f.title}</h3>
              <p style={{ color: C.dark80, fontSize: 14 }}>{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </section>
  );
}

function PricingSection() {
  const plans = [
    { name: "Starter", price: "Gratuit", desc: "Idéal pour les étudiants et chercheurs.", features: ["Recherche simple JORA", "3 alertes mots-clés", "Accès Web"] },
    { name: "Pro", price: "Contactez-nous", desc: "Pour les PME en pleine croissance.", features: ["Alertes illimitées", "Analyse d'impact", "Support prioritaire", "Export PDF"], popular: true },
    { name: "Entreprise", price: "Sur mesure", desc: "Solution complète pour grands groupes.", features: ["Multi-utilisateurs", "API Intégration", "Audit de conformité", "Conseiller dédié"] },
  ];

  return (
    <section id="pricing" className="section-padding container-wide">
      <div style={{ textAlign: "center", marginBottom: 60 }}>
        <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>Tarification <span style={{ fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif" }}>adaptée</span></h2>
      </div>
      <div className="pricing-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 }}>
        {plans.map((p) => (
          <motion.div key={p.name} whileHover={{ y: -5 }} style={{ background: p.popular ? C.dark : C.light, color: p.popular ? C.light : C.dark, border: `1px solid ${C.dark10}`, padding: 32, borderRadius: 20, display: "flex", flexDirection: "column", gap: 20 }}>
            <p style={{ fontWeight: 600, color: C.green }}>{p.name}</p>
            <div style={{ fontSize: 32, fontWeight: 700 }}>{p.price}</div>
            <p style={{ fontSize: 14, opacity: 0.8 }}>{p.desc}</p>
            <button style={{ background: C.green, color: C.light, padding: "12px", borderRadius: 8, fontWeight: 600 }}>Choisir ce plan</button>
            <ul style={{ listStyle: "none", fontSize: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              {p.features.map(f => <li key={f}>✓ {f}</li>)}
            </ul>
          </motion.div>
        ))}
      </div>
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
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden", color: C.dark80, marginTop: 10, fontSize: 15 }}>{f.a}</motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer style={{ backgroundColor: C.dark, padding: "60px 24px", color: C.light80, textAlign: "center" }}>
      <div className="container-wide" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 20 }}>
        <span style={{ fontWeight: 600, color: C.light }}>REGLO©</span>
        <p>© {new Date().getFullYear()} Projet de Graduation - Université d'Oran 1.</p>
        <div style={{ display: "flex", gap: 20 }}>
          <a href="#">Confidentialité</a>
          <a href="#">Mentions Légales</a>
        </div>
      </div>
    </footer>
  );
}

export default function Home() {
  return (
    <>
      <ScrollProgress />
      <Navbar />
      <main style={{ paddingTop: 40 }}>
        <HeroSection />
        <GrowthSection />
        <MarketingSection />
        <PricingSection />
        <FaqSection />
      </main>
      <Footer />
    </>
  );
}