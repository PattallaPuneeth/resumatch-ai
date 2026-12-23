'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Minus } from 'lucide-react';
import { buttonClass } from '@/components/ui/buttonClass';
import { PaperArt } from '@/components/PaperArt';
import type { PaperScene } from './paperScene';

const FOUND = [
  { need: 'Java', proof: '“Built billing services in Java”', ok: true },
  { need: 'Spring Boot', proof: '“Made 12 REST APIs with Spring Boot”', ok: true },
  { need: 'PostgreSQL', proof: 'Not found. MySQL is a close skill.', ok: false },
];

/**
 * First screen: a resume turns to face you beside a job, and the lines that match are marked while
 * you scroll. All of it is also written as text, so nothing depends on the 3D view.
 */
export function PaperHero() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const paths = useRef<Array<SVGPathElement | null>>([]);
  /** 0 opening, 1 pages side by side, 2 to 4 one more match found, 5 answer */
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    const root = section.current;
    const view = canvas.current;
    if (!root || !view) return;
    if (!window.matchMedia || !window.ResizeObserver || !window.IntersectionObserver) {
      // Very old browser: skip the 3D view and show the end state as plain text
      const id = window.setTimeout(() => {
        setStep(5);
        setFlat(true);
      });
      return () => window.clearTimeout(id);
    }
    let scene: PaperScene | undefined;
    let frame = 0;
    let stopped = false;
    let visible = true;
    let shown = -1;
    let arrive = 0;
    let last = 0;
    const tilt = { x: 0, y: 0 };
    const aim = { x: 0, y: 0 };
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let points = { MATCH_AT: [0.4, 0.54, 0.68] as readonly number[], RESULT_AT: 0.84 };

    const target = () => {
      if (still.matches) return 1;
      const room = root.offsetHeight - view.clientHeight;
      const header = parseFloat(getComputedStyle(view.parentElement!).top) || 0;
      return room <= 0 ? 1 : Math.min(1, Math.max(0, (header - root.getBoundingClientRect().top) / room));
    };

    const draw = (now: number) => {
      frame = 0;
      if (!scene || stopped || !visible) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const goal = target();
      if (shown < 0 || still.matches) shown = goal;
      const ease = 1 - Math.exp(-dt * 9);
      shown += (goal - shown) * ease;
      tilt.x += (aim.x - tilt.x) * ease * 0.6;
      tilt.y += (aim.y - tilt.y) * ease * 0.6;
      arrive = still.matches ? 1 : Math.min(1, arrive + dt / 1.5);

      scene.render(shown, arrive, tilt).forEach((t, i) => {
        const path = paths.current[i];
        if (!path) return;
        const bend = Math.max(18, (t.to.x - t.from.x) * 0.5);
        path.setAttribute('d', `M${t.from.x} ${t.from.y}C${t.from.x + bend} ${t.from.y} ${t.to.x - bend} ${t.to.y} ${t.to.x} ${t.to.y}`);
        path.style.strokeDashoffset = String(1 - t.amount);
        path.style.opacity = t.amount > 0.01 ? '1' : '0';
      });
      setStep(
        shown >= points.RESULT_AT ? 5 : 1 + points.MATCH_AT.filter((at) => shown >= at + 0.06).length - (shown < 0.16 ? 1 : 0),
      );
      const moving =
        Math.abs(goal - shown) > 0.0004 || arrive < 1 || Math.abs(aim.x - tilt.x) + Math.abs(aim.y - tilt.y) > 0.004;
      if (moving) frame = requestAnimationFrame(draw);
      else last = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || still.matches) return;
      aim.x = (e.clientX / window.innerWidth) * 2 - 1;
      aim.y = (e.clientY / window.innerHeight) * 2 - 1;
      wake();
    };
    const size = new ResizeObserver(() => {
      scene?.resize(view.clientWidth, view.clientHeight);
      wake();
    });
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });

    (async () => {
      try {
        const [mod] = await Promise.all([import('./paperScene'), document.fonts?.ready]);
        if (stopped) return;
        points = mod;
        scene = mod.createPaperScene(view, getComputedStyle(document.body).fontFamily);
        scene.resize(view.clientWidth, view.clientHeight);
        size.observe(view);
        seen.observe(root);
        window.addEventListener('scroll', wake, { passive: true });
        window.addEventListener('pointermove', onPointer, { passive: true });
        still.addEventListener('change', wake);
        setReady(true);
        wake();
      } catch {
        // No WebGL here: show the end state as plain text
        if (stopped) return;
        setStep(5);
        setFlat(true);
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      size.disconnect();
      seen.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('pointermove', onPointer);
      still.removeEventListener('change', wake);
      scene?.dispose();
    };
  }, []);

  const opening = step === 0;

  return (
    <section ref={section} aria-label="Check if your resume fits the job" className="paper-hero relative h-[340vh] motion-reduce:h-auto">
      {/* With reduced motion nothing is pinned: the opening text comes first, then the finished view */}
      <div className="hidden bg-card py-12 motion-reduce:block">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <HeroText />
        </div>
      </div>
      <div className="sticky top-[var(--header-h)] h-[calc(100svh-var(--header-h))] min-h-[34rem] overflow-hidden motion-reduce:relative motion-reduce:top-0 motion-reduce:h-[46rem] bg-[radial-gradient(ellipse_at_68%_35%,#fbfcfc_0%,#e6eaea_48%,#ccd4d3_100%)]">
        <canvas
          ref={canvas}
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}
        />
        {flat && (
          <div className="absolute bottom-0 right-4 origin-bottom-right max-lg:scale-75 lg:right-[7%] lg:top-1/4">
            <PaperArt name="pair" />
          </div>
        )}
        <svg className={`pointer-events-none absolute inset-0 h-full w-full ${ready ? '' : 'hidden'}`} aria-hidden="true">
          {FOUND.map((f, i) => (
            <path
              key={f.need}
              ref={(el) => {
                paths.current[i] = el;
              }}
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset="1"
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              stroke={f.ok ? '#0b7a45' : '#c26a00'}
              style={{ opacity: 0 }}
            />
          ))}
        </svg>

        <div className="relative mx-auto h-full w-full max-w-6xl px-4 sm:px-6">
          <div
            className={`absolute inset-x-4 top-7 transition-[opacity,transform] duration-500 sm:inset-x-6 lg:right-auto lg:top-1/2 lg:w-[34rem] lg:-translate-y-1/2 ${
              opening ? 'opacity-100' : 'pointer-events-none -translate-y-6 opacity-0 lg:-translate-y-[58%]'
            } motion-reduce:hidden`}
            inert={!opening}
          >
            <HeroText />
          </div>

          <div
            className={`absolute inset-x-4 top-6 transition-[opacity,transform] duration-500 motion-reduce:!translate-y-0 motion-reduce:!opacity-100 sm:inset-x-6 lg:right-auto lg:top-1/2 lg:w-[23rem] lg:-translate-y-1/2 motion-reduce:lg:!-translate-y-1/2 ${
              opening ? 'translate-y-6 opacity-0 lg:-translate-y-[42%]' : 'opacity-100'
            }`}
          >
            <p className="hero-type text-[1.9rem] leading-[1.05] sm:text-4xl lg:text-[2.9rem]">We look for proof, line by line</p>
            <ul className="mt-4 lg:mt-7">
              {FOUND.map((f, i) => {
                const on = step >= i + 2;
                return (
                  <li
                    key={f.need}
                    className={`flex gap-3 border-t border-foreground/20 py-2 transition-opacity duration-500 motion-reduce:!opacity-100 lg:py-3.5 ${on ? 'opacity-100' : 'opacity-35'}`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white transition-transform duration-500 ${
                        f.ok ? 'bg-[#0b7a45]' : 'bg-[#a85a00]'
                      } ${on ? 'scale-100' : 'scale-0 motion-reduce:scale-100'}`}
                    >
                      {f.ok ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : <Minus className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}
                    </span>
                    <span className="leading-snug">
                      <span className="block font-bold">{f.need}</span>
                      <span className="block text-sm lg:text-base">{f.proof}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <dl
              className={`grid grid-cols-2 border-y border-foreground/20 transition-opacity duration-500 motion-reduce:!opacity-100 ${step >= 5 ? 'opacity-100' : 'opacity-0'}`}
            >
              <div className="py-2.5 lg:py-4">
                <dt className="text-sm">Strict</dt>
                <dd className="hero-type text-xl text-highlight-foreground lg:text-[1.7rem]">Potential Fit</dd>
              </div>
              <div className="py-2.5 lg:py-4">
                <dt className="text-sm">Non-strict</dt>
                <dd className="hero-type text-xl text-primary lg:text-[1.7rem]">Good Fit</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-foreground/80 lg:mt-3 lg:text-sm">Example only. Person B and this job are not real.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroText() {
  return (
    <>
      <h1 className="hero-type text-[2.75rem] leading-[0.98] sm:text-6xl sm:leading-[0.98] lg:text-[5.25rem] lg:leading-[0.95]">
        Check if your resume fits the job
      </h1>
      <p className="mt-4 max-w-[28rem] text-[1.0625rem] leading-snug sm:text-xl sm:leading-snug lg:mt-6">
        See what matches, what is missing, and what to fix before you apply.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3 lg:mt-8">
        <Link href="/signup" className={buttonClass('primary', 'lg')}>
          Create Account
        </Link>
        <Link href="/dashboard" className={buttonClass('secondary', 'lg')}>
          Go to Workspace
        </Link>
      </div>
    </>
  );
}
