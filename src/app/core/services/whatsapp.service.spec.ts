import { describe, expect, it } from 'vitest';
import { WhatsappService } from './whatsapp.service';

const texto = (url: string) => decodeURIComponent(url.split('?text=')[1]);

describe('WhatsappService.pedido', () => {
  const wa = new WhatsappService();

  it('arma el pedido con subtotales y total', () => {
    const msg = texto(
      wa.pedido([
        { marca: 'Lattafa', nombre: 'Khamrah', cantidad: 2, precio: 85000 },
        { marca: 'JBL', nombre: 'Flip 7', cantidad: 1, precio: 250000 },
      ]),
    );
    expect(msg).toContain('• 2 × Lattafa Khamrah — $ 170.000');
    expect(msg).toContain('• 1 × JBL Flip 7 — $ 250.000');
    expect(msg).toContain('Total: $ 420.000');
    expect(msg).not.toContain('confirmar\n');
  });

  it('marca los productos sin precio', () => {
    const msg = texto(
      wa.pedido([
        { marca: 'Armaf', nombre: '9 pm', cantidad: 1, precio: 60000 },
        { marca: '', nombre: 'Boombox 4', cantidad: 1 },
      ]),
    );
    expect(msg).toContain('• 1 × Boombox 4 — precio a confirmar');
    expect(msg).toContain('Total: $ 60.000 + lo que haya que confirmar');
  });

  it('sin ningún precio pide el total', () => {
    const msg = texto(wa.pedido([{ marca: 'JBL', nombre: 'Clip 5', cantidad: 3 }]));
    expect(msg).toContain('¿Me pasan el total?');
  });
});
