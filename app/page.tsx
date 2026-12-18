'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Award,
  BookOpen,
  Calendar,
  GraduationCap,
  LogIn,
  MapPin,
  Quote,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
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
  school_name: 'HAMZAH MODEL COLLEGE',
  motto: 'Success Here and Hereafter.',
  address: 'Model College Campus, Nigeria',
  primary_color: '#15803d', // Emerald/Green-700
  secondary_color: '#16a34a', // Green-600
};

const FALLBACK_SLIDES: HeroSlide[] = [
  {
    id: 'slide-1',
    title: 'Nurturing Excellence in Character & Scholarship',
    subtitle:
      'At Hamzah Model College, we prepare students for academic distinction and purposeful living.',
    image_url:
      'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1600&q=80',
    cta_label: 'Explore Portal',
    cta_link: '/login',
    display_order: 1,
  },
  {
    id: 'slide-2',
    title: 'Modern Learning, Strong Moral Foundations',
    subtitle:
      'Guided by our motto — Success Here and Hereafter — every learner is supported to thrive.',
    image_url:
      'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1600&q=80',
    cta_label: 'View Achievements',
    cta_link: '#achievements',
    display_order: 2,
  },
];

const FALLBACK_ABOUT: AboutContent = {
  history_title: 'Our History',
  history_body:
    'Hamzah Model College was established with a clear commitment to disciplined scholarship, modern teaching methods, and upright character development across every stage of secondary education.',
  history_image_url: null,
  vision_statement:
    'To be a leading model institution raising confident, ethical, and academically outstanding leaders for a changing world.',
  mission_statement:
    'To deliver quality instruction in a safe, green, and inspiring environment that unites academic rigor with moral and spiritual values.',
  principal_name: 'School Leadership',
  principal_welcome_note:
    'Welcome to Hamzah Model College. We partner closely with parents and dedicated educators so every student achieves meaningful growth in knowledge, responsibility, and service.',
  principal_photo_url: null,
};

const FALLBACK_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach-1',
    title: 'Consistent External Exam Distinctions',
    category: 'Academic',
    year: 2026,
    description:
      'Strong student performance across core sciences, mathematics, humanities, and digital studies.',
    image_url: null,
  },
  {
    id: 'ach-2',
    title: 'Inter-School Debate & Quiz Honors',
    category: 'Competitions',
    year: 2026,
    description:
      'Students regularly represent the college with poise, analytical thinking, and teamwork.',
    image_url: null,
  },
  {
    id: 'ach-3',
    title: 'Digital & CBT Assessment Readiness',
    category: 'Innovation',
    year: 2026,
    description:
      'Structured continuous assessment, digital report tracking, and computer-based practice.',
    image_url: null,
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
    author_name: 'Aisha Mohammed',
    author_role: 'Alumna',
    quote:
      'Teachers took time to explain difficult concepts clearly and encouraged us to aim high both in class and in character.',
    avatar_url: null,
  },
];

const FALLBACK_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Academic Session & Portal Updates',
    body: 'Students, parents, and staff can use the portal login to access academic records, assessments, and school updates.',
    type: 'news',
    event_date: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'ann-2',
    title: 'Open House & Orientation Briefing',
    body: 'Prospective and returning families are invited to review term schedules, academic expectations, and campus guidelines.',
    type: 'event',
    event_date: null,
    created_at: new Date().toISOString(),
  },
];

