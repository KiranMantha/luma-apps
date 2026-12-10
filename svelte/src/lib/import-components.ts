import Banner from '../components/Banner.svelte';
import Card from '../components/Card.svelte';
import Footer from '../components/Footer.svelte';
import Header from '../components/Header.svelte';
import Link from '../components/Link.svelte';
import { MapTo } from './luma-preview';

const siteName = 'wkndsvelte';

// Fixed, cross-adapter fixture: every wknd-* adapter registers exactly these 5 components
// under identical field names, so the same CMS-authored content renders identically
// everywhere — a rendering difference between adapters is then a real adapter bug, not a
// fixture mismatch. See e2e/tests/01-component-authoring.spec.ts for the CMS-side
// definitions these registry keys must camelCase-match.
MapTo(`${siteName}/components/header`, Header, { displayName: 'header', placeholder: 'Header Component' });
MapTo(`${siteName}/components/footer`, Footer, { displayName: 'footer', placeholder: 'Footer Component' });
MapTo(`${siteName}/components/card`, Card, { displayName: 'card', placeholder: 'Card Component' });
MapTo(`${siteName}/components/link`, Link, { displayName: 'link', placeholder: 'Link Component' });
MapTo(`${siteName}/components/banner`, Banner, { displayName: 'banner', placeholder: 'Banner Component' });
