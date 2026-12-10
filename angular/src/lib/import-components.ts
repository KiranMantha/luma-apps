import { MapTo } from './luma-preview';
import { HeaderComponent } from '../app/components/header.component';
import { FooterComponent } from '../app/components/footer.component';
import { CardComponent } from '../app/components/card.component';
import { LinkComponent } from '../app/components/link.component';
import { BannerComponent } from '../app/components/banner.component';

const siteName = 'wkndangular';

MapTo(`${siteName}/components/header`, HeaderComponent, { displayName: 'header', placeholder: 'Header Component' });
MapTo(`${siteName}/components/footer`, FooterComponent, { displayName: 'footer', placeholder: 'Footer Component' });
MapTo(`${siteName}/components/card`, CardComponent, { displayName: 'card', placeholder: 'Card Component' });
MapTo(`${siteName}/components/link`, LinkComponent, { displayName: 'link', placeholder: 'Link Component' });
MapTo(`${siteName}/components/banner`, BannerComponent, { displayName: 'banner', placeholder: 'Banner Component' });
