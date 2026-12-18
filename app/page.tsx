
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  GraduationCap,
  LogIn,
  MapPin,
  Quote,
  ShieldCheck,
  Sparkles,
  Target,
  Menu,
  X,
  Users,
  Trophy,
  Clock,
  Mail,
  Phone,
  Star,
  School,
} from 'lucide-react';

import { supabase } from '@/lib/supabase';

// ==========================================
// TYPES
// ==========================================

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

// ==========================================
// DEFAULT BRANDING
// ==========================================

const DEFAULT_BRAND = {
  school_name: 'HAMZAH MODEL COLLEGE',
  motto: 'Success Here and Hereafter.',
  address: 'Model College Campus, Nigeria',
  primary_color: '#064E3B',
  secondary_color: '#15803D',
};

const FALLBACK_SLIDES: HeroSlide[] = [
  {
    id: 'slide-1',
    title: 'Building Excellence. Inspiring Greatness.',
    subtitle:
      'At Hamzah Model College, we nurture academic excellence, strong character and confident future leaders.',
    image_url:
      'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=2000&q=85',
    cta_label: 'Explore Our School',
    cta_link: '#about',
    display_order: 1,
  },
  {
    id: 'slide-2',
    title: 'Where Knowledge Meets Good Character.',
    subtitle:
      'We provide an inspiring learning environment that prepares students for success in school and beyond.',
    image_url:
      'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=2000&q=85',
    cta_label: 'Discover Our Achievements',
    cta_link: '#achievements',
    display_order: 2,
  },
  {
    id: 'slide-3',
    title: 'Preparing Leaders for Tomorrow.',
    subtitle:
      'Through discipline, innovation and dedicated teaching, every learner is encouraged to reach their potential.',
    image_url:
      'https://images.unsplash.com/photo-1427504494785-3a9ca7044f45?auto=format&fit=crop&w=2000&q=85',
    cta_label: 'Meet Our Community',
    cta_link: '#testimonials',
    display_order: 3,
  },
];

const FALLBACK_ABOUT: AboutContent = {
  history_title: 'Our Story',
  history_body:
    'Hamzah Model College was established with a clear commitment to disciplined scholarship, modern teaching methods and upright character development. Our institution provides a supportive environment where learners are encouraged to discover their abilities, develop confidence and prepare for responsible leadership.',
  history_image_url:
    'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80',
  vision_statement:
    'To be a leading model institution raising confident, ethical and academically outstanding leaders for a changing world.',
  mission_statement:
    'To deliver quality instruction in a safe, inspiring environment that unites academic excellence with moral values and responsible citizenship.',
  principal_name: 'School Leadership',
  principal_welcome_note:
    'Welcome to Hamzah Model College. We partner closely with parents and dedicated educators to ensure every student achieves meaningful growth in knowledge, responsibility and service. We look forward to welcoming you into our school community.',
  principal_photo_url: null,
};

const FALLBACK_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach-1',
    title: 'Academic Excellence',
    category: 'Academics',
    year: 2026,
    description:
      'Encouraging outstanding performance across mathematics, sciences, humanities and other academic disciplines.',
    image_url:
      'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'ach-2',
    title: 'Debate and Quiz Competitions',
    category: 'Competitions',
    year: 2026,
    description:
      'Developing confident speakers, critical thinkers and collaborative students through academic competitions.',
    image_url:
      'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'ach-3',
    title: 'Digital Learning Innovation',
    category: 'Innovation',
    year: 2026,
    description:
      'Promoting digital literacy, technology-assisted learning and computer-based assessment readiness.',
    image_url:
      'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=80',
  },
];

const FALLBACK_TESTIMONIALS: Testimonial[] = [
  {
    id: 'test-1',
    author_name: 'Alhaji & Mrs. Suleiman',
    author_role: 'Parents',
    quote:
      'The blend of academic seriousness, discipline and care at Hamzah Model College has given our children confidence and focus.',
    avatar_url: null,
  },
  {
    id: 'test-2',
    author_name: 'Aisha Mohammed',
    author_role: 'Alumna',
    quote:
      'The teachers took time to explain difficult concepts clearly and encouraged us to aim high both in academics and character.',
    avatar_url: null,
  },
];

const FALLBACK_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Academic Session and Portal Updates',
    body:
      'Students, parents and staff can use the school portal to access academic records, assessments and important school updates.',
    type: 'news',
    event_date: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'ann-2',
    title: 'Open House and Orientation',
    body:
      'Families are invited to learn more about our academic expectations, school programmes and campus guidelines.',
    type: 'event',
    event_date: null,
    created_at: new Date().toISOString(),
  },
];

// ==========================================
// REUSABLE SECTION HEADING
// ==========================================

