import { ButtonBetaSkeleton } from '~/components/ButtonBetaSkeleton/ButtonBetaSkeleton';
import { useWorkflowRights } from '~/hooks/useWorkflowRights';
import styles from './CreateRoomButton.module.css';

export const CreateRoomButtonSkeleton = () => {
  const { canCreate } = useWorkflowRights();

  if (!canCreate) return null;

  return <ButtonBetaSkeleton className={styles.skeleton} />;
};
