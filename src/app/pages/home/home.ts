import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Cart } from '../../components/cart/cart';
import { Catalog } from '../../components/catalog/catalog';
import { Categories } from '../../components/categories/categories';
import { Footer } from '../../components/footer/footer';
import { Header } from '../../components/header/header';
import { Hero } from '../../components/hero/hero';
import { Loader } from '../../components/loader/loader';
import { PaymentsShowroom } from '../../components/payments-showroom/payments-showroom';
import { PlanCanje } from '../../components/plan-canje/plan-canje';
import { Services } from '../../components/services/services';
import { WaveDivider } from '../../components/wave-divider/wave-divider';
import { WhatsappHelper } from '../../components/whatsapp-helper/whatsapp-helper';

@Component({
  selector: 'app-home',
  imports: [
    Loader,
    Header,
    Hero,
    Categories,
    WaveDivider,
    Catalog,
    PlanCanje,
    Services,
    PaymentsShowroom,
    Footer,
    WhatsappHelper,
    Cart,
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  protected readonly colors = {
    white: '#FFFFFF',
    sand: '#F7F4EF',
    orange: '#FA9A2E',
    ink: '#151210',
  };
}
