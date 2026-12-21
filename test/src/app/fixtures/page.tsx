'use client';

import React from 'react';
import { Toaster, toast, useSonner, type ToasterProps } from 'sonner';

declare global {
  interface Window {
    toast: typeof toast;
    configure: (props: ToasterProps | null) => void;
  }
}

export default function Fixtures() {
  const [props, configure] = React.useState<ToasterProps | null>({});
  const { toasts } = useSonner();
  React.useEffect(() => {
    window.toast = toast;
    window.configure = configure;
  }, []);
  return (
    <>
      <output>{toasts.map((t) => t.title).join(',')}</output>
      <button
        onClick={() =>
          toast.custom(
            () => (
              <article style={{ font: '18px/24px sans-serif' }}>
                {'A notification with several lines of wrapping text. '.repeat(7)}
                <button style={{ display: 'block' }}>Confirm</button>
              </article>
            ),
            { duration: Infinity },
          )
        }
      >
        Wrap
      </button>
      <button onClick={() => toast.custom(() => <div style={{ width: 480 }}>Wide</div>, { position: 'bottom-center' })}>
        Custom width
      </button>
      {props && <Toaster {...props} />}
    </>
  );
}
