'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { Toaster, toast } from 'sonner';

export default function FocusPage() {
  const [target, setTarget] = React.useState<HTMLElement | ShadowRoot | null>(null);
  const destination = React.useRef<HTMLButtonElement | null>(null);
  const [cleanup, setCleanup] = React.useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const useCleanup = params.has('cleanup');
    setCleanup(useCleanup || params.has('close'));
    const openerHost = document.body.appendChild(document.createElement('div'));
    openerHost.tabIndex = 0;
    const openerRoot = params.has('plain')
      ? openerHost
      : openerHost.attachShadow({ mode: 'open', delegatesFocus: params.has('delegate') });
    openerRoot.innerHTML = '<button>First control</button><button>Destination</button><button>Show toast</button>';
    destination.current = openerRoot.querySelectorAll('button')[1];
    const opener = openerRoot.querySelectorAll('button')[2];
    const toasterHost = document.body.appendChild(document.createElement('div'));
    setTarget(params.has('plain') ? toasterHost : toasterHost.attachShadow({ mode: 'open' }));
    const next = document.body.appendChild(document.createElement('button'));
    next.textContent = 'Next control';
    opener.onclick = () => {
      opener.focus();
      toast(
        useCleanup ? (
          <span
            ref={(node) => {
              if (!node) destination.current?.focus();
            }}
          >
            Toast
          </span>
        ) : (
          'Toast'
        ),
        {
          duration: Infinity,
          action: useCleanup ? undefined : { label: 'Go to destination', onClick: () => destination.current?.focus() },
        },
      );
    };
    return () => {
      openerHost.remove();
      toasterHost.remove();
      next.remove();
    };
  }, []);

  return target ? createPortal(<Toaster closeButton={cleanup} />, target) : null;
}
