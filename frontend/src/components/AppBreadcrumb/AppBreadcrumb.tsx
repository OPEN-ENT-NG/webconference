import { IWebApp } from '@edifice.io/client';
import { Breadcrumb } from '@edifice.io/react';
import { useTranslation } from 'react-i18next';

// The platform registers the app with the "web-conference-large" icon, which has no
// sprite in the design system: the Visioconf pictogram is set explicitly instead.
const WEBCONFERENCE_APP: IWebApp = {
  name: 'webconference',
  address: '/webconference',
  icon: 'visioconf',
  displayName: '',
  display: true,
  isExternal: false,
  scope: [],
};

export const AppBreadcrumb = () => {
  const { t } = useTranslation('webconference');

  return (
    <Breadcrumb
      app={{
        ...WEBCONFERENCE_APP,
        displayName: t('webconference.app.title'),
      }}
    />
  );
};
