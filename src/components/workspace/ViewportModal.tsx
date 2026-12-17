'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface ViewportModalProps {
  children: ReactNode;
  onClose?: () => void;
  maxWidthClass?: string;
  cardClassName?: string;
  zIndexClass?: string;
}

/**
 * Renderiza qualquer modal/badge de criacao ou visualizacao diretamente no
 * `document.body` via React Portal, garantindo centralizacao exata no meio da
 * tela visivel do dispositivo (inclusive iOS Safari com barra dinamica e teclado),
 * independentemente do scroll atual ou de containers com `backdrop-filter`/`transform`.
 */
export default function ViewportModal({
  children,
  onClose,
  maxWidthClass = 'max-w-lg',
  cardClassName = '',
  zIndexClass = 'z-[100]',
}: ViewportModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mounted, onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={() => onClose?.()}
      className={`fixed inset-0 ${zIndexClass} w-screen h-[100dvh] bg-y2k-ink/40 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5 overscroll-contain overflow-y-auto`}
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`glass-card bg-white rounded-3xl w-full ${maxWidthClass} max-h-[88dvh] overflow-y-auto my-auto mx-auto shadow-soft-lilac ${cardClassName}`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
