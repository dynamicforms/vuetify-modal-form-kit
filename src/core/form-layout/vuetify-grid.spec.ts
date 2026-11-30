import { columnBindings, rowBindings } from './vuetify-grid';

describe('rowBindings', () => {
  it('turns alignment into utility classes and binds the other props as they are', () => {
    expect(
      rowBindings({
        align: 'center',
        'align-sm': 'start',
        'align-content-xl': 'space-around',
        justify: 'end',
        'justify-lg': 'space-evenly',
        density: 'comfortable',
        noGutters: true,
        gap: 8,
        'gap-xl': [4, 2],
        style: { color: 'red' },
      }),
    ).toEqual({
      density: 'comfortable',
      noGutters: true,
      gap: 8,
      'gap-xl': [4, 2],
      style: { color: 'red' },
      class: [
        'align-center',
        'align-sm-start',
        'align-content-xl-space-around',
        'justify-end',
        'justify-lg-space-evenly',
      ],
    });
  });

  it("keeps the row's own class after the utility classes", () => {
    expect(rowBindings({ justify: 'center', class: { mine: true } })).toEqual({
      class: ['justify-center', { mine: true }],
    });
    expect(rowBindings({ class: 'mine' })).toEqual({ class: ['mine'] });
  });

  it('binds no class where there is none', () => {
    expect(rowBindings({ density: 'compact' })).toEqual({ density: 'compact' });
  });
});

describe('columnBindings', () => {
  it('turns order and alignSelf into utility classes and binds the other props as they are', () => {
    expect(
      columnBindings({ cols: 4, offset: 1, 'offset-md': 2, order: 'first', 'order-xl': 3, alignSelf: 'end' }),
    ).toEqual({ cols: 4, offset: 1, 'offset-md': 2, class: ['order-first', 'order-xl-3', 'align-self-end'] });
  });

  it('keeps an order of 0', () => {
    expect(columnBindings({ order: 0 })).toEqual({ class: ['order-0'] });
  });
});
