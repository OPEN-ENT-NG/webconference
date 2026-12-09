import { useEdificeClient } from '@edifice.io/react';
import { workflows } from '~/config/workflows';

export const useWorkflowRights = () => {
  const { user } = useEdificeClient();
  const actions = user?.authorizedActions ?? [];
  const hasWorkflow = (workflow: string) =>
    actions.some(({ name }) => name === workflow);

  return {
    canCreate: hasWorkflow(workflows.create),
    canStream: hasWorkflow(workflows.streaming),
    canCreateGuestLink: hasWorkflow(workflows.guestLink),
    canWriteMessage: hasWorkflow(workflows.conversation),
  };
};
