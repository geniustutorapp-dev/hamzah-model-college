'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { GraduationCap, LogIn, MapPin, Menu, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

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
    description:
      'Strong performance across sciences, mathematics, humanities and digital studies.',
  },
  {
    id: 'ach-2',
    title: 'Debate and quiz honours',
    category: 'Competitions',
    year: 2026,
    image_url: null,
    description:
      'Students represent the college with poise, clear thinking and teamwork.',
  },
  {
    id: 'ach-3',
    title: 'CBT readiness',
    category: 'Innovation',
    year: 2026,
    image_url: null,
    description:
      'Continuous assessment, digital report tracking and computer-based practice.',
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

const NAV = [
  ['#about', 'About'],
  ['#vision-mission', 'Vision and mission'],
  ['#achievements', 'Achievements'],
  ['#news-events', 'News and events'],
];

const WRAP = 'mx-auto max-w-6xl px-5 sm:px-8';
const H2 = 'font-serif text-3xl sm:text-4xl text-slate-900';

const formatDate = (value: string) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

export default function HomePage() {
  const [brand, setBrand] = useState(DEFAULT_BRAND);
  const [slides, setSlides] = useState(FALLBACK_SLIDES);
  const [current, setCurrent] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [about, setAbout] = useState(FALLBACK_ABOUT);
  const [achievements, setAchievements] = useState(FALLBACK_ACHIEVEMENTS);
  const [testimonials, setTestimonials] = useState(FALLBACK_TESTIMONIALS);
  const [announcements, setAnnouncements] = useState(FALLBACK_ANNOUNCEMENTS);
  const [year, setYear] = useState(2026);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const [settings, hero, aboutRes, wins, quotes, news] = await Promise.all([
          supabase.from('school_settings').select('*').limit(1).maybeSingle(),
          supabase
            .from('cms_hero_slides')
            .select('*')
            .eq('is_active', true)
            .order('display_order'),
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
          supabase
            .from('announcements')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(6),
        ]);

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
        if (hero.data?.length) setSlides(hero.data);
        if (aboutRes.data) setAbout({ ...FALLBACK_ABOUT, ...aboutRes.data });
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

  return (
    <div className="min-h-screen scroll-smooth bg-white text-slate-700">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className={`${WRAP} flex items-center justify-between gap-3 py-3`}>
          <Link href="/" className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: green }}
            >
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="font-serif text-base font-bold leading-tight text-slate-900 sm:text-lg">
              {brand.school_name}
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium lg:flex">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="hover:underline underline-offset-8">
                {label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/login"
              className="hidden items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold text-white sm:inline-flex"
              style={{ backgroundColor: green }}
            >
              <LogIn className="h-4 w-4" /> Portal login
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Menu"
              aria-expanded={menuOpen}
              className="p-2 lg:hidden"
            >
              {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className={`${WRAP} flex flex-col border-t border-slate-100 py-2 lg:hidden`}>
            {[...NAV, ['/login', 'Portal login']].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
                className="py-3 font-medium"
              >
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main>
        <section
          className="relative flex min-h-[500px] items-end overflow-hidden sm:min-h-[580px]"
          style={{ backgroundColor: green }}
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
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />

          <div className={`${WRAP} relative w-full pb-10 pt-24 text-white`}>
            <div className="mb-4 h-1 w-14" style={{ backgroundColor: brand.secondary_color }} />
            <h1 className="max-w-3xl font-serif text-4xl leading-tight sm:text-6xl">
              {slide.title}
            </h1>
            {slide.subtitle && (
              <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
                {slide.subtitle}
              </p>
            )}
            <Link
              href={slide.cta_link || '/login'}
              className="mt-6 inline-block rounded-md bg-white px-6 py-3 text-sm font-semibold text-slate-900"
            >
              {slide.cta_label || 'Open the school portal'}
            </Link>

            {slides.length > 1 && (
              <div className="mt-8 flex gap-2">
                {slides.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setCurrent(i)}
                    aria-label={`Show slide ${i + 1}`}
                    className="py-2"
                  >
                    <span
                      className={`block h-1 w-10 ${
                        i === current ? 'bg-white' : 'bg-white/35'
                      }`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <p
          className="px-5 py-5 text-center font-serif text-xl italic text-white"
          style={{ backgroundColor: green }}
        >
          {brand.motto}
        </p>

        <section
          id="about"
          className={`${WRAP} grid scroll-mt-20 gap-12 py-16 sm:py-24 lg:grid-cols-2`}
        >
          <div>
            <h2 className={H2}>{about.history_title || 'Our history'}</h2>
            <p className="mt-5 text-lg leading-relaxed">{about.history_body}</p>
            {about.history_image_url && (
              <img
                src={about.history_image_url}
                alt={about.history_title || 'School history'}
                className="mt-8 w-full rounded-lg object-cover"
              />
            )}
          </div>
          <figure
            className="self-start border-l-4 pl-6"
            style={{ borderColor: brand.secondary_color }}
          >
            <blockquote className="font-serif text-xl leading-relaxed text-slate-900">
              “{about.principal_welcome_note}”
            </blockquote>
            <figcaption className="mt-6 flex items-center gap-4">
              {about.principal_photo_url && (
                <img
                  src={about.principal_photo_url}
                  alt=""
                  className="h-14 w-14 rounded-full object-cover"
                />
              )}
              <span>
                <span className="block font-semibold text-slate-900">
                  {about.principal_name || 'School Leadership'}
                </span>
                <span className="text-sm">Welcome message</span>
              </span>
            </figcaption>
          </figure>
        </section>

        <section id="vision-mission" className="scroll-mt-20 bg-stone-100 py-16">
          <div className={`${WRAP} grid gap-10 md:grid-cols-2`}>
            {[
              ['Our vision', about.vision_statement],
              ['Our mission', about.mission_statement],
            ].map(([title, text]) => (
              <div key={title as string} className="border-t-2 pt-5" style={{ borderColor: green }}>
                <h2 className="font-serif text-2xl text-slate-900">{title}</h2>
                <p className="mt-3 text-lg leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="achievements" className={`${WRAP} scroll-mt-20 py-16 sm:py-24`}>
          <h2 className={H2}>School achievements</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {achievements.map((a) => (
              <article key={a.id}>
                {a.image_url && (
                  <img
                    src={a.image_url}
                    alt={a.title}
                    className="mb-4 aspect-[4/3] w-full rounded-lg object-cover"
                  />
                )}
                <div
                  className="flex justify-between border-b border-slate-200 pb-2 text-sm font-medium"
                  style={{ color: green }}
                >
                  <span>{a.category || 'Achievement'}</span>
                  <span>{a.year}</span>
                </div>
                <h3 className="mt-4 font-serif text-xl text-slate-900">{a.title}</h3>
                <p className="mt-2 leading-relaxed">{a.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="news-events" className="scroll-mt-20 border-t border-slate-200 py-16 sm:py-24">
          <div className={WRAP}>
            <h2 className={H2}>News and events</h2>
            <div className="mt-8 divide-y divide-slate-200">
              {announcements.map((p) => (
                <article key={p.id} className="grid gap-2 py-6 sm:grid-cols-[180px_1fr]">
                  <div className="text-sm">
                    <span className="font-semibold" style={{ color: green }}>
                      {p.type === 'event' ? 'Event' : 'News'}
                    </span>
                    <span className="ml-3 sm:ml-0 sm:block">
                      {formatDate(p.event_date || p.created_at)}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">{p.title}</h3>
                    <p className="mt-1 max-w-2xl leading-relaxed">{p.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {testimonials.length > 0 && (
          <section className="bg-stone-100 py-16">
            <div className={WRAP}>
              <h2 className={H2}>What our community says</h2>
              <div className="mt-8 grid gap-8 md:grid-cols-2">
                {testimonials.map((t) => (
                  <figure key={t.id}>
                    <blockquote className="font-serif text-lg leading-relaxed text-slate-900">
                      “{t.quote}”
                    </blockquote>
                    <figcaption className="mt-3 text-sm font-semibold">
                      {t.author_name}
                      {t.author_role ? `, ${t.author_role}` : ''}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="py-12 text-white" style={{ backgroundColor: green }}>
        <div className={`${WRAP} grid gap-8 md:grid-cols-3`}>
          <div>
            <p className="font-serif text-xl">{brand.school_name}</p>
            <p className="mt-2 text-sm text-white/80">{brand.motto}</p>
          </div>
          <p className="flex items-start gap-2 text-sm">
            <MapPin className="h-4 w-4 shrink-0" /> {brand.address}
          </p>
          <nav className="flex flex-col gap-2 text-sm md:items-end">
            {[...NAV, ['/login', 'Portal login']].map(([href, label]) => (
              <a key={href} href={href} className="hover:underline">
                {label}
              </a>
            ))}
          </nav>
        </div>
        <p className={`${WRAP} mt-10 text-xs text-white/70`}>
          © {year} {brand.school_name}
        </p>
      </footer>
    </div>
  );
}
