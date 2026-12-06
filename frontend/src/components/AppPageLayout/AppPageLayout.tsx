import { PageLayout, useOverlay } from '@edifice.io/react';
import { NotificationListContainer } from '@edifice.io/react/homepage';
import { ComponentPropsWithoutRef, ReactNode } from 'react';

type AppPageLayoutProps = ComponentPropsWithoutRef<'div'> & {
  appHeader?: ReactNode;
  children: ReactNode;
};

// The Header v2 of PageLayout keeps its edifice2d look on every platform, whereas the
// legacy header of Layout is only styled under the neo and one themes.
export const AppPageLayout = ({
  appHeader,
  children,
  ...props
}: AppPageLayoutProps) => {
  const { isOverlayOpen, toggleOverlay, updateOverlayOpen } = useOverlay();
  const closeNotifications = () => updateOverlayOpen(false);

  return (
    // The columns scroll mode stretches the content down to the bottom of the window.
    <PageLayout scrollMode="columns" {...props}>
      <PageLayout.Header
        data-testid="app-page-layout-header"
        onNotificationsClick={toggleOverlay}
      />
      <PageLayout.Content
        data-testid="app-page-layout-content"
        className="d-flex flex-column"
      >
        {/* As in the page template of the mockups: the app header and the page sit on a
            white sheet laid over the background. */}
        <div className="flex-grow-1 bg-white px-16">
          {appHeader}
          {children}
        </div>
      </PageLayout.Content>
      {/* The notification list has its own close button. */}
      <PageLayout.Overlay
        data-testid="app-page-layout-notifications"
        onClose={closeNotifications}
        closeButton={false}
      >
        {isOverlayOpen && (
          <NotificationListContainer
            onCloseNotifications={closeNotifications}
          />
        )}
      </PageLayout.Overlay>
      <PageLayout.HelpZone />
    </PageLayout>
  );
};
