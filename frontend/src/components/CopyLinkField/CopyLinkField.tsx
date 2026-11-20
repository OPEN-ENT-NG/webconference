import { Button, FormControl, Input, Label, useToast } from '@edifice.io/react';
import { IconCopy } from '@edifice.io/react/icons';
import { useTranslation } from 'react-i18next';

type CopyLinkFieldProps = {
  id: string;
  label: string;
  link: string;
};

export const CopyLinkField = ({ id, label, link }: CopyLinkFieldProps) => {
  const { t } = useTranslation('webconference');
  const toast = useToast();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t('copy.link.success'));
    } catch {
      toast.error(t('copy.link.error'));
    }
  };

  return (
    <FormControl id={id} isReadOnly>
      <Label>{label}</Label>
      <div className="input-group flex-nowrap align-items-center gap-8 border rounded-2 ps-12 pe-4 py-4">
        <Input
          type="text"
          size="md"
          value={link}
          className="flex-fill"
          onFocus={(event) => event.target.select()}
        />
        <Button
          type="button"
          variant="ghost"
          color="primary"
          leftIcon={<IconCopy />}
          className="flex-shrink-0"
          onClick={handleCopy}
        >
          {t('copy.link')}
        </Button>
      </div>
    </FormControl>
  );
};
