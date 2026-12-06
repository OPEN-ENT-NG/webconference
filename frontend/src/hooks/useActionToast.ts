import { useToast } from '@edifice.io/react';

// Error toasts stay until closed: the default five-second toast can vanish before it is read.
// Each action keeps one toast id, so that a retry replaces its error and a success clears it.
export const useActionToast = (actionId: string) => {
  const toast = useToast();

  const clearError = () => toast.dismiss(actionId);

  return {
    error: (message: string) =>
      toast.error(message, { isDismissible: true, id: actionId }),
    success: (message: string) => {
      clearError();
      toast.success(message);
    },
    info: (message: string) => toast.info(message),
    clearError,
  };
};
