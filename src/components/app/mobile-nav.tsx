'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { NavLink, NavSections, type NavSection } from './nav-link';

/** Slide-in navigation drawer for small screens. */
export function MobileNav({ sections, label, extra }: { sections: NavSection[]; label: string; extra?: { href: string; label: string } }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const close = () => setOpen(false);
  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-white transition hover:border-line-strong">
        <Menu size={18} />
      </button>
      <AnimatePresence>
        {open ? (
          <>
            <motion.div key="backdrop" className="fixed inset-0 z-40 bg-black/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={close} />
            <motion.aside
              key="sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="fixed left-0 top-0 z-50 flex h-dvh w-[min(84vw,280px)] flex-col border-r border-line bg-white px-3 py-4"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ ease: [0.22, 1, 0.36, 1], duration: 0.25 }}
            >
              <div className="mb-3 flex justify-end">
                <button type="button" onClick={close} aria-label="Close menu" className="rounded-lg p-2 hover:bg-surface-3">
                  <X size={18} />
                </button>
              </div>
              <div className="overflow-y-auto">
                <NavSections sections={sections} label={label} onNavigate={close} />
              </div>
              {extra ? (
                <div className="mt-auto border-t border-line pt-3">
                  <NavLink href={extra.href} icon="console" active={false} onNavigate={close}>
                    {extra.label}
                  </NavLink>
                </div>
              ) : null}
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
