import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Categorias } from './categorias';
import { CompletarLote } from './completar-lote';

/** Ajustes del panel: categorías (con sus campos) y carga de fichas en lote. */
@Component({
  selector: 'ad-ajustes',
  imports: [Categorias, CompletarLote],
  template: '<ad-categorias /><ad-completar-lote />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Ajustes {}
