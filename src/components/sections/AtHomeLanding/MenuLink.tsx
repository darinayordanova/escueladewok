'use client';

import type { ComponentProps, MouseEvent } from 'react';

import Button from '@/components/ui/Button/Button';

import { type Menu, MENU_EVENT } from './options';

/**
 * "Book this menu": picks the menu in the booking form and takes them there. Without JavaScript
 * (or with Ctrl/Cmd-click) it is a plain link to the form.
 */
export default function MenuLink({ menu, ...props }: { menu: Menu; href: string } & Omit<ComponentProps<typeof Button>, 'onClick'>) {
  function pick(event: MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    window.dispatchEvent(new CustomEvent<Menu>(MENU_EVENT, { detail: menu }));
  }
  return <Button {...(props as object)} onClick={pick} />;
}
