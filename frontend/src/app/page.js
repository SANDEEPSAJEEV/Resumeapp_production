'use client';

import Link from 'next/link';

export default function Home() {
  return (
    <div>
      {/* ─── HERO ─── */}
      <section style={{
        minHeight: 'calc(100vh - 64px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '60px 24px',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Animated gradient orbs */}
        <div style={{
          position: 'absolute',
          top: '10%',
          left: '20%',
          width: 400,
          height: 400,
          background: 'radial-gradient(circle, rgba(108,92,231,0.15), transparent)',
          borderRadius: '50%',
          filter: 'blur(60px)',
          animation: 'float 8s ease-in-out infinite',
        }} />
        <div style={{
          position: 'absolute',
          bottom: '20%',
          right: '15%',
          width: 300,
          height: 300,
          background: 'radial-gradient(circle, rgba(236,72,153,0.12), transparent)',
          borderRadius: '50%',
          filter: 'blur(60px)',
          animation: 'float 10s ease-in-out infinite reverse',
        }} />

        <div className="container animate-fadeInUp" style={{ position: 'relative', zIndex: 1 }}>
          <div style={{
            display: 'inline-block',
            padding: '6px 16px',
            borderRadius: 'var(--radius-full)',
            background: 'rgba(108, 92, 231, 0.1)',
            border: '1px solid rgba(108, 92, 231, 0.2)',
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--accent-primary)',
            marginBottom: 24,
          }}>
            ✨ AI-Powered Resume Builder
          </div>

          <h1 style={{
            fontSize: 'clamp(36px, 6vw, 72px)',
            fontWeight: 900,
            lineHeight: 1.1,
            marginBottom: 20,
            maxWidth: 800,
            margin: '0 auto 20px',
          }}>
            Build Resumes That{' '}
            <span style={{
              background: 'var(--accent-gradient)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              Beat ATS Systems
            </span>
          </h1>

          <p style={{
            fontSize: 'clamp(16px, 2vw, 20px)',
            color: 'var(--text-secondary)',
            maxWidth: 600,
            margin: '0 auto 40px',
            lineHeight: 1.6,
          }}>
            Our three-stage AI pipeline optimizes your resume with GPT-4o, Claude, and Gemini — guaranteeing 100% ATS compatibility with a verified score.
          </p>

          <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/builder" className="btn btn-primary btn-lg" style={{ fontSize: 18 }}>
              Build Your Resume — ₹50
            </Link>
            <a href="#features" className="btn btn-secondary btn-lg">
              See How It Works ↓
            </a>
          </div>

          <p style={{
            fontSize: 13,
            color: 'var(--text-muted)',
            marginTop: 16,
          }}>
            💳 Pay only after you're happy with the result · 📄 PDF, DOCX & TXT export
          </p>
        </div>
      </section>

      {/* ─── FLOW SECTION ─── */}
      <section id="features" style={{ padding: '80px 0' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 60 }}>
            <h2 className="section-title">How It Works</h2>
            <p className="section-subtitle">A three-stage AI pipeline that guarantees results</p>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 24,
          }}>
            <FlowCard
              step="1"
              icon="📝"
              title="Input Your Resume"
              desc="Upload your existing PDF/DOCX resume or fill in details manually. Add any extra info you want."
              color="#6c5ce7"
            />
            <FlowCard
              step="2"
              icon="🤖"
              title="AI Suggestions"
              desc="Gemini Flash analyzes your resume and highlights improvements — added keywords, stronger verbs, quantified impact."
              color="#a855f7"
            />
            <FlowCard
              step="3"
              icon="✏️"
              title="Edit & Refine"
              desc="Accept, reject, or modify suggestions. Add your own content. Iterate up to 10 times until perfect."
              color="#ec4899"
            />
            <FlowCard
              step="4"
              icon="💳"
              title="Pay ₹50"
              desc="Secure payment via Razorpay — UPI, cards, wallets. Pay only when you're ready for the final version."
              color="#f59e0b"
            />
            <FlowCard
              step="5"
              icon="⚡"
              title="Premium AI Generation"
              desc="Claude 3.5 Sonnet generates the premium version — professional, polished, zero hallucination."
              color="#10b981"
            />
            <FlowCard
              step="6"
              icon="✅"
              title="ATS Judge Verified"
              desc="GPT-4o judges your resume for ATS compliance. If score < 95%, it auto-fixes until certified 100% ATS-ready."
              color="#3b82f6"
            />
          </div>
        </div>
      </section>

      {/* ─── PRICING ─── */}
      <section style={{ padding: '80px 0' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <h2 className="section-title">Simple Pricing</h2>
          <p className="section-subtitle">One price. Maximum value.</p>

          <div className="card" style={{
            maxWidth: 420,
            margin: '0 auto',
            padding: 40,
            textAlign: 'center',
            background: 'linear-gradient(135deg, rgba(108,92,231,0.1), rgba(168,85,247,0.05))',
            border: '1px solid rgba(108,92,231,0.2)',
          }}>
            <div style={{ fontSize: 48, fontWeight: 900, marginBottom: 8 }}>
              ₹50
            </div>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
              per resume generation
            </p>
            <ul style={{
              listStyle: 'none',
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              marginBottom: 32,
            }}>
              {[
                'Three-stage AI optimization',
                'Up to 10 edit rounds',
                'ATS score with verification badge',
                'PDF, DOCX & TXT export',
                'Claude 3.5 + GPT-4o powered',
                'Job description matching',
                'Professional formatting',
              ].map((item, i) => (
                <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                  <span style={{ color: 'var(--success)', fontSize: 16 }}>✓</span>
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/builder" className="btn btn-primary btn-lg" style={{ width: '100%' }}>
              Get Started →
            </Link>
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer style={{
        borderTop: '1px solid var(--border)',
        padding: '40px 24px',
        textAlign: 'center',
        color: 'var(--text-muted)',
        fontSize: 13,
      }}>
        <p>© 2026 ResumeAI. Build resumes that get interviews.</p>
      </footer>
    </div>
  );
}

function FlowCard({ step, icon, title, desc, color }) {
  return (
    <div className="card" style={{
      padding: 28,
      position: 'relative',
      overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute',
        top: -10,
        right: -10,
        width: 60,
        height: 60,
        background: `radial-gradient(circle, ${color}15, transparent)`,
        borderRadius: '50%',
      }} />
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        marginBottom: 12,
      }}>
        <span style={{
          width: 36,
          height: 36,
          borderRadius: 'var(--radius-sm)',
          background: `${color}15`,
          border: `1px solid ${color}30`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 18,
        }}>
          {icon}
        </span>
        <span style={{
          fontSize: 11,
          fontWeight: 700,
          color: color,
          letterSpacing: 1,
          textTransform: 'uppercase',
        }}>
          Step {step}
        </span>
      </div>
      <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>{title}</h3>
      <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{desc}</p>
    </div>
  );
}
