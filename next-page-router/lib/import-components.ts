import { Banner } from '../components/Banner';
import { Card } from '../components/Card';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { Link } from '../components/Link';
import { MapTo } from './registry';

const siteName = 'wkndreact';

// Fixed, cross-adapter fixture: every wknd-* adapter registers exactly these 5 components
// under identical field names, so the same CMS-authored content renders identically
// everywhere — a rendering difference between adapters is then a real adapter bug, not a
// fixture mismatch. See e2e/tests/01-component-authoring.spec.ts for the CMS-side
// definitions these registry keys must camelCase-match. Namespace stays "wkndreact" (not
// "wkndnextpage") — this app deliberately mirrors wknd-react's component set verbatim so
// changes are quick to cross-check between the two (see .claude/TASKS.md backlog #6b).
MapTo(`${siteName}/components/header`, Header, { displayName: 'header', placeholder: 'Header Component' });
MapTo(`${siteName}/components/footer`, Footer, { displayName: 'footer', placeholder: 'Footer Component' });
MapTo(`${siteName}/components/card`, Card, { displayName: 'card', placeholder: 'Card Component' });
MapTo(`${siteName}/components/link`, Link, { displayName: 'link', placeholder: 'Link Component' });
MapTo(`${siteName}/components/banner`, Banner, { displayName: 'banner', placeholder: 'Banner Component' });
