import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  EyeOff,
  FileCheck2,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Language } from '../types';

export interface AuthLaunchOptions {
  mode: 'signup' | 'signin';
  displayName?: string;
  language: Language;
}

interface SignedOutLandingProps {
  onSignIn: (options?: AuthLaunchOptions) => void;
  isSigningIn: boolean;
  notice: string | null;
}

const COPY = {
  en: {
    navHow: 'How it works',
    navChecks: 'What it checks',
    navPrivacy: 'Privacy',
    navSignIn: 'Sign in',
    heroTitle: 'Every family insurance renewal, in one calm planner.',
    heroBody:
      'Connect Gmail with read-only access to organize the last five years of policies, spot legal and hospital-bill gaps, compare quotes side by side, and sync reminders to Google Calendar.',
    heroMeta: 'Read-only Gmail · Google Calendar sync · English & हिन्दी',
    tabCreate: 'Create account',
    tabSignIn: 'Sign in',
    createHeading: 'Create your PolicyDesk account',
    createSub:
      'Sets up your private family database in seconds. You will confirm the exact Gmail address before any scan begins.',
    signInHeading: 'Welcome back',
    signInSub:
      'Sign in with Google to open your saved policies, renewal dates, and review queue.',
    nameLabel: 'Your name or household name (optional)',
    namePlaceholder: 'e.g. Sharma Family',
    langLabel: 'Preferred language',
    btnCreate: 'Create account with Google',
    btnSignIn: 'Continue with Google',
    btnWorking: 'Connecting to Google...',
    popupHint: 'Allow pop-ups if prompted by your browser.',
    switchToSignIn: 'Already have an account?',
    switchToCreate: 'New to PolicyDesk?',
    previewLabel: 'Inside your workspace',
    previewTabPlanner: 'Planner',
    previewTabCover: 'Missing cover',
    previewTabCompare: 'Compare',
    howTitle: 'How it works',
    checksTitle: 'Built around real insurance mistakes',
    bottomTitle: 'Ready to bring every renewal into one place?',
    bottomSub:
      'Create your private workspace with Google. Nothing is changed in your Gmail, and your old policy is never cancelled before a new one is issued.',
    bottomCta: 'Create your account',
    footerNote:
      'PolicyDesk does not sell insurance or rank insurers. Rule pack last reviewed 15 Dec 2026.',
  },
  hi: {
    navHow: 'कैसे काम करता है',
    navChecks: 'क्या जांचता है',
    navPrivacy: 'गोपनीयता',
    navSignIn: 'साइन इन',
    heroTitle: 'परिवार की हर बीमा पॉलिसी और नवीनीकरण, एक ही प्लानर में।',
    heroBody:
      'केवल-पठन Gmail एक्सेस से पिछले पांच साल की पॉलिसियाँ खोजें, कानूनी और अस्पताल-बिल कमियाँ देखें, कोटेशन की तुलना करें और Google कैलेंडर में रिमाइंडर जोड़ें।',
    heroMeta: 'केवल-पठन Gmail · Google कैलेंडर · English & हिन्दी',
    tabCreate: 'खाता बनाएं',
    tabSignIn: 'साइन इन',
    createHeading: 'अपना PolicyDesk खाता बनाएं',
    createSub:
      'सेकंडों में आपका निजी पारिवारिक डेटाबेस तैयार होगा। किसी भी स्कैन से पहले आप सटीक Gmail पता सत्यापित करेंगे।',
    signInHeading: 'फिर से स्वागत है',
    signInSub:
      'अपनी सहेजी गई पॉलिसियाँ, नवीनीकरण तिथियाँ और समीक्षा कतार खोलने के लिए Google से साइन इन करें।',
    nameLabel: 'आपका या परिवार का नाम (वैकल्पिक)',
    namePlaceholder: 'जैसे: शर्मा परिवार',
    langLabel: 'पसंदीदा भाषा',
    btnCreate: 'Google से खाता बनाएं',
    btnSignIn: 'Google से आगे बढ़ें',
    btnWorking: 'Google से जुड़ रहे हैं...',
    popupHint: 'यदि ब्राउज़र पूछे तो पॉप-अप की अनुमति दें।',
    switchToSignIn: 'पहले से खाता है?',
    switchToCreate: 'PolicyDesk पर नए हैं?',
    previewLabel: 'आपके कार्यक्षेत्र की झलक',
    previewTabPlanner: 'प्लानर',
    previewTabCover: 'छूटा हुआ कवर',
    previewTabCompare: 'तुलना',
    howTitle: 'यह कैसे काम करता है',
    checksTitle: 'असली बीमा गलतियों से बचाव के लिए बना',
    bottomTitle: 'क्या हर नवीनीकरण को एक जगह लाने के लिए तैयार हैं?',
    bottomSub:
      'Google के साथ अपना निजी कार्यक्षेत्र बनाएं। आपके Gmail में कुछ नहीं बदलता और नई पॉलिसी जारी होने से पहले पुरानी रद्द नहीं की जाती।',
    bottomCta: 'खाता बनाएं',
    footerNote:
      'PolicyDesk बीमा नहीं बेचता और न ही कंपनियों की रैंकिंग करता है। नियम पैक समीक्षा: 15 दिसंबर 2026।',
  },
} as const;