export default function HomePage() {
  const [brand, setBrand] = useState(DEFAULT_BRAND);
  const [slides, setSlides] = useState<HeroSlide[]>(FALLBACK_SLIDES);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [about, setAbout] = useState<AboutContent>(FALLBACK_ABOUT);
  const [achievements, setAchievements] = useState<Achievement[]>(FALLBACK_ACHIEVEMENTS);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(FALLBACK_TESTIMONIALS);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(FALLBACK_ANNOUNCEMENTS);

  useEffect(() => {
    async function loadHomepageData() {
      try {
        const [
          settingsRes,
          slidesRes,
          aboutRes,
          achievementsRes,
          testimonialsRes,
          announcementsRes,
        ] = await Promise.all([
          supabase.from('school_settings').select('*').limit(1).maybeSingle(),
          supabase
            .from('cms_hero_slides')
            .select('*')
            .eq('is_active', true)
            .order('display_order', { ascending: true }),
          supabase.from('cms_about_content').select('*').limit(1).maybeSingle(),
          supabase
            .from('cms_achievements')
            .select('*')
            .eq('is_featured', true)
            .order('display_order', { ascending: true })
            .limit(6),
          supabase
            .from('cms_testimonials')
            .select('*')
            .eq('is_published', true)
            .order('display_order', { ascending: true })
            .limit(6),
          supabase
            .from('announcements')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(6),
        ]);

        if (settingsRes.data) {
          setBrand({
            school_name: settingsRes.data.school_name || DEFAULT_BRAND.school_name,
            motto: settingsRes.data.motto || DEFAULT_BRAND.motto,
            address: settingsRes.data.address || DEFAULT_BRAND.address,
            primary_color: settingsRes.data.primary_color || DEFAULT_BRAND.primary_color,
            secondary_color: settingsRes.data.secondary_color || DEFAULT_BRAND.secondary_color,
          });
        }

        if (slidesRes.data && slidesRes.data.length > 0) {
          setSlides(slidesRes.data);
        }

        if (aboutRes.data) {
          setAbout({
            ...FALLBACK_ABOUT,
            ...aboutRes.data,
          });
        }

        if (achievementsRes.data && achievementsRes.data.length > 0) {
          setAchievements(achievementsRes.data);
        }

        if (testimonialsRes.data && testimonialsRes.data.length > 0) {
          setTestimonials(testimonialsRes.data);
        }

        if (announcementsRes.data && announcementsRes.data.length > 0) {
          setAnnouncements(announcementsRes.data);
        }
      } catch {
        // Keep graceful fallbacks if RLS or empty tables return no rows yet
      }
    }

    loadHomepageData();
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const activeSlide = slides[currentSlide] || FALLBACK_SLIDES[0];

  const handlePrevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-green-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ backgroundColor: brand.primary_color }}
            >
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="truncate">
              <div
                className="font-extrabold tracking-tight text-base sm:text-lg leading-tight truncate"
                style={{ color: brand.primary_color }}
              >
                {brand.school_name}
              </div>
              <div className="text-xs text-green-700 font-medium italic truncate">
                {brand.motto}
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-700">
            <a href="#about" className="hover:text-green-700 transition-colors">
              About Us
            </a>
            <a href="#vision-mission" className="hover:text-green-700 transition-colors">
              Vision &amp; Mission
            </a>
            <a href="#achievements" className="hover:text-green-700 transition-colors">
              Achievements
            </a>
            <a href="#news-events" className="hover:text-green-700 transition-colors">
              News &amp; Events
            </a>
          </nav>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold text-white shadow-sm hover:opacity-95 transition-opacity shrink-0"
            style={{ backgroundColor: brand.primary_color }}
          >
            <LogIn className="w-4 h-4" />
            <span>Portal Login</span>
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Slider */}
        <section className="relative h-[460px] sm:h-[540px] w-full overflow-hidden bg-green-950">
          <img
            src={activeSlide.image_url}
            alt={activeSlide.title}
            className="absolute inset-0 w-full h-full object-cover opacity-65 transition-all duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-green-950/90 via-green-900/70 to-transparent" />

          <div className="relative z-10 max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
            <div className="max-w-2xl space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-green-100 text-xs sm:text-sm font-medium">
                <Sparkles className="w-4 h-4 text-green-300" />
                <span>{brand.motto}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold text-white leading-tight">
                {activeSlide.title}
              </h1>

              {activeSlide.subtitle && (
                <p className="text-base sm:text-lg text-green-50/90 leading-relaxed">
                  {activeSlide.subtitle}
                </p>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  href={activeSlide.cta_link || '/login'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white text-green-900 font-bold text-sm hover:bg-green-50 transition-colors shadow"
                >
                  <span>{activeSlide.cta_label || 'Enter School Portal'}</span>
                </Link>
                <a
                  href="#about"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/40 text-white font-semibold text-sm hover:bg-white/10 transition-colors"
                >
                  <span>Learn More</span>
                </a>
              </div>
            </div>
          </div>

          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrevSlide}
                aria-label="Previous slide"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-white/20 hover:bg-white/35 text-white transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleNextSlide}
                aria-label="Next slide"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-white/20 hover:bg-white/35 text-white transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setCurrentSlide(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-2.5 rounded-full transition-all ${
                      idx === currentSlide ? 'w-7 bg-white' : 'w-2.5 bg-white/50'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </section>

        {/* School History & Welcome Note */}
        <section id="about" className="py-16 sm:py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-green-700 bg-green-50 border border-green-200 px-3 py-1 rounded-full">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{about.history_title || 'Our History'}</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-bold text-slate-900">
                Building Excellence at {brand.school_name}
              </h2>
              <p className="text-slate-600 leading-relaxed text-base sm:text-lg">
                {about.history_body}
              </p>
            </div>

            <div className="lg:col-span-5 bg-green-50/80 border border-green-200 rounded-2xl p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-3">
                {about.principal_photo_url ? (
                  <img
                    src={about.principal_photo_url}
                    alt={about.principal_name || 'School Head'}
                    className="w-14 h-14 rounded-full object-cover border-2 border-green-600"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-green-700 text-white flex items-center justify-center font-bold text-lg">
                    HM
                  </div>
                )}
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-green-700">
                    Welcome Note
                  </div>
                  <div className="font-bold text-slate-900 text-base">
                    {about.principal_name || 'School Leadership'}
                  </div>
                </div>
              </div>
              <p className="text-slate-700 text-sm sm:text-base leading-relaxed italic">
                &ldquo;{about.principal_welcome_note}&rdquo;
              </p>
            </div>
          </div>
        </section>

        {/* Vision & Mission */}
        <section id="vision-mission" className="py-14 bg-green-50/50 border-y border-green-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white rounded-2xl p-7 border border-green-100 shadow-sm space-y-3">
              <div className="w-11 h-11 rounded-xl bg-green-100 text-green-800 flex items-center justify-center">
                <Target className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Our Vision</h3>
              <p className="text-slate-600 leading-relaxed">{about.vision_statement}</p>
            </div>

            <div className="bg-white rounded-2xl p-7 border border-green-100 shadow-sm space-y-3">
              <div className="w-11 h-11 rounded-xl bg-green-100 text-green-800 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Our Mission</h3>
              <p className="text-slate-600 leading-relaxed">{about.mission_statement}</p>
            </div>
          </div>
        </section>

        {/* Achievements */}
        <section id="achievements" className="py-16 sm:py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-green-700">
                <Award className="w-4 h-4" />
                <span>Milestones &amp; Recognition</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-bold text-slate-900">
                School Achievements
              </h2>
              <p className="text-slate-600">
                Celebrating academic growth, student talent, and institutional milestones.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {achievements.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 hover:border-green-400 transition-colors flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="w-full h-44 object-cover rounded-xl mb-3"
                      />
                    )}
                    <div className="flex items-center justify-between text-xs font-semibold text-green-700">
                      <span className="uppercase tracking-wider">
                        {item.category || 'Achievement'}
                      </span>
                      {item.year && <span>{item.year}</span>}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Latest News & Upcoming Events + Testimonials */}
        <section id="news-events" className="py-16 sm:py-20 bg-green-50/40 border-t border-green-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* News & Events */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-2 text-green-800 font-bold text-xs uppercase tracking-wider">
                <Calendar className="w-4 h-4" />
                <span>Latest News &amp; Upcoming Events</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Announcements &amp; Calendar Highlights
              </h2>

              <div className="space-y-4">
                {announcements.map((post) => (
                  <div
                    key={post.id}
                    className="bg-white rounded-xl p-5 border border-green-100 shadow-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold uppercase px-2.5 py-0.5 rounded-full ${
                          post.type === 'event'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-green-100 text-green-800'
                        }`}
                      >
                        {post.type === 'event' ? 'Event' : 'News'}
                      </span>
                      <span className="text-xs text-slate-400">
                        {post.event_date
                          ? new Date(post.event_date).toLocaleDateString()
                          : new Date(post.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-base">{post.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{post.body}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Testimonials */}
            <div className="lg:col-span-5 space-y-6">
              <div className="flex items-center gap-2 text-green-800 font-bold text-xs uppercase tracking-wider">
                <Quote className="w-4 h-4" />
                <span>Community Voices</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Testimonials</h2>

              <div className="space-y-4">
                {testimonials.map((t) => (
                  <div
                    key={t.id}
                    className="bg-white rounded-xl p-5 border border-green-100 shadow-xs space-y-3"
                  >
                    <p className="text-sm text-slate-700 leading-relaxed italic">
                      &ldquo;{t.quote}&rdquo;
                    </p>
                    <div className="text-sm font-bold text-slate-900">
                      {t.author_name}
                      {t.author_role && (
                        <span className="block text-xs font-medium text-green-700">
                          {t.author_role}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className="text-white py-10"
        style={{ backgroundColor: brand.primary_color }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="font-extrabold text-lg tracking-wide">{brand.school_name}</div>
            <div className="text-sm text-green-100">{brand.motto}</div>
            <div className="inline-flex items-center gap-1.5 text-xs text-green-100/90 pt-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>{brand.address}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm font-semibold">
            <a href="#about" className="hover:underline">
              About
            </a>
            <a href="#achievements" className="hover:underline">
              Achievements
            </a>
            <Link href="/login" className="px-4 py-2 rounded-lg bg-white text-green-900 font-bold">
              Portal Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
