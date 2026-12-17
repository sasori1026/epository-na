import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FORMWORK_GLOSSARY, GlossaryEntry, GlossaryKey } from '../models/glossary';

/** Global signal ensuring only one tooltip is visible at a time across the app. */
const activeTipId = signal<number | null>(null);
let nextTipId = 1;

@Component({
  selector: 'app-info-tip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.inline-flex]': '!inline()',
    '[class.items-center]': '!inline()',
    '[class.align-middle]': '!inline()',
    '[class.shrink-0]': '!inline()',
    '[class.inline]': 'inline()',
    '(document:keydown.escape)': 'closeIfOpen()',
    '(document:pointerdown)': 'onDocumentPointerDown($event)',
    '(window:scroll)': 'repositionIfOpen()',
    '(window:resize)': 'repositionIfOpen()',
  },
  template: `
    @if (inline()) {
      <button
        #triggerBtn
        type="button"
        [attr.aria-label]="'Descripción: ' + entry().title"
        [attr.aria-expanded]="isOpen()"
        [attr.aria-describedby]="isOpen() ? tooltipDomId : null"
        (pointerenter)="onPointerEnter($event)"
        (pointerleave)="onPointerLeave($event)"
        (focus)="open('focus')"
        (blur)="onBlur()"
        (click)="onToggleClick($event)"
        class="inline border-b border-dotted rounded-[2px] px-[2px] -mx-[2px] cursor-help transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 text-left align-baseline print:border-none print:px-0 print:mx-0"
        [class.border-[#2563EB]]="isOpen()"
        [class.bg-blue-100]="isOpen()"
        [class.text-[#1D4ED8]]="isOpen()"
        [class.border-slate-400]="!isOpen()"
        [class.hover:border-[#2563EB]]="!isOpen()"
        [class.hover:bg-blue-100/70]="!isOpen()"
      >
        <ng-content />
      </button>
    } @else {
      <button
        #triggerBtn
        type="button"
        [attr.aria-label]="'Ayuda: ' + entry().title"
        [attr.aria-expanded]="isOpen()"
        [attr.aria-describedby]="isOpen() ? tooltipDomId : null"
        (pointerenter)="onPointerEnter($event)"
        (pointerleave)="onPointerLeave($event)"
        (focus)="open('focus')"
        (blur)="onBlur()"
        (click)="onToggleClick($event)"
        class="inline-flex items-center justify-center w-[15px] h-[15px] rounded-full border text-[10px] font-bold leading-none transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/50 cursor-help select-none"
        [class.border-[#2563EB]]="isOpen()"
        [class.bg-[#2563EB]]="isOpen()"
        [class.text-white]="isOpen()"
        [class.border-slate-300]="!isOpen() && !dark()"
        [class.bg-slate-100]="!isOpen() && !dark()"
        [class.text-slate-500]="!isOpen() && !dark()"
        [class.hover:border-[#2563EB]]="!isOpen()"
        [class.hover:text-[#2563EB]]="!isOpen() && !dark()"
        [class.border-slate-500]="!isOpen() && dark()"
        [class.bg-slate-800]="!isOpen() && dark()"
        [class.text-slate-300]="!isOpen() && dark()"
        [class.hover:text-white]="!isOpen() && dark()"
      >
        ?
      </button>
    }

    @if (isOpen()) {
      <div
        [id]="tooltipDomId"
        role="tooltip"
        (pointerenter)="cancelCloseTimer()"
        (pointerleave)="onPointerLeave($event)"
        (pointerdown)="$event.stopPropagation()"
        (click)="$event.stopPropagation(); $event.preventDefault()"
        (keydown)="$event.stopPropagation()"
        class="fixed z-[9999] w-[272px] max-w-[calc(100vw-24px)] rounded-lg bg-[#0F172A] text-slate-100 border border-slate-700/80 shadow-lg px-3 py-2.5 text-left pointer-events-auto"
        [style.left.px]="posX()"
        [style.top.px]="posY()"
        [style.transform]="placement() === 'top' ? 'translateY(-100%)' : 'translateY(0)'"
      >
        <div class="flex items-start justify-between gap-2 mb-1">
          <span class="text-[11px] font-semibold leading-snug text-white">
            {{ entry().title }}
          </span>
          @if (entry().unit) {
            <span class="font-mono text-[10px] text-sky-300 shrink-0 whitespace-nowrap">
              {{ entry().unit }}
            </span>
          }
        </div>
        <p class="text-[11px] leading-relaxed text-slate-300 font-normal normal-case tracking-normal">
          {{ entry().description }}
        </p>
        @if (entry().formula) {
          <div class="mt-2 pt-1.5 border-t border-slate-700/80 font-mono text-[10.5px] tabular-nums text-emerald-300 leading-snug break-words">
            {{ entry().formula }}
          </div>
        }
        <!-- Directional arrow -->
        <span
          aria-hidden="true"
          class="absolute w-2 h-2 bg-[#0F172A] border-slate-700/80 rotate-45 pointer-events-none"
          [style.left.px]="arrowX()"
          [class.-bottom-[5px]]="placement() === 'top'"
          [class.border-r]="placement() === 'top'"
          [class.border-b]="placement() === 'top'"
          [class.-top-[5px]]="placement() === 'bottom'"
          [class.border-l]="placement() === 'bottom'"
          [class.border-t]="placement() === 'bottom'"
        ></span>
      </div>
    }
  `,
})
export class InfoTip {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly hostEl = inject(ElementRef<HTMLElement>);

