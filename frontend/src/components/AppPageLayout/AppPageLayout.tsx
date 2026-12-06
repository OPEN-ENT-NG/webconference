import { PageLayout, useBackground, useOverlay } from '@edifice.io/react';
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
  const { background } = useBackground();
  const closeNotifications = () => updateOverlayOpen(false);

  return (
    // The columns scroll mode stretches the content down to the bottom of the window.
    // The main area is capped at 136rem and only it carries the background: the root carries it
    // too, to cover the sides of wide screens. Fixed to the window, both images line up.
    <PageLayout
      scrollMode="columns"
      noPadding={{ content: true }}
      data-background={background}
      {...props}
    >
      <PageLayout.Header
        data-testid="app-page-layout-header"
        onNotificationsClick={toggleOverlay}
      />
      <PageLayout.Content
        data-testid="app-page-layout-content"
        className="d-flex flex-column"
      >
        {/* As in the page template of the mockups: the app header and the page sit on a
            white sheet laid over the background, 48px from the edges of large screens and
            across the whole width of smaller ones. A flex column, it lets the page stretch
            down to the bottom of the window. */}
        <div className="flex-grow-1 d-flex flex-column bg-white shadow-primitive px-16 mx-lg-48">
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
