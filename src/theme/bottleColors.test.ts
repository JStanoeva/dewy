import { bottleColorsFor } from '@/theme/bottleColors';

const plum = '#6d6875';

describe('bottleColorsFor', () => {
  it('keeps a product on the same colours, so its bottle never changes between releases', () => {
    const id = '5e9d2b7a-3c1f-4e8b-a6d4-9b2c7e1f3a05';

    expect(bottleColorsFor(id)).toEqual({
      tile: '#ffb4a2',
      body: '#FFF5EF',
      cap: plum,
      label: 'rgba(109, 104, 117, 0.16)',
      heroLabel: 'rgba(109, 104, 117, 0.16)',
      statusBar: 'dark',
    });
  });

  it('draws light status bar icons and the stronger hero label on the plum tile', () => {
    expect(bottleColorsFor('c4a7e9b2-1f36-4d8a-9e2b-7a5c3d1f0e68')).toEqual({
      tile: plum,
      body: '#ffb4a2',
      cap: '#ffcdb2',
      label: 'rgba(255, 255, 255, 0.6)',
      heroLabel: 'rgba(255, 255, 255, 0.65)',
      statusBar: 'light',
    });
    expect(bottleColorsFor('product-8')).toMatchObject({ tile: plum, statusBar: 'light' });
  });

  it('keeps dark status bar icons on every lighter tile', () => {
    for (const id of ['product-0', 'product-1', 'product-3', 'product-4']) {
      const colors = bottleColorsFor(id);
      expect(colors.tile).not.toBe(plum);
      expect(colors.statusBar).toBe('dark');
    }
  });
});
