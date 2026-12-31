'use client'
import React, { useEffect, useRef, useState } from 'react'

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout?: () => void;
  isAdmin?: boolean;
}

type NavItem = {
  tab: string;
  label: string;
}

const PRIMARY_ITEMS: NavItem[] = [
  { tab: 'dashboard', label: 'Bokföring' },
  { tab: 'kontoplan', label: 'Bokföringskategorier' },
  { tab: 'fakturor', label: 'Fakturor' },
  { tab: 'moms', label: 'Moms' },
  { tab: 'inventarier', label: 'Inventarier' },
]

const YEAR_END_ITEMS: NavItem[] = [
  { tab: 'arsavslut', label: 'Årsavslut' },
  { tab: 'leverantorsskulder', label: 'Bokslutsskulder' },
  { tab: 'ne', label: 'NE-bilaga' },
]

const OTHER_ITEMS: NavItem[] = [
  { tab: 'faq', label: 'Hjälp & FAQ' },
  { tab: 'profil', label: 'Profil' },
]

const YEAR_END_LABEL = 'Bokslut och deklaration'
const ADMIN_ITEM: NavItem = { tab: 'admin', label: 'Admin' }
const DESKTOP_BUTTON_CLASS = 'whitespace-nowrap px-3 py-2 rounded-lg font-bold text-xs transition-all'

function MoreIcon({ tab }: { tab: string }) {
  const paths: Record<string, React.ReactNode> = {
    arsavslut: <><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M8 3v4m8-4v4M4 11h16m-12 5 2 2 5-5" /></>,
    leverantorsskulder: <><path d="M6 3h9l3 3v15H6zM14 3v5h4M9 12h6m-6 4h6" /></>,
    ne: <><path d="M6 3h9l3 3v15H6zM14 3v5h4M9 12v5m3-3v3m3-6v6" /></>,
    faq: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4m0 3h.01" /></>,
    profil: <><circle cx="12" cy="8" r="3" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
    admin: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM9 12l2 2 4-4" /></>,
  }
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] shrink-0 opacity-80">{paths[tab]}</svg>
}

