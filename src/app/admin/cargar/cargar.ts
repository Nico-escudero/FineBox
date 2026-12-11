import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ProductForm } from '../shared/product-form/product-form';

@Component({
  selector: 'ad-cargar',
  imports: [ProductForm],
  template: `<ad-product-form (guardado)="irAStock()" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cargar {
  private readonly router = inject(Router);

  protected irAStock(): void {
    void this.router.navigate(['/admin/stock']);
  }
}
