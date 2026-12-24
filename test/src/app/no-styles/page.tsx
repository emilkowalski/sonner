'use client';

import 'sonner/dist/styles.css';
import { toast, Toaster } from 'sonner/no-styles';

export default function NoStyles() {
  return (
    <>
      <button data-testid="default-button" onClick={() => toast('My Toast')}>
        Render Toast
      </button>
      <Toaster />
    </>
  );
}
