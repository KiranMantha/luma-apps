import '../globals.css';
import '../components/Card.css';
import '../components/Header.css';
import '../lib/import-components';

import type { AppProps } from 'next/app';
import { LumaProvider } from '../lib/luma-preview';

export default function App({ Component, pageProps }: AppProps) {
  return (
    <LumaProvider>
      <Component {...pageProps} />
    </LumaProvider>
  );
}
