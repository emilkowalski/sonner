import { toast, type ToasterProps } from 'sonner';
declare const theme: ToasterProps['theme'];
declare const maybeString: string | undefined;
declare const duration: number | undefined;
const options: ToasterProps = { theme, toastOptions: { className: maybeString } };
toast('test', { duration });
