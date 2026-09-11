'use client';

import React from 'react';
import Link from 'next/link';
import { Shield, Github, Radio } from 'lucide-react';
import { KbdBadge } from '@/components/ui/kbd-badge';

export function Footer() {
  return (
    <footer className="border-t border-border-default bg-surface/50 mt-16 transition-colors">
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Column 1: Brand & Mission */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="relative h-14 sm:h-16 w-auto flex items-center justify-center shrink-0">
                <img
                  src="/brand/logo_dark.png"
                  alt="EventRadar Logo"
                  className="h-14 sm:h-16 w-auto object-contain hidden dark:block drop-shadow-sm"
                />
                <img
                  src="/brand/logo_light.png"
                  alt="EventRadar Logo"
                  className="h-14 sm:h-16 w-auto object-contain dark:hidden drop-shadow-sm"
                />
              </div>
            </div>
            <p className="text-sm text-text-secondary leading-relaxed max-w-md">
              Real-time tracker for tech conferences, university exams, quizzes, midterms, hackathons, and developer meetups across Dhaka, Bangladesh. Keyboard-navigable, clean, and fast.
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div className="space-y-3 text-sm">
            <h4 className="font-semibold text-text-primary text-xs uppercase tracking-wider font-mono">
              Event Radar
            </h4>
            <ul className="space-y-2 text-text-secondary">
              <li>
                <Link href="/?category=exams" className="hover:text-accent transition-colors flex items-center gap-1.5">
                  <span>🎓 Exams & Quizzes</span>
                </Link>
              </li>
              <li>
                <Link href="/?category=hackathons" className="hover:text-accent transition-colors">
                  Hackathons & Contests
                </Link>
              </li>
              <li>
                <Link href="/?category=meetups" className="hover:text-accent transition-colors">
                  Developer Meetups
                </Link>
              </li>
              <li>
                <Link href="/?category=conferences" className="hover:text-accent transition-colors">
                  Conferences & Summits
                </Link>
              </li>
              <li>
                <Link href="/?priority=featured" className="hover:text-accent transition-colors flex items-center gap-1">
                  <span>🔥 Featured Events</span>
                </Link>
              </li>
              <li>
                <Link href="/submit" className="hover:text-accent transition-colors">
                  Submit Event / Exam
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Tools & Admin */}
          <div className="space-y-3 text-sm">
            <h4 className="font-semibold text-text-primary text-xs uppercase tracking-wider font-mono">
              Tools & Admin
            </h4>
            <ul className="space-y-2 text-text-secondary">
              <li>
                <Link href="/admin" className="hover:text-accent transition-colors flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-warning" />
                  <span>Admin Moderation</span>
                </Link>
              </li>
              <li>
                <Link href="/admin?tab=sources" className="hover:text-accent transition-colors flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-accent" />
                  <span>Manage Ingestion Sources</span>
                </Link>
              </li>
              <li>
                <Link href="/api/v1/events" className="hover:text-accent transition-colors font-mono text-xs">
                  GET /api/v1/events
                </Link>
              </li>
            </ul>

            {/* Keyboard Shortcuts Prompt */}
            <div className="pt-2">
              <div className="p-3 rounded-xl border border-border-default bg-canvas/70 text-xs text-text-muted space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>Search</span>
                  <KbdBadge>/</KbdBadge>
                </div>
                <div className="flex items-center justify-between">
                  <span>List / Grid / Cal</span>
                  <div className="flex gap-1">
                    <KbdBadge>1</KbdBadge>
                    <KbdBadge>2</KbdBadge>
                    <KbdBadge>3</KbdBadge>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span>All Shortcuts</span>
                  <KbdBadge>?</KbdBadge>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-border-default flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-text-muted">
          <div>
            © {new Date().getFullYear()} EventRadar. Open architecture for the developer community.
          </div>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-text-primary transition-colors">
              Privacy
            </Link>
            <span>•</span>
            <Link href="/" className="hover:text-text-primary transition-colors">
              Terms
            </Link>
            <span>•</span>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="hover:text-text-primary transition-colors flex items-center gap-1"
            >
              <Github className="w-3.5 h-3.5" />
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