const GoogleGlyph = () => (
  <svg
    version="1.1"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 48 48"
    className="w-5 h-5 shrink-0"
    aria-hidden="true"
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
    <path fill="none" d="M0 0h48v48H0z" />
  </svg>
);

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  const [lang, setLang] = useState<Language>('en');
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [displayName, setDisplayName] = useState('');
  const [previewTab, setPreviewTab] = useState<'planner' | 'cover' | 'compare'>('planner');
  const authCardRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const c = COPY[lang];

  const handleLaunch = (targetMode: 'signup' | 'signin') => {
    onSignIn({
      mode: targetMode,
      displayName: targetMode === 'signup' ? displayName.trim() || undefined : undefined,
      language: lang,
    });
  };

  const focusAuthCard = (targetMode: 'signup' | 'signin') => {
    setMode(targetMode);
    authCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (targetMode === 'signup') {
      window.setTimeout(() => nameInputRef.current?.focus(), 350);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#101828] flex flex-col">
      {/* Clean top bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E4E7EC]">
        <div className="max-w-[1200px] h-full mx-auto px-5 md:px-8 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight font-display text-[#101828] whitespace-nowrap"
          >
            PolicyDesk
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-sm text-[#475467]"
            aria-label="Home sections"
          >
            <a href="#how" className="hover:text-[#101828] transition-colors whitespace-nowrap">
              {c.navHow}
            </a>
            <a href="#checks" className="hover:text-[#101828] transition-colors whitespace-nowrap">
              {c.navChecks}
            </a>
            <a href="#privacy" className="hover:text-[#101828] transition-colors whitespace-nowrap">
              {c.navPrivacy}
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="inline-flex rounded-lg border border-[#D0D5DD] bg-white overflow-hidden">
              {(['en', 'hi'] as Language[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setLang(option)}
                  className={`px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                    lang === option
                      ? 'bg-[#1B4D6E] text-white'
                      : 'text-[#475467] hover:bg-[#F2F4F7]'
                  }`}
                >
                  {option === 'en' ? 'EN' : 'हिं'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => focusAuthCard('signin')}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] transition-colors whitespace-nowrap cursor-pointer"
            >
              {c.navSignIn}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero with integrated Create Account / Sign In card */}
        <section className="max-w-[1200px] mx-auto px-5 md:px-8 pt-10 pb-14 md:pt-16 md:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left: Editorial headline & clear value proposition */}
            <div className="lg:col-span-7 space-y-6 lg:pt-4">
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#1B4D6E] tracking-wide">
                  {c.heroMeta}
                </p>
                <h1 className="font-display font-semibold tracking-tight text-[#101828] leading-[1.08] text-[clamp(2.2rem,4vw,3.4rem)]">
                  {c.heroTitle}
                </h1>
                <p className="text-base md:text-lg text-[#475467] leading-relaxed max-w-xl">
                  {c.heroBody}
                </p>
              </div>

              {/* Clean unboxed trust strip */}
              <div className="pt-5 border-t border-[#E4E7EC] grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-[#101828]">
                    5 yrs
                  </div>
                  <div className="text-xs text-[#667085] mt-0.5">
                    Gmail history checked in read-only mode
                  </div>
                </div>
                <div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-[#101828]">
                    16 rules
                  </div>
                  <div className="text-xs text-[#667085] mt-0.5">
                    Legal mandates separated from advice
                  </div>
                </div>
                <div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-[#101828]">
                    3 roles
                  </div>
                  <div className="text-xs text-[#667085] mt-0.5">
                    Owner, family member &amp; accounts helper
                  </div>
                </div>
              </div>

              {/* Compact interactive workspace preview */}
              <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#E4E7EC] bg-[#F7F8FA] flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#475467]">
                    {c.previewLabel}
                  </span>
                  <div className="inline-flex items-center p-0.5 bg-[#E4E7EC]/70 rounded-lg">
                    {(
                      [
                        ['planner', c.previewTabPlanner],
                        ['cover', c.previewTabCover],
                        ['compare', c.previewTabCompare],
                      ] as const
                    ).map(([tab, label]) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setPreviewTab(tab)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          previewTab === tab
                            ? 'bg-white text-[#101828] shadow-xs'
                            : 'text-[#475467] hover:text-[#101828]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {previewTab === 'planner' ? (
                  <div className="divide-y divide-[#E4E7EC] text-xs">
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#101828] truncate">
                          HDFC ERGO — Optima Secure Floater
                        </div>
                        <div className="text-[#667085] mt-0.5">
                          Family · 60-day porting alert
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono tabular-nums font-semibold text-[#101828]">
                          ₹34,200
                        </div>
                        <div className="text-[#B54708] font-medium">Due soon</div>
                      </div>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#101828] truncate">
                          Tata AIG — Nexon EV Third-Party
                        </div>
                        <div className="text-[#667085] mt-0.5">
                          Company vehicle · Split TP section
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono tabular-nums font-semibold text-[#101828]">
                          ₹9,850
                        </div>
                        <div className="text-[#067647] font-medium">Active</div>
                      </div>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#101828] truncate">
                          Bajaj Allianz — Honda Activa TP
                        </div>
                        <div className="text-[#667085] mt-0.5">
                          NCB deadline tracked separately
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono tabular-nums font-semibold text-[#101828]">
                          ₹1,920
                        </div>
                        <div className="text-[#B42318] font-medium">Looks lapsed</div>
                      </div>
                    </div>
                  </div>
                ) : previewTab === 'cover' ? (
                  <div className="divide-y divide-[#E4E7EC] text-xs">
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#101828]">
                          Motor third-party liability (public road)
                        </div>
                        <div className="text-[#667085] mt-0.5">
                          Required by law · Motor Vehicles Act
                        </div>
                      </div>
                      <span className="font-semibold text-[#B42318] shrink-0">Missing</span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#101828]">
                          Health room-rent limit &amp; co-pay check
                        </div>
                        <div className="text-[#667085] mt-0.5">
                          Important · Read from policy clauses
                        </div>
                      </div>
                      <span className="font-semibold text-[#B54708] shrink-0">Unclear</span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#101828]">
                          Term life nominee on file
                        </div>
                        <div className="text-[#667085] mt-0.5">
                          Important · Verified from schedule
                        </div>
                      </div>
                      <span className="font-semibold text-[#067647] shrink-0">Present</span>
                    </div>
                  </div>
                ) : (
                  <div className="px-4 py-3 text-xs space-y-2">
                    <div className="grid grid-cols-3 gap-2 font-semibold text-[#475467] pb-2 border-b border-[#E4E7EC]">
                      <span>Clause</span>
                      <span>Current</span>
                      <span>New quote</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[#344054]">
                      <span>Annual premium</span>
                      <span className="font-mono tabular-nums font-medium text-[#101828]">₹34,200</span>
                      <span className="font-mono tabular-nums font-medium text-[#067647]">₹31,900</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[#344054]">
                      <span>Co-pay / deductible</span>
                      <span>None</span>
                      <span className="text-[#B54708] font-medium">10% co-pay</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[#344054]">
                      <span>Waiting period</span>
                      <span>3 yrs completed</span>
                      <span>Portability req.</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Dedicated Create Account / Sign In card */}
            <div
              ref={authCardRef}
              className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 md:p-7 space-y-6 lg:sticky lg:top-24"
            >
              {/* Mode switcher */}
              <div
                className="grid grid-cols-2 p-1 bg-[#F2F4F7] rounded-lg"
                role="tablist"
                aria-label="Account access"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => setMode('signup')}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white text-[#101828] shadow-xs'
                      : 'text-[#475467] hover:text-[#101828]'
                  }`}
                >
                  {c.tabCreate}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  onClick={() => setMode('signin')}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-white text-[#101828] shadow-xs'
                      : 'text-[#475467] hover:text-[#101828]'
                  }`}
                >
                  {c.tabSignIn}
                </button>
              </div>

              <div className="space-y-1.5">
                <h2 className="text-xl font-semibold tracking-tight text-[#101828]">
                  {mode === 'signup' ? c.createHeading : c.signInHeading}
                </h2>
                <p className="text-xs text-[#475467] leading-relaxed">
                  {mode === 'signup' ? c.createSub : c.signInSub}
                </p>
              </div>

              {mode === 'signup' && (
                <div className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#344054]">
                      {c.nameLabel}
                    </span>
                    <input
                      ref={nameInputRef}
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={c.namePlaceholder}
                      maxLength={80}
                      className="w-full px-3.5 py-2.5 text-sm text-[#101828] bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B4D6E]/25 focus:border-[#1B4D6E]"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#344054]">
                      {c.langLabel}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['en', 'English'],
                          ['hi', 'हिन्दी'],
                        ] as const
                      ).map(([code, label]) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setLang(code)}
                          className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            lang === code
                              ? 'border-[#1B4D6E] bg-[#EEF4F8] text-[#1B4D6E]'
                              : 'border-[#D0D5DD] bg-white text-[#475467] hover:bg-[#F7F8FA]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {notice && (
                <div
                  role="alert"
                  className="text-xs text-[#B42318] bg-[#FEF3F2] border border-[#FDA29B] rounded-lg px-4 py-3"
                >
                  {notice}
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => handleLaunch(mode)}
                  disabled={isSigningIn}
                  className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 h-11 rounded-lg border border-[#1B4D6E] bg-[#1B4D6E] hover:bg-[#153C57] text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <span className="bg-white rounded-full p-0.5 flex items-center justify-center">
                    <GoogleGlyph />
                  </span>
                  <span>
                    {isSigningIn
                      ? c.btnWorking
                      : mode === 'signup'
                      ? c.btnCreate
                      : c.btnSignIn}
                  </span>
                </button>
                <p className="text-[11px] text-[#667085] text-center">
                  {c.popupHint}
                </p>
              </div>

              {/* Quiet permission summary */}
              <div className="pt-4 border-t border-[#E4E7EC] space-y-2.5 text-xs text-[#475467]">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-3.5 h-3.5 text-[#1B4D6E] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#101828]">Basic Google sign-in first</strong> — creates your private workspace with your name and email only.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Mail className="w-3.5 h-3.5 text-[#1B4D6E] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#101828]">Optional read-only Gmail</strong>{' '}
                    (<code className="font-mono text-[11px]">gmail.readonly</code>) — only requested when you click Connect Gmail inside the app.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Bell className="w-3.5 h-3.5 text-[#1B4D6E] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#101828]">Optional Google Calendar</strong>{' '}
                    (<code className="font-mono text-[11px]">calendar.events.owned</code>) — renewal events added only after you confirm.
                  </span>
                </div>
              </div>

              <div className="text-center text-xs text-[#667085] pt-1">
                {mode === 'signup' ? c.switchToSignIn : c.switchToCreate}{' '}
                <button
                  type="button"
                  onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')}
                  className="font-semibold text-[#1B4D6E] hover:underline cursor-pointer"
                >
                  {mode === 'signup' ? c.tabSignIn : c.tabCreate}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* How it works — clean numbered editorial flow */}
        <section id="how" className="border-t border-[#E4E7EC] bg-white">
          <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 md:py-16 space-y-8">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight text-[#101828]">
                {c.howTitle}
              </h2>
              <p className="text-sm text-[#475467] mt-1.5">
                Every policy goes through a transparent verification loop before entering your planner.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
              <div className="space-y-2 border-t border-[#E4E7EC] pt-4">
                <div className="font-mono text-xs font-semibold text-[#1B4D6E]">01</div>
                <h3 className="text-base font-semibold text-[#101828]">
                  Create your account &amp; scan Gmail
                </h3>
                <p className="text-sm text-[#475467] leading-relaxed">
                  Verify the exact Gmail address first. PolicyDesk checks the last five years for policy PDFs, renewal notices, receipts, failures, and cancellations.
                </p>
              </div>
              <div className="space-y-2 border-t border-[#E4E7EC] pt-4">
                <div className="font-mono text-xs font-semibold text-[#1B4D6E]">02</div>
                <h3 className="text-base font-semibold text-[#101828]">
                  Confirm beside the source email
                </h3>
                <p className="text-sm text-[#475467] leading-relaxed">
                  Nothing enters your planner silently. Review extracted amounts, due dates, forwarded parent cover, and marketing traps side by side before confirming.
                </p>
              </div>
              <div className="space-y-2 border-t border-[#E4E7EC] pt-4">
                <div className="font-mono text-xs font-semibold text-[#1B4D6E]">03</div>
                <h3 className="text-base font-semibold text-[#101828]">
                  Track renewals, gaps &amp; emergencies
                </h3>
                <p className="text-sm text-[#475467] leading-relaxed">
                  Get 60-day health portability alerts, separate motor third-party and own-damage reminders, Calendar sync, and a printable offline emergency sheet.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric bento capabilities */}
        <section id="checks" className="max-w-[1200px] mx-auto px-5 md:px-8 py-14 md:py-16 space-y-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-semibold tracking-tight text-[#101828]">
              {c.checksTitle}
            </h2>
            <p className="text-sm text-[#475467] mt-1.5">
              Plain-language rules designed for Indian motor, health, term life, accident, and home policies.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <article className="lg:col-span-2 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#B42318]">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                16 starting rules · Reviewed quarterly
              </div>
              <h3 className="text-lg font-semibold text-[#101828]">
                Legal requirements strictly separated from suggestions
              </h3>
              <p className="text-sm text-[#475467] leading-relaxed">
                Missing motor third-party cover on a road-used vehicle cannot be dismissed — only marked sold or covered elsewhere. Clauses not stated in your document are marked unclear, never assumed missing.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#F2F4F7] text-xs">
                <div>
                  <span className="font-semibold text-[#B42318]">Required by law</span>
                  <div className="text-[#667085] mt-0.5">Motor TP, Owner-driver PA ₹15L</div>
                </div>
                <div>
                  <span className="font-semibold text-[#B54708]">Important</span>
                  <div className="text-[#667085] mt-0.5">Room rent, co-pay, nominee, OD</div>
                </div>
                <div>
                  <span className="font-semibold text-[#1B4D6E]">Worth considering</span>
                  <div className="text-[#667085] mt-0.5">Consumables, zero dep, critical illness</div>
                </div>
              </div>
            </article>

            <article className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-3">
              <FileCheck2 className="w-5 h-5 text-[#1B4D6E]" />
              <h3 className="text-lg font-semibold text-[#101828]">
                Honest quote comparison
              </h3>
              <p className="text-sm text-[#475467] leading-relaxed">
                Add typed, emailed, or PDF quotes and compare premiums, room-rent caps, waiting periods, and compulsory co-pay. Published sample prices stay strictly separate from your quotes.
              </p>
            </article>

            <article className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-3">
              <Users className="w-5 h-5 text-[#1B4D6E]" />
              <h3 className="text-lg font-semibold text-[#101828]">
                Family &amp; helper access
              </h3>
              <p className="text-sm text-[#475467] leading-relaxed">
                Share selected policies with family members and assign company vehicles to an accounts helper without exposing personal health or life records.
              </p>
            </article>

            <article
              id="privacy"
              className="lg:col-span-2 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#067647]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Privacy &amp; audit trail
              </div>
              <h3 className="text-lg font-semibold text-[#101828]">
                Built for sensitive family documents
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-[#475467]">
                <div className="flex items-start gap-2.5">
                  <EyeOff className="w-4 h-4 text-[#1B4D6E] shrink-0 mt-0.5" />
                  <span>
                    Optional lock-screen privacy masks policy numbers and rupee amounts across previews.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#1B4D6E] shrink-0 mt-0.5" />
                  <span>
                    Email text is treated strictly as data — embedded instructions never trigger actions and get logged.
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#667085] pt-2 border-t border-[#F2F4F7]">
                You can export your complete JSON backup, CSV planner, or `.ics` calendar file, or permanently erase your PolicyDesk database anytime without touching Gmail.
              </p>
            </article>
          </div>
        </section>

        {/* Bottom conversion band */}
        <section className="max-w-[1200px] mx-auto px-5 md:px-8 pb-16">
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-7 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="text-xl md:text-2xl font-semibold tracking-tight text-[#101828]">
                {c.bottomTitle}
              </h2>
              <p className="text-sm text-[#475467] leading-relaxed">
                {c.bottomSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => focusAuthCard('signup')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {c.bottomCta}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* Quiet footer */}
      <footer className="border-t border-[#E4E7EC] bg-white">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#667085]">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#101828] font-display">PolicyDesk</span>
            <span aria-hidden="true">·</span>
            <span>{c.footerNote}</span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <a href="#how" className="hover:text-[#101828]">
              {c.navHow}
            </a>
            <a href="#checks" className="hover:text-[#101828]">
              {c.navChecks}
            </a>
            <a href="#privacy" className="hover:text-[#101828]">
              {c.navPrivacy}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
