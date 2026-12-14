// Before the components: their CSS modules come after the framework styles and win at equal
// specificity.
import '@edifice.io/bootstrap/dist/index.css';
import './styles/edifice2d/index.css';
import './styles/guest.css';

import { createRoot } from 'react-dom/client';
import { GuestPage } from './features/guest/GuestPage/GuestPage';
import { readGuestPageData } from './features/guest/guestPageData';
import './i18n';

const rootElement = document.getElementById('guest-root')!;

createRoot(rootElement).render(
  <GuestPage {...readGuestPageData(rootElement)} />,
);
