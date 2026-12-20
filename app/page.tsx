'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LogIn,
  MapPin,
  Menu,
  Quote,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

interface HeroSlide {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string;
  cta_label: string | null;
  cta_link: string | null;
  display_order: number;
}
interface AboutContent {
  history_title: string | null;
  history_body: string | null;
  history_image_url: string | null;
  vision_statement: string | null;
  mission_statement: string | null;
  principal_name: string | null;
  principal_welcome_note: string | null;
  principal_photo_url: string | null;
}
interface Achievement {
  id: string;
  title: string;
  category: string | null;
  year: number | null;
  description: string | null;
  image_url: string | null;
}
interface Testimonial {
  id: string;
  author_name: string;
  author_role: string | null;
  quote: string;
  avatar_url: string | null;
}
interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  type: 'news' | 'event';
  event_date: string | null;
  created_at: string;
}

const DEFAULT_BRAND = {
  school_name: 'Hamzah Model College',
  motto: 'Success Here and Hereafter.',
  address: 'Model College Campus, Nigeria',
  primary_color: '#14532d',
  secondary_color: '#c9a227',
};

const FALLBACK_SLIDES: HeroSlide[] = [
  {
    id: 'slide-1',
    title: 'Nurturing excellence in character and scholarship',
    subtitle: 'We prepare students for academic distinction and purposeful living.',
    image_url:
      'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1600&q=80',
    cta_label: 'Open the school portal',
    cta_link: '/login',
    display_order: 1,
  },
  {
    id: 'slide-2',
    title: 'Modern learning, strong moral foundations',
    subtitle: 'Every learner is supported to thrive.',
    image_url:
      'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1600&q=80',
    cta_label: 'See our achievements',
    cta_link: '#achievements',
    display_order: 2,
  },
];

const FALLBACK_ABOUT: AboutContent = {
  history_title: 'Our history',
  history_body:
    'Hamzah Model College was established with a clear commitment to disciplined scholarship, modern teaching methods and upright character at every stage of secondary education.',
  history_image_url: null,
  vision_statement:
    'To be a leading model institution raising confident, ethical and academically outstanding leaders for a changing world.',
  mission_statement:
    'To deliver quality instruction in a safe, green and inspiring environment that unites academic rigour with moral and spiritual values.',
  principal_name: 'School Leadership',
  principal_welcome_note:
    'Welcome to Hamzah Model College. We partner closely with parents and dedicated educators so every student grows in knowledge, responsibility and service.',
  principal_photo_url: null,
};

const FALLBACK_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach-1',
    title: 'External exam distinctions',
    category: 'Academic',
    year: 2026,
    image_url: null,
    description: 'Strong performance across sciences, mathematics, humanities and digital studies.',
  },
  {
    id: 'ach-2',
    title: 'Debate and quiz honours',
    category: 'Competitions',
    year: 2026,
    image_url: null,
    description: 'Students represent the college with poise, clear thinking and teamwork.',
  },
  {
    id: 'ach-3',
    title: 'CBT readiness',
    category: 'Innovation',
    year: 2026,
    image_url: null,
    description: 'Continuous assessment, digital report tracking and computer-based practice.',
  },
];

const FALLBACK_TESTIMONIALS: Testimonial[] = [
  {
    id: 'test-1',
    author_name: 'Alhaji & Mrs. Suleiman',
    author_role: 'Parents',
    quote:
      'The blend of academic seriousness, discipline, and care at Hamzah Model College has given our children confidence and focus.',
    avatar_url: null,
  },
  {
    id: 'test-2',
    author_name: 'Rukayat Obalakun',
    author_role: 'Alumna',
    quote:
      'Teachers took time to explain difficult concepts clearly and encouraged us to aim high both in class and in character.',
    avatar_url: null,
  },
];

const FALLBACK_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Portal access',
    type: 'news',
    event_date: null,
    created_at: '',
    body: 'Students, parents and staff can log in to view academic records, assessments and school updates.',
  },
];

const NAV: [string, string][] = [
  ['#about', 'About'],
  ['#vision-mission', 'Vision and mission'],
  ['#achievements', 'Achievements'],
  ['#news-events', 'News and events'],
];

const WRAP = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const H2 = 'font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';

const formatDate = (value: string) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

