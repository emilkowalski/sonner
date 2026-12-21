https://github.com/vallezw/sonner/assets/50796600/59b95cb7-9068-4f3e-8469-0b35d9de5cf0

[Sonner](https://sonner.emilkowal.ski/) is an opinionated toast component for React. You can read more about why and how it was built [here](https://emilkowal.ski/ui/building-a-toast-component).

## Usage

To start using the library, install it in your project:

```bash
npm install sonner
```

Alternatively you can use the [`/ask-sonner` skill](https://aiforui.dev/skills/ask-sonner) to do it for you and help you with any other Sonner-related questions.

```bash
npx skills add https://github.com/emilkowalski/skills --skill ask-sonner
```

Add `<Toaster />` to your app, it will be the place where all your toasts will be rendered.
After that you can use `toast()` from anywhere in your app.

```jsx
import { Toaster, toast } from 'sonner';

// ...

function App() {
  return (
    <div>
      <Toaster />
      <button onClick={() => toast('My first toast')}>Give me a toast</button>
    </div>
  );
}
```

### Placement and accessibility

The default desktop offset is 24px. Set the notification region's accessible name and its keyboard shortcut on `<Toaster />`. The shortcut takes an array of keys.

```tsx
import { Toaster, type ToasterProps } from 'sonner';

const options: ToasterProps = {
  containerAriaLabel: 'Notifications',
  hotkey: ['altKey', 'KeyT'],
};

<Toaster {...options} />;
```

A modal can block clicks or hide everything outside its panel from assistive technology. For notifications that belong to a modal, mount a toaster inside the dialog content. If you also have a global toaster, use `<Toaster id="dialog" />` inside the panel and target it with `toast('Saved', { toasterId: 'dialog' })`.

If a toast button opens a portalled menu, give the menu a higher stacking order than the toaster. For example, with a popover at `z-index: 1300`, use `<Toaster style={{ zIndex: 1200 }} />`.

For a full-width custom toast, set `style: { width: '100%' }` in the options passed to `toast.custom`. A percentage width on the child alone resolves against the toast wrapper.

## Documentation

Find the full API reference in the [documentation](https://sonner.emilkowal.ski/getting-started).
