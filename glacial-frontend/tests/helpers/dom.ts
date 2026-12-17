import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { app } from '@/stores/app';
import { clearAccessToken } from '@/lib/api';

/** Restores the shared reactive store to its pristine state. */
export function resetStore() {
  clearAccessToken();
  app.session = null;
  app.user = null;
  app.profile = null;
  app.authReady = false;
  app.products = [];
  app.movements = [];
  app.orders = [];
  app.clients = [];
  app.replenishments = [];
  app.auditLogs = [];
  app.config = {
    approvalThreshold: 0,
    draftExpiryDays: 0,
    preventiveEffectivenessTarget: 0,
    stockBreakTarget: 0,
  };
  app.suppliers = [];
  app.draftCart = [];
  app.notifications = [];
}

export function loginState(role: 'bodeguero' | 'vendedor' | 'gerente' | 'cliente', name = 'Ana Torres', id = 'user-1') {
  app.session = { access_token: 't' };
  app.user = { id, username: 'ana@x.com' };
  app.profile = { id, full_name: name, email: 'ana@x.com', role, is_active: true, username: 'ana@x.com' };
}

/** Finds a button (anywhere in the document, e.g. teleported dialogs) by its text. */
export function buttonByText(text: string, root: ParentNode = document.body): HTMLButtonElement {
  const candidates = Array.from(root.querySelectorAll('button')) as HTMLButtonElement[];
  const found = candidates.find((b) => (b.textContent ?? '').replace(/\s+/g, ' ').includes(text));
  if (!found) {
    throw new Error(`Button with text "${text}" not found. Buttons: ${candidates.map((b) => b.textContent?.trim()).join(' | ')}`);
  }
  return found;
}

export function buttonByLabel(label: string, root: ParentNode = document.body): HTMLButtonElement {
  const found = root.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement | null;
  if (!found) throw new Error(`Button with aria-label "${label}" not found`);
  return found;
}

export function allButtonsByLabel(label: string, root: ParentNode = document.body): HTMLButtonElement[] {
  return Array.from(root.querySelectorAll(`button[aria-label="${label}"]`)) as HTMLButtonElement[];
}

export function bodyText(): string {
  return (document.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

export function textOf(wrapper: VueWrapper): string {
  return wrapper.text().replace(/\s+/g, ' ').trim();
}

export async function click(el: Element) {
  (el as HTMLElement).click();
  await flushPromises();
}

export async function typeInto(el: Element, value: string) {
  const input = el as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await flushPromises();
}

import type { Component } from 'vue';
import type { VueWrapper } from '@vue/test-utils';

/** Finds a child component whose root element (or a descendant) carries the given DOM id. */
export function componentById(wrapper: VueWrapper, component: Component, id: string) {
  const found = wrapper
    .findAllComponents(component)
    .find((c) => c.element.id === id || c.find(`#${id}`).exists() || (c.element as HTMLElement).querySelector?.(`#${id}`));
  if (!found) throw new Error(`Component with id "${id}" not found`);
  return found;
}