function SectionHead({ title, gold }: { title: string; gold: string }) {
  return (
    <div>
      <h2 className={H2}>{title}</h2>
      <div className="mt-4 h-[3px] w-14" style={{ backgroundColor: gold }} />
    </div>
  );
}

export default function HomePage() {
  const [brand, setBrand] = useState(DEFAULT_BRAND);
  const [slides, setSlides] = useState(FALLBACK_SLIDES);
  const [current, setCurrent] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [about, setAbout] = useState(FALLBACK_ABOUT);
  const [achievements, setAchievements] = useState(FALLBACK_ACHIEVEMENTS);
  const [testimonials, setTestimonials] = useState(FALLBACK_TESTIMONIALS);
  const [announcements, setAnnouncements] = useState(FALLBACK_ANNOUNCEMENTS);
  const [year, setYear] = useState(2026);

  useEffect(() => {
    setYear(new Date().getFullYear());
    document.documentElement.style.scrollBehavior = 'smooth';
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const [settings, hero, aboutRes, wins, quotes, news] = await Promise.all([
          supabase.from('school_settings').select('*').limit(1).maybeSingle(),
          supabase.from('cms_hero_slides').select('*').eq('is_active', true).order('display_order'),
          supabase.from('cms_about_content').select('*').limit(1).maybeSingle(),
          supabase
            .from('cms_achievements')
            .select('*')
            .eq('is_featured', true)
            .order('display_order')
            .limit(6),
          supabase
            .from('cms_testimonials')
            .select('*')
            .eq('is_published', true)
            .order('display_order')
            .limit(6),
          supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(6),
        ]);

        [settings, hero, aboutRes, wins, quotes, news].forEach((r, i) => {
          if (r.error) console.warn('Supabase query', i, r.error.message);
        });

        const s = settings.data;
        if (s) {
          setBrand({
            school_name: s.school_name || DEFAULT_BRAND.school_name,
            motto: s.motto || DEFAULT_BRAND.motto,
            address: s.address || DEFAULT_BRAND.address,
            primary_color: s.primary_color || DEFAULT_BRAND.primary_color,
            secondary_color: s.secondary_color || DEFAULT_BRAND.secondary_color,
          });
        }
        if (hero.data?.length) {
          setSlides(hero.data);
          setCurrent(0);
        }
        if (aboutRes.data) {
          const clean = Object.fromEntries(
            Object.entries(aboutRes.data).filter(([, v]) => v !== null && v !== '')
          );
          setAbout({ ...FALLBACK_ABOUT, ...clean });
        }
        if (wins.data?.length) setAchievements(wins.data);
        if (quotes.data?.length) setTestimonials(quotes.data);
        if (news.data?.length) setAnnouncements(news.data);
      } catch {
        // Keep the fallback content if a request fails
      }
    }
    load();
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setTimeout(() => setCurrent((c) => (c + 1) % slides.length), 7000);
    return () => clearTimeout(timer);
  }, [current, slides.length]);

  const slide = slides[current] || slides[0];
  const green = brand.primary_color;
  const gold = brand.secondary_color;
  const go = (d: number) => setCurrent((c) => (c + d + slides.length) % slides.length);

  return (
    <div
      className={`${serif.variable} ${sans.variable} min-h-screen bg-white font-sans text-slate-700 antialiased`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`.font-serif{font-family:var(--font-serif),Georgia,serif}`}</style>

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-slate-900"
      >
        Skip to content
      </a>

      {/* Top bar */}
      <div className="hidden text-xs text-white sm:block" style={{ backgroundColor: green }}>
        <div className={`${WRAP} flex items-center justify-between py-2`}>
          <span className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5" style={{ color: gold }} /> {brand.address}
          </span>
          <span className="font-serif italic text-white/90">{brand.motto}</span>
        </div>
      </div>

      <header
        className={`sticky top-0 z-40 bg-white transition-shadow ${
          scrolled ? 'shadow-md' : 'border-b border-slate-200'
        }`}
      >
        <div className={`${WRAP} flex items-center justify-between gap-3 py-3`}>
          <Link href="/" className={`flex min-w-0 items-center gap-3 ${FOCUS}`}>
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white ring-2 ring-offset-2"
              style={{ backgroundColor: green, ['--tw-ring-color' as string]: gold }}
            >
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="font-serif text-base font-semibold leading-tight text-slate-900 sm:text-lg">
              {brand.school_name}
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-700 lg:flex" aria-label="Main">
            {NAV.map(([href, label]) => (
              <a
                key={href}
                href={href}
                className={`py-2 hover:text-slate-900 hover:underline decoration-2 underline-offset-[10px] ${FOCUS}`}
                style={{ textDecorationColor: gold }}
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/login"
              className={`hidden items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 sm:inline-flex ${FOCUS}`}
              style={{ backgroundColor: green }}
            >
              <LogIn className="h-4 w-4" /> Portal login
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              className={`rounded p-2 lg:hidden ${FOCUS}`}
            >
              {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className={`${WRAP} flex flex-col border-t border-slate-100 pb-3 lg:hidden`} aria-label="Mobile">
            {[...NAV, ['/login', 'Portal login'] as [string, string]].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
                className="border-b border-slate-100 py-3.5 font-medium text-slate-800"
              >
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main id="main">
        {/* Hero */}
        <section
          className="relative flex min-h-[520px] items-end overflow-hidden sm:min-h-[620px]"
          style={{ backgroundColor: green }}
          aria-roledescription="carousel"
          aria-label="School highlights"
        >
          {slides.map((s, i) => (
            <img
              key={s.id}
              src={s.image_url}
              alt=""
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 motion-reduce:transition-none ${
                i === current ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(to top, ${green}f2 0%, ${green}99 35%, rgba(0,0,0,0.15) 100%)`,
            }}
          />

          <div className={`${WRAP} relative pb-12 pt-28 text-white sm:pb-16`}>
            <div className="mb-5 h-[3px] w-16" style={{ backgroundColor: gold }} />
            <h1 className="max-w-3xl font-serif text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl">
              {slide.title}
            </h1>
            {slide.subtitle && (
              <p className="mt-5 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
                {slide.subtitle}
              </p>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href={slide.cta_link || '/login'}
                className={`inline-block rounded px-7 py-3.5 text-sm font-semibold text-slate-900 hover:brightness-95 ${FOCUS}`}
                style={{ backgroundColor: gold }}
              >
                {slide.cta_label || 'Open the school portal'}
              </Link>
              {slides.length > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => go(-1)}
                    aria-label="Previous slide"
                    className={`rounded border border-white/40 p-2.5 hover:bg-white/10 ${FOCUS}`}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => go(1)}
                    aria-label="Next slide"
                    className={`rounded border border-white/40 p-2.5 hover:bg-white/10 ${FOCUS}`}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="ml-3 text-sm tabular-nums text-white/80">
                    {current + 1} / {slides.length}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* About */}
        <section id="about" className={`${WRAP} grid scroll-mt-24 gap-14 py-16 sm:py-24 lg:grid-cols-[1.1fr_1fr]`}>
          <div>
            <SectionHead title={about.history_title || 'Our history'} gold={gold} />
            <p className="mt-6 max-w-prose font-serif text-lg leading-8 text-slate-700">
              {about.history_body}
            </p>
            {about.history_image_url && (
              <img
                src={about.history_image_url}
                alt={about.history_title || 'School history'}
                className="mt-8 aspect-[16/9] w-full rounded object-cover"
              />
            )}
          </div>

          <figure className="self-start rounded border border-slate-200 bg-stone-50 p-7 sm:p-9">
            <Quote className="h-7 w-7" style={{ color: gold }} aria-hidden />
            <blockquote className="mt-4 font-serif text-xl leading-8 text-slate-900">
              {about.principal_welcome_note}
            </blockquote>
            <figcaption className="mt-7 flex items-center gap-4 border-t border-slate-200 pt-5">
              {about.principal_photo_url ? (
                <img src={about.principal_photo_url} alt="" className="h-14 w-14 rounded-full object-cover" />
              ) : (
                <span
                  className="flex h-14 w-14 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: green }}
                >
                  <GraduationCap className="h-6 w-6" />
                </span>
              )}
              <span>
                <span className="block font-semibold text-slate-900">
                  {about.principal_name || 'School Leadership'}
                </span>
                <span className="text-sm text-slate-500">Welcome message</span>
              </span>
            </figcaption>
          </figure>
        </section>

        {/* Vision & mission */}
        <section id="vision-mission" className="scroll-mt-24 py-16 text-white sm:py-20" style={{ backgroundColor: green }}>
          <div className={`${WRAP} grid gap-12 md:grid-cols-2 md:gap-16`}>
            {[
              ['Our vision', about.vision_statement],
              ['Our mission', about.mission_statement],
            ].map(([title, text]) => (
              <div key={title as string}>
                <h2 className="font-serif text-2xl font-semibold">{title}</h2>
                <div className="mt-3 h-[3px] w-12" style={{ backgroundColor: gold }} />
                <p className="mt-5 font-serif text-lg leading-8 text-white/90">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Achievements */}
        <section id="achievements" className={`${WRAP} scroll-mt-24 py-16 sm:py-24`}>
          <SectionHead title="School achievements" gold={gold} />
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {achievements.map((a) => (
              <article key={a.id} className="flex flex-col overflow-hidden rounded border border-slate-200 bg-white">
                {a.image_url && (
                  <img src={a.image_url} alt={a.title} className="aspect-[4/3] w-full object-cover" />
                )}
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between text-sm font-semibold" style={{ color: green }}>
                    <span>{a.category || 'Achievement'}</span>
                    {a.year && <span className="tabular-nums">{a.year}</span>}
                  </div>
                  <h3 className="mt-3 font-serif text-xl font-semibold text-slate-900">{a.title}</h3>
                  <p className="mt-2 leading-relaxed">{a.description}</p>
                </div>
                <div className="h-1" style={{ backgroundColor: gold }} />
              </article>
            ))}
          </div>
        </section>

        {/* News & events */}
        <section id="news-events" className="scroll-mt-24 border-t border-slate-200 bg-stone-50 py-16 sm:py-24">
          <div className={WRAP}>
            <SectionHead title="News and events" gold={gold} />
            <div className="mt-10 divide-y divide-slate-200 border-y border-slate-200">
              {announcements.map((p) => (
                <article key={p.id} className="grid gap-3 py-7 sm:grid-cols-[200px_1fr] sm:gap-8">
                  <div className="flex items-center gap-3 text-sm sm:block">
                    <span
                      className="inline-block rounded px-2.5 py-1 text-xs font-semibold text-white"
                      style={{ backgroundColor: p.type === 'event' ? gold : green, color: p.type === 'event' ? '#1f2937' : '#fff' }}
                    >
                      {p.type === 'event' ? 'Event' : 'News'}
                    </span>
                    <span className="text-slate-500 sm:mt-2 sm:block">
                      {formatDate(p.event_date || p.created_at)}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-slate-900">{p.title}</h3>
                    <p className="mt-2 max-w-2xl leading-relaxed">{p.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials */}
        {testimonials.length > 0 && (
          <section className="py-16 sm:py-24">
            <div className={WRAP}>
              <SectionHead title="What our community says" gold={gold} />
              <div className="mt-12 grid gap-10 md:grid-cols-2">
                {testimonials.map((t) => (
                  <figure key={t.id} className="border-l-4 pl-6" style={{ borderColor: gold }}>
                    <blockquote className="font-serif text-xl leading-8 text-slate-900">
                      “{t.quote}”
                    </blockquote>
                    <figcaption className="mt-4 flex items-center gap-3 text-sm">
                      {t.avatar_url && (
                        <img src={t.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                      )}
                      <span>
                        <span className="font-semibold text-slate-900">{t.author_name}</span>
                        {t.author_role && <span className="text-slate-500">, {t.author_role}</span>}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="text-white" style={{ backgroundColor: green }}>
        <div className="h-1" style={{ backgroundColor: gold }} />
        <div className={`${WRAP} grid gap-10 py-14 md:grid-cols-3`}>
          <div>
            <p className="font-serif text-2xl font-semibold">{brand.school_name}</p>
            <p className="mt-3 font-serif italic text-white/80">{brand.motto}</p>
          </div>
          <div>
            <p className="font-semibold">Visit us</p>
            <p className="mt-3 flex items-start gap-2 text-sm text-white/85">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: gold }} /> {brand.address}
            </p>
          </div>
          <nav className="flex flex-col gap-2.5 text-sm" aria-label="Footer">
            <p className="font-semibold">Quick links</p>
            {[...NAV, ['/login', 'Portal login'] as [string, string]].map(([href, label]) => (
              <a key={href} href={href} className={`text-white/85 hover:text-white hover:underline ${FOCUS}`}>
                {label}
              </a>
            ))}
          </nav>
        </div>
        <div className="border-t border-white/15">
          <p className={`${WRAP} py-5 text-xs text-white/70`}>
            © {year} {brand.school_name}. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
