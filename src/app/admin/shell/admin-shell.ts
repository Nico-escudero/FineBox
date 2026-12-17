import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AdminStore } from '../shared/admin-store.service';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { ConfirmService } from '../shared/confirm.service';
import { ExportarService } from '../shared/exportar.service';
import { Icon, IconName } from '../shared/icon';
import { formato } from '../shared/precios';
import { ToastService } from '../shared/toast.service';
import { DolarCard } from './dolar-card';

interface Seccion {
  path: string;
  label: string;
  corto: string;
  icon: IconName;
}

@Component({
  selector: 'ad-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, DolarCard, ConfirmDialog],
  templateUrl: './admin-shell.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminShell {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly exportador = inject(ExportarService);
  protected readonly store = inject(AdminStore);
  protected readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly secciones: Seccion[] = [
    { path: 'resumen', label: 'Resumen', corto: 'Resumen', icon: 'resumen' },
    { path: 'stock', label: 'Stock', corto: 'Stock', icon: 'stock' },
    { path: 'precios', label: 'Precios', corto: 'Precios', icon: 'precios' },
    { path: 'facturacion', label: 'Facturación', corto: 'Facturar', icon: 'factura' },
    { path: 'cargar', label: 'Cargar producto', corto: 'Cargar', icon: 'cargar' },
  ];

  /** Título y bajada de la sección activa (data de la ruta hija). */
  private readonly data = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => {
        let r = this.router.routerState.snapshot.root;
        while (r.firstChild) r = r.firstChild;
        return (r.data ?? {}) as { titulo?: string; bajada?: string };
      }),
    ),
    { initialValue: {} as { titulo?: string; bajada?: string } },
  );
  protected readonly titulo = computed(() => this.data().titulo ?? 'Panel');
  protected readonly bajada = computed(() => this.data().bajada ?? '');

  protected readonly dolar = computed(() => formato.ars(this.store.config().dolar_blue_venta));

  protected exportando = false;

  constructor() {
    void this.store.load();
  }

  protected async exportar(): Promise<void> {
    if (this.exportando) return;
    this.exportando = true;
    try {
      await this.exportador.exportar();
    } catch {
      this.toast.error('No se pudo exportar. Probá de nuevo.');
    } finally {
      this.exportando = false;
    }
  }

  protected async salir(): Promise<void> {
    const ok = await this.confirm.pedir({
      titulo: '¿Cerrar sesión?',
      texto: 'Vas a tener que volver a entrar con tu mail y contraseña.',
      aceptar: 'Cerrar sesión',
      peligro: false,
    });
    if (!ok) return;
    await this.auth.signOut();
    await this.router.navigateByUrl('/admin/login');
  }
}
