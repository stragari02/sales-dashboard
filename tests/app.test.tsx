import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app';

beforeEach(() => {
  localStorage.setItem('sales-dashboard-prefs', JSON.stringify({ locale: 'en', appearance: 'light' }));
  window.location.hash = '';
  // jsdom no trae estas funciones del navegador
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') || query.includes('62rem'), addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  window.scrollTo = () => {};
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const open = async (hash: string) => {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
};

describe('dashboard', () => {
  it('confirms a payment and undoes it', async () => {
    render(<App />);
    await open('#/payments');
    const main = within(screen.getByRole('main'));
    expect(main.getAllByRole('button', { name: 'Confirm payment' })).toHaveLength(3);
    fireEvent.click(main.getAllByRole('button', { name: 'Confirm payment' })[0]!);
    expect(main.getAllByRole('button', { name: 'Confirm payment' })).toHaveLength(2);
    // jsdom no muestra los popover, y el aviso es uno
    fireEvent.click(screen.getByRole('button', { name: 'Undo', hidden: true }));
    expect(main.getAllByRole('button', { name: 'Confirm payment' })).toHaveLength(3);
  });

  it('creates an order only when the form is valid', async () => {
    render(<App />);
    await open('#/orders');
    fireEvent.click(screen.getByRole('button', { name: 'New order' }));
    const dialog = within(screen.getByRole('dialog', { name: 'New order' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Create order' }));
    expect(dialog.getByText('Fill in this field.')).toBeTruthy();
    fireEvent.change(dialog.getByLabelText('Customer'), { target: { value: 'Ada Stone' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Create order' }));
    expect(screen.getByText('10 orders in progress')).toBeTruthy();
    expect(within(screen.getByRole('main')).getByRole('button', { name: 'Ada Stone' })).toBeTruthy();
  });

  it('switches the whole interface to Spanish', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar a español' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Resumen' })).toBeTruthy();
    expect(document.documentElement.lang).toBe('es');
  });
});
