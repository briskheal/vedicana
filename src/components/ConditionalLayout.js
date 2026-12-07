"use client";
import { usePathname } from 'next/navigation';

export default function ConditionalLayout({ header, footer, spinWheel, children }) {
  const pathname = usePathname() || '';
  const isAdmin = pathname.startsWith('/admin') || pathname.startsWith('/api/admin');
  const isWorkspace = pathname.startsWith('/workspace');
  const isInvoice = pathname.includes('/invoice');
  const hideLayout = isAdmin || isWorkspace || isInvoice;

  return (
    <>
      {!hideLayout && header}
      {children}
      {!hideLayout && spinWheel}
      {!hideLayout && footer}
    </>
  );
}
