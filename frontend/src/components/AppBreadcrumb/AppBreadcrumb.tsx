import { IWebApp } from '@edifice.io/client';
import {
  AppIcon,
  Flex,
  Heading,
  useBreakpoint,
  useEdificeIcons,
} from '@edifice.io/react';
import { useTranslation } from 'react-i18next';
import styles from './AppBreadcrumb.module.css';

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

// The Breadcrumb of the framework hides the app name below md, whereas the mobile mockup
// keeps it next to a smaller icon: its markup is laid out here with the name always shown.
export const AppBreadcrumb = () => {
  const { t } = useTranslation();
  const { md } = useBreakpoint();
  const { getIconClass } = useEdificeIcons();
  const app = {
    ...WEBCONFERENCE_APP,
    displayName: t('webconference.app.title', { ns: 'webconference' }),
  };

  return (
    <Flex
      as="nav"
      align="center"
      aria-label={t('webconference.breadcrumb', { ns: 'webconference' })}
      className={`${styles.breadcrumb} ${getIconClass(app)}`}
    >
      <Flex as="ol" align="center" wrap="wrap" className={styles.list}>
        <Flex as="li" align="center" gap="12">
          <a
            href={app.address}
            className={styles.link}
            aria-label={app.displayName}
          >
            <AppIcon app={app} size={md ? '40' : '32'} />
          </a>
          <Heading level="h1" headingStyle={md ? 'h3' : 'h4'}>
            {app.displayName}
          </Heading>
        </Flex>
      </Flex>
    </Flex>
  );
};
