import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'resumen'
  | 'stock'
  | 'precios'
  | 'cargar'
  | 'ajustes'
  | 'salir'
  | 'export'
  | 'import'
  | 'buscar'
  | 'check'
  | 'alerta'
  | 'cerrar'
  | 'foto'
  | 'basura'
  | 'izq'
  | 'der'
  | 'arriba'
  | 'abajo'
  | 'factura'
  | 'imprimir'
  | 'refrescar'
  | 'mail'
  | 'candado'
  | 'ojo'
  | 'ojo-off';

/** Íconos de línea del panel. Decorativos: el texto o aria-label lo pone el botón. */
@Component({
  selector: 'ad-icon',
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      @switch (name()) {
        @case ('resumen') { <rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /> }
        @case ('stock') { <path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /> }
        @case ('precios') { <path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" /> }
        @case ('cargar') { <circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /> }
        @case ('ajustes') { <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /> }
        @case ('salir') { <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /> }
        @case ('export') { <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><path d="M7 10l5 5 5-5M12 15V3" /> }
        @case ('import') { <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><path d="M17 8l-5-5-5 5M12 3v12" /> }
        @case ('buscar') { <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /> }
        @case ('check') { <circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 10" /> }
        @case ('alerta') { <circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" /> }
        @case ('cerrar') { <path d="M18 6L6 18M6 6l12 12" /> }
        @case ('foto') { <rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 8" /> }
        @case ('basura') { <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /> }
        @case ('izq') { <path d="M15 18l-6-6 6-6" /> }
        @case ('der') { <path d="M9 18l6-6-6-6" /> }
        @case ('arriba') { <path d="M18 15l-6-6-6 6" /> }
        @case ('abajo') { <path d="M6 9l6 6 6-6" /> }
        @case ('factura') { <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" /><path d="M9 8h6M9 12h6M9 16h3" /> }
        @case ('refrescar') { <path d="M21 12a9 9 0 11-2.6-6.4L21 8" /><path d="M21 3v5h-5" /> }
        @case ('mail') { <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /> }
        @case ('candado') { <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /> }
        @case ('ojo') { <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /> }
        @case ('ojo-off') { <path d="M9.9 5.2A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-2.4 3.4M6.6 6.6A17 17 0 002 12s3.5 7 10 7a9.7 9.7 0 005.4-1.6" /><path d="M9.9 9.9a3 3 0 004.2 4.2M3 3l18 18" /> }
        @case ('imprimir') { <path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /> }
      }
    </svg>
  `,
  styles: [':host{display:inline-flex;flex:none;width:20px;height:20px} svg{width:100%;height:100%;display:block}'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icon {
  readonly name = input.required<IconName>();
}