  readonly triggerBtn = viewChild<ElementRef<HTMLButtonElement>>('triggerBtn');

  readonly key = input<GlossaryKey | null>(null);
  readonly title = input<string>('');
  readonly description = input<string>('');
  readonly formula = input<string | undefined>(undefined);
  readonly unit = input<string | undefined>(undefined);
  readonly dark = input<boolean>(false);
  readonly inline = input<boolean>(false);

  private readonly id = nextTipId++;
  readonly tooltipDomId = `formalosa-tip-${this.id}`;
  private openedByClick = false;
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  readonly posX = signal<number>(12);
  readonly posY = signal<number>(12);
  readonly arrowX = signal<number>(128);
  readonly placement = signal<'top' | 'bottom'>('top');

  readonly isOpen = computed(() => activeTipId() === this.id);

  readonly entry = computed<GlossaryEntry>(() => {
    const k = this.key();
    const base = k ? FORMWORK_GLOSSARY[k] : null;
    return {
      title: this.title() || base?.title || 'Ayuda técnica',
      unit: this.unit() ?? (base && 'unit' in base ? base.unit : undefined),
      description: this.description() || base?.description || '',
      formula: this.formula() ?? (base && 'formula' in base ? base.formula : undefined),
    };
  });

  onPointerEnter(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    this.cancelCloseTimer();
    this.open('hover');
  }

  onPointerLeave(event: PointerEvent): void {
    if (event.pointerType === 'touch' || this.openedByClick) return;
    this.scheduleClose();
  }

  onBlur(): void {
    if (!this.openedByClick) {
      this.scheduleClose();
    }
  }

  onToggleClick(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.cancelCloseTimer();
    if (this.isOpen() && this.openedByClick) {
      this.closeIfOpen();
    } else {
      this.openedByClick = true;
      this.open('click');
    }
  }

  onDocumentPointerDown(event: PointerEvent): void {
    if (!this.isOpen()) return;
    const target = event.target as Node | null;
    if (target && this.hostEl.nativeElement.contains(target)) return;
    this.closeIfOpen();
  }

  open(source: 'hover' | 'focus' | 'click'): void {
    if (!this.isBrowser) return;
    if (source !== 'click') {
      this.openedByClick = false;
    }
    this.updatePosition();
    activeTipId.set(this.id);
  }

  closeIfOpen(): void {
    this.cancelCloseTimer();
    this.openedByClick = false;
    if (activeTipId() === this.id) {
      activeTipId.set(null);
    }
  }

  repositionIfOpen(): void {
    if (this.isOpen()) {
      this.updatePosition();
    }
  }

  cancelCloseTimer(): void {
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  private scheduleClose(): void {
    this.cancelCloseTimer();
    this.closeTimer = setTimeout(() => {
      if (activeTipId() === this.id && !this.openedByClick) {
        activeTipId.set(null);
      }
    }, 110);
  }

  private updatePosition(): void {
    const btn = this.triggerBtn()?.nativeElement;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const tipW = Math.min(272, vw - 24);
    const gap = 9;
    const preferTop = rect.top > 155;

    this.placement.set(preferTop ? 'top' : 'bottom');
    this.posY.set(preferTop ? rect.top - gap : rect.bottom + gap);

    const centerX = rect.left + rect.width / 2;
    const rawLeft = centerX - tipW / 2;
    const clampedLeft = Math.max(12, Math.min(rawLeft, vw - tipW - 12));
    this.posX.set(clampedLeft);
    this.arrowX.set(Math.max(12, Math.min(centerX - clampedLeft - 4, tipW - 20)));
  }
}
