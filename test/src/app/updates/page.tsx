'use client';

import React from 'react';
import { toast, Toaster, useSonner } from 'sonner';

export default function Updates() {
  const { toasts } = useSonner();

  React.useEffect(() => {
    Object.assign(window, { toast });
  }, []);

  return (
    <>
      <output>{toasts.map((toast) => toast.title).join(', ')}</output>
      <Toaster closeButton />
    </>
  );
}
