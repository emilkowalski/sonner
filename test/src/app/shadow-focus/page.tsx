'use client';

import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Toaster, toast } from 'sonner';

export default function ShadowFocusPage({ searchParams }: any) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const cleanup = searchParams.cleanup === '1';
  const delegate = searchParams.delegate === '1';
  const restoreOnly = searchParams.restore === '1';

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const openerHost = document.createElement('div');
    openerHost.id = 'opener-host';
    openerHost.tabIndex = 0;
    const openerRoot = openerHost.attachShadow({
      mode: 'open',
      delegatesFocus: delegate,
    });
    openerRoot.innerHTML = `
      <button id="first">First control</button>
      <button id="destination">Destination</button>
      <button id="opener">Show toast</button>
    `;

    const opener = openerRoot.querySelector('#opener') as HTMLButtonElement;
    const destination = openerRoot.querySelector('#destination') as HTMLButtonElement;
    let destinationFocusInCount = 0;
    destination.dataset.focusinCount = '0';
    destination.addEventListener('focusin', () => {
      destinationFocusInCount += 1;
      destination.dataset.focusinCount = String(destinationFocusInCount);
    });

    const toasterHost = document.createElement('div');
    toasterHost.id = 'toaster-host';
    const toasterRoot = toasterHost.attachShadow({ mode: 'open' });
    const toasterMount = document.createElement('div');
    toasterRoot.appendChild(toasterMount);

    container.appendChild(openerHost);
    container.appendChild(toasterHost);

    const root: Root = createRoot(toasterMount);
    root.render(<Toaster closeButton={cleanup || restoreOnly} />);

    opener.onclick = () => {
      opener.focus();
      if (restoreOnly) {
        toast('Toast', {
          duration: Infinity,
        });
      } else if (cleanup) {
        let mounted = false;
        toast(
          <span
            ref={(node) => {
              if (node) {
                mounted = true;
              } else if (mounted) {
                mounted = false;
                destination.focus();
              }
            }}
          >
            Toast
          </span>,
          {
            duration: Infinity,
          },
        );
      } else {
        toast('Toast', {
          duration: Infinity,
          action: {
            label: 'Go to destination',
            onClick: () => destination.focus(),
          },
        });
      }
    };

    return () => {
      toast.dismiss();
      setTimeout(() => {
        root.unmount();
      }, 0);
      openerHost.remove();
      toasterHost.remove();
    };
  }, [cleanup, delegate, restoreOnly]);

  return <div ref={containerRef} />;
}