export default function Layout({ children, activeTab, setActiveTab, onLogout, isAdmin }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const mobileButtonRef = useRef<HTMLButtonElement>(null)
  const moreRef = useRef<HTMLDivElement>(null)
  const moreButtonRef = useRef<HTMLButtonElement>(null)
  const firstMoreItemRef = useRef<HTMLButtonElement>(null)

  const otherItems = isAdmin ? [...OTHER_ITEMS, ADMIN_ITEM] : OTHER_ITEMS
  const moreActive = [...YEAR_END_ITEMS, ...otherItems].some(item => item.tab === activeTab)

  useEffect(() => {
    if (!moreMenuOpen) return

    firstMoreItemRef.current?.focus()

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreMenuOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [moreMenuOpen])

  const closeMore = () => {
    setMoreMenuOpen(false)
    moreButtonRef.current?.focus()
  }

  const closeMobileMenu = () => {
    setMobileMenuOpen(false)
    mobileButtonRef.current?.focus()
  }

  const handleMobileEscape = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape' && mobileMenuOpen) {
      event.preventDefault()
      closeMobileMenu()
    }
  }

  const handleMoreKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && moreMenuOpen) {
      event.preventDefault()
      closeMore()
      return
    }

    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return

    event.preventDefault()
    if (!moreMenuOpen) {
      setMoreMenuOpen(true)
      return
    }

    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
    const index = items.findIndex(item => item === event.target)
    const nextIndex = event.key === 'ArrowDown'
      ? (index + 1) % items.length
      : (index <= 0 ? items.length - 1 : index - 1)
    items[nextIndex]?.focus()
  }

  const renderMoreItem = (item: NavItem) => (
    <button
      key={item.tab}
      ref={item === YEAR_END_ITEMS[0] ? firstMoreItemRef : undefined}
      type="button"
      role="menuitem"
      tabIndex={-1}
      aria-current={activeTab === item.tab ? 'page' : undefined}
      onClick={() => {
        setActiveTab(item.tab)
        closeMore()
      }}
      className={`sl-more-item flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700 ${
        activeTab === item.tab
          ? 'bg-emerald-100 font-semibold text-emerald-900'
          : 'font-medium text-slate-600'
      }`}
    >
      <MoreIcon tab={item.tab} />
      <span>{item.label}</span>
      {activeTab === item.tab && <span aria-hidden="true" className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-700" />}
    </button>
  )

  const renderMobileItem = (item: NavItem) => (
    <button
      key={item.tab}
      type="button"
      aria-current={activeTab === item.tab ? 'page' : undefined}
      onClick={() => {
        setActiveTab(item.tab)
        closeMobileMenu()
      }}
      className={`flex min-w-0 items-center gap-2 break-words px-4 py-3 rounded-xl font-bold text-sm text-left transition-all hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700 ${item.tab === 'kontoplan' ? 'col-span-2' : ''} ${
        activeTab === item.tab
          ? 'bg-emerald-100 text-emerald-900 shadow-sm'
          : 'text-slate-600'
      }`}
    >
      {[...YEAR_END_ITEMS, ...OTHER_ITEMS, ADMIN_ITEM].includes(item) && <MoreIcon tab={item.tab} />}
      <span className="min-w-0 break-words">{item.label}</span>
    </button>
  )

  return (
    <main className="sl-layout w-full max-w-7xl mx-auto p-4 md:p-8 bg-gray-50/50 min-h-screen">
      <div className="mb-8 bg-white rounded-3xl border shadow-sm overflow-visible">
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:flex-nowrap xl:w-auto xl:shrink-0">
            <div className="flex min-w-0 max-w-full items-center gap-3 sm:min-w-[19rem] xl:min-w-[20rem]">
              <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white font-black italic text-xl shadow-lg shadow-emerald-200 shrink-0">
                S
              </div>
              <div className="flex flex-col min-w-0">
                <p className="break-all text-xl font-black italic uppercase tracking-tighter text-gray-800 leading-none sm:break-normal sm:whitespace-nowrap">
                  SoloLedger
                </p>
                <span className="mt-1 text-[10px] font-medium leading-snug text-gray-400 sm:text-xs sm:whitespace-nowrap">
                  Bokföring för enskild firma – utan anställda
                </span>
              </div>
            </div>

            <button
              ref={mobileButtonRef}
              type="button"
              onClick={() => setMobileMenuOpen(open => !open)}
              onKeyDown={handleMobileEscape}
              className="lg:hidden w-10 h-10 shrink-0 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center font-black text-lg transition-all"
              aria-label={mobileMenuOpen ? 'Stäng meny' : 'Öppna meny'}
              aria-expanded={mobileMenuOpen}
              aria-controls={mobileMenuOpen ? 'mobile-main-menu' : undefined}
            >
              {mobileMenuOpen ? '✕' : '☰'}
            </button>
          </div>

          <nav
            aria-label="Huvudmeny"
            className="hidden min-w-0 flex-1 flex-wrap items-center justify-end gap-2 rounded-xl bg-gray-100 p-1 lg:flex"
          >
            {PRIMARY_ITEMS.map(item => (
              <button
                key={item.tab}
                type="button"
                onClick={() => {
                  setActiveTab(item.tab)
                  setMoreMenuOpen(false)
                }}
                aria-current={activeTab === item.tab ? 'page' : undefined}
                className={`${DESKTOP_BUTTON_CLASS} ${
                  activeTab === item.tab ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                {item.label}
              </button>
            ))}

            <div
              ref={moreRef}
              className="relative"
              onKeyDown={handleMoreKeyDown}
              onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) setMoreMenuOpen(false)
              }}
            >
              <button
                ref={moreButtonRef}
                type="button"
                onClick={() => setMoreMenuOpen(open => !open)}
                aria-haspopup="menu"
                aria-expanded={moreMenuOpen}
                aria-controls={moreMenuOpen ? 'main-more-menu' : undefined}
                aria-current={moreActive ? 'true' : undefined}
                className={`inline-flex ${DESKTOP_BUTTON_CLASS} ${
                  moreActive || moreMenuOpen ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                Mer
                <span className="ml-1 text-[10px]" aria-hidden="true">
                  {moreMenuOpen ? '▲' : '▼'}
                </span>
              </button>

              {moreMenuOpen && (
                <div
                  id="main-more-menu"
                  role="menu"
                  aria-label="Fler sidor"
                  className="absolute right-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                >
                  <div role="group" aria-labelledby="desktop-year-end-label">
                    <div id="desktop-year-end-label" className="mb-1 rounded-lg bg-emerald-50 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      {YEAR_END_LABEL}
                    </div>
                    {YEAR_END_ITEMS.map(renderMoreItem)}
                  </div>
                  <div role="group" aria-labelledby="desktop-other-label" className="mt-2 border-t border-slate-200 pt-2">
                    <div id="desktop-other-label" className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Övrigt</div>
                    {otherItems.map(renderMoreItem)}
                  </div>
                </div>
              )}
            </div>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="whitespace-nowrap px-3 py-2 bg-gray-200/60 hover:bg-red-50 hover:text-red-600 text-gray-500 rounded-lg font-black text-xs uppercase tracking-wider transition-all"
              >
                Logga ut
              </button>
            )}
          </nav>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-main-menu"
            aria-label="Huvudmeny"
            onKeyDown={handleMobileEscape}
            className="lg:hidden border-t border-gray-100 p-3 bg-gray-50/60"
          >
            <div className="grid grid-cols-2 gap-2">
              {PRIMARY_ITEMS.map(renderMobileItem)}
            </div>
            <div role="group" aria-labelledby="mobile-year-end-label" className="mt-3 border-t border-gray-200 pt-3">
              <div id="mobile-year-end-label" className="mb-2 rounded-lg bg-emerald-50 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                {YEAR_END_LABEL}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {YEAR_END_ITEMS.map(renderMobileItem)}
              </div>
            </div>
            <div role="group" aria-labelledby="mobile-other-label" className="mt-3 border-t border-gray-200 pt-3">
              <div id="mobile-other-label" className="px-4 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Övrigt</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{otherItems.map(renderMobileItem)}</div>
            </div>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="w-full mt-3 px-4 py-3 rounded-xl bg-white border border-gray-100 text-gray-500 hover:bg-red-50 hover:text-red-600 font-black text-xs uppercase tracking-wider transition-all"
              >
                Logga ut
              </button>
            )}
          </nav>
        )}
      </div>

      <div className="animate-in fade-in duration-500">
        {children}
      </div>
    </main>
  )
}