function SectionHeading({
  eyebrow,
  title,
  description,
  light = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  light?: boolean;
}) {
  return (
    <div className="max-w-2xl space-y-4">
      <div
        className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] ${
          light ? 'text-amber-300' : 'text-green-800'
        }`}
      >
        <span className="w-8 h-px bg-current" />
        {eyebrow}
      </div>

      <h2
        className={`text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight ${
          light ? 'text-white' : 'text-slate-900'
        }`}
      >
        {title}
      </h2>

      {description && (
        <p
          className={`text-base sm:text-lg leading-relaxed ${
            light ? 'text-green-100/80' : 'text-slate-600'
          }`}
        >
          {description}
        </p>
      )}
    </div>
  );
}

// ==========================================
// MAIN HOMEPAGE
// ==========================================

export default function HomePage() {
  const [brand, setBrand] = useState(DEFAULT_BRAND);
  const [slides, setSlides] = useState(FALLBACK_SLIDES);
  const [currentSlide, setCurrentSlide] = useState(0);

  const [about, setAbout] = useState(FALLBACK_ABOUT);
  const [achievements, setAchievements] = useState(FALLBACK_ACHIEVEMENTS);
  const [testimonials, setTestimonials] = useState(FALLBACK_TESTIMONIALS);
  const [announcements, setAnnouncements] = useState(FALLBACK_ANNOUNCEMENTS);

  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [slidePaused, setSlidePaused] = useState(false);

  // ========================================
  // LOAD SUPABASE CONTENT
  // ========================================

  useEffect(() => {
    let mounted = true;

    async function loadHomepageData() {
      try {
        const results = await Promise.all([
          supabase
            .from('school_settings')
            .select('*')
            .limit(1)
            .maybeSingle(),

          supabase
            .from('cms_hero_slides')
            .select('*')
            .eq('is_active', true)
            .order('display_order', { ascending: true }),

          supabase
            .from('cms_about_content')
            .select('*')
            .limit(1)
            .maybeSingle(),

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

        if (!mounted) return;

        const [
          settingsRes,
          slidesRes,
          aboutRes,
          achievementsRes,
          testimonialsRes,
          announcementsRes,
        ] = results;

        if (settingsRes.error) {
          console.error('School settings:', settingsRes.error.message);
        }

        if (slidesRes.error) {
          console.error('Hero slides:', slidesRes.error.message);
        }

        if (aboutRes.error) {
          console.error('About content:', aboutRes.error.message);
        }

        if (achievementsRes.error) {
          console.error('Achievements:', achievementsRes.error.message);
        }

        if (testimonialsRes.error) {
          console.error('Testimonials:', testimonialsRes.error.message);
        }

        if (announcementsRes.error) {
          console.error('Announcements:', announcementsRes.error.message);
        }

        if (settingsRes.data) {
          setBrand({
            school_name:
              settingsRes.data.school_name || DEFAULT_BRAND.school_name,
            motto: settingsRes.data.motto || DEFAULT_BRAND.motto,
            address: settingsRes.data.address || DEFAULT_BRAND.address,
            primary_color:
              settingsRes.data.primary_color || DEFAULT_BRAND.primary_color,
            secondary_color:
              settingsRes.data.secondary_color || DEFAULT_BRAND.secondary_color,
          });
        }

        if (slidesRes.data?.length) {
          setSlides(slidesRes.data as HeroSlide[]);
          setCurrentSlide(0);
        }

        if (aboutRes.data) {
          setAbout({
            ...FALLBACK_ABOUT,
            ...aboutRes.data,
          });
        }

        if (achievementsRes.data?.length) {
          setAchievements(achievementsRes.data as Achievement[]);
        }

        if (testimonialsRes.data?.length) {
          setTestimonials(testimonialsRes.data as Testimonial[]);
        }

        if (announcementsRes.data?.length) {
          setAnnouncements(
            announcementsRes.data.map((item) => ({
              ...item,
              type: item.type === 'event' ? 'event' : 'news',
            })) as AnnouncementItem[]
          );
        }
      } catch (error) {
        console.error('Homepage loading error:', error);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadHomepageData();

    return () => {
      mounted = false;
    };
  }, []);

  // ========================================
  // SLIDER
  // ========================================

  useEffect(() => {
    if (slides.length <= 1 || slidePaused) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);

    return () => clearInterval(timer);
  }, [slides.length, slidePaused]);

  const activeSlide = slides[currentSlide] || FALLBACK_SLIDES[0];

  const handlePrevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const closeMenu = () => setMenuOpen(false);

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="min-h-screen bg-[#FCFBF7] text-slate-900 flex flex-col overflow-x-hidden">

      {/* ================================== */}
      {/* TOP ANNOUNCEMENT BAR */}
      {/* ================================== */}

      <div className="bg-[#064E3B] text-white py-2 px-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center text-[10px] sm:text-xs tracking-wide gap-3">
          <div className="flex items-center gap-2">
            <Sparkles size={13} className="text-amber-300" />
            <span className="font-medium">
              Excellence in Learning. Character for Life.
            </span>
          </div>

          <span className="hidden sm:block text-green-100">
            {brand.motto}
          </span>
        </div>
      </div>

      {/* ================================== */}
      {/* NAVIGATION */}
      {/* ================================== */}

      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-[#E8E5D9] shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[76px] flex items-center justify-between gap-4">

          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-lg shrink-0"
              style={{ backgroundColor: brand.primary_color }}
            >
              <GraduationCap size={28} />
            </div>

            <div className="min-w-0">
              <div
                className="font-extrabold tracking-tight text-sm sm:text-lg leading-tight truncate"
                style={{ color: brand.primary_color }}
              >
                {brand.school_name}
              </div>

              <div className="text-[10px] sm:text-xs text-amber-700 font-semibold tracking-wide italic truncate">
                {brand.motto}
              </div>
            </div>
          </Link>

          {/* Desktop navigation */}

          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-semibold text-slate-700">
            <a href="#about" className="hover:text-green-800 transition">
              About Us
            </a>

            <a href="#vision-mission" className="hover:text-green-800 transition">
              Our Philosophy
            </a>

            <a href="#achievements" className="hover:text-green-800 transition">
              Achievements
            </a>

            <a
