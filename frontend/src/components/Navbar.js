'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

export default function Navbar() {
    const pathname = usePathname();
    const [mobileOpen, setMobileOpen] = useState(false);

    return (
        <nav style={{
            position: 'sticky',
            top: 0,
            zIndex: 100,
            background: 'rgba(10, 10, 15, 0.8)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderBottom: '1px solid var(--border)',
        }}>
            <div style={{
                maxWidth: 1200,
                margin: '0 auto',
                padding: '0 24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                height: 64,
            }}>
                <Link href="/" style={{
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                }}>
                    <span style={{
                        fontSize: 24,
                        fontWeight: 900,
                        background: 'var(--accent-gradient)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        backgroundClip: 'text',
                    }}>
                        ✦ ResumeAI
                    </span>
                </Link>

                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 32,
                }}>
                    <NavLink href="/" active={pathname === '/'}>Home</NavLink>
                    <NavLink href="/builder" active={pathname === '/builder'}>Builder</NavLink>
                    <Link href="/builder" className="btn btn-primary btn-sm">
                        Build Resume →
                    </Link>
                </div>
            </div>
        </nav>
    );
}

function NavLink({ href, active, children }) {
    return (
        <Link href={href} style={{
            textDecoration: 'none',
            color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
            fontWeight: active ? 600 : 400,
            fontSize: 14,
            transition: 'color 0.2s ease',
            position: 'relative',
        }}>
            {children}
            {active && (
                <span style={{
                    position: 'absolute',
                    bottom: -4,
                    left: 0,
                    right: 0,
                    height: 2,
                    background: 'var(--accent-gradient)',
                    borderRadius: 1,
                }} />
            )}
        </Link>
    );
}
