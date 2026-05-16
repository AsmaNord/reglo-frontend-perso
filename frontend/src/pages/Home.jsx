import React, { useState, useEffect, useRef } from "react";
import { Archive, BellRing, Filter, LayoutDashboard, Menu, X, ShieldAlert, FileCheck, Users } from "lucide-react";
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
  { id: "solution", label: "Pourquoi REGLO ?", href: "#solution" },
  { id: "features", label: "Fonctionnalités", href: "#features" },
  { id: "pricing", label: "Offres", href: "#pricing" },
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
        <Motion.a href="/login" className="pill-btn desktop-client" whileHover={{ scale: 1.05 }} style={{ backgroundColor: C.dark, color: C.light, borderRadius: 8, padding: "8px 24px", fontSize: 14, fontWeight: 600 }}>Accéder à la démo</Motion.a>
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
    { metric: "100%", label: "Sources Officielles", sub: "JORA & Ministères indexés" },
    { metric: "Zéro", label: "Oubli Réglementaire", sub: "Alertes immédiates ciblées" },
    { metric: "-70%", label: "Temps de Veille", sub: "Recherche juridique automatisée" },
  ];

  return (
    <section id="home" className="container-wide" style={{ padding: "164px 36px 144px", display: "flex", flexDirection: "column", alignItems: "center", gap: 72, scrollMarginTop: 120 }}>
      <Motion.div variants={stagger(0.12)} initial="hidden" animate="show" style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
        <Motion.div variants={stagger(0.08)}>
          <Motion.h1 variants={fadeUp} style={{ fontSize: "clamp(36px,5vw,60px)", fontWeight: 500, color: C.dark }}>Maîtrisez votre</Motion.h1>
          <Motion.h1 variants={fadeUp} style={{ fontSize: "clamp(36px,5vw,60px)", fontWeight: 400, fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif", color: C.green }}>Conformité en Algérie</Motion.h1>
        </Motion.div>
        <Motion.p variants={fadeUp} style={{ fontSize: 16, color: C.dark80, maxWidth: 600 }}>
          Ne subissez plus les changements légaux. REGLO centralise, filtre et automatise votre veille juridique et fiscale pour protéger votre entreprise des risques de non-conformité.
        </Motion.p>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", justifyContent: "center" }}>
          <Motion.a href="/login" variants={fadeUp} className="pill-btn" style={{ backgroundColor: C.dark, color: C.light, borderRadius: 8, padding: "12px 32px", fontSize: 15, fontWeight: 600 }}>Essayer gratuitement</Motion.a>
          <Motion.a href="#pricing" variants={fadeUp} className="pill-btn" style={{ backgroundColor: "transparent", color: C.dark, border: `1px solid ${C.dark10}`, borderRadius: 8, padding: "12px 32px", fontSize: 15, fontWeight: 600 }}>Voir les solutions</Motion.a>
        </div>
      </Motion.div>
      <Motion.div className="hero-cards" variants={stagger(0.1)} initial="hidden" animate="show" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24, width: "100%" }}>
        {stats.map((s) => (
          <Motion.div key={s.label} variants={fadeUp} className="card-lift hero-stat-card">
            <div className="stat-metric" style={{ color: C.green }}>{s.metric}</div>
            <div className="stat-label" style={{ fontWeight: 600 }}>{s.label}</div>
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
    { title: "Centralisez le Journal Officiel", desc: "Accédez instantanément aux derniers décrets et textes du JORA sans perdre de temps en recherches manuelles." },
    { title: "Filtrez par impact business", desc: "Isolez uniquement les lois, taxes et obligations qui concernent directement votre secteur d'activité." },
    { title: "Pilotez en équipe", desc: "Assignez les actions de mise en conformité à vos collaborateurs et suivez l'avancement en temps réel." },
  ];

  return (
    <section id="solution" className="section-padding" style={{ backgroundColor: C.offWhite, scrollMarginTop: 120 }}>
      <Motion.div ref={ref} className="container-wide" variants={stagger(0.1)} initial="hidden" animate={inView ? "show" : "hidden"} style={{ display: "flex", flexDirection: "column", gap: 80 }}>
        <Motion.div variants={fadeUp} style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>La méthode <span style={{ fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif" }}>REGLO</span></h2>
          <p style={{ color: C.dark80, maxWidth: 600 }}>Transformez la contrainte réglementaire en un avantage stratégique grâce à un flux de travail fluide et automatisé.</p>
        </Motion.div>
        <Motion.div variants={stagger(0.08)} className="solution-steps-grid">
          {steps.map((step, index) => (
            <Motion.div key={step.title} variants={fadeUp} className="card-lift solution-step-card">
              <div className="solution-step-number" style={{ backgroundColor: C.celadon, color: C.green }}>{index + 1}</div>
              <div>
                <h3 className="solution-step-title" style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>{step.title}</h3>
                <p className="solution-step-desc" style={{ color: C.dark80, fontSize: 14, lineHeight: "1.5" }}>{step.desc}</p>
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
    { title: "Filtres Sectoriels Intelligents", desc: "Éliminez le bruit visuel. Ne recevez que les textes de lois applicables à vos industries, finances ou ressources humaines.", icon: Filter },
    { title: "Moteur de Recherche Historique", desc: "Retrouvez un décret ou un arrêté ministériel algérien en quelques secondes via notre moteur de recherche sémantique indexé.", icon: Archive },
    { title: "Tableaux de Bord de Conformité", desc: "Visualisez d'un coup d'œil votre niveau de risque et l'état d'avancement des plans d'action juridiques de votre entreprise.", icon: LayoutDashboard },
    { title: "Alertes Instantanées par Email", desc: "Soyez notifié dès la parution d'un texte critique contenant vos mots-clés stratégiques pour réagir avant vos concurrents.", icon: BellRing },
  ];

  return (
    <section id="features" className="section-padding" style={{ scrollMarginTop: 120 }}>
      <Motion.div ref={ref} className="container-wide" variants={stagger(0.1)} initial="hidden" animate={inView ? "show" : "hidden"} style={{ display: "flex", flexDirection: "column", gap: 80 }}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>Une plateforme pensée pour les <span style={{ fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif" }}>Professionnels</span></h2>
          <p style={{ color: C.dark80, maxWidth: 600, margin: "0 auto" }}>Tous les outils nécessaires pour sécuriser vos prises de décision et moderniser votre département juridique ou fiscal.</p>
        </div>
        <div className="features-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <Motion.div key={f.title} variants={fadeUp} className="card-lift" style={{ background: C.light, border: `1px solid ${C.dark10}`, padding: 32, borderRadius: 20 }}>
                <div className="feature-icon" style={{ color: C.green, marginBottom: 16 }}><Icon size={24} strokeWidth={2.2} /></div>
                <h3 style={{ marginBottom: 12, fontSize: 18, fontWeight: 600 }}>{f.title}</h3>
                <p style={{ color: C.dark80, fontSize: 14, lineHeight: "1.6" }}>{f.desc}</p>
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
    { 
      name: "Starter", 
      price: "Démonstration", 
      desc: "Idéal pour découvrir l'interface et tester notre moteur de recherche.", 
      features: ["Recherche simple JORA", "Inviter 2 collaborateurs", "Accès complet aux archives"], 
      popupIntro: "L'accès Starter vous permet de valider la puissance de REGLO pour vos besoins quotidiens.", 
      popupBestFor: "Parfait pour un juriste indépendant ou une start-up souhaitant automatiser ses premières recherches.", 
      popupNextStep: "Créez votre compte en quelques clics pour démarrer le test gratuit.",
      btnText: "Démarrer l'essai"
    },
    { 
      name: "Corporate", 
      price: "Sur Mesure", 
      desc: "Destiné aux PME et services juridiques exigeants.", 
      features: ["Alertes intelligentes illimitées", "Filtrage multicritères par secteur", "Analyse d'impact réglementaire", "Support client prioritaire"], 
      popupIntro: "Bénéficiez d'une configuration personnalisée selon la taille et le secteur de votre entreprise.", 
      popupBestFor: "Idéal pour les Responsables Juridiques, DRH et DAF qui gèrent des équipes et doivent garantir une conformité sans faille.", 
      popupNextStep: "Contactez notre équipe projet pour obtenir une démonstration personnalisée et adapter l'outil à votre entreprise.", 
      popular: true,
      btnText: "Demander une Démo"
    },
    { 
      name: "Institutionnel & Groupe", 
      price: "Grand Compte", 
      desc: "Conçu pour les grandes structures et organisations multi-filiales.", 
      features: ["Gestion multi-utilisateurs", "Intégration API avec vos outils", "Rapports d'audit de conformité", "Conseiller dédié & Onboarding"], 
      popupIntro: "Une infrastructure dédiée pour monitorer le risque légal à grande échelle.", 
      popupBestFor: "Idéal pour les holdings, groupes industriels, banques ou institutions publiques ayant des flux réglementaires massifs.", 
      popupNextStep: "Planifiez un échange technique pour cadrer vos besoins d'intégration et déployer la solution.",
      btnText: "Contacter l'équipe"
    },
  ];
  const [selectedPlan, setSelectedPlan] = useState(null);

  return (
    <section id="pricing" className="section-padding container-wide" style={{ scrollMarginTop: 120 }}>
      <div style={{ textAlign: "center", marginBottom: 60 }}>
        <h2 style={{ fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>Des solutions adaptées à vos <span style={{ fontStyle: "italic", fontFamily: "'Libre Caslon Text', serif" }}>ambitions</span></h2>
        <p style={{ color: C.dark80, marginTop: 12, maxWidth: 600, margin: "12px auto 0" }}>Plateforme en phase de pré-lancement. Découvrez nos offres exclusives réservées aux premiers utilisateurs de notre prototype.</p>
      </div>
      <div className="pricing-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 }}>
        {plans.map((p) => (
          <Motion.div key={p.name} whileHover={{ y: -5 }} style={{ background: p.popular ? C.dark : C.light, color: p.popular ? C.light : C.dark, border: `1px solid ${C.dark10}`, padding: 32, borderRadius: 20, display: "flex", flexDirection: "column", gap: 20 }}>
            <p style={{ fontWeight: 600, color: p.popular ? C.yellow : C.green, fontSize: 14, uppercase: "true" }}>{p.name}</p>
            <div style={{ fontSize: 28, fontWeight: 700 }}>{p.price}</div>
            <p style={{ fontSize: 14, opacity: 0.8, minHeight: 42 }}>{p.desc}</p>
            <button type="button" onClick={() => setSelectedPlan(p)} style={{ background: p.popular ? C.green : C.dark, color: C.light, padding: "12px", borderRadius: 8, fontWeight: 600, border: "none", cursor: "pointer" }}>{p.btnText}</button>
            <ul style={{ listStyle: "none", fontSize: 14, display: "flex", flexDirection: "column", gap: 12, marginTop: 10, padding: 0 }}>
              {p.features.map(f => <li key={f} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}><span>✓</span> {f}</li>)}
            </ul>
          </Motion.div>
        ))}
      </div>
      {selectedPlan && (
        <InfoModal title={`Formule ${selectedPlan.name}`} onClose={() => setSelectedPlan(null)}>
          <p style={{ fontSize: 15, lineHeight: "1.6", color: C.dark80 }}>{selectedPlan.popupIntro}</p>
          <div style={{ marginTop: 16 }}>
            <h3 style={{ color: C.dark, fontSize: 16, mountaineer: 600, marginBottom: 6 }}>Pour qui ?</h3>
            <p style={{ fontSize: 14, color: C.dark80 }}>{selectedPlan.popupBestFor}</p>
          </div>
          <div style={{ marginTop: 16 }}>
            <h3 style={{ color: C.dark, fontSize: 16, mountaineer: 600, marginBottom: 6 }}>Prochaine étape</h3>
            <p style={{ fontSize: 14, color: C.dark80 }}>{selectedPlan.popupNextStep}</p>
          </div>
          <div className="modal-actions" style={{ marginTop: 24, display: "flex", gap: 12 }}>
            <a href="/login" className="pill-btn modal-primary-action" style={{ backgroundColor: C.green, color: C.light, padding: "10px 20px", borderRadius: 8, fontWeight: 600, textDecoration: "none" }}>Accéder à la démo</a>
            <button type="button" className="modal-secondary-action" onClick={() => setSelectedPlan(null)} style={{ background: "transparent", border: `1px solid ${C.dark10}`, padding: "10px 20px", borderRadius: 8, cursor: "pointer" }}>Fermer</button>
          </div>
        </InfoModal>
      )}
    </section>
  );
}

function FaqSection() {
  const [open, setOpen] = useState(null);
  const faqs = [
    { q: "Quelles sont les sources suivies par REGLO ?", a: "REGLO suit en continu le Journal Officiel de la République Algérienne (JORA) ainsi que les publications officielles des principaux ministères sectoriels et autorités de régulation." },
    { q: "Comment l'alerte intelligente m'évite-t-elle de tout lire ?", a: "Grâce à notre système de filtrage, vous configurez vos thématiques cibles (ex: Code des investissements, taxes douanières). Dès qu'un texte correspondant paraît, vous recevez une alerte ciblée avec un résumé de l'impact." },
    { q: "Puis-je utiliser REGLO pour réaliser des audits ou rapports de conformité ?", a: "Tout à fait. La plateforme intègre des outils de suivi qui vous permettent d'exporter l'historique de vos textes sauvegardés et le statut de vos actions au format PDF ou Excel pour vos réunions ou audits de certification." },
  ];

  return (
    <section className="section-padding container-wide">
      <h2 style={{ textAlign: "center", marginBottom: 12, fontSize: "clamp(28px,3.5vw,44px)", fontWeight: 500 }}>Questions Fréquentes</h2>
      <p style={{ textAlign: "center", color: C.dark80, marginBottom: 48 }}>Tout ce que vous devez savoir pour démarrer sereinement.</p>
      <div style={{ maxWidth: 700, margin: "0 auto" }}>
        {faqs.map((f, i) => (
          <div key={i} style={{ borderBottom: `1px solid ${C.dark10}`, padding: "20px 0", cursor: "pointer" }} onClick={() => setOpen(open === i ? null : i)}>
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600, fontSize: 16, color: C.dark }}>{f.q} <span style={{ color: C.green }}>{open === i ? "−" : "+"}</span></div>
            <AnimatePresence>
              {open === i && (
                <Motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden", color: C.dark80, marginTop: 12, fontSize: 15, lineHeight: "1.6" }}>{f.a}</Motion.div>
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
          <span style={{ fontWeight: 600, color: C.light, fontSize: 18 }}>REGLO©</span>
          <p style={{ fontSize: 14 }}>© {currentYear} REGLO. Plateforme de veille réglementaire algorithmique.</p>
          <div style={{ display: "flex", gap: 20 }}>
            <button type="button" onClick={() => setModal("privacy")} style={{ background: "transparent", border: "none", color: "inherit", padding: 0, fontSize: 14, cursor: "pointer" }}>Confidentialité</button>
            <button type="button" onClick={() => setModal("legal")} style={{ background: "transparent", border: "none", color: "inherit", padding: 0, fontSize: 14, cursor: "pointer" }}>Mentions légales</button>
          </div>
        </div>
      </footer>
      {modal === "privacy" && (
        <InfoModal title="Politique de Confidentialité" onClose={() => setModal(null)}>
          <p style={{ marginBottom: 10 }}>REGLO s'engage à protéger l'ensemble des données collectées au sein de ce prototype à des fins d'évaluation universitaire et de démonstration technique.</p>
          <p style={{ marginBottom: 10 }}>Aucune coordonnée ou information professionnelle saisie dans le cadre des tests n'est partagée, vendue ou exploitée de manière commerciale auprès de tiers.</p>
          <p>Pour modifier ou demander la suppression définitive de vos données de test, veuillez contacter directement l'équipe de développement du projet REGLO.</p>
        </InfoModal>
      )}
      {modal === "legal" && (
        <InfoModal title="Mentions Légales" onClose={() => setModal(null)}>
          <p style={{ marginBottom: 10 }}><strong>Nature du projet :</strong> REGLO est une application SaaS prototype développée dans un cadre strictement académique pour l'obtention du diplôme de fin d'études à l'Université d'Oran 1.</p>
          <p style={{ marginBottom: 10 }}><strong>Contenu informatif :</strong> Les données juridiques et extraits du JORA affichés ont un but purement démonstratif de l'interface utilisateur. Ils ne constituent en aucun cas un conseil juridique formel ou une publication de substitution officielle.</p>
          <p>Les marques, logos et sources publiques citées restent l'entière propriété exclusive des institutions de la République Algérienne.</p>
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