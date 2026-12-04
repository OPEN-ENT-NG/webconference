import { ComponentType, SVGProps } from 'react';

const ICON_SIZE = 40;

type JoinStatusIconProps = {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

// The framework has no round icon badge nor a p-20 utility: p-16 plus the icon's m-4
// make the 80px badge of the mockup around its 40px icon.
export const JoinStatusIcon = ({ icon: Icon }: JoinStatusIconProps) => (
  <div
    data-testid="join-status-icon"
    className="d-flex align-items-center justify-content-center rounded-circle bg-yellow-200 p-16"
  >
    <Icon width={ICON_SIZE} height={ICON_SIZE} className="m-4" />
  </div>
);
