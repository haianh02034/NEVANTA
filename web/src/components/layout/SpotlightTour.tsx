import React, { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '../ui/Button';

export interface SpotlightStep {
  selector: string;
  title: string;
  description: string;
  placement?: 'right' | 'bottom' | 'left' | 'top';
}

interface SpotlightTourProps {
  open: boolean;
  onClose: () => void;
  steps: SpotlightStep[];
  onLastStepSecondaryAction?: () => void;
  lastStepSecondaryLabel?: string;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PADDING = 6;
const CARD_WIDTH = 320;
const CARD_GAP = 14;

export const SpotlightTour: React.FC<SpotlightTourProps> = ({
  open,
  onClose,
  steps,
  onLastStepSecondaryAction,
  lastStepSecondaryLabel,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  const currentStep = steps[stepIndex];

  const updateRect = useCallback(() => {
    if (!open || !currentStep) return;
    const el = document.querySelector(currentStep.selector) as HTMLElement | null;
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: Math.max(0, r.top - PADDING),
      left: Math.max(0, r.left - PADDING),
      width: r.width + PADDING * 2,
      height: r.height + PADDING * 2,
    });
  }, [open, currentStep]);

  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(updateRect, 80);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [open, stepIndex, updateRect]);

  if (!open || !currentStep) return null;

  const isLast = stepIndex === steps.length - 1;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;

  let cardTop = Math.round(vh / 2 - 90);
  let cardLeft = Math.round(vw / 2 - CARD_WIDTH / 2);

  if (rect) {
    const placement = currentStep.placement ?? 'right';
    if (placement === 'right' && rect.left + rect.width + CARD_GAP + CARD_WIDTH < vw - 16) {
      cardLeft = rect.left + rect.width + CARD_GAP;
      cardTop = Math.min(Math.max(16, rect.top), vh - 210);
    } else if (placement === 'left' && rect.left - CARD_GAP - CARD_WIDTH > 16) {
      cardLeft = rect.left - CARD_GAP - CARD_WIDTH;
      cardTop = Math.min(Math.max(16, rect.top), vh - 210);
    } else if (placement === 'bottom' || rect.top + rect.height + CARD_GAP + 180 < vh - 16) {
      cardTop = Math.min(rect.top + rect.height + CARD_GAP, vh - 210);
      cardLeft = Math.min(Math.max(16, rect.left), vw - CARD_WIDTH - 16);
    } else {
      cardTop = Math.max(16, rect.top - CARD_GAP - 180);
      cardLeft = Math.min(Math.max(16, rect.left), vw - CARD_WIDTH - 16);
    }
  }

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Hướng dẫn tương tác">
      {/* Clickable backdrop fallback if element not visible */}
      {!rect && (
        <div
          className="fixed inset-0 bg-[#0F172A]/60 backdrop-blur-[1px]"
          onClick={onClose}
        />
      )}

      {/* Spotlight Cutout Frame */}
      {rect && (
        <div
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)',
          }}
          className="fixed rounded-xl ring-2 ring-[#60A5FA] transition-all duration-300 ease-out pointer-events-none"
        />
      )}

      {/* Floating Tooltip Card */}
      <div
        style={{ top: cardTop, left: cardLeft, width: Math.min(CARD_WIDTH, vw - 32) }}
        className="fixed rounded-xl bg-white border border-[#E2E8F0] shadow-2xl p-4 space-y-3 transition-all duration-300 ease-out"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#1D5CE5] text-[10px] font-bold mb-1">
              Bước {stepIndex + 1} / {steps.length}
            </span>
            <h4 className="text-sm font-bold text-[#0F172A] leading-snug">{currentStep.title}</h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="w-6 h-6 rounded-md text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#475569] leading-relaxed">{currentStep.description}</p>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1">
            {steps.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === stepIndex ? 'w-4 bg-[#1D5CE5]' : 'w-1.5 bg-[#CBD5E1]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIndex > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setStepIndex((s) => s - 1)}
                icon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Lùi
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={onClose}>
                Bỏ qua
              </Button>
            )}
            {isLast && onLastStepSecondaryAction && (
              <Button
                size="sm"
                variant="secondary"
                onClick={onLastStepSecondaryAction}
              >
                {lastStepSecondaryLabel ?? 'Xem chi tiết'}
              </Button>
            )}
            <Button
              size="sm"
              variant="primary"
              onClick={() => (isLast ? onClose() : setStepIndex((s) => s + 1))}
              icon={!isLast ? <ChevronRight className="w-3.5 h-3.5" /> : undefined}
            >
              {isLast ? 'Hoàn tất' : 'Tiếp theo'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
